/**
 * Caption paging. Pure and Node-safe: the engine can reuse it (e.g. to build an SRT that matches the
 * on-screen pages).
 *
 * Rules
 * - pages never cross scene boundaries (`sceneIndex`), so a scene's segment only depends on its own words;
 * - break at sentence punctuation, at commas once a page has a couple of words, on long pauses, and at
 *   the preset's word/character limits; a lone trailing word is merged back into the previous page;
 * - a page shows from its first word's start to its last word's end plus a short hold. Short gaps are
 *   bridged to the next page (no flicker); the hold never overlaps the next page or leaves the scene.
 */
import type { WordTiming } from "@strix/shared";

export type CaptionStyleName = "bold-pop" | "minimal" | "karaoke" | "single-word" | "two-word";

export type PagingOptions = {
  maxWords: number;
  maxChars: number;
  /** How long a page stays after its last word ends. */
  holdMs: number;
  /** Silence that forces a new page. */
  pauseBreakMs: number;
  /** Gaps up to this long keep the previous page on screen until the next one starts. */
  bridgeMs: number;
  /** A comma breaks the page once it holds at least this many words. */
  commaMinWords: number;
};

export const PAGING: Record<CaptionStyleName, PagingOptions> = {
  "bold-pop": { maxWords: 3, maxChars: 18, holdMs: 300, pauseBreakMs: 650, bridgeMs: 450, commaMinWords: 2 },
  minimal: { maxWords: 7, maxChars: 40, holdMs: 450, pauseBreakMs: 800, bridgeMs: 600, commaMinWords: 4 },
  karaoke: { maxWords: 7, maxChars: 38, holdMs: 450, pauseBreakMs: 800, bridgeMs: 600, commaMinWords: 4 },
  // One word at a time, on the exact word.
  "single-word": {
    maxWords: 1,
    maxChars: 40,
    holdMs: 220,
    pauseBreakMs: 500,
    bridgeMs: 500,
    commaMinWords: 1,
  },
  "two-word": { maxWords: 2, maxChars: 16, holdMs: 260, pauseBreakMs: 600, bridgeMs: 500, commaMinWords: 2 },
};

export type CaptionPage = {
  sceneIndex: number;
  words: WordTiming[];
  /** First word start (ms from video start). */
  startMs: number;
  /** Last word end (ms). */
  lastWordEndMs: number;
  /** When the page leaves the screen (ms), hold included. */
  endMs: number;
};

const HARD_STOP = /[.!?…;:]["'”’)\]]*$/;
const SOFT_STOP = /[,—–-]["'”’)\]]*$/;

const textLength = (words: WordTiming[]) =>
  words.reduce((n, w) => n + w.text.length, 0) + Math.max(0, words.length - 1);

/**
 * Split words into caption pages.
 * @param sceneEndMs optional end time (ms) per scene index; pages are clipped to it.
 */
export function paginateWords(
  words: readonly WordTiming[],
  opts: PagingOptions,
  sceneEndMs?: (sceneIndex: number) => number | undefined,
): CaptionPage[] {
  const groups: { sceneIndex: number; words: WordTiming[] }[] = [];
  for (const w of words) {
    const last = groups[groups.length - 1];
    if (last && last.sceneIndex === w.sceneIndex) last.words.push(w);
    else groups.push({ sceneIndex: w.sceneIndex, words: [w] });
  }

  const pages: CaptionPage[] = [];
  for (const group of groups) {
    const scenePages: WordTiming[][] = [];
    let current: WordTiming[] = [];
    const flush = () => {
      if (current.length) scenePages.push(current);
      current = [];
    };
    group.words.forEach((w, i) => {
      const prev = current[current.length - 1];
      if (prev) {
        const gap = w.startMs - prev.endMs;
        const tooLong = textLength([...current, w]) > opts.maxChars && current.length >= 1;
        if (current.length >= opts.maxWords || tooLong || gap > opts.pauseBreakMs) flush();
      }
      current.push(w);
      const next = group.words[i + 1];
      if (HARD_STOP.test(w.text)) flush();
      else if (SOFT_STOP.test(w.text) && current.length >= opts.commaMinWords && next) flush();
    });
    flush();

    // Merge a lone trailing word into the previous page when that page didn't end a sentence (not for the
    // one- and two-word looks, where a page must never grow past its limit).
    if (scenePages.length >= 2) {
      const lastPage = scenePages[scenePages.length - 1] as WordTiming[];
      const prevPage = scenePages[scenePages.length - 2] as WordTiming[];
      const prevLast = prevPage[prevPage.length - 1];
      if (
        opts.maxWords >= 3 &&
        lastPage.length === 1 &&
        prevLast &&
        !HARD_STOP.test(prevLast.text) &&
        prevPage.length <= opts.maxWords &&
        textLength([...prevPage, ...lastPage]) <= opts.maxChars + 8
      ) {
        prevPage.push(...lastPage);
        scenePages.pop();
      }
    }

    const sceneEnd = sceneEndMs?.(group.sceneIndex);
    scenePages.forEach((pw, i) => {
      const first = pw[0] as WordTiming;
      const last = pw[pw.length - 1] as WordTiming;
      const nextFirst = scenePages[i + 1]?.[0];
      let end = last.endMs + opts.holdMs;
      if (nextFirst) {
        const gap = nextFirst.startMs - last.endMs;
        end = gap <= opts.bridgeMs ? nextFirst.startMs : Math.min(end, nextFirst.startMs);
      }
      if (sceneEnd !== undefined) end = Math.min(end, sceneEnd);
      end = Math.max(end, last.endMs, first.startMs + 1);
      pages.push({
        sceneIndex: group.sceneIndex,
        words: pw,
        startMs: first.startMs,
        lastWordEndMs: last.endMs,
        endMs: end,
      });
    });
  }
  return pages;
}

/** The page visible at time `tMs`, or null. */
export const pageAt = (pages: readonly CaptionPage[], tMs: number): CaptionPage | null =>
  pages.find((p) => tMs >= p.startMs && tMs < p.endMs) ?? null;

/**
 * Index of the active word in a page at `tMs`: the word whose [start, end] contains t, otherwise the
 * last word already spoken (keeps it lit through small gaps and the hold). -1 before the first word.
 */
export function activeWordIndex(page: CaptionPage, tMs: number): number {
  let lastSpoken = -1;
  for (let i = 0; i < page.words.length; i++) {
    const w = page.words[i] as WordTiming;
    if (tMs >= w.startMs && tMs <= w.endMs) return i;
    if (w.startMs <= tMs) lastSpoken = i;
  }
  return lastSpoken;
}

/** Normalise a word for emphasis matching ("Rome's," → "rome's"). */
export const normalizeWord = (w: string) =>
  w
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
    .trim();
