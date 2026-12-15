/**
 * Scenery kit for the stick-story sets: moods per time of day (dusk is the signature look), the world box,
 * and shared pieces (sky, ridges, tree lines, skylines with lit windows, bokeh, grounds, room parts).
 * Everything is in frame px. Static pieces are plain React nodes built once per set/time/size/seed.
 */
import React from "react";
import type { CartoonSet, TimeOfDay } from "@strix/shared";
import { ell, type Grads, mix, type P, poly, rng, rrect, shade, smooth, type Stop, tint } from "./draw";

export type Geo = {
  W: number;
  H: number;
  /** Feet line and adult size in px. */
  gy: number;
  pp: number;
  /** World box (bigger than the frame so camera pans and zooms never show an edge). */
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Back edge of the walkable ground (outdoors) or the wall/floor seam (interiors). */
  hz: number;
};

export function makeGeo(W: number, H: number, gy: number, pp: number, inside: boolean): Geo {
  return {
    W,
    H,
    gy,
    pp,
    x0: -0.45 * W,
    x1: 1.45 * W,
    y0: -0.45 * H,
    y1: 1.45 * H,
    hz: gy - (inside ? 0.3 : 0.24) * pp,
  };
}

export type Mood = {
  time: TimeOfDay;
  /** Sky stops from the top of the frame (0) to the horizon (1). */
  sky: Stop[];
  orb: { moon: boolean; x: number; y: number; r: number; c: string; glow: string };
  haze: string;
  far: string;
  mid: string;
  near: string;
  grass: [string, string];
  dirt: string;
  sand: [string, string];
  stone: [string, string];
  water: [string, string];
  win: string;
  winOff: string;
  litFrac: number;
  rim: string;
  cloud: [string, string];
  stars: number;
  bokeh: string[];
  lampsOn: boolean;
  vignette: number;
};

export const MOODS: Record<TimeOfDay, Mood> = {
  sunset: {
    time: "sunset",
    sky: [
      [0, "#2B2A66"],
      [0.34, "#6A3F8C"],
      [0.62, "#D2607A"],
      [0.84, "#FF9A4E"],
      [1, "#FFCB7A"],
    ],
    orb: { moon: false, x: 0.78, y: 0.0, r: 0.24, c: "#FFE7AE", glow: "#FFB25A" },
    haze: "#F09A78",
    far: "#94598C",
    mid: "#5A3570",
    near: "#2B1B44",
    grass: ["#3A5E40", "#1C3027"],
    dirt: "#7A5054",
    sand: ["#E3A26A", "#A8644A"],
    stone: ["#A27E7A", "#6E5060"],
    water: ["#E8916E", "#4F3570"],
    win: "#FFC46B",
    winOff: "#3E2A50",
    litFrac: 0.45,
    rim: "#FFC46E",
    cloud: ["#A3577E", "#FFB172"],
    stars: 0.12,
    bokeh: ["#FFC46B", "#FF8A5A", "#FFE3A3"],
    lampsOn: true,
    vignette: 0.42,
  },
  night: {
    time: "night",
    sky: [
      [0, "#05081C"],
      [0.5, "#0F1A44"],
      [1, "#26396F"],
    ],
    orb: { moon: true, x: 0.24, y: 0.14, r: 0.13, c: "#F3F0DC", glow: "#9DB8FF" },
    haze: "#2E447E",
    far: "#25335F",
    mid: "#19234A",
    near: "#0C1230",
    grass: ["#1C3B3A", "#0C1A20"],
    dirt: "#2F3050",
    sand: ["#4C4E76", "#2C2C50"],
    stone: ["#444C72", "#283050"],
    water: ["#2C4280", "#0C1636"],
    win: "#FFC46B",
    winOff: "#1A2040",
    litFrac: 0.62,
    rim: "#8DB6FF",
    cloud: ["#1C2858", "#4A5E9A"],
    stars: 1,
    bokeh: ["#FFC46B", "#FFE3A3", "#7CC8FF"],
    lampsOn: true,
    vignette: 0.5,
  },
  day: {
    time: "day",
    sky: [
      [0, "#3F82C8"],
      [0.55, "#86BBE4"],
      [1, "#D9ECF4"],
    ],
    orb: { moon: false, x: 0.82, y: 0.1, r: 0.15, c: "#FFFBEA", glow: "#FFFFFF" },
    haze: "#D3E6F0",
    far: "#A1BAD0",
    mid: "#6E90AC",
    near: "#3D5F52",
    grass: ["#78AA5E", "#4E8042"],
    dirt: "#B89870",
    sand: ["#EBCB92", "#CFA36C"],
    stone: ["#BDB3A6", "#948A80"],
    water: ["#62AAD8", "#2F6FA8"],
    win: "#FFE3A3",
    winOff: "#8FB2CC",
    litFrac: 0.04,
    rim: "#FFF1D6",
    cloud: ["#E8EFF6", "#FFFFFF"],
    stars: 0,
    bokeh: [],
    lampsOn: false,
    vignette: 0.28,
  },
};

/** Per-build context. */
export type SC = {
  set: CartoonSet;
  geo: Geo;
  m: Mood;
  g: Grads;
  /** Seeded random stream for layout. */
  r: () => number;
  seed: number;
  accent: string;
  accent2: string;
};

/** What a set builder returns: static layers plus optional per-frame extras. */
export type Built = {
  sky?: React.ReactNode;
  far?: React.ReactNode;
  mid?: React.ReactNode;
  ground: React.ReactNode;
  fore?: React.ReactNode;
  /** Parallax depths (defaults: far 0.3, mid 0.6). */
  depth?: { far?: number; mid?: number };
  /** Ambient motion per layer, from seconds. */
  anim?: (t: number) => Partial<Record<"sky" | "far" | "mid" | "ground" | "fore", React.ReactNode>>;
};
export type Builder = (c: SC) => Built;

/** Mix a colour toward the mood haze (aerial perspective): k = 0 none .. 1 all haze. */
export const hazed = (c: SC, col: string, k: number) => mix(col, c.m.haze, k);

/* ---------- sky ---------- */

/** Sky gradient down to `horizon` (px), sun or moon with glow, stars and soft clouds. */
export function skyNodes(c: SC, o: { horizon: number; clouds?: number; orb?: boolean }): React.ReactNode {
  const { geo, m, g } = c;
  const grad = g.lin(m.sky, 0, 0, 0, o.horizon, true);
  const out: React.ReactNode[] = [
    <rect key="sky" x={geo.x0} y={geo.y0} width={geo.x1 - geo.x0} height={geo.y1 - geo.y0} fill={grad} />,
  ];
  const below = m.sky[m.sky.length - 1]![1];
  out.push(
    <rect
      key="low"
      x={geo.x0}
      y={o.horizon}
      width={geo.x1 - geo.x0}
      height={geo.y1 - o.horizon}
      fill={below}
    />,
  );
  if (m.stars > 0) {
    const r = rng(c.seed * 7 + 3);
    const n = Math.round(160 * m.stars);
    let d = "";
    for (let i = 0; i < n; i++) {
      const x = geo.x0 + r() * (geo.x1 - geo.x0);
      const y = geo.y0 + r() * (o.horizon * 0.8 - geo.y0);
      const s = 0.8 + r() * 1.8;
      d += ell(x, y, s);
    }
    out.push(<path key="stars" d={d} fill="#FFFFFF" opacity={0.75 * m.stars + 0.15} />);
  }
  if (o.orb !== false) {
    const ox = geo.W * m.orb.x;
    const oy =
      m.orb.moon || m.time === "day"
        ? geo.H * m.orb.y + m.orb.r * geo.pp
        : o.horizon - m.orb.r * geo.pp * 0.35;
    const R = m.orb.r * geo.pp;
    out.push(
      <circle
        key="glow"
        cx={ox}
        cy={oy}
        r={R * (m.orb.moon ? 4 : 6)}
        fill={g.glow(m.orb.glow, m.orb.moon ? 0.35 : 0.55)}
      />,
    );
    out.push(<circle key="orb" cx={ox} cy={oy} r={R} fill={m.orb.c} />);
    if (m.orb.moon)
      out.push(
        <path
          key="craters"
          d={
            ell(ox - R * 0.3, oy - R * 0.2, R * 0.18) +
            ell(ox + R * 0.25, oy + R * 0.3, R * 0.12) +
            ell(ox + R * 0.35, oy - R * 0.35, R * 0.08)
          }
          fill={shade(m.orb.c, 0.1)}
        />,
      );
  }
  const nc = o.clouds ?? 5;
  const r = rng(c.seed * 13 + 5);
  for (let i = 0; i < nc; i++) {
    const x = geo.x0 + ((i + r() * 0.6) / nc) * (geo.x1 - geo.x0);
    const y = o.horizon * (0.18 + r() * 0.45);
    out.push(<React.Fragment key={`c${i}`}>{cloud(c, x, y, geo.pp * (0.5 + r() * 0.6), r)}</React.Fragment>);
  }
  return out;
}

/** A flat cloud: overlapping ellipses with a lit lower edge (sunset) or soft shading. */
export function cloud(c: SC, x: number, y: number, w: number, r: () => number): React.ReactNode {
  const [body, lit] = c.m.cloud;
  const parts: [number, number, number][] = [];
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++)
    parts.push([
      x + (i / (n - 1) - 0.5) * w,
      y - Math.sin((i / (n - 1)) * Math.PI) * w * 0.16 * (0.6 + r() * 0.6),
      w * (0.16 + r() * 0.1),
    ]);
  const d =
    parts.map(([px, py, pr]) => ell(px, py, pr * 1.3, pr * 0.8)).join("") +
    rrect(x - w * 0.62, y - w * 0.06, w * 1.24, w * 0.14, w * 0.07);
  const op = c.m.time === "day" ? 0.9 : 0.75;
  return (
    <g opacity={op}>
      <path d={d} fill={lit} transform={`translate(0 ${w * 0.03})`} />
      <path d={d} fill={body} />
    </g>
  );
}

/* ---------- land shapes ---------- */

/** A smooth ridge across the world from `base` (px) with bumps up to `amp`, filled down to the world bottom. */
export function ridge(
  c: SC,
  seed: number,
  base: number,
  amp: number,
  step: number,
  fill: string,
  o: { sharp?: boolean; rim?: string } = {},
): React.ReactNode {
  const { geo } = c;
  const r = rng(seed);
  const pts: P[] = [];
  for (let x = geo.x0 - step; x <= geo.x1 + step; x += step * (0.7 + r() * 0.6))
    pts.push([x, base - amp * (0.25 + r() * 0.75)]);
  const top = o.sharp ? poly(pts, false) : smooth(pts);
  const d = `${top}L${geo.x1 + step},${geo.y1}L${geo.x0 - step},${geo.y1}Z`;
  return (
    <g>
      {o.rim ? (
        <path
          d={d}
          fill={o.rim}
          transform={`translate(${geo.pp * 0.012} ${-geo.pp * 0.01})`}
          opacity={0.75}
        />
      ) : null}
      <path d={d} fill={fill} />
    </g>
  );
}

/** A row of round-canopy tree silhouettes standing on `base`, sizes in px, with an optional rim light. */
export function treeLine(
  c: SC,
  seed: number,
  base: number,
  size: number,
  fill: string,
  o: { gap?: number; rim?: string; pine?: boolean; trunk?: string } = {},
): React.ReactNode {
  const { geo } = c;
  const r = rng(seed);
  const gap = o.gap ?? 1;
  let body = "";
  let trunks = "";
  for (let x = geo.x0 + r() * size; x < geo.x1 + size; x += size * gap * (0.55 + r() * 0.7)) {
    const s = size * (0.7 + r() * 0.5);
    const h = s * (1.1 + r() * 0.5);
    if (o.pine) {
      body += poly([
        [x - s * 0.36, base - h * 0.12],
        [x, base - h * 1.15],
        [x + s * 0.36, base - h * 0.12],
      ]);
      trunks += rrect(x - s * 0.04, base - h * 0.16, s * 0.08, h * 0.17, 1);
    } else {
      trunks += rrect(x - s * 0.05, base - h * 0.5, s * 0.1, h * 0.52, 2);
      const cy = base - h * 0.72;
      body +=
        ell(x, cy, s * 0.42, s * 0.4) +
        ell(x - s * 0.24, cy + s * 0.12, s * 0.28) +
        ell(x + s * 0.26, cy + s * 0.1, s * 0.3);
    }
  }
  return (
    <g>
      {o.rim ? (
        <path d={body} fill={o.rim} transform={`translate(${size * 0.035} ${-size * 0.03})`} opacity={0.8} />
      ) : null}
      <path d={trunks} fill={o.trunk ?? fill} />
      <path d={body} fill={fill} />
    </g>
  );
}

/** A continuous row of buildings standing on `base` with window grids (lit warm by mood), no gaps. */
export function skyline(
  c: SC,
  seed: number,
  base: number,
  o: {
    hMin: number;
    hMax: number;
    wMin: number;
    wMax: number;
    fill: string;
    win?: number;
    lit?: number;
    roofs?: boolean;
    shade?: number;
    gaps?: number;
  },
): React.ReactNode {
  const { geo, m } = c;
  const r = rng(seed);
  let bodies = "";
  let sides = "";
  let lit = "";
  let off = "";
  const ws = o.win ?? 0;
  for (let x = geo.x0 - o.wMax; x < geo.x1 + o.wMax;) {
    const w = o.wMin + r() * (o.wMax - o.wMin);
    const h = o.hMin + r() * (o.hMax - o.hMin);
    const top = base - h;
    bodies += rrect(x, top, w + 1, h + geo.pp, 1);
    if (o.roofs && r() < 0.35)
      bodies += poly([
        [x + w * 0.1, top],
        [x + w * 0.5, top - w * 0.25],
        [x + w * 0.9, top],
      ]);
    if (o.roofs && r() < 0.25) bodies += rrect(x + w * 0.62, top - h * 0.08, w * 0.12, h * 0.09, 1);
    sides += rrect(x + w * 0.78, top, w * 0.22, h + geo.pp, 0);
    if (ws > 0) {
      const cols = Math.max(1, Math.floor((w * 0.78) / (ws * 2)));
      const rows = Math.floor((h - ws) / (ws * 2.2));
      const frac = o.lit ?? m.litFrac;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const wx = x + ws * 0.7 + i * ws * 2;
          const wy = top + ws * 1.1 + j * ws * 2.2;
          const d = rrect(wx, wy, ws, ws * 1.3, ws * 0.15);
          if (r() < frac) lit += d;
          else off += d;
        }
    }
    x += w + (o.gaps && r() < o.gaps ? o.wMin * (0.4 + r() * 0.8) : 0);
  }
  return (
    <g>
      <path d={bodies} fill={o.fill} />
      <path d={sides} fill={shade(o.fill, o.shade ?? 0.18)} />
      {off ? <path d={off} fill={mix(o.fill, m.winOff, 0.6)} /> : null}
      {lit ? <path d={lit} fill={m.win} /> : null}
    </g>
  );
}

/** Soft out-of-focus city lights: semi-transparent discs (no blur filter). */
export function bokeh(
  c: SC,
  seed: number,
  y: number,
  spread: number,
  n: number,
  size: number,
): React.ReactNode {
  if (!c.m.bokeh.length) return null;
  const { geo, m } = c;
  const r = rng(seed);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x = geo.x0 + r() * (geo.x1 - geo.x0);
    const yy = y + (r() - 0.5) * spread;
    const s = size * (0.5 + r());
    const col = m.bokeh[Math.floor(r() * m.bokeh.length)]!;
    out.push(<circle key={i} cx={x} cy={yy} r={s} fill={col} opacity={0.18 + r() * 0.2} />);
    out.push(<circle key={`i${i}`} cx={x} cy={yy} r={s * 0.7} fill={col} opacity={0.12} />);
  }
  return <g>{out}</g>;
}

/* ---------- grounds ---------- */

/** The walkable ground from `top` to the world bottom: a gradient, a lit back edge and optional texture. */
export function groundBand(
  c: SC,
  top: number,
  cols: [string, string],
  o: {
    edge?: string;
    tex?: "grass" | "cobble" | "planks" | "tiles" | "sand" | "rocks" | "none";
    path?: string;
  } = {},
): React.ReactNode {
  const { geo, g } = c;
  const out: React.ReactNode[] = [];
  out.push(
    <rect
      key="g"
      x={geo.x0}
      y={top}
      width={geo.x1 - geo.x0}
      height={geo.y1 - top}
      fill={g.lin(
        [
          [0, cols[0]],
          [1, cols[1]],
        ],
        0,
        top,
        0,
        geo.gy + geo.pp * 0.6,
        true,
      )}
    />,
  );
  if (o.edge)
    out.push(
      <rect
        key="e"
        x={geo.x0}
        y={top}
        width={geo.x1 - geo.x0}
        height={geo.pp * 0.012}
        fill={o.edge}
        opacity={0.6}
      />,
    );
  const r = rng(c.seed * 31 + 7);
  const pp = geo.pp;
  const tex = o.tex ?? "none";
  if (o.path) {
    const cx = geo.W * (0.35 + r() * 0.3);
    out.push(
      <path
        key="path"
        d={`M${cx - pp * 0.2},${top}L${cx + pp * 0.2},${top}L${cx + pp * 1.6},${geo.y1}L${cx - pp * 1.6},${geo.y1}Z`}
        fill={o.path}
        opacity={0.7}
      />,
    );
  }
  if (tex === "grass") {
    let d = "";
    for (let i = 0; i < 140; i++) {
      const x = geo.x0 + r() * (geo.x1 - geo.x0);
      const y = top + r() ** 0.7 * (geo.y1 - top) * 0.5;
      const s = pp * (0.025 + ((y - top) / pp) * 0.03);
      d += `M${x - s},${y}L${x - s * 0.3},${y - s * 2}L${x},${y}L${x + s * 0.4},${y - s * 2.4}L${x + s},${y}Z`;
    }
    out.push(<path key="t" d={d} fill={shade(cols[0], 0.22)} opacity={0.8} />);
  } else if (tex === "cobble" || tex === "tiles") {
    let d = "";
    let y = top + pp * 0.03;
    let row = 0;
    while (y < geo.y1) {
      const h = pp * (0.035 + ((y - top) / pp) * 0.045);
      const w = h * (tex === "tiles" ? 2.6 : 1.8);
      for (let x = geo.x0 + (row % 2 ? w / 2 : 0); x < geo.x1; x += w)
        d += rrect(x + w * 0.06, y, w * 0.88, h * 0.8, h * (tex === "tiles" ? 0.08 : 0.35));
      y += h;
      row++;
    }
    out.push(<path key="t" d={d} fill={tint(cols[0], 0.08)} opacity={0.3} />);
  } else if (tex === "planks") {
    let d = "";
    let y = top + pp * 0.04;
    while (y < geo.y1) {
      const h = pp * (0.04 + ((y - top) / pp) * 0.05);
      d += `M${geo.x0},${y}H${geo.x1}`;
      y += h;
    }
    out.push(
      <path
        key="t"
        d={d}
        stroke={shade(cols[0], 0.3)}
        strokeWidth={Math.max(1.5, pp * 0.005)}
        fill="none"
        opacity={0.7}
      />,
    );
  } else if (tex === "sand") {
    let d = "";
    for (let i = 0; i < 26; i++) {
      const x = geo.x0 + r() * (geo.x1 - geo.x0);
      const y = top + r() * (geo.y1 - top) * 0.5;
      const w = pp * (0.3 + r() * 0.5);
      d += `M${x - w},${y}Q${x},${y - pp * 0.03} ${x + w},${y}`;
    }
    out.push(
      <path
        key="t"
        d={d}
        stroke={shade(cols[0], 0.15)}
        strokeWidth={pp * 0.008}
        fill="none"
        strokeLinecap="round"
        opacity={0.7}
      />,
    );
  } else if (tex === "rocks") {
    let d = "";
    for (let i = 0; i < 30; i++) {
      const x = geo.x0 + r() * (geo.x1 - geo.x0);
      const y = top + r() ** 0.8 * (geo.y1 - top) * 0.45;
      const s = pp * Math.min(0.045, 0.015 + ((y - top) / pp) * 0.025) * (0.6 + r());
      d += ell(x, y, s * 1.5, s * 0.6);
    }
    out.push(<path key="t" d={d} fill={shade(cols[0], 0.22)} opacity={0.6} />);
  }
  return <g>{out}</g>;
}

/* ---------- interiors ---------- */

export const WALLS: Partial<
  Record<
    CartoonSet,
    { wall: string; trim: string; floor: [string, string]; tex: "planks" | "tiles" | "none" }
  >
> = {
  home: { wall: "#4A2E26", trim: "#2E1C18", floor: ["#6A4430", "#3A2418"], tex: "planks" },
  office: { wall: "#2F3650", trim: "#1E2336", floor: ["#3E4660", "#262C40"], tex: "tiles" },
  classroom: { wall: "#2E4A44", trim: "#1C2E2A", floor: ["#7A5434", "#4A3020"], tex: "planks" },
  lab: { wall: "#1F2B4C", trim: "#141C34", floor: ["#3A4A68", "#1E2840"], tex: "tiles" },
  factory: { wall: "#3A3436", trim: "#242022", floor: ["#4E4A4C", "#2A2628"], tex: "none" },
  palace: { wall: "#4C1E30", trim: "#2E1220", floor: ["#C9B79A", "#7A6650"], tex: "tiles" },
};

/** Interior wall colour for the mood: lighter by day, warm at dusk, deep at night. */
export function wallTone(c: SC, col: string): string {
  if (c.m.time === "day") return mix(col, "#C8D4E0", 0.18);
  if (c.m.time === "night") return mix(col, "#0A1030", 0.28);
  return mix(col, "#FF9A5A", 0.06);
}

/** A window opening that shows the outside mood (sky, skyline with lit windows, sun or moon). */
export function windowView(
  c: SC,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { frame: string; arch?: boolean; city?: boolean; key: string },
): React.ReactNode {
  const { m, g } = c;
  const id = o.key;
  const shape = o.arch
    ? `M${x},${y + h}V${y + w / 2}A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2}V${y + h}Z`
    : rrect(x, y, w, h, w * 0.02);
  const sky = g.lin(m.sky, 0, y, 0, y + h * 1.1, true);
  const r = rng(c.seed + w + Math.round(x));
  let city = "";
  let lit = "";
  if (o.city !== false) {
    for (let bx = x - w * 0.1; bx < x + w * 1.1;) {
      const bw = w * (0.12 + r() * 0.16);
      const bh = h * (0.18 + r() * 0.45);
      city += rrect(bx, y + h - bh, bw + 1, bh, 0);
      const s = w * 0.022;
      for (let wy = y + h - bh + s * 2; wy < y + h - s * 2; wy += s * 2.6)
        for (let wx = bx + s * 1.5; wx < bx + bw - s * 1.5; wx += s * 2.4)
          if (r() < m.litFrac + 0.05) lit += rrect(wx, wy, s, s * 1.3, 0);
      bx += bw;
    }
  }
  const orbX = x + w * 0.7;
  const orbY = y + h * (m.orb.moon ? 0.25 : m.time === "day" ? 0.2 : 0.62);
  const lightCol = m.time === "night" ? "#7CA0FF" : m.time === "day" ? "#FFFFFF" : "#FFB25A";
  return (
    <g key={id}>
      <circle
        cx={x + w / 2}
        cy={y + h / 2}
        r={Math.max(w, h) * 0.9}
        fill={g.glow(lightCol, m.time === "night" ? 0.12 : 0.22)}
      />
      <path d={shape} fill={o.frame} transform={`translate(${-w * 0.05} ${-w * 0.05})`} />
      <path d={shape} fill={o.frame} transform={`translate(${w * 0.05} ${w * 0.05})`} />
      <path d={shape} fill={sky} />
      <circle cx={orbX} cy={orbY} r={w * (m.orb.moon ? 0.08 : 0.12)} fill={g.glow(m.orb.glow, 0.6)} />
      <circle cx={orbX} cy={orbY} r={w * (m.orb.moon ? 0.05 : 0.07)} fill={m.orb.c} />
      {city ? (
        <path d={city} fill={m.time === "day" ? "#7F9AB8" : m.time === "night" ? "#141C3C" : "#4A2C5E"} />
      ) : null}
      {lit ? <path d={lit} fill={m.win} /> : null}
      <path
        d={`M${x + w / 2},${y + (o.arch ? 0 : 0)}V${y + h}M${x},${y + h * 0.5}H${x + w}`}
        stroke={o.frame}
        strokeWidth={w * 0.035}
        fill="none"
      />
      <path
        d={`M${x - w * 0.08},${y + h + w * 0.02}H${x + w * 1.08}`}
        stroke={tint(o.frame, 0.15)}
        strokeWidth={w * 0.06}
        strokeLinecap="round"
      />
      <path
        d={`M${x + w * 0.08},${y + h * 0.85}L${x + w * 0.3},${y + h * 0.2}`}
        stroke="#FFFFFF"
        strokeWidth={w * 0.03}
        opacity={0.12}
        strokeLinecap="round"
      />
    </g>
  );
}

/** A warm lamp glow (only when lights are on). */
export const lampGlow = (
  c: SC,
  x: number,
  y: number,
  r: number,
  col = "#FFC46B",
  a = 0.5,
): React.ReactNode => (c.m.lampsOn ? <circle cx={x} cy={y} r={r} fill={c.g.glow(col, a)} /> : null);
