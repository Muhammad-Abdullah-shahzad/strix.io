/**
 * Drawing kit of the cinematic stick look: path builders, seeded hashing, gradients and glows, and the
 * offset-silhouette rim light. Clean vector shapes (no outlines), pure functions of their inputs.
 */
import React from "react";
import type { TimeOfDay } from "@strix/shared";
import { mix } from "../../../lib/color";

export type P = [number, number];

/* ---------- hashing ---------- */

/** One mulberry32 step: integer → [0,1). */
export function hash(n: number): number {
  let t = (n | 0) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Seeded random in [0,1) from up to three integers. */
export const rnd = (a: number, b = 0, c = 0): number =>
  hash(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791));

/** A tiny seeded generator for layouts. */
export function rng(seed: number): () => number {
  let i = 0;
  return () => rnd(seed, i++, 911);
}

/* ---------- paths ---------- */

const f1 = (n: number): string => (Math.round(n * 10) / 10).toString();
export const pt = (p: P): string => `${f1(p[0])},${f1(p[1])}`;

/** Smooth path through points (midpoint quadratic smoothing). */
export function smooth(pts: readonly P[], closed = false): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pt(pts[0]!)}l0.1,0`;
  if (n === 2) return `M${pt(pts[0]!)}L${pt(pts[1]!)}`;
  const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    let d = `M${pt(mid(pts[n - 1]!, pts[0]!))}`;
    for (let i = 0; i < n; i++) d += `Q${pt(pts[i]!)} ${pt(mid(pts[i]!, pts[(i + 1) % n]!))}`;
    return `${d}Z`;
  }
  let d = `M${pt(pts[0]!)}L${pt(mid(pts[0]!, pts[1]!))}`;
  for (let i = 1; i < n - 1; i++) d += `Q${pt(pts[i]!)} ${pt(mid(pts[i]!, pts[i + 1]!))}`;
  return `${d}L${pt(pts[n - 1]!)}`;
}

/** Straight polyline/polygon. */
export const poly = (pts: readonly P[], closed = true): string =>
  pts.length ? `M${pts.map(pt).join("L")}${closed ? "Z" : ""}` : "";

/** Rounded polygon: corners cut by quadratic curves of radius r. */
export function rpoly(pts: readonly P[], r: number): string {
  const n = pts.length;
  if (n < 3) return poly(pts);
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n]!;
    const b = pts[i]!;
    const c = pts[(i + 1) % n]!;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    const lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const ra = Math.min(r, la / 2);
    const rc = Math.min(r, lc / 2);
    const p1: P = [b[0] + ((a[0] - b[0]) / la) * ra, b[1] + ((a[1] - b[1]) / la) * ra];
    const p2: P = [b[0] + ((c[0] - b[0]) / lc) * rc, b[1] + ((c[1] - b[1]) / lc) * rc];
    d += `${i === 0 ? "M" : "L"}${pt(p1)}Q${pt(b)} ${pt(p2)}`;
  }
  return `${d}Z`;
}

/** Rounded rectangle path. */
export const rrect = (x: number, y: number, w: number, h: number, r: number): string => {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${f1(x + k)},${f1(y)}H${f1(x + w - k)}Q${f1(x + w)},${f1(y)} ${f1(x + w)},${f1(y + k)}V${f1(y + h - k)}Q${f1(x + w)},${f1(y + h)} ${f1(x + w - k)},${f1(y + h)}H${f1(x + k)}Q${f1(x)},${f1(y + h)} ${f1(x)},${f1(y + h - k)}V${f1(y + k)}Q${f1(x)},${f1(y)} ${f1(x + k)},${f1(y)}Z`;
};

/** Ellipse path (clockwise, like rrect, so combined paths union instead of cutting holes). */
export const ell = (cx: number, cy: number, rx: number, ry = rx): string =>
  `M${f1(cx - rx)},${f1(cy)}A${f1(rx)},${f1(ry)} 0 1 1 ${f1(cx + rx)},${f1(cy)}A${f1(rx)},${f1(ry)} 0 1 1 ${f1(cx - rx)},${f1(cy)}Z`;

/** A two-segment limb path (a → b → c) with a softly rounded joint. */
export function limb(a: P, b: P, c: P): string {
  const k1: P = [b[0] + (a[0] - b[0]) * 0.18, b[1] + (a[1] - b[1]) * 0.18];
  const k2: P = [b[0] + (c[0] - b[0]) * 0.18, b[1] + (c[1] - b[1]) * 0.18];
  return `M${pt(a)}L${pt(k1)}Q${pt(b)} ${pt(k2)}L${pt(c)}`;
}

export const lerpP = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/* ---------- colour ---------- */

export const shade = (c: string, k = 0.25): string => mix(c, "#000000", k);
export const tint = (c: string, k = 0.25): string => mix(c, "#FFFFFF", k);
export { mix };

/* ---------- light ---------- */

/** Key light direction in screen space (unit vector toward the light): upper right, like a low sun. */
export const LIGHT: P = [0.82, -0.57];

/** Rim colour per time of day (golden at dusk, cool at night, soft warm white by day). */
export const RIM: Record<TimeOfDay, string> = { day: "#FFF1D6", sunset: "#FFC46E", night: "#8DB6FF" };

/* ---------- gradients ---------- */

export type Stop = [offset: number, color: string, opacity?: number];

/**
 * Gradient registry for one drawing: `lin`/`rad` return `url(#id)` and collect the <defs>. Ids are made from
 * `prefix`, so give each drawing instance its own (React.useId) or a stable cache key.
 */
export class Grads {
  private defs: React.ReactElement[] = [];
  private cache = new Map<string, string>();
  constructor(private readonly prefix: string) {}
  lin(stops: readonly Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1, user?: boolean): string {
    const key = `l${JSON.stringify(stops)}${x1},${y1},${x2},${y2},${user ? 1 : 0}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const id = `${this.prefix}g${this.cache.size}`;
    this.defs.push(
      <linearGradient
        key={id}
        id={id}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        gradientUnits={user ? "userSpaceOnUse" : undefined}
      >
        {stops.map(([o, c, a], i) => (
          <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
        ))}
      </linearGradient>,
    );
    const ref = `url(#${id})`;
    this.cache.set(key, ref);
    return ref;
  }
  rad(stops: readonly Stop[], cx = 0.5, cy = 0.5, r = 0.5): string {
    const key = `r${JSON.stringify(stops)}${cx},${cy},${r}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const id = `${this.prefix}g${this.cache.size}`;
    this.defs.push(
      <radialGradient key={id} id={id} cx={cx} cy={cy} r={r}>
        {stops.map(([o, c, a], i) => (
          <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
        ))}
      </radialGradient>,
    );
    const ref = `url(#${id})`;
    this.cache.set(key, ref);
    return ref;
  }
  /** Soft glow: colour fading to transparent. */
  glow(color: string, a = 0.6): string {
    return this.rad([
      [0, color, a],
      [0.35, color, a * 0.45],
      [1, color, 0],
    ]);
  }
  /** Side-lit fill: shade on the left, base, lighter toward the light on the right. */
  side(color: string, k = 0.28): string {
    return this.lin(
      [
        [0, shade(color, k)],
        [0.55, color],
        [1, tint(color, k * 0.6)],
      ],
      0,
      0,
      1,
      0,
    );
  }
  /** Top-lit fill: lighter at the top. */
  top(color: string, k = 0.25): string {
    return this.lin([
      [0, tint(color, k * 0.6)],
      [1, shade(color, k)],
    ]);
  }
  /**
   * The collected <defs>. Render it AFTER everything that uses this registry (last child): child components
   * add gradients while they render, and React reads the list when it reaches the <defs> element.
   */
  node(): React.ReactElement {
    return <defs>{this.defs}</defs>;
  }
}

/** A stable, url-safe id prefix from React's useId. */
export const useGrads = (): Grads => {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  return new Grads(`sk${id}`);
};

/* ---------- small React helpers ---------- */

/** A filled path with an offset rim-light copy behind it (the lit edge of a silhouette). */
export const RimFill: React.FC<{ d: string; fill: string; rim: string | null; off: P; o?: number }> = ({
  d,
  fill,
  rim,
  off,
  o = 1,
}) => (
  <>
    {rim ? <path d={d} fill={rim} opacity={o} transform={`translate(${f1(off[0])} ${f1(off[1])})`} /> : null}
    <path d={d} fill={fill} />
  </>
);

/** A round-capped stroke with an offset rim-light copy behind it. */
export const RimStroke: React.FC<{
  d: string;
  w: number;
  color: string;
  rim: string | null;
  off: P;
  o?: number;
}> = ({ d, w, color, rim, off, o = 1 }) => (
  <>
    {rim ? (
      <path
        d={d}
        fill="none"
        stroke={rim}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={o}
        transform={`translate(${f1(off[0])} ${f1(off[1])})`}
      />
    ) : null}
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  </>
);

export const Stroke: React.FC<{ d: string; w: number; c: string; o?: number }> = ({ d, w, c, o }) => (
  <path
    d={d}
    fill="none"
    stroke={c}
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity={o}
  />
);
