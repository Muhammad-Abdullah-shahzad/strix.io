/**
 * Auto-fit text into a box with balanced line breaks, built on @remotion/layout-utils `measureText`.
 * Browser-only (measures with the DOM); call it after fonts are loaded (see useFontsReady).
 *
 * For each possible line count k it finds the break-up that minimises the widest line (then evens the
 * rest out), derives the largest font size that fits both width and height, and keeps the best k.
 */
import { measureText } from "@remotion/layout-utils";
import { applyCase, type TypeSpec } from "./typography";

export type FitOptions = {
  text: string;
  type: TypeSpec;
  maxWidth: number;
  maxHeight: number;
  maxFontSize: number;
  minFontSize?: number;
  maxLines?: number;
  /** Extra horizontal room per word, in em (e.g. padding of a highlight pill). Index-aligned with words. */
  wordPadEm?: readonly number[];
};

export type FitResult = {
  words: string[];
  /** Word indexes per line. */
  lines: number[][];
  fontSize: number;
  lineHeightPx: number;
  /** Total block height in px. */
  height: number;
  /** Widest line in px. */
  width: number;
};

const REF = 100;
const SAFETY = 0.97;
const LINE_PENALTY = 1.06;
const cache = new Map<string, FitResult>();

function measureAtRef(text: string, t: TypeSpec): number {
  return measureText({
    text,
    fontFamily: t.fontFamily,
    fontWeight: t.fontWeight,
    fontSize: REF,
    letterSpacing: `${t.letterSpacingEm}em`,
  }).width;
}

/** Balanced partition of word widths into k lines. Returns lines (word index arrays) and the widest line. */
function partition(widths: number[], space: number, k: number): { lines: number[][]; max: number } {
  const n = widths.length;
  const pre = [0];
  for (const w of widths) pre.push((pre[pre.length - 1] ?? 0) + w);
  const lineW = (i: number, j: number) => (pre[j] ?? 0) - (pre[i] ?? 0) + space * (j - i - 1);

  // Pass 1: minimal possible widest line.
  const best: Float64Array[] = Array.from({ length: k + 1 }, () => new Float64Array(n + 1).fill(Infinity));
  (best[0] as Float64Array)[0] = 0;
  for (let m = 1; m <= k; m++) {
    const row = best[m] as Float64Array;
    const prev = best[m - 1] as Float64Array;
    for (let j = m; j <= n; j++) {
      for (let i = m - 1; i < j; i++) {
        const v = Math.max(prev[i] ?? Infinity, lineW(i, j));
        if (v < (row[j] ?? Infinity)) row[j] = v;
      }
    }
  }
  const limit = ((best[k] as Float64Array)[n] ?? Infinity) + 0.01;

  // Pass 2: among partitions within that limit, make lines as even as possible.
  const cost: Float64Array[] = Array.from({ length: k + 1 }, () => new Float64Array(n + 1).fill(Infinity));
  const from: Int32Array[] = Array.from({ length: k + 1 }, () => new Int32Array(n + 1).fill(-1));
  (cost[0] as Float64Array)[0] = 0;
  for (let m = 1; m <= k; m++) {
    const row = cost[m] as Float64Array;
    const prev = cost[m - 1] as Float64Array;
    const back = from[m] as Int32Array;
    for (let j = m; j <= n; j++) {
      for (let i = m - 1; i < j; i++) {
        const w = lineW(i, j);
        const p = prev[i] ?? Infinity;
        if (w > limit || p === Infinity) continue;
        const c = p + (limit - w) ** 2;
        if (c < (row[j] ?? Infinity)) {
          row[j] = c;
          back[j] = i;
        }
      }
    }
  }
  const lines: number[][] = [];
  let j = n;
  for (let m = k; m >= 1; m--) {
    const i = (from[m] as Int32Array)[j] ?? 0;
    lines.unshift(Array.from({ length: j - i }, (_, x) => i + x));
    j = i;
  }
  return { lines, max: limit - 0.01 };
}

export function fitText(opts: FitOptions): FitResult {
  const key = JSON.stringify(opts);
  const hit = cache.get(key);
  if (hit) return hit;

  const { type, maxWidth, maxHeight, maxFontSize } = opts;
  const words = applyCase(opts.text, type).trim().split(/\s+/).filter(Boolean);
  const maxLines = Math.max(1, Math.min(opts.maxLines ?? 3, words.length || 1));
  const lh = type.lineHeight;

  if (words.length === 0 || maxWidth <= 0 || maxHeight <= 0) {
    return { words, lines: [], fontSize: maxFontSize, lineHeightPx: maxFontSize * lh, height: 0, width: 0 };
  }

  const widths = words.map((w, i) => measureAtRef(w, type) + (opts.wordPadEm?.[i] ?? 0) * REF);
  const space = measureAtRef(" ", type);

  let bestLines: number[][] = [words.map((_, i) => i)];
  let bestSize = -1;
  let bestWidthRef = 0;
  for (let k = 1; k <= maxLines; k++) {
    const { lines, max } = partition(widths, space, k);
    const byWidth = (maxWidth * SAFETY * REF) / Math.max(1, max);
    const byHeight = maxHeight / (k * lh);
    const size = Math.min(maxFontSize, byWidth, byHeight);
    // An extra line must buy a clearly bigger size (fewer, fuller lines read better).
    if (size > (bestSize < 0 ? -1 : bestSize * LINE_PENALTY + 0.5)) {
      bestSize = size;
      bestLines = lines;
      bestWidthRef = max;
    }
  }

  const fontSize = Math.max(opts.minFontSize ?? 1, Math.floor(bestSize * 10) / 10);
  const result: FitResult = {
    words,
    lines: bestLines,
    fontSize,
    lineHeightPx: fontSize * lh,
    height: bestLines.length * fontSize * lh,
    width: (bestWidthRef * fontSize) / REF,
  };
  if (cache.size > 2000) cache.clear();
  cache.set(key, result);
  return result;
}

/** Measure a single-line string at a font size (px width). */
export const measureLine = (text: string, type: TypeSpec, fontSize: number): number =>
  (measureAtRef(applyCase(text, type), type) * fontSize) / REF;
