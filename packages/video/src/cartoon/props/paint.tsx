/**
 * Shared drawing kit for cartoon props (phase-2 §2 "Look"): ink outline #2B2233 at 4 units, flat base +
 * one shadow tone (base mixed 18% toward ink) on the side away from an upper-left light, one small
 * highlight. Everything is a pure function of its inputs (frame maths only).
 */
import React from "react";
import type { Theme, TimeOfDay } from "@strix/shared";
import { mix } from "../../lib/color";

export const INK = "#2B2233";
/** Outline of every silhouette. */
export const SW = 4;
/** Inner detail lines (planks, seams, page edges). */
export const SW_IN = 3;

/** The one shadow tone: base mixed 18% toward ink. */
export const shade = (c: string, k = 0.18): string => mix(c, INK, k);
/** Deeper tone for inner detail lines drawn in the base colour family. */
export const deep = (c: string): string => mix(c, INK, 0.42);
/** Highlight tone. */
export const hi = (c: string, k = 0.5): string => mix(c, "#FFFFFF", k);

/** Natural palette shared by all props. */
export const PAL = {
  wood: "#B47A48",
  woodDark: "#8C5A34",
  woodLight: "#D9A46B",
  gold: "#F4BC33",
  brass: "#D9A33A",
  steel: "#CAD3DD",
  iron: "#5E6371",
  stone: "#BBB3A6",
  stoneDark: "#9C9385",
  marble: "#EEE8DD",
  parchment: "#F3E1B4",
  cream: "#F8EDD3",
  red: "#D2453B",
  crimson: "#B8323F",
  blue: "#3F7FC4",
  green: "#5BAF4E",
  leaf: "#58A84A",
  glass: "#D9F1F8",
  skyGlass: "#9FD8F2",
  lit: "#FFD86B",
  flameOuter: "#F2582B",
  flameMid: "#FF9F2E",
  flameCore: "#FFE76E",
  sand: "#E9C47C",
  white: "#FFFFFF",
  screen: "#1E2740",
} as const;

/** What every prop drawing receives. `t` is seconds; `glow` is how strongly light sources shine (0.45..1). */
export type ArtCtx = {
  frame: number;
  fps: number;
  seed: number;
  theme: Theme;
  time: TimeOfDay;
  t: number;
  night: boolean;
  glow: number;
};
export type Art = React.FC<ArtCtx>;

export const glowFor = (time: TimeOfDay): number => (time === "night" ? 1 : time === "sunset" ? 0.6 : 0.25);

/** Unique, url()-safe id for clip paths (one prop kind can appear several times in a frame). */
export const useUid = (): string => `p${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;

/** Round for compact path strings. */
export const f = (n: number): number => Math.round(n * 10) / 10;

/* ---------- path builders ---------- */

export const rr = (x: number, y: number, w: number, h: number, r: number): string => {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M ${x + k},${y} H ${x + w - k} A ${k},${k} 0 0 1 ${x + w},${y + k} V ${y + h - k} A ${k},${k} 0 0 1 ${x + w - k},${y + h} H ${x + k} A ${k},${k} 0 0 1 ${x},${y + h - k} V ${y + k} A ${k},${k} 0 0 1 ${x + k},${y} Z`;
};

export const ell = (cx: number, cy: number, rx: number, ry: number): string =>
  `M ${f(cx - rx)},${f(cy)} A ${f(rx)},${f(ry)} 0 1 0 ${f(cx + rx)},${f(cy)} A ${f(rx)},${f(ry)} 0 1 0 ${f(cx - rx)},${f(cy)} Z`;

export const circ = (cx: number, cy: number, r: number): string => ell(cx, cy, r, r);

/** Crescent on the +x side of a circle (rotate it toward the shadow side); `k` = inner ellipse width share. */
export const crescent = (cx: number, cy: number, r: number, k = 0.55): string =>
  `M ${f(cx)},${f(cy - r)} A ${f(r)},${f(r)} 0 0 1 ${f(cx)},${f(cy + r)} A ${f(r * k)},${f(r)} 0 0 0 ${f(cx)},${f(cy - r)} Z`;

/** Smooth curve through points (Catmull-Rom as cubic Béziers). `move` starts a new subpath. */
export function smooth(points: readonly (readonly [number, number])[], move = true): string {
  if (points.length === 0) return "";
  const p = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))] as readonly [number, number];
  const first = p(0);
  let d = move ? `M ${f(first[0])},${f(first[1])}` : `L ${f(first[0])},${f(first[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

/** Four-point sparkle star. */
export const starPath = (x: number, y: number, s: number): string => {
  const k = s * 0.2;
  return `M ${f(x)},${f(y - s)} Q ${f(x + k)},${f(y - k)} ${f(x + s)},${f(y)} Q ${f(x + k)},${f(y + k)} ${f(x)},${f(y + s)} Q ${f(x - k)},${f(y + k)} ${f(x - s)},${f(y)} Q ${f(x - k)},${f(y - k)} ${f(x)},${f(y - s)} Z`;
};

/* ---------- primitives ---------- */

type StrokeProps = {
  d: string;
  color?: string;
  w?: number;
  opacity?: number;
  dash?: string;
  dashOffset?: number;
};

/** Stroke-only line (round caps). */
export const Line: React.FC<StrokeProps> = ({ d, color = INK, w = SW_IN, opacity, dash, dashOffset }) => (
  <path
    d={d}
    fill="none"
    stroke={color}
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity={opacity}
    strokeDasharray={dash}
    strokeDashoffset={dashOffset}
  />
);

/** A thick stroke with an ink outline (poles, legs, stems, ropes). `w` is the coloured width. */
export const Rod: React.FC<{
  d: string;
  color: string;
  w: number;
  outline?: number;
  cap?: "round" | "butt";
}> = ({ d, color, w, outline = SW, cap = "round" }) => (
  <g>
    <path
      d={d}
      fill="none"
      stroke={INK}
      strokeWidth={w + outline * 2}
      strokeLinecap={cap}
      strokeLinejoin="round"
    />
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap={cap} strokeLinejoin="round" />
  </g>
);

/** Filled shape with the ink outline. */
export const Ink: React.FC<{
  d: string;
  fill: string;
  sw?: number;
  opacity?: number;
  transform?: string;
}> = ({ d, fill, sw = SW, opacity, transform }) => (
  <path
    d={d}
    fill={fill}
    stroke={INK}
    strokeWidth={sw}
    strokeLinejoin="round"
    strokeLinecap="round"
    opacity={opacity}
    transform={transform}
  />
);

/**
 * The house shading: fill `d` with its shadow tone, then the base colour shifted toward the light
 * (dx, dy toward the upper left), clipped to the shape, so a band of shadow remains on the lower right.
 * Children are drawn clipped inside the shape (planks, stripes, windows). Then the ink outline.
 * `outline="under"` draws a double-width ink stroke underneath instead (clean outline for unions of
 * overlapping circles, e.g. a tree canopy).
 */
export const Shaded: React.FC<{
  d: string;
  fill: string;
  dx?: number;
  dy?: number;
  shadow?: string;
  sw?: number;
  outline?: "over" | "under" | "none";
  children?: React.ReactNode;
}> = ({ d, fill, dx = 10, dy = 8, shadow, sw = SW, outline = "over", children }) => {
  const id = useUid();
  return (
    <g>
      {outline === "under" ? (
        <path d={d} fill="none" stroke={INK} strokeWidth={sw * 2} strokeLinejoin="round" />
      ) : null}
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={shadow ?? shade(fill)} />
      <g clipPath={`url(#${id})`}>
        <path d={d} fill={fill} transform={dx !== 0 || dy !== 0 ? `translate(${-dx} ${-dy})` : undefined} />
        {children}
      </g>
      {outline === "over" ? (
        <path d={d} fill="none" stroke={INK} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
      ) : null}
    </g>
  );
};

/** Content clipped to a shape (no fill, no outline). */
export const Clip: React.FC<{ d: string; children: React.ReactNode }> = ({ d, children }) => {
  const id = useUid();
  return (
    <g>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <g clipPath={`url(#${id})`}>{children}</g>
    </g>
  );
};

/** Small curved highlight stroke (upper-left of a shape). */
export const Gloss: React.FC<{ d: string; color?: string; w?: number; opacity?: number }> = ({
  d,
  color = "#FFFFFF",
  w = 5,
  opacity = 0.75,
}) => <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" opacity={opacity} />;

/** Stepped (flat) glow: three translucent discs. `strength` 0..~1.4. */
export const Glow: React.FC<{ cx: number; cy: number; r: number; color: string; strength: number }> = ({
  cx,
  cy,
  r,
  color,
  strength,
}) =>
  strength <= 0.01 ? null : (
    <g>
      {[
        [1, 0.1],
        [0.7, 0.13],
        [0.44, 0.18],
      ].map(([k, o], i) => (
        <circle
          key={i}
          cx={f(cx)}
          cy={f(cy)}
          r={f(r * k!)}
          fill={color}
          opacity={f(Math.min(0.9, o! * strength) * 1000) / 1000}
        />
      ))}
    </g>
  );

/** Twinkling sparkle (gold, steel, gems). */
export const Twinkle: React.FC<{
  x: number;
  y: number;
  size: number;
  t: number;
  period?: number;
  phase?: number;
}> = ({ x, y, size, t, period = 2.2, phase = 0 }) => {
  const e = Math.max(0, Math.sin((t / period) * Math.PI * 2 + phase));
  const s = size * e ** 3;
  return s < 0.8 ? null : <path d={starPath(x, y, s)} fill="#FFFFFF" opacity={0.95} />;
};

/* ---------- fire ---------- */

/** One flame tongue cluster: base at (cx, by), `w` wide, `h` tall; flickers with t (seconds). */
export function flamePath(cx: number, by: number, w: number, h: number, t: number, ph: number): string {
  const s = (k: number, sp: number) =>
    Math.sin(t * sp + ph + k) * 0.6 + Math.sin(t * sp * 1.7 + ph * 2 + k * 3) * 0.4;
  const hw = w / 2;
  const tipX = cx + s(0, 7) * w * 0.1;
  const tipY = by - h * (1 + 0.08 * s(1, 11));
  const lX = cx - hw * 0.62 + s(2, 9) * w * 0.05;
  const lY = by - h * (0.6 + 0.07 * s(3, 13));
  const rX = cx + hw * 0.62 + s(4, 8) * w * 0.05;
  const rY = by - h * (0.68 + 0.07 * s(5, 10));
  const pts = [
    `M ${f(cx - hw)},${f(by - h * 0.2)}`,
    `C ${f(cx - hw)},${f(by - h * 0.42)} ${f(lX - w * 0.06)},${f(lY + h * 0.16)} ${f(lX)},${f(lY)}`,
    `C ${f(lX + w * 0.08)},${f(lY + h * 0.14)} ${f(cx - w * 0.16)},${f(by - h * 0.46)} ${f(cx - w * 0.14)},${f(by - h * 0.52)}`,
    `C ${f(cx - w * 0.14)},${f(by - h * 0.76)} ${f(tipX - w * 0.06)},${f(tipY + h * 0.22)} ${f(tipX)},${f(tipY)}`,
    `C ${f(tipX + w * 0.1)},${f(tipY + h * 0.26)} ${f(cx + w * 0.14)},${f(by - h * 0.62)} ${f(cx + w * 0.16)},${f(by - h * 0.52)}`,
    `C ${f(cx + w * 0.22)},${f(by - h * 0.56)} ${f(rX - w * 0.08)},${f(rY + h * 0.12)} ${f(rX)},${f(rY)}`,
    `C ${f(rX + w * 0.06)},${f(rY + h * 0.2)} ${f(cx + hw)},${f(by - h * 0.42)} ${f(cx + hw)},${f(by - h * 0.2)}`,
    `C ${f(cx + hw)},${f(by)} ${f(cx + hw * 0.5)},${f(by + h * 0.05)} ${f(cx)},${f(by + h * 0.05)}`,
    `C ${f(cx - hw * 0.5)},${f(by + h * 0.05)} ${f(cx - hw)},${f(by)} ${f(cx - hw)},${f(by - h * 0.2)} Z`,
  ];
  return pts.join(" ");
}

/** Three-layer cartoon flame with an ink outline. */
export const Flame: React.FC<{
  cx: number;
  by: number;
  w: number;
  h: number;
  t: number;
  seed?: number;
  sw?: number;
}> = ({ cx, by, w, h, t, seed = 0, sw = SW }) => {
  const ph = (seed % 97) * 0.37;
  return (
    <g>
      <path
        d={flamePath(cx, by, w, h, t, ph)}
        fill={PAL.flameOuter}
        stroke={INK}
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      <path d={flamePath(cx, by - h * 0.03, w * 0.66, h * 0.72, t * 1.15, ph + 1.7)} fill={PAL.flameMid} />
      <path d={flamePath(cx, by - h * 0.05, w * 0.36, h * 0.42, t * 1.3, ph + 3.1)} fill={PAL.flameCore} />
    </g>
  );
};

/** Rising embers/sparks. */
export const Embers: React.FC<{
  cx: number;
  by: number;
  spread: number;
  rise: number;
  t: number;
  count?: number;
  size?: number;
  seed?: number;
}> = ({ cx, by, spread, rise, t, count = 4, size = 5, seed = 0 }) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const period = 1.6 + (i % 3) * 0.35;
      const age = ((((t + i * 0.53 + seed * 0.11) / period) % 1) + 1) % 1;
      const x = cx + Math.sin(i * 2.3 + seed) * spread * 0.5 + Math.sin(age * 6 + i) * spread * 0.25;
      const y = by - age * rise;
      const s = size * (1 - age * 0.6);
      return (
        <path key={i} d={starPath(x, y, s)} fill={PAL.flameCore} opacity={Math.min(1, (1 - age) * 1.4)} />
      );
    })}
  </g>
);

/* ---------- smoke / vapour ---------- */

/** Rising puffs (chimney smoke, steam, vapour): each puff is a small three-lobed cloud that grows and fades. */
export const Smoke: React.FC<{
  x: number;
  y: number;
  t: number;
  count?: number;
  rise?: number;
  size?: number;
  drift?: number;
  period?: number;
  color?: string;
}> = ({ x, y, t, count = 4, rise = 160, size = 22, drift = 30, period = 4, color = "#F1EFF5" }) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const age = (((t / period + i / count) % 1) + 1) % 1;
      const px = x + drift * age + Math.sin(age * Math.PI * 2 + i * 1.3) * size * 0.25;
      const py = y - rise * age;
      const r = size * (0.5 + 0.7 * age);
      const op = Math.max(0, Math.min(1, (1 - age) * 1.6, age * 7));
      const d = `${circ(px, py, r)} ${circ(px - r * 0.62, py + r * 0.3, r * 0.68)} ${circ(px + r * 0.6, py + r * 0.26, r * 0.74)}`;
      return (
        <g key={i} opacity={f(op)}>
          <path d={d} fill="none" stroke={INK} strokeWidth={SW_IN * 2} strokeOpacity={0.5} />
          <path d={d} fill={color} />
          <path d={circ(px + r * 0.5, py + r * 0.45, r * 0.5)} fill={shade(color, 0.1)} />
          <circle cx={f(px - r * 0.3)} cy={f(py - r * 0.35)} r={f(r * 0.28)} fill="#FFFFFF" />
        </g>
      );
    })}
  </g>
);

/* ---------- waving cloth (flags, pennants, banners) ---------- */

/**
 * A flag attached along a vertical pole edge at x0 (from yTop to yBot), `len` long, waving to +x.
 * Returns the outline path and shading strips for the troughs.
 */
export function waveCloth(
  x0: number,
  yTop: number,
  yBot: number,
  len: number,
  t: number,
  opts: { amp?: number; waves?: number; speed?: number; taper?: number; phase?: number } = {},
) {
  const { amp = len * 0.09, waves = 1.25, speed = 2.6, taper = 0, phase = 0 } = opts;
  const N = 14;
  const h = yBot - yTop;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  const slope: number[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const ph = s * waves * Math.PI * 2 - t * speed + phase;
    const dy = amp * s * Math.sin(ph);
    const x = x0 + len * s - amp * 0.25 * s * (1 - Math.cos(ph));
    const shrink = (taper * h * s) / 2;
    top.push([x, yTop + dy + shrink]);
    bot.push([x, yBot + dy - shrink]);
    slope.push(Math.cos(ph));
  }
  const d = `${smooth(top)} ${smooth([...bot].reverse(), false)} Z`;
  const strips: string[] = [];
  for (let i = 0; i < N; i++) {
    if ((slope[i]! + slope[i + 1]!) / 2 < -0.15) {
      const a = top[i]!;
      const b = top[i + 1]!;
      const c = bot[i + 1]!;
      const e = bot[i]!;
      strips.push(
        `M ${f(a[0])},${f(a[1])} L ${f(b[0] + 0.6)},${f(b[1])} L ${f(c[0] + 0.6)},${f(c[1])} L ${f(e[0])},${f(e[1])} Z`,
      );
    }
  }
  /** Point on the cloth at (s along, v down 0..1). */
  const at = (s: number, v: number): [number, number] => {
    const i = Math.max(0, Math.min(N, Math.round(s * N)));
    const a = top[i]!;
    const b = bot[i]!;
    return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
  };
  return { d, strips, at, top, bot };
}

/** A waving flag/pennant drawn with fold shading. */
export const Cloth: React.FC<{
  x0: number;
  yTop: number;
  yBot: number;
  len: number;
  t: number;
  color: string;
  band?: string;
  amp?: number;
  speed?: number;
  taper?: number;
  phase?: number;
}> = ({ x0, yTop, yBot, len, t, color, band, amp, speed, taper, phase }) => {
  const c = waveCloth(x0, yTop, yBot, len, t, { amp, speed, taper, phase });
  const b = band
    ? waveCloth(x0, yTop + (yBot - yTop) * 0.36, yBot - (yBot - yTop) * 0.36, len, t, {
        amp,
        speed,
        phase,
        taper: 0,
      })
    : null;
  return (
    <g>
      <Clip d={c.d}>
        <path d={c.d} fill={color} />
        {b ? <path d={b.d} fill={band} /> : null}
        {c.strips.map((s, i) => (
          <path key={i} d={s} fill={INK} opacity={0.18} />
        ))}
      </Clip>
      <path d={c.d} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    </g>
  );
};
