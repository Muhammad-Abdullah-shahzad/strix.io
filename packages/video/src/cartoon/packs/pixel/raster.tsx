/**
 * Pixel raster core for the pixel-story pack. Everything is drawn into small integer grids of colour ids
 * ("art pixels") and turned into one SVG <path> per colour (run-length rows, merged vertically), drawn with
 * crisp edges. Coordinates are art pixels; the caller scales the group by the art-pixel size.
 */
import React from "react";

/* ---------------------------------------------------------------- colours */

const COLORS: string[] = [""];
const IDS = new Map<string, number>();

/** Colour id for a hex colour (0 = transparent). */
export function cid(hex: string): number {
  let id = IDS.get(hex);
  if (id === undefined) {
    id = COLORS.length;
    COLORS.push(hex);
    IDS.set(hex, id);
  }
  return id;
}
export const hexOf = (id: number): string => COLORS[id] ?? "#000000";

/* ---------------------------------------------------------------- grid */

/** A w×h grid of colour ids. Local pixel (x, y) is stored at (x + ox, y + oy). */
export class Grid {
  readonly d: Uint16Array;
  constructor(
    readonly w: number,
    readonly h: number,
    readonly ox = 0,
    readonly oy = 0,
  ) {
    this.d = new Uint16Array(w * h);
  }
  inside(x: number, y: number): boolean {
    const i = x + this.ox;
    const j = y + this.oy;
    return i >= 0 && j >= 0 && i < this.w && j < this.h;
  }
  get(x: number, y: number): number {
    const i = x + this.ox;
    const j = y + this.oy;
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0;
    return this.d[j * this.w + i] ?? 0;
  }
  set(x: number, y: number, c: number): void {
    const i = x + this.ox;
    const j = y + this.oy;
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return;
    this.d[j * this.w + i] = c;
  }
  /** Set only where something is already drawn. */
  paint(x: number, y: number, c: number): void {
    if (this.get(x, y)) this.set(x, y, c);
  }
  rect(x: number, y: number, w: number, h: number, c: number): void {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
  }
  hline(x0: number, x1: number, y: number, c: number): void {
    const a = Math.min(x0, x1);
    const b = Math.max(x0, x1);
    for (let x = a; x <= b; x++) this.set(x, y, c);
  }
  vline(x: number, y0: number, y1: number, c: number): void {
    const a = Math.min(y0, y1);
    const b = Math.max(y0, y1);
    for (let y = a; y <= b; y++) this.set(x, y, c);
  }
  /** Bresenham line with a square brush (brush px, top-left anchored). */
  line(x0: number, y0: number, x1: number, y1: number, c: number, brush = 1): void {
    let x = x0;
    let y = y0;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 512; n++) {
      if (brush === 1) this.set(x, y, c);
      else this.rect(x, y, brush, brush, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  /** Filled ellipse inside the box (x, y, w, h). */
  ellipse(x: number, y: number, w: number, h: number, c: number): void {
    const rx = w / 2;
    const ry = h / 2;
    const cx = x + rx;
    const cy = y + ry;
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const nx = (xx + 0.5 - cx) / rx;
        const ny = (yy + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1.0) this.set(xx, yy, c);
      }
  }
  /** Stamp string art: each char maps to a colour id (missing/space/'.' = skip). */
  stamp(
    art: readonly string[],
    x: number,
    y: number,
    map: Readonly<Record<string, number | undefined>>,
    flip = false,
  ): void {
    for (let r = 0; r < art.length; r++) {
      const row = art[r] ?? "";
      const n = row.length;
      for (let i = 0; i < n; i++) {
        const ch = row[i];
        if (ch === undefined || ch === "." || ch === " ") continue;
        const c = map[ch];
        if (c === undefined) continue;
        this.set(flip ? x + n - 1 - i : x + i, y + r, c);
      }
    }
  }
  /** Copy another grid's drawn pixels on top (dx, dy in local coords; flip mirrors around src local x=0 boundary). */
  blit(src: Grid, dx = 0, dy = 0, flip = false): void {
    for (let j = 0; j < src.h; j++)
      for (let i = 0; i < src.w; i++) {
        const c = src.d[j * src.w + i] ?? 0;
        if (!c) continue;
        const lx = i - src.ox;
        const ly = j - src.oy;
        this.set((flip ? -1 - lx : lx) + dx, ly + dy, c);
      }
  }
  /** Mark empty cells next to drawn cells (4-neighbour; 8 with diag) with colour c. */
  outline(c: number, diag = false): void {
    const { w, h, d } = this;
    const out: number[] = [];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (d[j * w + i]) continue;
        const at = (a: number, b: number) =>
          a >= 0 && b >= 0 && a < w && b < h && (d[b * w + a] ?? 0) !== 0 && d[b * w + a] !== c;
        let hit = at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1);
        if (!hit && diag) hit = at(i - 1, j - 1) || at(i + 1, j - 1) || at(i - 1, j + 1) || at(i + 1, j + 1);
        if (hit) out.push(j * w + i);
      }
    for (const k of out) d[k] = c;
  }
  /** Recolour every drawn pixel through fn. */
  map(fn: (c: number, x: number, y: number) => number): void {
    const { w, h, d } = this;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        const c = d[k] ?? 0;
        if (c) d[k] = fn(c, i - this.ox, j - this.oy);
      }
  }
  clone(): Grid {
    const g = new Grid(this.w, this.h, this.ox, this.oy);
    g.d.set(this.d);
    return g;
  }
}

/* ---------------------------------------------------------------- string sprites */

export type Sprite = { art: readonly string[]; w: number; h: number };
export const sprite = (art: readonly string[]): Sprite => ({
  art,
  w: Math.max(...art.map((r) => r.length)),
  h: art.length,
});

/* ---------------------------------------------------------------- paths */

export type PathPart = { fill: string; d: string };

/** One path per colour: runs of equal colour per row, stacked into rectangles when the next row repeats them. */
export function gridPaths(g: Grid, x0 = 0, y0 = 0): PathPart[] {
  const { w, h, d } = g;
  type R = { x: number; y: number; len: number; h: number; c: number };
  const done: R[] = [];
  let open = new Map<number, R>();
  for (let j = 0; j < h; j++) {
    const next = new Map<number, R>();
    let i = 0;
    while (i < w) {
      const c = d[j * w + i] ?? 0;
      let k = i + 1;
      while (k < w && d[j * w + k] === c) k++;
      if (c) {
        const key = (i * 4096 + (k - i)) * 65536 + c;
        const prev = open.get(key);
        if (prev) {
          prev.h++;
          open.delete(key);
          next.set(key, prev);
        } else next.set(key, { x: i, y: j, len: k - i, h: 1, c });
      }
      i = k;
    }
    for (const r of open.values()) done.push(r);
    open = next;
  }
  for (const r of open.values()) done.push(r);
  const by = new Map<number, string[]>();
  for (const r of done) {
    let arr = by.get(r.c);
    if (!arr) by.set(r.c, (arr = []));
    arr.push(`M${r.x - g.ox + x0} ${r.y - g.oy + y0}h${r.len}v${r.h}h${-r.len}z`);
  }
  return [...by.entries()].map(([c, parts]) => ({ fill: hexOf(c), d: parts.join("") }));
}

/** Paths as SVG elements (crisp edges). */
export const PixelPaths: React.FC<{ parts: readonly PathPart[]; opacity?: number }> = ({
  parts,
  opacity,
}) => (
  <>
    {parts.map((p, i) => (
      <path key={i} d={p.d} fill={p.fill} shapeRendering="crispEdges" opacity={opacity} />
    ))}
  </>
);

/** Small LRU for built sprites. */
export class Lru<V> {
  private m = new Map<string, V>();
  constructor(private max: number) {}
  get(k: string): V | undefined {
    const v = this.m.get(k);
    if (v !== undefined) {
      this.m.delete(k);
      this.m.set(k, v);
    }
    return v;
  }
  set(k: string, v: V): V {
    this.m.set(k, v);
    if (this.m.size > this.max) {
      const first = this.m.keys().next().value;
      if (first !== undefined) this.m.delete(first);
    }
    return v;
  }
}

/* ---------------------------------------------------------------- dithering */

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold 0..1 at a pixel. */
export const bayer = (x: number, y: number): number =>
  ((BAYER4[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)] ?? 0) + 0.5) / 16;

/** Deterministic hash → 0..1 for integer coordinates and a salt. */
export function hash01(x: number, y: number, salt = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(salt | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
