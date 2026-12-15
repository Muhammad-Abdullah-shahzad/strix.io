/** Word-level text helpers: tokenizing, matching, alignment, WER and SRT. */

/** Split narration into display tokens (punctuation stays attached). */
export function tokenize(text: string): string[] {
  return text
    .replace(/[—–]/g, " — ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && /[\p{L}\p{N}]/u.test(t));
}

const NUM_WORDS: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  twenty: "20",
  thirty: "30",
  forty: "40",
  fifty: "50",
  hundred: "100",
};

/** Lowercase, strip punctuation, unify apostrophes. Used only for matching. */
export function normalizeWord(word: string): string {
  const w = word
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, "")
    .replace(/^'+|'+$/g, "");
  return NUM_WORDS[w] ?? w;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length]!;
}

/** 0..1 similarity of two normalized words. */
export function wordSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

/**
 * Needleman–Wunsch alignment of two word sequences.
 * Returns pairs [i, j] of matched indexes (similarity ≥ minSim), in order.
 */
export function alignSequences(a: string[], b: string[], minSim = 0.6): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const GAP = -0.4;
  const score: Float64Array[] = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const move: Uint8Array[] = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1 diag, 2 up, 3 left
  for (let i = 1; i <= n; i++) {
    score[i]![0] = i * GAP;
    move[i]![0] = 2;
  }
  for (let j = 1; j <= m; j++) {
    score[0]![j] = j * GAP;
    move[0]![j] = 3;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sim = wordSimilarity(a[i - 1]!, b[j - 1]!);
      const diag = score[i - 1]![j - 1]! + (sim >= minSim ? sim : -0.6);
      const up = score[i - 1]![j]! + GAP;
      const left = score[i]![j - 1]! + GAP;
      if (diag >= up && diag >= left) {
        score[i]![j] = diag;
        move[i]![j] = 1;
      } else if (up >= left) {
        score[i]![j] = up;
        move[i]![j] = 2;
      } else {
        score[i]![j] = left;
        move[i]![j] = 3;
      }
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const mv = move[i]![j];
    if (mv === 1) {
      if (wordSimilarity(a[i - 1]!, b[j - 1]!) >= minSim) pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (mv === 2) i--;
    else j--;
  }
  return pairs.reverse();
}

export interface TimedWord {
  word: string;
  startMs: number;
  endMs: number;
}

/**
 * Give every script token a time, using the recognised words as anchors.
 * Unmatched tokens are interpolated between neighbouring anchors, weighted by length.
 * Times are relative to the same origin as `recognised`.
 */
export function alignScriptToWords(
  scriptTokens: string[],
  recognised: TimedWord[],
  spanStartMs: number,
  spanEndMs: number,
): Array<{ text: string; startMs: number; endMs: number; matched: boolean }> {
  const a = scriptTokens.map(normalizeWord);
  const b = recognised.map((w) => normalizeWord(w.word));
  const pairs = alignSequences(a, b);
  const out = scriptTokens.map((text) => ({ text, startMs: NaN, endMs: NaN, matched: false }));
  for (const [i, j] of pairs) {
    const r = recognised[j]!;
    out[i] = { text: scriptTokens[i]!, startMs: r.startMs, endMs: r.endMs, matched: true };
  }
  // Interpolate gaps between anchors.
  let k = 0;
  while (k < out.length) {
    if (out[k]!.matched) {
      k++;
      continue;
    }
    let e = k;
    while (e < out.length && !out[e]!.matched) e++;
    let from = k > 0 ? out[k - 1]!.endMs : spanStartMs;
    const to = e < out.length ? out[e]!.startMs : spanEndMs;
    // No room between anchors (e.g. "five percent" recognised as one token "5%"):
    // share the previous anchor's time with the unmatched run.
    let first = k;
    if (k > 0 && to - from < 80 * (e - k)) {
      first = k - 1;
      from = out[k - 1]!.startMs;
    }
    const weights = out.slice(first, e).map((w) => Math.max(2, w.text.length));
    const total = weights.reduce((s, x) => s + x, 0);
    const span = Math.max(0, to - from);
    let t = from;
    for (let x = first; x < e; x++) {
      const d = (span * weights[x - first]!) / total;
      out[x] = { ...out[x]!, startMs: t, endMs: t + d };
      t += d;
    }
    k = e;
  }
  // Enforce monotonic, non-overlapping, minimum 40 ms.
  for (let x = 0; x < out.length; x++) {
    const w = out[x]!;
    const prevEnd = x > 0 ? out[x - 1]!.endMs : spanStartMs;
    w.startMs = Math.max(w.startMs, prevEnd);
    w.endMs = Math.max(w.endMs, w.startMs + 40);
    w.startMs = Math.round(w.startMs);
    w.endMs = Math.round(w.endMs);
  }
  for (let x = 0; x < out.length - 1; x++) {
    if (out[x]!.endMs > out[x + 1]!.startMs)
      out[x]!.endMs = Math.max(out[x]!.startMs + 1, out[x + 1]!.startMs);
  }
  return out;
}

/** Word error rate of `hypothesis` against `reference` (normalized words). */
export function wordErrorRate(reference: string[], hypothesis: string[]): number {
  const r = reference.map(normalizeWord).filter(Boolean);
  const h = hypothesis.map(normalizeWord).filter(Boolean);
  if (!r.length) return h.length ? 1 : 0;
  let prev = Array.from({ length: h.length + 1 }, (_, i) => i);
  for (let i = 1; i <= r.length; i++) {
    const cur = [i];
    for (let j = 1; j <= h.length; j++) {
      const sub = wordSimilarity(r[i - 1]!, h[j - 1]!) >= 0.8 ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + sub);
    }
    prev = cur;
  }
  return prev[h.length]! / r.length;
}

export function countWords(text: string): number {
  return tokenize(text).length;
}

/** Words a voice says for a whole number in English ("476" → four hundred seventy six → 4). */
function numberWords(n: number): number {
  if (n === 0) return 1;
  const group = (g: number) => {
    const h = Math.floor(g / 100);
    const t = g % 100;
    return (h ? 2 : 0) + (t === 0 ? 0 : t < 20 || t % 10 === 0 ? 1 : 2);
  };
  let words = 0;
  for (let scale = 0; n > 0; scale++, n = Math.floor(n / 1000)) {
    const g = n % 1000;
    if (g) words += group(g) + (scale > 0 ? 1 : 0);
  }
  return words;
}

/**
 * How many words a voice will actually say. Numbers count as spoken: "476" is four words, a year like
 * "1453" three ("fourteen fifty three"), "$2.5" four, "33%" three. Used for the duration budget, where
 * digit-heavy scripts would otherwise run long.
 */
export function spokenWordCount(text: string): number {
  let total = 0;
  for (const raw of text.split(/\s+/)) {
    const m = /^[^\d$]*(\$)?(\d[\d,]*)(?:\.(\d+))?(%|s|st|nd|rd|th)?[^\d]*$/.exec(raw);
    if (!m) {
      total += tokenize(raw).length;
      continue;
    }
    const whole = Number(m[2]!.replace(/,/g, ""));
    const isYear =
      !m[1] && !m[3] && (!m[4] || m[4] === "s") && /^\d{4}$/.test(m[2]!) && whole >= 1100 && whole <= 2099;
    const yy = whole % 100;
    // Years are read in pairs: "fourteen fifty three", "nineteen hundred", "fourteen oh five", "two thousand five".
    const yearWords =
      whole >= 2000 && whole < 2010 ? 3 : yy === 0 ? 2 : yy < 10 ? 3 : 1 + (yy < 20 || yy % 10 === 0 ? 1 : 2);
    let words = isYear ? yearWords : numberWords(whole);
    if (m[3]) words += 1 + m[3].length; // "point" + each digit
    if (m[1]) words += 1; // dollars
    if (m[4] === "%") words += 1; // percent
    total += words;
  }
  return total;
}

function srtTime(ms: number): string {
  const t = Math.max(0, Math.round(ms));
  const h = Math.floor(t / 3600000);
  const m = Math.floor((t % 3600000) / 60000);
  const s = Math.floor((t % 60000) / 1000);
  const r = t % 1000;
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(r, 3)}`;
}

/** Build SRT cues: ≤ 7 words / 42 chars / 3.5 s, breaking at punctuation and scene changes. */
export function buildSrt(
  words: Array<{ text: string; startMs: number; endMs: number; sceneIndex: number }>,
): string {
  const cues: Array<{ start: number; end: number; text: string }> = [];
  let cur: typeof words = [];
  const flush = () => {
    if (!cur.length) return;
    cues.push({
      start: cur[0]!.startMs,
      end: cur[cur.length - 1]!.endMs,
      text: cur.map((w) => w.text).join(" "),
    });
    cur = [];
  };
  for (const w of words) {
    const first = cur[0];
    const len = cur.map((x) => x.text).join(" ").length + w.text.length + 1;
    if (
      first &&
      (w.sceneIndex !== first.sceneIndex || cur.length >= 7 || len > 42 || w.endMs - first.startMs > 3500)
    ) {
      flush();
    }
    cur.push(w);
    if (/[.!?;:]$/.test(w.text) || (/,$/.test(w.text) && cur.length >= 3)) flush();
  }
  flush();
  for (let i = 0; i < cues.length - 1; i++) {
    const c = cues[i]!;
    c.end = Math.min(Math.max(c.end, c.start + 300), cues[i + 1]!.start);
  }
  return cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join("\n");
}

export function slugify(text: string, max = 40): string {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, max)
      .replace(/-+$/g, "") || "video"
  );
}

export function median(values: number[]): number {
  if (!values.length) return NaN;
  const s = [...values].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return NaN;
  const s = [...values].sort((x, y) => x - y);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx]!;
}
