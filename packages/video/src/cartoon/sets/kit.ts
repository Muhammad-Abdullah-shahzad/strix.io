/**
 * Shared maths for the sets: frame geometry, time-of-day palettes, seeded randomness and path helpers.
 * Pure (no React), so every set draws from the same rules (see docs/decisions/phase-2.md §2 "Look").
 */
import { random } from "remotion";
import type { CartoonSet, TimeOfDay } from "@strix/shared";
import { parseColor } from "../../lib/color";

/** Outline colour. Sets outline only the nearest layer (ground + foreground). */
export const INK = "#2B2233";

export type Pt = [number, number];

/* ---------------------------------------------------------------- geometry */

export type Geo = {
  W: number;
  H: number;
  /** Ground line (actors' feet), px from top. */
  gy: number;
  /** Height of an average adult in px. */
  pp: number;
  /** 1% of a person: pp / 100. */
  u: number;
  /** Ink outline width (4 stage units). */
  sw: number;
  /** World bounds (px): every layer is drawn over this box so camera pans/zooms never show an edge. */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cx: number;
  portrait: boolean;
  landscape: boolean;
  /** Scale of the middle layer relative to the actors (things there are further away). */
  m: number;
  /** Top edge of the walkable ground (the ground layer starts here). */
  back: number;
  /** Where the middle layer's buildings stand (just behind the ground's back edge). */
  midBase: number;
  /** Far horizon. */
  horizon: number;
  /** The calm band where actors stand: x in [bandL, bandR]. */
  bandL: number;
  bandR: number;
};

export function makeGeo(width: number, height: number, groundY: number, personPx: number): Geo {
  const W = width;
  const H = height;
  const gy = groundY;
  const pp = Math.max(40, personPx);
  const u = pp / 100;
  const headroom = gy / pp;
  const m = Math.min(0.7, Math.max(0.42, 0.21 * headroom));
  return {
    W,
    H,
    gy,
    pp,
    u,
    sw: Math.max(2, pp / 100),
    x0: -0.34 * W,
    x1: 1.34 * W,
    y0: -0.3 * H,
    y1: 1.3 * H,
    cx: W / 2,
    portrait: W / H < 0.85,
    landscape: W / H > 1.2,
    m,
    back: gy - 0.3 * pp,
    midBase: gy - 0.27 * pp,
    horizon: gy - 0.62 * pp,
    bandL: 0.15 * W,
    bandR: 0.85 * W,
  };
}

/* ---------------------------------------------------------------- colour */

const hex2 = (v: number) => {
  const n = Math.max(0, Math.min(255, Math.round(v)));
  return (n < 16 ? "0" : "") + n.toString(16);
};
const toHex = (c: readonly number[]) => `#${hex2(c[0] ?? 0)}${hex2(c[1] ?? 0)}${hex2(c[2] ?? 0)}`;

const parseCache = new Map<string, [number, number, number]>();
function rgb(c: string): [number, number, number] {
  let v = parseCache.get(c);
  if (!v) {
    v = parseColor(c);
    parseCache.set(c, v);
  }
  return v;
}

/** Mix two colours (t=0 → a), hex out. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  const k = Math.max(0, Math.min(1, t));
  return toHex(ca.map((v, i) => v + ((cb[i] ?? v) - v) * k));
}

type Look = {
  sky: readonly [string, string, string];
  haze: string;
  mul: readonly [number, number, number];
  lift: string;
  liftA: number;
  shadeA: number;
  hiTo: string;
  hiA: number;
  /** Ground plane tint near the camera (keeps night readable). */
  sun: string;
};

const LOOKS: Record<TimeOfDay, Look> = {
  day: {
    sky: ["#3C9BE3", "#86CBF2", "#D4F0FB"],
    haze: "#C5E5F5",
    mul: [1, 1, 1],
    lift: "#FFFFFF",
    liftA: 0,
    shadeA: 0.18,
    hiTo: "#FFFFFF",
    hiA: 0.3,
    sun: "#FFF3B8",
  },
  sunset: {
    sky: ["#3A3D7C", "#C9667A", "#FFBE78"],
    haze: "#EE9E8A",
    mul: [1, 0.8, 0.68],
    lift: "#FF9266",
    liftA: 0.06,
    shadeA: 0.27,
    hiTo: "#FFE0B0",
    hiA: 0.4,
    sun: "#FFB35C",
  },
  night: {
    sky: ["#070B22", "#15214F", "#2E407C"],
    haze: "#26366B",
    mul: [0.36, 0.42, 0.66],
    lift: "#202E62",
    liftA: 0.2,
    shadeA: 0.22,
    hiTo: "#C9D8FF",
    hiA: 0.16,
    sun: "#F4F1DE",
  },
};

export type Pal = {
  time: TimeOfDay;
  night: boolean;
  sunset: boolean;
  sky: readonly [string, string, string];
  haze: string;
  sun: string;
  /** Lit base colour at atmospheric depth d (0 near … 1 lost in the haze). */
  lit: (hex: string, d?: number) => string;
  /** Shadow tone: base mixed toward ink, then lit. */
  shd: (hex: string, d?: number) => string;
  /** Small highlight. */
  hi: (hex: string, d?: number) => string;
  /** Light sources (lamps, flames, screens): not darkened at night. */
  glow: (hex: string, d?: number) => string;
  /** Window glass; k in [0,1) picks lit/unlit at night and reflection at sunset. */
  win: (k: number, d?: number) => string;
};

/**
 * Interiors are lit by lamps after dark: a milder night/sunset tint than outdoors (the view through the
 * windows keeps the outdoor palette).
 */
const INTERIOR: Record<TimeOfDay, Pick<Look, "mul" | "lift" | "liftA" | "haze">> = {
  day: { mul: [1, 1, 1], lift: "#FFFFFF", liftA: 0, haze: LOOKS.day.haze },
  sunset: { mul: [1, 0.88, 0.78], lift: "#FF9A6A", liftA: 0.05, haze: "#F2C2A8" },
  night: { mul: [0.74, 0.72, 0.84], lift: "#2A2F5E", liftA: 0.1, haze: "#4A5280" },
};

export function makePalette(time: TimeOfDay, interior = false): Pal {
  const L: Look = interior ? { ...LOOKS[time], ...INTERIOR[time] } : LOOKS[time];
  const memo = new Map<string, string>();
  const base = (hex: string) => {
    const c = rgb(hex);
    return mixHex(toHex([c[0] * L.mul[0], c[1] * L.mul[1], c[2] * L.mul[2]]), L.lift, L.liftA);
  };
  const lit = (hex: string, d = 0) => {
    const key = `l${hex}${d}`;
    let v = memo.get(key);
    if (!v) {
      v = mixHex(base(hex), L.haze, d);
      memo.set(key, v);
    }
    return v;
  };
  const shd = (hex: string, d = 0) => lit(mixHex(hex, INK, L.shadeA), d);
  const hi = (hex: string, d = 0) => mixHex(lit(hex, d), L.hiTo, L.hiA * (1 - d));
  const glow = (hex: string, d = 0) => mixHex(hex, L.haze, d * 0.45);
  const win = (k: number, d = 0) => {
    if (time === "night")
      return k < 0.55 ? glow(k < 0.2 ? "#FFE3A0" : "#FFCF70", d) : mixHex("#1E2850", L.haze, d);
    if (time === "sunset") return mixHex(k < 0.45 ? "#FFC98E" : k < 0.75 ? "#E8907E" : "#7B7DB0", L.haze, d);
    return mixHex(k < 0.5 ? "#A8DAF4" : "#86C0E6", L.haze, d);
  };
  return {
    time,
    night: time === "night",
    sunset: time === "sunset",
    sky: L.sky,
    haze: L.haze,
    sun: L.sun,
    lit,
    shd,
    hi,
    glow,
    win,
  };
}

/* ---------------------------------------------------------------- randomness */

export type Rng = (key: string | number) => number;

/** Seeded random in [0,1). Same set + seed → same layout details in every scene. */
export const makeRng =
  (set: CartoonSet | string, seed: number): Rng =>
  (key) =>
    random(`set:${set}:${seed}:${key}`);

/** Random in [a, b). */
export const range = (r: Rng, key: string | number, a: number, b: number) => a + r(key) * (b - a);

/* ---------------------------------------------------------------- paths */

/** Round to 0.1 px to keep the DOM small. */
export const n1 = (v: number) => Math.round(v * 10) / 10;

export const ptsStr = (p: readonly Pt[]) => p.map(([x, y]) => `${n1(x)},${n1(y)}`).join(" ");

/** Polygon path ("M…L…Z"). */
export const polyD = (p: readonly Pt[]) =>
  p.length ? `M${p.map(([x, y]) => `${n1(x)},${n1(y)}`).join("L")}Z` : "";

const at = <T>(a: readonly T[], i: number): T => a[Math.max(0, Math.min(a.length - 1, i))] as T;

/** Smooth curve (Catmull-Rom → Bézier) through points, as path commands without the leading M. */
export function smoothThrough(p: readonly Pt[]): string {
  let d = "";
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = at(p, i - 1);
    const p1 = at(p, i);
    const p2 = at(p, i + 1);
    const p3 = at(p, i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${n1(c1[0])},${n1(c1[1])} ${n1(c2[0])},${n1(c2[1])} ${n1(p2[0])},${n1(p2[1])}`;
  }
  return d;
}

/** A ridge (hills, dunes, skyline) through `p`, closed down to `bottom`. */
export function ridgeD(p: readonly Pt[], bottom: number, smooth = true): string {
  if (!p.length) return "";
  const first = at(p, 0);
  const last = at(p, p.length - 1);
  const top = smooth
    ? smoothThrough(p)
    : p
        .slice(1)
        .map(([x, y]) => `L${n1(x)},${n1(y)}`)
        .join("");
  return `M${n1(first[0])},${n1(bottom)}L${n1(first[0])},${n1(first[1])}${top}L${n1(last[0])},${n1(bottom)}Z`;
}

/** Evenly spaced points with seeded height jitter: y = base - amp * r. */
export function ridgePoints(
  r: Rng,
  key: string,
  x0: number,
  x1: number,
  step: number,
  base: number,
  amp: number,
  minFrac = 0.2,
): Pt[] {
  const out: Pt[] = [];
  const n = Math.max(2, Math.ceil((x1 - x0) / step));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n + (i > 0 && i < n ? (r(`${key}x${i}`) - 0.5) * step * 0.4 : 0);
    out.push([x, base - amp * (minFrac + (1 - minFrac) * r(`${key}y${i}`))]);
  }
  return out;
}

/** Height of a smooth ridge at x (linear between points; good enough to seat trees on hills). */
export function ridgeY(p: readonly Pt[], x: number): number {
  for (let i = 0; i < p.length - 1; i++) {
    const a = at(p, i);
    const b = at(p, i + 1);
    if (x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
      const s = t * t * (3 - 2 * t);
      return a[1] + (b[1] - a[1]) * s;
    }
  }
  return at(p, x < at(p, 0)[0] ? 0 : p.length - 1)[1];
}

/** Flat-bottomed cartoon cloud silhouette from a row of bumps. */
export function cloudD(cx: number, bottom: number, w: number, h: number, r: Rng, key: string): string {
  const bumps = 3 + Math.floor(r(`${key}n`) * 3);
  const circles: { x: number; y: number; rad: number }[] = [];
  for (let i = 0; i < bumps; i++) {
    const t = (i + 0.5) / bumps;
    const mid = 1 - Math.abs(t - 0.5) * 2;
    const rad = h * (0.34 + 0.31 * mid) * (0.9 + 0.2 * r(`${key}r${i}`));
    circles.push({ x: cx - w / 2 + w * t, y: bottom - rad * (0.12 + 0.43 * mid), rad });
  }
  const pts: Pt[] = [];
  const steps = 36;
  const left = cx - w / 2 - h * 0.4;
  const right = cx + w / 2 + h * 0.4;
  for (let i = 0; i <= steps; i++) {
    const x = left + ((right - left) * i) / steps;
    let y = bottom;
    for (const c of circles) {
      const dx = x - c.x;
      if (Math.abs(dx) < c.rad) y = Math.min(y, c.y - Math.sqrt(c.rad * c.rad - dx * dx));
    }
    pts.push([x, y]);
  }
  const trimmed = pts.filter(([, y]) => y < bottom - 0.5);
  if (trimmed.length < 2) return "";
  const a = at(trimmed, 0);
  const b = at(trimmed, trimmed.length - 1);
  return `M${n1(a[0])},${n1(bottom)}${trimmed.map(([x, y]) => `L${n1(x)},${n1(y)}`).join("")}L${n1(b[0])},${n1(bottom)}Z`;
}

/** Positive modulo. */
export const mod = (a: number, b: number) => ((a % b) + b) % b;

/** Spread `count` x positions over [a, b] with seeded jitter (fraction of the gap). */
export function spread(r: Rng, key: string, a: number, b: number, count: number, jitter = 0.35): number[] {
  const gap = (b - a) / Math.max(1, count);
  return Array.from(
    { length: count },
    (_, i) => a + gap * (i + 0.5) + (r(`${key}${i}`) - 0.5) * gap * jitter,
  );
}
