/**
 * The idea bank (content/ideas.v1.json): curated topic ideas per niche, so ideas are instant and need
 * no AI call (docs/decisions/phase-5.md §4). A niche is one of the bank's ids, or whatever the person
 * typed in onboarding, matched to the closest niche by keywords.
 */
import bank from "@/content/ideas.v1.json";

export interface Niche {
  id: string;
  label: string;
  keywords: string[];
  ideas: string[];
}

export const NICHES: readonly Niche[] = bank.niches;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** The bank's niche for a saved answer: an exact id or label, else the best keyword match, else null. */
export function nicheFor(answer: string | null | undefined): Niche | null {
  const a = norm(answer ?? "");
  if (!a) return null;
  const exact = NICHES.find((n) => n.id === a || norm(n.label) === a);
  if (exact) return exact;
  let best: Niche | null = null;
  let bestScore = 0;
  for (const n of NICHES) {
    let score = 0;
    for (const k of n.keywords) {
      const kw = norm(k);
      if (!kw) continue;
      if (` ${a} `.includes(` ${kw} `)) score += kw.includes(" ") ? 3 : 2;
      else if (a.includes(kw) || kw.includes(a)) score += 1;
    }
    if (score > bestScore) {
      best = n;
      bestScore = score;
    }
  }
  return best;
}

/** How the niche reads in a sentence: the bank's label, or the person's own words. */
export function nicheLabel(answer: string | null | undefined): string | null {
  const t = answer?.trim();
  if (!t) return null;
  return NICHES.find((n) => n.id === t)?.label ?? t;
}

/** Small deterministic hash, so a given seed always shuffles the same way (no jumping on re-render). */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffled<T>(list: readonly T[], seed: string): T[] {
  return list
    .map((item, i) => ({ item, k: hash(`${seed}:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.item);
}

/**
 * Fresh ideas for a niche: not ones the person already made (matched loosely against their videos'
 * topics and titles). `seed` picks the order; change it for "more ideas". With no matching niche, ideas
 * come from across the bank.
 */
export function freshIdeas(
  niche: string | null | undefined,
  count: number,
  opts: { made?: ReadonlyArray<string | null | undefined>; seed?: string; exclude?: readonly string[] } = {},
): string[] {
  const made = new Set((opts.made ?? []).filter((t): t is string => !!t).map(norm));
  const exclude = new Set((opts.exclude ?? []).map(norm));
  const match = nicheFor(niche);
  const pool = match
    ? match.ideas
    : // Round-robin across niches so a mixed list has variety.
      Array.from({ length: Math.max(...NICHES.map((n) => n.ideas.length)) }, (_, i) =>
        NICHES.map((n) => n.ideas[i]).filter((x): x is string => !!x),
      ).flat();
  const seed = opts.seed ?? "strix";
  const fresh = shuffled(pool, seed).filter((idea) => !made.has(norm(idea)) && !exclude.has(norm(idea)));
  if (fresh.length >= count) return fresh.slice(0, count);
  // A niche nearly used up: top up from the rest of the bank.
  const rest = shuffled(
    NICHES.filter((n) => n !== match).flatMap((n) => n.ideas),
    `${seed}:rest`,
  ).filter((idea) => !made.has(norm(idea)) && !exclude.has(norm(idea)) && !fresh.includes(idea));
  return [...fresh, ...rest].slice(0, count);
}

/** A seed that changes once a day, so Home shows the same ideas all day until "More ideas". */
export function daySeed(extra = ""): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}${extra}`;
}
