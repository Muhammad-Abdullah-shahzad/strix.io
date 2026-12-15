/**
 * Drawing kit for pixel sets. A set is drawn on the same art-pixel grid as the actors: one art pixel is
 * personPx / 32 screen px, column 0 starts at world x = 0 and row 0 starts at the ground line (negative rows
 * are above it). Each parallax layer is its own Grid over a world box wider and taller than the frame.
 */
import { random } from "remotion";
import type { TimeOfDay } from "@strix/shared";
import { LIGHT, MAT, SKY, darken, lighten, mix, tod, type Ramp } from "./palette";
import { Grid, bayer, cid, hash01 } from "./raster";

export type Geo = {
  /** Art pixel size in screen px. */
  P: number;
  /** World box in art pixels (x: columns from world 0; y: rows from the ground line). */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Visible frame in the same units (at zoom 1). */
  fx0: number;
  fx1: number;
  fy0: number;
  fy1: number;
  portrait: boolean;
};

export function makeGeo(width: number, height: number, groundY: number, personPx: number): Geo {
  const P = Math.max(2, personPx / 32);
  const mx = width * 0.3;
  const myT = height * 0.14;
  const myB = height * 0.12;
  return {
    P,
    x0: Math.floor(-mx / P),
    x1: Math.ceil((width + mx) / P),
    y0: Math.floor((-myT - groundY) / P),
    y1: Math.ceil((height + myB - groundY) / P),
    fx0: 0,
    fx1: Math.ceil(width / P),
    fy0: Math.floor(-groundY / P),
    fy1: Math.ceil((height - groundY) / P),
    portrait: height > width * 1.2,
  };
}

export const layerGrid = (g: Geo): Grid => new Grid(g.x1 - g.x0, g.y1 - g.y0, -g.x0, -g.y0);

export type SCtx = {
  geo: Geo;
  time: TimeOfDay;
  night: boolean;
  /** Time-of-day palette swap. */
  k: (hex: string) => number;
  /** Light colours (never darkened). */
  lit: (hex: string) => number;
  /** Ramp through the swap. */
  r: (ramp: Ramp) => Rid;
  /** Deterministic random 0..1 for this set and salt. */
  rnd: (salt: string | number) => number;
  accent: string;
  accent2: string;
};
export type Rid = { d: number; b: number; l: number };

export function makeCtx(geo: Geo, time: TimeOfDay, seedKey: string, accent: string, accent2: string): SCtx {
  const k = (h: string) => cid(tod(h, time));
  return {
    geo,
    time,
    night: time === "night",
    k,
    lit: (h) => cid(h),
    r: (ramp) => ({ d: k(ramp.d), b: k(ramp.b), l: k(ramp.l) }),
    rnd: (salt) => random(`${seedKey}:${salt}`),
    accent,
    accent2,
  };
}

/** A context whose colours fade toward the horizon colour (aerial perspective for far layers). */
export function hazed(c: SCtx, amount: number): SCtx {
  const sky = SKY[c.time][SKY[c.time].length - 1]!;
  const k = (h: string) => c.k(mix(h, sky, amount));
  return { ...c, k, r: (ramp) => ({ d: k(ramp.d), b: k(ramp.b), l: k(ramp.l) }) };
}

/* ---------------------------------------------------------------- sky */

/** Dithered vertical gradient through the time's sky bands, from the top of the world box to `horizon`. */
export function sky(c: SCtx, g: Grid, horizon: number, bands: readonly string[] = SKY[c.time]): void {
  const { x0, x1, y0 } = c.geo;
  const top = Math.max(y0, c.geo.fy0 - 4);
  const n = bands.length;
  for (let y = y0; y <= horizon + 2; y++) {
    const t = Math.max(0, Math.min(0.9999, (y - top) / Math.max(1, horizon - top))) * (n - 1);
    const i = Math.floor(t);
    const f = t - i;
    for (let x = x0; x < x1; x++) {
      const pick = f > 0.55 && (f - 0.55) / 0.45 > bayer(x, y) ? i + 1 : i;
      g.set(x, y, cid(bands[Math.min(n - 1, pick)] ?? bands[0]!));
    }
  }
  for (let y = horizon + 3; y < c.geo.y1; y++) g.hline(x0, x1 - 1, y, cid(bands[n - 1]!));
}

/** Sun (day/sunset) or moon (night) and fixed stars. Stars that twinkle are drawn per frame. */
export function celestial(c: SCtx, g: Grid, horizon: number): void {
  const { fx1, fy0 } = c.geo;
  if (c.time === "day") {
    const x = Math.round(fx1 * 0.78);
    const y = Math.round(fy0 + 12);
    g.ellipse(x - 5, y - 5, 10, 10, cid("#FFF4C8"));
    g.ellipse(x - 4, y - 4, 8, 8, cid("#FFFDF0"));
  } else if (c.time === "sunset") {
    const x = Math.round(fx1 * 0.7);
    const y = horizon - 4;
    for (let j = -9; j <= 9; j++)
      for (let i = -9; i <= 9; i++) {
        if (i * i + j * j > 81) continue;
        if (j > 1 && j % 3 === 0) continue;
        g.set(x + i, y + j, cid(j < -3 ? "#FFE6A0" : j < 2 ? "#FFC878" : "#FF9A5A"));
      }
  } else {
    const x = Math.round(fx1 * 0.76);
    const y = Math.round(fy0 + 13);
    // crescent: the disc minus an offset disc (the cut keeps the sky)
    for (let j = -5; j < 5; j++)
      for (let i = -5; i < 5; i++) {
        const a = (i + 0.5) ** 2 + (j + 0.5) ** 2;
        const b = (i - 2.5) ** 2 + (j + 1.5) ** 2;
        if (a <= 25 && b > 25) g.set(x + i, y + j, cid("#F4F0DC"));
      }
    g.set(x - 3, y - 1, cid("#D8D2BC"));
    g.set(x - 4, y + 2, cid("#D8D2BC"));
    const { x0, x1, y0 } = c.geo;
    for (let y2 = y0; y2 < horizon - 6; y2++)
      for (let x2 = x0; x2 < x1; x2++) {
        const h = hash01(x2, y2, 11);
        if (h > 0.985 && g.get(x2, y2) !== cid("#F4F0DC"))
          g.set(x2, y2, cid(h > 0.996 ? "#FFFFFF" : "#9AA8D8"));
      }
  }
}

/** Twinkling stars (per tick). */
export function twinkle(c: SCtx, g: Grid, horizon: number, tick: number): void {
  if (!c.night) return;
  const { x0, x1, y0 } = c.geo;
  for (let y = y0; y < horizon - 6; y++)
    for (let x = x0; x < x1; x++) {
      const h = hash01(x, y, 11);
      if (h <= 0.993) continue;
      const on = hash01(x, y, 12 + Math.floor((tick + h * 40) / 6)) > 0.45;
      if (!on) continue;
      g.set(x, y, cid("#FFFFFF"));
      if (h > 0.998) {
        g.set(x - 1, y, cid("#9AA8D8"));
        g.set(x + 1, y, cid("#9AA8D8"));
        g.set(x, y - 1, cid("#9AA8D8"));
        g.set(x, y + 1, cid("#9AA8D8"));
      }
    }
}

const CLOUD = [
  "......WWWW..........",
  "....WWWWWWW..WWW....",
  "..WWWWWWWWWWWWWWWW..",
  ".WWWWWWWWWWWWWWWWWW.",
  "SSSSSSSSSSSSSSSSSSSS",
  ".SSSSSSSSSSSSSSSSSS.",
];
const CLOUD2 = ["....WWWW.....", "..WWWWWWWWW..", ".WWWWWWWWWWW.", "SSSSSSSSSSSSS"];

/** Drifting clouds (whole-pixel steps). */
export function clouds(c: SCtx, g: Grid, tick: number, rows: readonly [number, number], count: number): void {
  const { x0, x1 } = c.geo;
  const span = x1 - x0 + 30;
  const W = cid(c.time === "day" ? "#FFFFFF" : c.time === "sunset" ? "#FFC8B0" : "#3A4A78");
  const S = cid(c.time === "day" ? "#D2E4F6" : c.time === "sunset" ? "#C8708A" : "#26325A");
  for (let i = 0; i < count; i++) {
    const speed = 0.12 + c.rnd(`cs${i}`) * 0.12;
    const x = x0 - 25 + (((Math.floor(c.rnd(`cx${i}`) * span + tick * speed) % span) + span) % span);
    const y = Math.round(rows[0] + c.rnd(`cy${i}`) * (rows[1] - rows[0]));
    g.stamp(i % 2 ? CLOUD2 : CLOUD, x, y, { W, S });
  }
}

/* ---------------------------------------------------------------- landforms */

/** Rolling silhouette from `base` up by `amp`, filled down to the bottom of the box, top edge lit. */
export function hills(
  c: SCtx,
  g: Grid,
  base: number,
  amp: number,
  freq: number,
  ramp: Rid,
  salt: string,
  rough = 0,
): void {
  const { x0, x1, y1 } = c.geo;
  const ph = c.rnd(salt) * 100;
  for (let x = x0; x < x1; x++) {
    const v =
      Math.sin(x * freq + ph) * 0.6 +
      Math.sin(x * freq * 2.3 + ph * 1.7) * 0.3 +
      Math.sin(x * freq * 5.1 + ph) * rough;
    const top = Math.round(base - amp * (0.5 + v * 0.5));
    for (let y = top; y < y1; y++)
      g.set(x, y, y === top ? ramp.l : y - top < 2 && hash01(x, y, 5) > 0.5 ? ramp.l : ramp.b);
  }
  // dithered darker lower part
  for (let y = base; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (g.get(x, y) === ramp.b && bayer(x, y) < Math.min(1, (y - base) / 10)) g.set(x, y, ramp.d);
}

/** Jagged mountain range with snow caps. */
export function mountains(
  c: SCtx,
  g: Grid,
  base: number,
  height: number,
  ramp: Rid,
  snow: number | null,
  salt: string,
  step = 26,
): void {
  const { x0, x1, y1 } = c.geo;
  for (let px = x0 - step; px < x1 + step; px += step) {
    const peakX = px + Math.round(c.rnd(`${salt}x${px}`) * step * 0.6);
    const h = Math.round(height * (0.55 + c.rnd(`${salt}h${px}`) * 0.45));
    const top = base - h;
    const half = Math.round(h * 1.1);
    for (let x = peakX - half; x <= peakX + half; x++) {
      const d = Math.abs(x - peakX);
      const jag = Math.round(Math.sin(x * 1.7 + px) * 1.2);
      const yt = top + Math.round((d / half) * h) + (d > 2 ? jag : 0);
      for (let y = yt; y < y1; y++) {
        const cur = g.get(x, y);
        if (cur && cur !== ramp.b && cur !== ramp.d && cur !== ramp.l && cur !== snow) {
          // over something farther: draw
        }
        const lightSide = x < peakX;
        let col = lightSide ? ramp.l : ramp.b;
        if (!lightSide && bayer(x, y) < 0.3) col = ramp.d;
        if (snow !== null && y < top + h * 0.28 + (hash01(x, 0, 3) > 0.5 ? 1 : 0))
          col = lightSide ? snow : cid(mix("#FFFFFF", "#9AAAC8", 0.45));
        g.set(x, y, col);
      }
    }
  }
}

/** A line of round tree tops (distant forest). */
export function treeline(c: SCtx, g: Grid, base: number, size: number, ramp: Rid, salt: string): void {
  const { x0, x1, y1 } = c.geo;
  for (let x = x0 - size; x < x1 + size; x += Math.max(3, Math.round(size * 0.7))) {
    const r = Math.round(size * (0.6 + c.rnd(`${salt}${x}`) * 0.5));
    const cy = base - r + Math.round(c.rnd(`${salt}y${x}`) * 2);
    g.ellipse(x - r, cy - r, r * 2, r * 2, ramp.b);
    g.ellipse(x - r + 1, cy - r, r, r, ramp.l);
  }
  for (let y = base; y < y1; y++) g.hline(x0, x1 - 1, y, ramp.d);
  for (let y = base - size * 2; y < base; y++)
    for (let x = x0; x < x1; x++)
      if (g.get(x, y) === ramp.b && bayer(x, y) < (y - (base - size)) / size) g.set(x, y, ramp.d);
}

/* ---------------------------------------------------------------- plants */

export function pine(c: SCtx, g: Grid, x: number, base: number, h: number, ramp: Rid): void {
  const trunk = c.r(MAT.darkwood);
  g.rect(x - 1, base - 3, 2, 3, trunk.b);
  const tiers = Math.max(2, Math.round(h / 6));
  for (let t = 0; t < tiers; t++) {
    const tb = base - 2 - Math.round((t * (h - 4)) / tiers);
    const w = Math.round((tiers - t) * 2.2) + 1;
    for (let j = 0; j < 6; j++) {
      const hw = Math.round((w * (j + 1)) / 6);
      for (let i = -hw; i < hw; i++)
        g.set(x + i, tb - 6 + j, i < -hw / 3 ? ramp.l : i > hw / 3 ? ramp.d : ramp.b);
    }
  }
  g.set(x, base - h - 1, ramp.l);
}

export function roundTree(c: SCtx, g: Grid, x: number, base: number, size: number, ramp: Rid): void {
  const trunk = c.r(MAT.wood);
  g.rect(x - 1, base - Math.round(size * 0.9), 3, Math.round(size * 0.9), trunk.b);
  g.vline(x + 1, base - Math.round(size * 0.9), base - 1, trunk.d);
  const r = size;
  const cy = base - Math.round(size * 1.6);
  g.ellipse(x - r, cy - r, r * 2, r * 2, ramp.b);
  g.ellipse(x - r - 2, cy - 1, r, r, ramp.b);
  g.ellipse(x + 2, cy - 1, r, r, ramp.b);
  for (let y = cy - r - 2; y < cy + r + 2; y++)
    for (let xx = x - r - 3; xx < x + r + 3; xx++) {
      if (g.get(xx, y) !== ramp.b) continue;
      if (g.get(xx + 1, y + 1) !== ramp.b && g.get(xx + 1, y) !== ramp.b) g.set(xx, y, ramp.d);
      else if (g.get(xx, y - 1) !== ramp.b || (g.get(xx - 1, y) !== ramp.b && y < cy)) g.set(xx, y, ramp.l);
      else if (hash01(xx, y, 9) > 0.86) g.set(xx, y, ramp.d);
    }
}

export function palm(c: SCtx, g: Grid, x: number, base: number, h: number): void {
  const T = c.r({ d: "#7A5432", b: "#A47648", l: "#C49A68" });
  const L = c.r(MAT.green);
  for (let j = 0; j < h; j++) {
    const xx = x + Math.round(Math.sin((j / h) * 1.6) * 3);
    g.rect(xx, base - j, 2, 1, j % 3 === 0 ? T.d : T.b);
  }
  const tx = x + Math.round(Math.sin(1.6) * 3);
  const ty = base - h;
  const fronds: [number, number][] = [
    [-7, 3],
    [7, 3],
    [-5, -2],
    [6, -2],
    [-8, 6],
    [8, 6],
  ];
  for (const [dx, dy] of fronds) {
    g.line(tx, ty, tx + dx, ty + dy, L.b);
    g.line(tx, ty + 1, tx + dx, ty + dy + 1, L.d);
  }
  g.rect(tx - 1, ty, 3, 2, T.d);
}

export function bush(c: SCtx, g: Grid, x: number, base: number, w: number, ramp: Rid): void {
  g.ellipse(x - Math.round(w / 2), base - Math.round(w / 2), w, Math.round(w / 2) + 1, ramp.b);
  for (let i = 0; i < w; i += 2) g.set(x - Math.round(w / 2) + i, base - Math.round(w / 2) + 1, ramp.l);
}

/* ---------------------------------------------------------------- buildings */

/** A lit or dark window (lights on at night, sometimes at sunset). */
export function win(
  c: SCtx,
  g: Grid,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: number,
  on: boolean,
  mullion = true,
): void {
  g.rect(x - 1, y - 1, w + 2, h + 2, frame);
  const lit = on && c.time !== "day";
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let col: number;
      if (lit) col = c.lit(j === 0 ? LIGHT.on : (i + j) % 5 === 0 ? LIGHT.on : LIGHT.glow);
      else if (c.night) col = c.lit("#1A2242");
      else col = i + j < 2 ? c.k("#EAF6FF") : c.k(j < h / 2 ? "#8EC6E6" : "#6AA8D0");
      g.set(x + i, y + j, col);
    }
  if (mullion && w >= 3) g.vline(x + Math.floor(w / 2), y, y + h - 1, frame);
  if (mullion && h >= 4) g.hline(x, x + w - 1, y + Math.floor(h / 2), frame);
}

/** Brick/stone texture inside a rect. */
export function masonry(g: Grid, x: number, y: number, w: number, h: number, r: Rid, bw = 4, bh = 3): void {
  g.rect(x, y, w, h, r.b);
  for (let j = 0; j < h; j++) {
    const yy = y + j;
    if (j % bh === bh - 1) {
      g.hline(x, x + w - 1, yy, r.d);
      continue;
    }
    const off = Math.floor(j / bh) % 2 ? Math.floor(bw / 2) : 0;
    for (let i = 0; i < w; i++) {
      if ((i + off) % bw === 0) g.set(x + i, yy, r.d);
      else if (j % bh === 0 && (i + off) % bw === 1) g.set(x + i, yy, r.l);
    }
  }
}

/** Wall with outline frame on its sides (sets outline only nearer things lightly). */
export function wallBox(g: Grid, x: number, y: number, w: number, h: number, r: Rid): void {
  g.rect(x, y, w, h, r.b);
  g.vline(x, y, y + h - 1, r.l);
  g.vline(x + w - 1, y, y + h - 1, r.d);
}

/** Pitched roof over [x, x+w) whose eaves sit at row `y`. */
export function roof(g: Grid, x: number, y: number, w: number, r: Rid, rise = 0.6, tiles = true): void {
  const h = Math.max(2, Math.round((w / 2) * rise));
  for (let j = 0; j < h; j++) {
    const inset = Math.round(((h - j) / h) * (w / 2)) - 1;
    for (let i = Math.max(0, inset); i < w - Math.max(0, inset); i++) {
      const col = tiles && j % 2 === 1 ? r.d : i < w / 2 ? r.l : r.b;
      g.set(x + i, y - h + j, col);
    }
  }
  g.hline(x - 1, x + w, y, r.d);
}

export function door(g: Grid, x: number, base: number, w: number, h: number, r: Rid): void {
  g.rect(x, base - h, w, h, r.b);
  g.vline(x + w - 1, base - h, base - 1, r.d);
  g.hline(x, x + w - 1, base - h, r.d);
  g.set(x + w - 2, base - Math.round(h / 2), r.l);
}

/** Classical temple front: steps, columns, pediment. */
export function temple(c: SCtx, g: Grid, x: number, base: number, w: number, h: number, stone: Rid): void {
  g.rect(x - 2, base - 2, w + 4, 2, stone.d);
  g.rect(x - 1, base - 4, w + 2, 2, stone.b);
  const colTop = base - h + 6;
  const n = Math.max(3, Math.floor(w / 5));
  g.rect(x, colTop, w, base - 4 - colTop, c.k(darken(MAT.stone.d, 0.25)));
  for (let i = 0; i < n; i++) {
    const cx = x + Math.round((i * (w - 3)) / (n - 1));
    g.rect(cx, colTop, 3, base - 4 - colTop, stone.b);
    g.vline(cx, colTop, base - 5, stone.l);
    g.vline(cx + 2, colTop, base - 5, stone.d);
  }
  g.rect(x - 1, colTop - 2, w + 2, 2, stone.b);
  g.hline(x - 1, x + w, colTop - 1, stone.d);
  roof(g, x - 2, colTop - 2, w + 4, stone, 0.32, false);
  g.hline(x + 2, x + w - 3, colTop - 3, c.k(mix(MAT.stone.l, c.accent, 0.25)));
}

/* ---------------------------------------------------------------- floors */

export type FloorKind =
  | "grass"
  | "dirt"
  | "sand"
  | "cobble"
  | "pavers"
  | "planks"
  | "checker"
  | "tiles"
  | "carpet"
  | "concrete"
  | "lunar"
  | "snowrock"
  | "forest";

/** Fill the floor from row `back` down to the bottom of the box. Row 0 is the actors' ground line. */
export function floor(c: SCtx, g: Grid, kind: FloorKind, back: number): void {
  const { x0, x1, y1 } = c.geo;
  const R = (h: { d: string; b: string; l: string }) => c.r(h);
  for (let y = back; y < y1; y++) {
    const depth = y - back;
    for (let x = x0; x < x1; x++) {
      let col = 0;
      const h = hash01(x, y, 21);
      switch (kind) {
        case "grass": {
          const r = R({ d: "#3E7A32", b: "#5A9A3E", l: "#7EBA52" });
          col = h > 0.93 ? r.l : h < 0.08 ? r.d : r.b;
          if (y === back) col = r.l;
          if (depth > 6 && bayer(x, y) < Math.min(0.8, (depth - 6) / 14)) col = r.d;
          if (h > 0.985 && y > 1) col = c.k(["#F2E26A", "#F08AA8", "#FFFFFF"][Math.floor(h * 1000) % 3]!);
          break;
        }
        case "forest": {
          const r = R({ d: "#24401E", b: "#38602A", l: "#527E36" });
          col = h > 0.9 ? r.l : h < 0.15 ? r.d : r.b;
          if (h > 0.975) col = c.k("#7A4A2A");
          if (depth > 5 && bayer(x, y) < Math.min(0.85, (depth - 5) / 12)) col = r.d;
          break;
        }
        case "dirt": {
          const r = R({ d: "#7A5434", b: "#9A7048", l: "#B88E62" });
          col = h > 0.9 ? r.l : h < 0.1 ? r.d : r.b;
          if (depth > 6 && bayer(x, y) < Math.min(0.8, (depth - 6) / 14)) col = r.d;
          break;
        }
        case "sand": {
          const r = R(MAT.sand);
          const ripple = (x + Math.round(Math.sin(y * 0.7) * 2) + y * 3) % 9 === 0;
          col = ripple ? r.d : h > 0.95 ? r.l : r.b;
          if (y === back) col = r.l;
          if (depth > 8 && bayer(x, y) < Math.min(0.6, (depth - 8) / 16)) col = r.d;
          break;
        }
        case "cobble": {
          const r = R({ d: "#6A6268", b: "#948A8E", l: "#B8AEB0" });
          const row = Math.floor((y - back) / 3);
          const off = row % 2 ? 2 : 0;
          const bx = (x + off) % 4;
          const by = (y - back) % 3;
          col = by === 2 || bx === 3 ? r.d : by === 0 && bx === 0 ? r.l : r.b;
          if (depth > 7 && bayer(x, y) < Math.min(0.6, (depth - 7) / 14)) col = r.d;
          break;
        }
        case "pavers": {
          const r = R({ d: "#B4A07E", b: "#D8C8A2", l: "#EEE2C4" });
          const by = (y - back) % 4;
          const off = Math.floor((y - back) / 4) % 2 ? 4 : 0;
          const bx = (x + off) % 8;
          col = by === 3 || bx === 7 ? r.d : by === 0 ? r.l : r.b;
          if (depth > 8 && bayer(x, y) < Math.min(0.5, (depth - 8) / 16)) col = r.d;
          break;
        }
        case "planks": {
          const r = R(MAT.wood);
          const by = (y - back) % 3;
          const off = (Math.floor((y - back) / 3) * 7) % 16;
          const bx = (x + off) % 16;
          col = by === 2 ? r.d : bx === 15 ? r.d : by === 0 && h > 0.6 ? r.l : r.b;
          if (depth > 8 && bayer(x, y) < Math.min(0.5, (depth - 8) / 16)) col = r.d;
          break;
        }
        case "checker": {
          const a = c.k("#E8E0D4");
          const b = c.k("#7A6A7E");
          const sz = 4;
          const on = (Math.floor(x / sz) + Math.floor((y - back) / sz)) % 2 === 0;
          col = on ? a : b;
          if ((x % sz === 0 && on) || ((y - back) % sz === 0 && on)) col = c.k("#FFFFFF");
          if (depth > 9 && bayer(x, y) < Math.min(0.45, (depth - 9) / 16)) col = c.k("#5A4E60");
          break;
        }
        case "tiles": {
          const r = R({ d: "#9AA6B4", b: "#C8D2DC", l: "#E6EEF4" });
          const sz = 5;
          col = x % sz === 0 || (y - back) % sz === 0 ? r.d : (x + y) % 7 === 0 ? r.l : r.b;
          if (depth > 9 && bayer(x, y) < Math.min(0.5, (depth - 9) / 16)) col = r.d;
          break;
        }
        case "carpet": {
          const r = R({ d: "#4A5A7A", b: "#5E7090", l: "#7A8EAE" });
          col = (x + y) % 4 === 0 ? r.d : h > 0.9 ? r.l : r.b;
          if (depth > 9 && bayer(x, y) < Math.min(0.5, (depth - 9) / 16)) col = r.d;
          break;
        }
        case "concrete": {
          const r = R({ d: "#5E5E66", b: "#7E7E86", l: "#9A9AA2" });
          col = h > 0.92 ? r.l : h < 0.06 ? r.d : r.b;
          if (x % 16 === 0) col = r.d;
          if (depth > 8 && bayer(x, y) < Math.min(0.6, (depth - 8) / 14)) col = r.d;
          break;
        }
        case "lunar": {
          const r = R({ d: "#5A5A66", b: "#86868E", l: "#AAAAB2" });
          col = h > 0.9 ? r.l : h < 0.1 ? r.d : r.b;
          break;
        }
        case "snowrock": {
          const r = R({ d: "#6E7280", b: "#8E92A0", l: "#B4B8C4" });
          col = h > 0.9 ? r.l : h < 0.12 ? r.d : r.b;
          if (y === back || (y === back + 1 && h > 0.5)) col = c.k("#F0F4FA");
          if (depth > 6 && bayer(x, y) < Math.min(0.7, (depth - 6) / 14)) col = r.d;
          break;
        }
      }
      g.set(x, y, col);
    }
  }
}

/** Craters on a lunar floor. */
export function craters(c: SCtx, g: Grid, back: number): void {
  const { x0, x1 } = c.geo;
  for (let x = x0; x < x1; x += 9) {
    const r = c.rnd(`cr${x}`);
    if (r < 0.4) continue;
    const y = back + 2 + Math.floor(r * 18);
    const w = 3 + Math.floor(r * 5);
    g.ellipse(x, y, w, Math.max(2, Math.round(w / 2)), c.k("#5A5A66"));
    g.hline(x + 1, x + w - 2, y, c.k("#3E3E4A"));
  }
}

/* ---------------------------------------------------------------- interiors */

/** Back wall from the top of the box down to `base`, with a skirting board. */
export function backWall(
  c: SCtx,
  g: Grid,
  base: number,
  wall: Rid,
  pattern: "plain" | "stripes" | "bricks" | "panels" | "tiles" | "marble",
): void {
  const { x0, x1, y0 } = c.geo;
  for (let y = y0; y < base; y++)
    for (let x = x0; x < x1; x++) {
      let col: number;
      switch (pattern) {
        case "stripes":
          col = x % 6 < 3 ? wall.b : wall.l;
          break;
        case "panels":
          col = x % 14 === 0 ? wall.d : wall.b;
          break;
        case "tiles":
          col = x % 4 === 0 || y % 4 === 0 ? wall.d : wall.b;
          break;
        case "marble":
          col = hash01(x >> 1, y >> 1, 31) > 0.93 ? wall.l : (x + y * 2) % 23 === 0 ? wall.d : wall.b;
          break;
        default:
          col = wall.b;
      }
      g.set(x, y, col);
    }
  if (pattern === "bricks") masonry(g, x0, y0, x1 - x0, base - y0, wall, 6, 3);
  // shading toward the ceiling (dithered)
  const top = c.geo.fy0;
  for (let y = y0; y < top + 8; y++)
    for (let x = x0; x < x1; x++) if (bayer(x, y) < Math.max(0, (top + 8 - y) / 10)) g.set(x, y, wall.d);
  // skirting board
  g.rect(x0, base - 2, x1 - x0, 2, c.k(darken(MAT.wood.b, 0.2)));
  g.hline(x0, x1 - 1, base - 2, c.k(MAT.wood.l));
}

/** A window in a back wall showing the sky of the time of day. */
export function skyWindow(
  c: SCtx,
  g: Grid,
  x: number,
  y: number,
  w: number,
  h: number,
  frame: Rid,
  arched = false,
): void {
  const bands = SKY[c.time];
  g.rect(x - 2, y - 2, w + 4, h + 4, frame.b);
  g.vline(x + w + 1, y - 2, y + h + 1, frame.d);
  g.hline(x - 2, x + w + 1, y + h + 1, frame.d);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (arched) {
        const r = w / 2;
        const dy = j - r;
        if (dy < 0 && (i + 0.5 - r) ** 2 + dy * dy > r * r) {
          g.set(x + i, y + j, frame.b);
          continue;
        }
      }
      const t = (j / h) * (bands.length - 1);
      const idx = Math.min(bands.length - 1, Math.floor(t + (bayer(x + i, y + j) - 0.5) * 0.8 + 0.5));
      g.set(x + i, y + j, c.lit(bands[idx]!));
    }
  if (c.night) {
    g.set(x + 2, y + 2, c.lit("#FFFFFF"));
    g.set(x + w - 3, y + 4, c.lit("#C8D0F0"));
  }
  g.vline(x + Math.floor(w / 2), y, y + h - 1, frame.b);
  if (!arched) g.hline(x, x + w - 1, y + Math.floor(h / 2), frame.b);
  g.rect(x - 3, y + h + 1, w + 6, 1, frame.l);
}

/* ---------------------------------------------------------------- water */

/** Water body from row `top` down to `bottom` (static colours; shimmer is drawn per tick). */
export function water(c: SCtx, g: Grid, top: number, bottom: number): void {
  const { x0, x1 } = c.geo;
  const r = c.r(MAT.water);
  for (let y = top; y < bottom; y++) {
    const depth = (y - top) / Math.max(1, bottom - top);
    for (let x = x0; x < x1; x++)
      g.set(x, y, depth < 0.15 ? (bayer(x, y) < 0.5 ? r.l : r.b) : bayer(x, y) < depth * 0.9 ? r.d : r.b);
  }
}

/** Moving highlight dashes on water (per tick). */
export function shimmer(c: SCtx, g: Grid, top: number, bottom: number, tick: number): void {
  const { x0, x1 } = c.geo;
  const hi =
    c.time === "night" ? c.lit("#8EA8E0") : c.time === "sunset" ? c.lit("#FFC890") : c.lit("#E6F8FF");
  const k = Math.floor(tick / 3);
  for (let y = top; y < bottom; y += 2)
    for (let x = x0; x < x1; x++) {
      const h = hash01(x >> 2, y, 41 + ((k + (y >> 1)) % 4));
      if (h > 0.9 && (x & 3) < 2) g.set(x, y, hi);
    }
}

/* ---------------------------------------------------------------- small lit things */

export function lamp(c: SCtx, g: Grid, x: number, base: number, h: number): void {
  const M = c.r({ d: "#2A2A34", b: "#3E3E4A", l: "#5A5A68" });
  g.rect(x, base - h, 2, h, M.b);
  g.rect(x - 2, base - h - 3, 6, 3, M.d);
  const on = c.time !== "day";
  g.rect(x - 1, base - h - 2, 4, 2, on ? c.lit(LIGHT.on) : c.k("#E6EEF4"));
  g.rect(x - 1, base - 2, 4, 2, M.d);
}

/** Dithered round glow (drawn into a separate glow layer). */
export function glowDisc(
  g: Grid,
  x: number,
  y: number,
  r: number,
  inner = LIGHT.on,
  outer = LIGHT.glow,
): void {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const d = Math.sqrt(i * i + j * j) / r;
      if (d > 1) continue;
      if (d < 0.5 || 1 - d > bayer(x + i, y + j) * 0.8) g.set(x + i, y + j, cid(d < 0.4 ? inner : outer));
    }
}

export const lightMix = (a: string, b: string, t: number) => mix(a, b, t);
export { lighten, darken };
