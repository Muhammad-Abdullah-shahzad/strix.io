/**
 * Justified rows for the library wall: every tile keeps its video's aspect ratio, each full row is
 * scaled so it fills the width exactly, and the last row keeps the target height (left-aligned).
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function justify(aspects: readonly number[], width: number, target: number, gap: number): { boxes: Box[]; height: number } {
  const boxes: Box[] = [];
  let y = 0;
  let row: number[] = [];
  let sum = 0;

  const place = (items: number[], h: number) => {
    let x = 0;
    for (const i of items) {
      const w = (aspects[i] ?? 1) * h;
      boxes[i] = { x, y, w, h };
      x += w + gap;
    }
    y += h + gap;
  };
  const fit = (items: number, aspectSum: number) => (width - gap * (items - 1)) / aspectSum;

  aspects.forEach((a, i) => {
    const withIt = fit(row.length + 1, sum + a);
    if (withIt > target) {
      row.push(i);
      sum += a;
      return;
    }
    // Adding this tile makes the row shorter than the target: close the row with or without it,
    // whichever lands nearer the target height.
    const without = row.length ? fit(row.length, sum) : Infinity;
    if (row.length && Math.abs(without - target) < Math.abs(withIt - target)) {
      place(row, without);
      row = [i];
      sum = a;
    } else {
      place([...row, i], withIt);
      row = [];
      sum = 0;
    }
  });
  if (row.length) place(row, Math.min(target, fit(row.length, sum)));

  return { boxes, height: Math.max(0, y - gap) };
}

/** Row height for a wall this wide. */
export function targetRowHeight(width: number): number {
  if (width >= 1100) return 300;
  if (width >= 760) return 260;
  return 210;
}

export const WALL_GAP = 12;

export const aspectOf = (format: "short" | "long"): number => (format === "short" ? 9 / 16 : 16 / 9);
