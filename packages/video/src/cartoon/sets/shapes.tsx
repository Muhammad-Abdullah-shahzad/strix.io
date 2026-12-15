/**
 * Static drawing primitives for the sets. Each returns SVG elements in frame px.
 * Flat base + one shadow tone on the side away from the light (light from the upper left) + one small
 * highlight. `d` is atmospheric depth (0 near … 1 lost in the haze). `ink` outlines (nearest layer only).
 */
import React from "react";
import type { CartoonSet, TimeOfDay } from "@strix/shared";
import { INK, type Geo, type Pal, type Pt, type Rng, n1, polyD, range } from "./kit";

export type Ctx = {
  set: CartoonSet;
  time: TimeOfDay;
  g: Geo;
  P: Pal;
  /** Outdoor palette (sky and the view through windows); the same as P outdoors. */
  Po: Pal;
  r: Rng;
  accent: string;
  accent2: string;
  /** Unique prefix for gradient ids (one per set/time/size/seed). */
  uid: string;
};

type InkOpt = { ink?: boolean };
const inkProps = (c: Ctx, ink?: boolean, w = 1) =>
  ink
    ? {
        stroke: INK,
        strokeWidth: n1(c.g.sw * w),
        strokeLinejoin: "round" as const,
        strokeLinecap: "round" as const,
      }
    : {};

/* ---------------------------------------------------------------- vegetation */

/** Round leafy tree. `h` = total height. */
export function roundTree(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  h: number,
  d: number,
  o: { leaf?: string; trunk?: string; ink?: boolean; lean?: number } = {},
) {
  const { P } = c;
  const leaf = o.leaf ?? "#5DA845";
  const trunk = o.trunk ?? "#7A5236";
  const R = h * 0.3;
  const cy = base - h * 0.64;
  const lean = (o.lean ?? 0) * R;
  const tw = Math.max(2, h * 0.075);
  const circles: [number, number, number][] = [
    [x - 0.58 * R + lean, cy + 0.28 * R, 0.68 * R],
    [x + 0.6 * R + lean, cy + 0.22 * R, 0.72 * R],
    [x + lean, cy, R],
    [x + 0.12 * R + lean, cy - 0.5 * R, 0.66 * R],
  ];
  const trunkD = `M${n1(x - tw / 2)},${n1(base + 2)}L${n1(x - tw * 0.35 + lean * 0.4)},${n1(cy)}L${n1(x + tw * 0.35 + lean * 0.4)},${n1(cy)}L${n1(x + tw / 2)},${n1(base + 2)}Z`;
  return (
    <g key={key}>
      {o.ink ? <path d={trunkD} fill="none" {...inkProps(c, true, 2)} /> : null}
      {o.ink
        ? circles.map(([a, b, rr], i) => (
            <circle
              key={`o${i}`}
              cx={n1(a)}
              cy={n1(b)}
              r={n1(rr)}
              fill={INK}
              stroke={INK}
              strokeWidth={n1(c.g.sw * 2)}
            />
          ))
        : null}
      <path d={trunkD} fill={P.lit(trunk, d)} />
      <path
        d={`M${n1(x)},${n1(base + 2)}L${n1(x + lean * 0.4)},${n1(cy)}L${n1(x + tw * 0.35 + lean * 0.4)},${n1(cy)}L${n1(x + tw / 2)},${n1(base + 2)}Z`}
        fill={P.shd(trunk, d)}
      />
      {circles.map(([a, b, rr], i) => (
        <circle key={`s${i}`} cx={n1(a)} cy={n1(b)} r={n1(rr)} fill={P.shd(leaf, d)} />
      ))}
      {circles.map(([a, b, rr], i) => (
        <circle
          key={`l${i}`}
          cx={n1(a - rr * 0.14)}
          cy={n1(b - rr * 0.14)}
          r={n1(rr * 0.84)}
          fill={P.lit(leaf, d)}
        />
      ))}
      <ellipse
        cx={n1(x - R * 0.38 + lean)}
        cy={n1(cy - R * 0.42)}
        rx={n1(R * 0.26)}
        ry={n1(R * 0.17)}
        transform={`rotate(-30 ${n1(x - R * 0.38 + lean)} ${n1(cy - R * 0.42)})`}
        fill={P.hi(leaf, d)}
      />
    </g>
  );
}

/** Conifer: stacked tiers, right half in shadow. */
export function pineTree(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  h: number,
  d: number,
  o: { leaf?: string; ink?: boolean; snow?: boolean } = {},
) {
  const { P } = c;
  const leaf = o.leaf ?? "#3E8A56";
  const w = h * 0.46;
  const trunkH = h * 0.12;
  const tiers = 3;
  const lit: string[] = [];
  const shade: string[] = [];
  for (let i = 0; i < tiers; i++) {
    const top = base - h + (i * (h - trunkH)) / (tiers + 0.6);
    const bot = base - trunkH - ((tiers - 1 - i) * (h - trunkH)) / (tiers + 2.2);
    const half = (w / 2) * (0.62 + (0.38 * (i + 1)) / tiers);
    const droop = (bot - top) * 0.08;
    lit.push(
      `M${n1(x)},${n1(top)}L${n1(x - half)},${n1(bot)}Q${n1(x - half / 2)},${n1(bot - droop)} ${n1(x)},${n1(bot + droop * 0.4)}Q${n1(x + half / 2)},${n1(bot - droop)} ${n1(x + half)},${n1(bot)}Z`,
    );
    shade.push(
      `M${n1(x)},${n1(top)}L${n1(x + half * 0.1)},${n1(bot + droop * 0.3)}Q${n1(x + half / 2)},${n1(bot - droop)} ${n1(x + half)},${n1(bot)}Z`,
    );
  }
  const trunk = `M${n1(x - h * 0.035)},${n1(base + 2)}L${n1(x - h * 0.03)},${n1(base - trunkH * 1.4)}L${n1(x + h * 0.03)},${n1(base - trunkH * 1.4)}L${n1(x + h * 0.035)},${n1(base + 2)}Z`;
  const all = lit.join("");
  return (
    <g key={key}>
      {o.ink ? <path d={all + trunk} fill={INK} {...inkProps(c, true, 2)} /> : null}
      <path d={trunk} fill={P.shd("#6B4630", d)} />
      <path d={all} fill={P.lit(leaf, d)} />
      <path d={shade.join("")} fill={P.shd(leaf, d)} />
      {o.snow ? (
        <path
          d={lit
            .map((s) => s)
            .slice(0, 1)
            .join("")}
          fill="none"
        />
      ) : null}
    </g>
  );
}

/** Tall Mediterranean cypress. */
export function cypress(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  h: number,
  d: number,
  leaf = "#3F7A4A",
) {
  const { P } = c;
  const w = h * 0.2;
  const body = `M${n1(x)},${n1(base - h)}C${n1(x - w * 0.55)},${n1(base - h * 0.7)} ${n1(x - w * 0.62)},${n1(base - h * 0.25)} ${n1(x - w * 0.3)},${n1(base - h * 0.04)}L${n1(x + w * 0.3)},${n1(base - h * 0.04)}C${n1(x + w * 0.62)},${n1(base - h * 0.25)} ${n1(x + w * 0.55)},${n1(base - h * 0.7)} ${n1(x)},${n1(base - h)}Z`;
  const shade = `M${n1(x)},${n1(base - h)}C${n1(x + w * 0.1)},${n1(base - h * 0.6)} ${n1(x + w * 0.12)},${n1(base - h * 0.3)} ${n1(x + w * 0.05)},${n1(base - h * 0.04)}L${n1(x + w * 0.3)},${n1(base - h * 0.04)}C${n1(x + w * 0.62)},${n1(base - h * 0.25)} ${n1(x + w * 0.55)},${n1(base - h * 0.7)} ${n1(x)},${n1(base - h)}Z`;
  return (
    <g key={key}>
      <rect
        x={n1(x - w * 0.06)}
        y={n1(base - h * 0.08)}
        width={n1(w * 0.12)}
        height={n1(h * 0.1)}
        fill={P.shd("#6B4630", d)}
      />
      <path d={body} fill={P.lit(leaf, d)} />
      <path d={shade} fill={P.shd(leaf, d)} />
    </g>
  );
}

/** Palm tree. `lean` -1..1 bends the trunk sideways. */
export function palm(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  h: number,
  d: number,
  lean = 0.3,
  o: InkOpt = {},
) {
  const { P } = c;
  const topX = x + lean * h * 0.35;
  const topY = base - h;
  const trunkW = h * 0.055;
  const trunkD = `M${n1(x)},${n1(base + 2)}Q${n1(x + lean * h * 0.05)},${n1(base - h * 0.55)} ${n1(topX)},${n1(topY)}`;
  const leaves: { d: string; shade: boolean }[] = [];
  const angles = [-160, -125, -95, -60, -25, 5, -200];
  angles.forEach((a, i) => {
    const rad = (a * Math.PI) / 180;
    const len = h * (0.42 + 0.08 * Math.sin(i * 2.1));
    const ex = topX + Math.cos(rad) * len;
    const ey = topY + Math.sin(rad) * len * 0.55 + len * 0.32;
    const mx = topX + Math.cos(rad) * len * 0.5;
    const my = topY + Math.sin(rad) * len * 0.5 - len * 0.12;
    const wq = len * 0.13;
    leaves.push({
      d: `M${n1(topX)},${n1(topY)}Q${n1(mx)},${n1(my - wq)} ${n1(ex)},${n1(ey)}Q${n1(mx)},${n1(my + wq)} ${n1(topX)},${n1(topY)}Z`,
      shade: Math.cos(rad) > 0.2,
    });
  });
  return (
    <g key={key}>
      {o.ink ? (
        <path
          d={trunkD}
          fill="none"
          stroke={INK}
          strokeWidth={n1(trunkW + c.g.sw * 2)}
          strokeLinecap="round"
        />
      ) : null}
      {o.ink ? <path d={leaves.map((l) => l.d).join("")} fill={INK} {...inkProps(c, true, 2)} /> : null}
      <path
        d={trunkD}
        fill="none"
        stroke={P.lit("#9A7148", d)}
        strokeWidth={n1(trunkW)}
        strokeLinecap="round"
      />
      <path
        d={trunkD}
        fill="none"
        stroke={P.shd("#9A7148", d)}
        strokeWidth={n1(trunkW * 0.4)}
        strokeDasharray={`${n1(trunkW * 0.3)} ${n1(trunkW * 0.7)}`}
      />
      {leaves.map((l, i) => (
        <path key={i} d={l.d} fill={l.shade ? P.shd("#4E9A42", d) : P.lit("#5BAE48", d)} />
      ))}
      <circle cx={n1(topX)} cy={n1(topY + h * 0.02)} r={n1(h * 0.035)} fill={P.shd("#7A5236", d)} />
    </g>
  );
}

/** Low bush made of bumps. */
export function bush(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  w: number,
  h: number,
  d: number,
  o: { leaf?: string; ink?: boolean; flowers?: string } = {},
) {
  const { P, r } = c;
  const leaf = o.leaf ?? "#4F9A45";
  const n = Math.max(3, Math.round(w / h) + 2);
  const circles: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const rr = h * (0.42 + 0.22 * Math.sin(t * Math.PI)) * (0.9 + 0.2 * r(`${key}b${i}`));
    circles.push([x - w / 2 + w * t, base - rr * 0.85, rr]);
  }
  return (
    <g key={key}>
      {o.ink
        ? circles.map(([a, b, rr], i) => (
            <circle
              key={`o${i}`}
              cx={n1(a)}
              cy={n1(b)}
              r={n1(rr)}
              fill={INK}
              stroke={INK}
              strokeWidth={n1(c.g.sw * 2)}
            />
          ))
        : null}
      {circles.map(([a, b, rr], i) => (
        <circle key={`s${i}`} cx={n1(a)} cy={n1(b)} r={n1(rr)} fill={P.shd(leaf, d)} />
      ))}
      {circles.map(([a, b, rr], i) => (
        <circle
          key={`l${i}`}
          cx={n1(a - rr * 0.15)}
          cy={n1(b - rr * 0.16)}
          r={n1(rr * 0.8)}
          fill={P.lit(leaf, d)}
        />
      ))}
      {o.flowers
        ? circles.map(([a, b, rr], i) => (
            <circle
              key={`f${i}`}
              cx={n1(a + rr * 0.2)}
              cy={n1(b - rr * 0.3)}
              r={n1(Math.max(1.5, rr * 0.12))}
              fill={P.lit(o.flowers ?? "#fff", d)}
            />
          ))
        : null}
    </g>
  );
}

/** A tuft of grass blades (foreground or ground detail). */
export function grassTuft(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  h: number,
  d: number,
  o: { color?: string; ink?: boolean; blades?: number; flip?: boolean } = {},
) {
  const { P, r } = c;
  const color = o.color ?? "#5FA845";
  const n = o.blades ?? 5;
  const blades: string[] = [];
  const shade: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const bx = x + (t - 0.5) * h * 0.55;
    const tipX = bx + (t - 0.5) * h * 0.7 * (o.flip ? -1 : 1) + (r(`${key}t${i}`) - 0.5) * h * 0.2;
    const tipY =
      base - h * (0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.7 * t))) * (0.8 + 0.3 * r(`${key}h${i}`));
    const bw = h * 0.09;
    const dd = `M${n1(bx - bw)},${n1(base + 1)}Q${n1(bx - bw * 0.3)},${n1((base + tipY) / 2)} ${n1(tipX)},${n1(tipY)}Q${n1(bx + bw * 0.6)},${n1((base + tipY) / 2)} ${n1(bx + bw)},${n1(base + 1)}Z`;
    (i % 2 ? shade : blades).push(dd);
  }
  return (
    <g key={key}>
      {o.ink ? <path d={[...blades, ...shade].join("")} fill={INK} {...inkProps(c, true, 2)} /> : null}
      <path d={shade.join("")} fill={P.shd(color, d)} />
      <path d={blades.join("")} fill={P.lit(color, d)} />
    </g>
  );
}

/* ---------------------------------------------------------------- rocks & terrain */

/** Chunky rock: lit upper-left facet, shadow lower-right. */
export function rock(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  w: number,
  h: number,
  d: number,
  o: { color?: string; ink?: boolean } = {},
) {
  const { P, r } = c;
  const color = o.color ?? "#9A938C";
  const j = (k: string) => (r(`${key}${k}`) - 0.5) * 0.16;
  const p: Pt[] = [
    [x - w / 2, base + 1],
    [x - w * (0.46 + j("a")), base - h * 0.45],
    [x - w * (0.22 + j("b")), base - h * (0.95 + j("c"))],
    [x + w * (0.12 + j("d")), base - h],
    [x + w * (0.42 + j("e")), base - h * 0.55],
    [x + w / 2, base + 1],
  ];
  const facet: Pt[] = [
    [x + w * 0.02, base - h * 0.62],
    [x + w * (0.12 + j("d")), base - h],
    [x + w * (0.42 + j("e")), base - h * 0.55],
    [x + w / 2, base + 1],
    [x + w * 0.05, base + 1],
  ];
  return (
    <g key={key}>
      <path d={polyD(p)} fill={P.lit(color, d)} {...inkProps(c, o.ink)} />
      <path d={polyD(facet)} fill={P.shd(color, d)} />
      <path
        d={polyD([
          [x - w * 0.3, base - h * 0.55],
          [x - w * (0.2 + j("b")), base - h * 0.85],
          [x - w * 0.05, base - h * 0.72],
        ])}
        fill={P.hi(color, d)}
      />
      {o.ink ? <path d={polyD(p)} fill="none" {...inkProps(c, true)} /> : null}
    </g>
  );
}

/* ---------------------------------------------------------------- architecture */

export type WindowSpec = {
  cols: number;
  rows: number;
  w: number;
  h: number;
  arch?: boolean;
  shutters?: string;
  sill?: boolean;
};

/** Grid of windows inside a wall rect. Returns elements. */
export function windows(
  c: Ctx,
  key: string,
  x: number,
  top: number,
  w: number,
  h: number,
  spec: WindowSpec,
  d: number,
  frame = "#F2E9DA",
) {
  const { P, r } = c;
  const out: React.ReactNode[] = [];
  const gx = w / spec.cols;
  const gyy = h / spec.rows;
  for (let j = 0; j < spec.rows; j++) {
    for (let i = 0; i < spec.cols; i++) {
      const wx = x + gx * (i + 0.5) - spec.w / 2;
      const wy = top + gyy * (j + 0.5) - spec.h / 2;
      const k = r(`${key}w${i}-${j}`);
      const glass = P.win(k, d);
      const lit = P.night && k < 0.55;
      const id = `${key}-${i}-${j}`;
      if (spec.arch) {
        const rr = spec.w / 2;
        const dd = `M${n1(wx)},${n1(wy + spec.h)}L${n1(wx)},${n1(wy + rr)}A${n1(rr)},${n1(rr)} 0 0 1 ${n1(wx + spec.w)},${n1(wy + rr)}L${n1(wx + spec.w)},${n1(wy + spec.h)}Z`;
        out.push(<path key={id} d={dd} fill={glass} />);
      } else {
        out.push(<rect key={id} x={n1(wx)} y={n1(wy)} width={n1(spec.w)} height={n1(spec.h)} fill={glass} />);
        if (!lit)
          out.push(
            <path
              key={`${id}r`}
              d={polyD([
                [wx, wy + spec.h * 0.55],
                [wx + spec.w * 0.55, wy],
                [wx + spec.w * 0.85, wy],
                [wx, wy + spec.h * 0.95],
              ])}
              fill={P.hi("#FFFFFF", d)}
              opacity={0.25}
            />,
          );
        out.push(
          <rect
            key={`${id}m`}
            x={n1(wx + spec.w / 2 - spec.w * 0.04)}
            y={n1(wy)}
            width={n1(spec.w * 0.08)}
            height={n1(spec.h)}
            fill={P.lit(frame, d)}
          />,
        );
      }
      if (spec.sill)
        out.push(
          <rect
            key={`${id}s`}
            x={n1(wx - spec.w * 0.1)}
            y={n1(wy + spec.h)}
            width={n1(spec.w * 1.2)}
            height={n1(Math.max(1.5, spec.h * 0.08))}
            fill={P.lit(frame, d)}
          />,
        );
      if (spec.shutters) {
        out.push(
          <rect
            key={`${id}l`}
            x={n1(wx - spec.w * 0.42)}
            y={n1(wy)}
            width={n1(spec.w * 0.38)}
            height={n1(spec.h)}
            fill={P.lit(spec.shutters, d)}
          />,
        );
        out.push(
          <rect
            key={`${id}rr`}
            x={n1(wx + spec.w * 1.04)}
            y={n1(wy)}
            width={n1(spec.w * 0.38)}
            height={n1(spec.h)}
            fill={P.shd(spec.shutters, d)}
          />,
        );
      }
    }
  }
  return out;
}

export type HouseSpec = {
  x: number;
  base: number;
  w: number;
  h: number;
  wall: string;
  roof?: { kind: "gable" | "hip" | "flat" | "dome" | "none"; color: string; h: number; overhang?: number };
  win?: WindowSpec;
  winTop?: number;
  winBottom?: number;
  door?: { w: number; h: number; color: string; x?: number; arch?: boolean };
  chimney?: boolean;
  timber?: string;
  /** Depth of the right side face (shadow), px. */
  side?: number;
  awning?: string;
};

/** A house/building facade with a shadowed side face. Returns the node and the chimney top (for smoke). */
export function house(
  c: Ctx,
  key: string,
  s: HouseSpec,
  d: number,
): { node: React.ReactNode; chimney?: Pt; top: number } {
  const { P } = c;
  const { x, base, w, h } = s;
  const top = base - h;
  const side = s.side ?? w * 0.1;
  const parts: React.ReactNode[] = [];
  let chimney: Pt | undefined;
  parts.push(
    <rect
      key="side"
      x={n1(x + w)}
      y={n1(top + side * 0.35)}
      width={n1(side)}
      height={n1(h - side * 0.35 + 4)}
      fill={P.shd(s.wall, d)}
    />,
  );
  parts.push(
    <rect key="wall" x={n1(x)} y={n1(top)} width={n1(w)} height={n1(h + 4)} fill={P.lit(s.wall, d)} />,
  );
  if (s.timber) {
    const t = Math.max(2, w * 0.035);
    const tc = P.lit(s.timber, d);
    parts.push(<rect key="tb1" x={n1(x)} y={n1(top + h * 0.45)} width={n1(w)} height={n1(t)} fill={tc} />);
    parts.push(<rect key="tb2" x={n1(x)} y={n1(top)} width={n1(t)} height={n1(h)} fill={tc} />);
    parts.push(<rect key="tb3" x={n1(x + w - t)} y={n1(top)} width={n1(t)} height={n1(h)} fill={tc} />);
    parts.push(
      <path
        key="tb4"
        d={`M${n1(x)},${n1(top + h * 0.45)}L${n1(x + w * 0.25)},${n1(top)}M${n1(x + w)},${n1(top + h * 0.45)}L${n1(x + w * 0.75)},${n1(top)}`}
        stroke={tc}
        strokeWidth={n1(t)}
      />,
    );
  }
  if (s.win) {
    const wt = s.winTop ?? h * 0.08;
    const wb = s.winBottom ?? (s.door ? s.door.h + h * 0.06 : h * 0.06);
    parts.push(...windows(c, `${key}w`, x, top + wt, w, h - wt - wb, s.win, d));
  }
  if (s.door) {
    const dx = s.door.x ?? x + w / 2 - s.door.w / 2;
    const dy = base - s.door.h;
    if (s.door.arch) {
      const rr = s.door.w / 2;
      parts.push(
        <path
          key="door"
          d={`M${n1(dx)},${n1(base + 4)}L${n1(dx)},${n1(dy + rr)}A${n1(rr)},${n1(rr)} 0 0 1 ${n1(dx + s.door.w)},${n1(dy + rr)}L${n1(dx + s.door.w)},${n1(base + 4)}Z`}
          fill={P.lit(s.door.color, d)}
        />,
      );
    } else {
      parts.push(
        <rect
          key="door"
          x={n1(dx)}
          y={n1(dy)}
          width={n1(s.door.w)}
          height={n1(s.door.h + 4)}
          fill={P.lit(s.door.color, d)}
        />,
      );
      parts.push(
        <rect
          key="doors"
          x={n1(dx + s.door.w * 0.62)}
          y={n1(dy)}
          width={n1(s.door.w * 0.38)}
          height={n1(s.door.h + 4)}
          fill={P.shd(s.door.color, d)}
        />,
      );
    }
  }
  if (s.awning) {
    const ah = h * 0.07;
    const ay = base - (s.door?.h ?? h * 0.4) - ah * 0.6;
    parts.push(
      <path
        key="awn"
        d={polyD([
          [x - w * 0.02, ay],
          [x + w * 1.02, ay],
          [x + w * 1.05, ay + ah],
          [x - w * 0.05, ay + ah],
        ])}
        fill={P.lit(s.awning, d)}
      />,
    );
    parts.push(
      <rect
        key="awns"
        x={n1(x - w * 0.05)}
        y={n1(ay + ah)}
        width={n1(w * 1.1)}
        height={n1(ah * 0.25)}
        fill={P.shd(s.awning, d)}
      />,
    );
  }
  const roof = s.roof;
  if (roof && roof.kind !== "none") {
    const oh = roof.overhang ?? w * 0.06;
    if (roof.kind === "gable") {
      const p: Pt[] = [
        [x - oh, top + 2],
        [x + w / 2, top - roof.h],
        [x + w + oh, top + 2],
      ];
      parts.push(<path key="roof" d={polyD(p)} fill={P.lit(roof.color, d)} />);
      parts.push(
        <path
          key="roofs"
          d={polyD([
            [x + w / 2, top - roof.h],
            [x + w + oh, top + 2],
            [x + w + oh + side, top + 2 + side * 0.35],
            [x + w / 2 + side, top - roof.h + side * 0.35],
          ])}
          fill={P.shd(roof.color, d)}
        />,
      );
      parts.push(
        <rect
          key="eave"
          x={n1(x - oh)}
          y={n1(top)}
          width={n1(w + oh * 2 + side)}
          height={n1(Math.max(2, roof.h * 0.08))}
          fill={P.shd(roof.color, d)}
        />,
      );
      if (s.chimney) {
        const chx = x + w * 0.7;
        const chTop = top - roof.h * 0.85;
        parts.unshift(
          <rect
            key="chim"
            x={n1(chx)}
            y={n1(chTop)}
            width={n1(w * 0.1)}
            height={n1(roof.h * 0.9)}
            fill={P.shd(s.wall, d)}
          />,
        );
        chimney = [chx + w * 0.05, chTop];
      }
    } else if (roof.kind === "hip") {
      const p: Pt[] = [
        [x - oh, top + 2],
        [x + w * 0.2, top - roof.h],
        [x + w * 0.8, top - roof.h],
        [x + w + oh, top + 2],
      ];
      parts.push(<path key="roof" d={polyD(p)} fill={P.lit(roof.color, d)} />);
      parts.push(
        <path
          key="roofs"
          d={polyD([
            [x + w * 0.8, top - roof.h],
            [x + w + oh, top + 2],
            [x + w + oh + side, top + 2],
            [x + w * 0.8 + side * 0.6, top - roof.h + side * 0.3],
          ])}
          fill={P.shd(roof.color, d)}
        />,
      );
      // tile lines
      const lines: string[] = [];
      for (let k = 1; k < 4; k++) {
        const yy = top - roof.h + (roof.h * k) / 4;
        const t = k / 4;
        lines.push(
          `M${n1(x + w * 0.2 - (w * 0.2 + oh) * t)},${n1(yy)}L${n1(x + w * 0.8 + (w * 0.2 + oh) * t)},${n1(yy)}`,
        );
      }
      parts.push(
        <path
          key="tiles"
          d={lines.join("")}
          stroke={P.shd(roof.color, d)}
          strokeWidth={n1(Math.max(1.5, roof.h * 0.05))}
        />,
      );
      if (s.chimney) {
        const chx = x + w * 0.66;
        const chTop = top - roof.h * 1.25;
        parts.unshift(
          <rect
            key="chim"
            x={n1(chx)}
            y={n1(chTop)}
            width={n1(w * 0.09)}
            height={n1(roof.h * 1.2)}
            fill={P.shd("#9B6B55", d)}
          />,
        );
        chimney = [chx + w * 0.045, chTop];
      }
    } else if (roof.kind === "flat") {
      parts.push(
        <rect
          key="roof"
          x={n1(x - oh * 0.3)}
          y={n1(top - roof.h)}
          width={n1(w + oh * 0.6)}
          height={n1(roof.h + 1)}
          fill={P.lit(roof.color, d)}
        />,
      );
      parts.push(
        <rect
          key="roofs"
          x={n1(x + w + oh * 0.3)}
          y={n1(top - roof.h + side * 0.2)}
          width={n1(side)}
          height={n1(roof.h)}
          fill={P.shd(roof.color, d)}
        />,
      );
      if (s.chimney) {
        const chx = x + w * 0.75;
        parts.unshift(
          <rect
            key="chim"
            x={n1(chx)}
            y={n1(top - roof.h * 3)}
            width={n1(w * 0.08)}
            height={n1(roof.h * 3)}
            fill={P.shd(s.wall, d)}
          />,
        );
        chimney = [chx + w * 0.04, top - roof.h * 3];
      }
    } else if (roof.kind === "dome") {
      const rr = w * 0.42;
      parts.push(
        <path
          key="roof"
          d={`M${n1(x + w / 2 - rr)},${n1(top + 1)}A${n1(rr)},${n1(roof.h)} 0 0 1 ${n1(x + w / 2 + rr)},${n1(top + 1)}Z`}
          fill={P.lit(roof.color, d)}
        />,
      );
      parts.push(
        <path
          key="roofs"
          d={`M${n1(x + w / 2 + rr * 0.2)},${n1(top - roof.h * 0.98)}A${n1(rr)},${n1(roof.h)} 0 0 1 ${n1(x + w / 2 + rr)},${n1(top + 1)}L${n1(x + w / 2 + rr * 0.35)},${n1(top + 1)}Q${n1(x + w / 2 + rr * 0.5)},${n1(top - roof.h * 0.5)} ${n1(x + w / 2 + rr * 0.2)},${n1(top - roof.h * 0.98)}Z`}
          fill={P.shd(roof.color, d)}
        />,
      );
      parts.push(
        <rect
          key="drum"
          x={n1(x + w * 0.04)}
          y={n1(top - 2)}
          width={n1(w * 0.92)}
          height={n1(Math.max(3, h * 0.04))}
          fill={P.shd(s.wall, d)}
        />,
      );
    }
  }
  return { node: <g key={key}>{parts}</g>, chimney, top: roof && roof.kind !== "none" ? top - roof.h : top };
}

/** Classical column: base, shaft with flutes (shadow on the right), capital. */
export function column(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  w: number,
  h: number,
  color: string,
  d: number,
  o: InkOpt & { doric?: boolean } = {},
) {
  const { P } = c;
  const capH = w * 0.32;
  const baseH = w * 0.26;
  const shaftW = w * 0.78;
  const sx = x - shaftW / 2;
  const sTop = base - h + capH;
  const ink = inkProps(c, o.ink);
  return (
    <g key={key}>
      <rect
        x={n1(sx)}
        y={n1(sTop)}
        width={n1(shaftW)}
        height={n1(h - capH - baseH)}
        fill={P.lit(color, d)}
        {...ink}
      />
      <rect
        x={n1(sx + shaftW * 0.66)}
        y={n1(sTop)}
        width={n1(shaftW * 0.34)}
        height={n1(h - capH - baseH)}
        fill={P.shd(color, d)}
      />
      <rect
        x={n1(sx + shaftW * 0.16)}
        y={n1(sTop)}
        width={n1(Math.max(1, shaftW * 0.07))}
        height={n1(h - capH - baseH)}
        fill={P.hi(color, d)}
      />
      <rect
        x={n1(sx + shaftW * 0.42)}
        y={n1(sTop)}
        width={n1(Math.max(1, shaftW * 0.06))}
        height={n1(h - capH - baseH)}
        fill={P.shd(color, d)}
        opacity={0.6}
      />
      <rect
        x={n1(x - w / 2)}
        y={n1(base - h)}
        width={n1(w)}
        height={n1(capH * 0.55)}
        fill={P.lit(color, d)}
        {...ink}
      />
      <rect
        x={n1(x - w * 0.42)}
        y={n1(base - h + capH * 0.55)}
        width={n1(w * 0.84)}
        height={n1(capH * 0.45)}
        fill={P.shd(color, d)}
        {...ink}
      />
      <rect
        x={n1(x - w / 2)}
        y={n1(base - baseH)}
        width={n1(w)}
        height={n1(baseH + 2)}
        fill={P.lit(color, d)}
        {...ink}
      />
      <rect
        x={n1(x + w * 0.2)}
        y={n1(base - baseH)}
        width={n1(w * 0.3)}
        height={n1(baseH + 2)}
        fill={P.shd(color, d)}
      />
    </g>
  );
}

/** Simple wooden fence between x0 and x1. */
export function fence(
  c: Ctx,
  key: string,
  x0: number,
  x1: number,
  base: number,
  h: number,
  d: number,
  color = "#B88A5A",
  o: InkOpt = {},
) {
  const { P } = c;
  const posts: React.ReactNode[] = [];
  const gap = h * 1.1;
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  const pw = h * 0.14;
  const ink = inkProps(c, o.ink);
  posts.push(
    <rect
      key="r1"
      x={n1(x0)}
      y={n1(base - h * 0.78)}
      width={n1(x1 - x0)}
      height={n1(h * 0.12)}
      fill={P.lit(color, d)}
      {...ink}
    />,
  );
  posts.push(
    <rect
      key="r2"
      x={n1(x0)}
      y={n1(base - h * 0.4)}
      width={n1(x1 - x0)}
      height={n1(h * 0.12)}
      fill={P.shd(color, d)}
      {...ink}
    />,
  );
  for (let i = 0; i <= n; i++) {
    const px = x0 + ((x1 - x0) * i) / n - pw / 2;
    posts.push(
      <path
        key={`p${i}`}
        d={polyD([
          [px, base + 2],
          [px, base - h * 0.92],
          [px + pw / 2, base - h],
          [px + pw, base - h * 0.92],
          [px + pw, base + 2],
        ])}
        fill={P.lit(color, d)}
        {...ink}
      />,
    );
    posts.push(
      <rect
        key={`ps${i}`}
        x={n1(px + pw * 0.6)}
        y={n1(base - h * 0.9)}
        width={n1(pw * 0.4)}
        height={n1(h * 0.9)}
        fill={P.shd(color, d)}
      />,
    );
  }
  return <g key={key}>{posts}</g>;
}

/** A vertical gradient def (userSpace) for big fills. */
export function vGrad(id: string, y0: number, y1: number, stops: [number, string, number?][]) {
  return (
    <linearGradient key={id} id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={n1(y0)} y2={n1(y1)}>
      {stops.map(([o, col, a], i) => (
        <stop key={i} offset={o} stopColor={col} stopOpacity={a ?? 1} />
      ))}
    </linearGradient>
  );
}

/** Radial glow def (objectBoundingBox): colour at the centre fading out. */
export function glowGrad(id: string, color: string, a = 0.6) {
  return (
    <radialGradient key={id} id={id}>
      <stop offset={0} stopColor={color} stopOpacity={a} />
      <stop offset={0.35} stopColor={color} stopOpacity={a * 0.45} />
      <stop offset={1} stopColor={color} stopOpacity={0} />
    </radialGradient>
  );
}

/** Wide flat ground band with a soft gradient toward the camera. */
export function groundFill(c: Ctx, id: string, top: number, color: string, near?: string) {
  const { g, P } = c;
  return (
    <>
      <defs>
        {vGrad(id, top, g.gy + g.pp * 0.6, [
          [0, P.lit(color, 0.08)],
          [1, P.lit(near ?? color, 0)],
        ])}
      </defs>
      <rect x={n1(g.x0)} y={n1(top)} width={n1(g.x1 - g.x0)} height={n1(g.y1 - top)} fill={`url(#${id})`} />
    </>
  );
}

/** Seeded pebbles / specks scattered over the ground outside the actors' band. */
export function specks(
  c: Ctx,
  key: string,
  y0: number,
  y1: number,
  count: number,
  color: string,
  size: number,
  avoidBand = true,
) {
  const { g, P, r } = c;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const x = range(r, `${key}x${i}`, g.x0, g.x1);
    const y = range(r, `${key}y${i}`, y0, y1);
    if (avoidBand && x > g.bandL && x < g.bandR && y < g.gy + g.pp * 0.06) continue;
    const s = size * (0.6 + 0.8 * r(`${key}s${i}`)) * (0.6 + (0.4 * (y - y0)) / Math.max(1, y1 - y0));
    out.push(<ellipse key={i} cx={n1(x)} cy={n1(y)} rx={n1(s)} ry={n1(s * 0.45)} fill={P.shd(color, 0)} />);
  }
  return <g key={key}>{out}</g>;
}
