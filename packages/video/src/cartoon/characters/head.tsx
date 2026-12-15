/**
 * The head of the person rig, in head-local coordinates (origin at the head centre, R = head radius,
 * +x toward the face in 3/4 view, y down). Two layers: HeadBack (long hair, buns, tails: drawn behind
 * the body) and HeadFront (skull, face, facial hair, hair cap, brows, glasses, headwear).
 */
import React from "react";
import type { CastMember } from "@strix/shared";
import type { Expression } from "../types";
import type { Dims } from "./body";
import { Highlight, Shaded } from "./draw";
import { Blush, Brow, Eye, EXPRESSIONS, Mouth, type ExprParams } from "./face";
import { clamp, ellipsePath, fp, smoothClosed, type Pt } from "./geom";
import {
  BRONZE,
  browOf,
  CLOTH,
  CREAM,
  FINE,
  GOLD,
  GOLD_DARK,
  HAIR,
  INK,
  LINE,
  lightOf,
  SECOND,
  shadeOf,
  STEEL,
} from "./palette";

export type HeadProps = {
  uid: string;
  member: CastMember;
  d: Dims;
  front: boolean;
  /** Light direction in head-local coordinates. */
  light: Pt;
  skin: string;
  accent: string;
  expression: Expression;
  blink: number;
  mouth: number;
  lookX: number;
  lookY: number;
  /** Hair swing (deg) from motion. */
  sway: number;
  /** Seconds (small ambient motion). */
  t: number;
};

type XY = readonly [number, number];
const pts = (list: readonly XY[], R: number, dx = 0, sx = 1): Pt[] =>
  list.map(([x, y]) => ({ x: (x * sx + dx) * R, y: y * R }));
const blob = (list: readonly XY[], R: number, dx = 0, sx = 1) => smoothClosed(pts(list, R, dx, sx));

/* ---------- Hair shapes (×R) ---------- */

const SHORT_F: XY[] = [
  [-0.9, 0.12],
  [-1.02, -0.2],
  [-0.94, -0.64],
  [-0.6, -1.0],
  [0, -1.12],
  [0.6, -1.0],
  [0.96, -0.62],
  [1.02, -0.2],
  [0.9, 0.12],
  [0.8, -0.14],
  [0.74, -0.42],
  [0.45, -0.5],
  [0.1, -0.58],
  [-0.25, -0.46],
  [-0.62, -0.52],
  [-0.8, -0.22],
];
const SHORT_S: XY[] = [
  [-0.72, 0.56],
  [-1.0, 0.2],
  [-1.06, -0.27],
  [-0.88, -0.74],
  [-0.4, -1.08],
  [0.2, -1.12],
  [0.72, -0.88],
  [1.0, -0.5],
  [0.86, -0.36],
  [0.62, -0.47],
  [0.28, -0.52],
  [0.02, -0.42],
  [-0.16, -0.22],
  [-0.2, 0.12],
  [-0.32, 0.06],
  [-0.44, -0.08],
  [-0.6, 0.1],
  [-0.58, 0.46],
];
const LONG_F: XY[] = [
  [-0.78, 0.98],
  [-1.12, 0.94],
  [-1.12, 0.2],
  [-1.02, -0.6],
  [-0.62, -1.04],
  [0, -1.14],
  [0.62, -1.04],
  [1.02, -0.6],
  [1.12, 0.2],
  [1.12, 0.94],
  [0.78, 0.98],
  [0.8, 0.2],
  [0.7, -0.36],
  [0.3, -0.6],
  [0.02, -0.74],
  [-0.3, -0.6],
  [-0.7, -0.36],
  [-0.8, 0.2],
];
const LONG_BACK_F: XY[] = [
  [-1.1, -0.5],
  [-1.24, 0.4],
  [-1.3, 1.6],
  [-1.08, 2.02],
  [0, 2.08],
  [1.08, 2.02],
  [1.3, 1.6],
  [1.24, 0.4],
  [1.1, -0.5],
  [0.6, -1.0],
  [0, -1.1],
  [-0.6, -1.0],
];
const LONG_S: XY[] = [
  [-0.98, 0.92],
  [-1.08, 0.4],
  [-1.06, -0.27],
  [-0.88, -0.74],
  [-0.4, -1.08],
  [0.2, -1.12],
  [0.72, -0.88],
  [1.0, -0.5],
  [0.86, -0.36],
  [0.55, -0.5],
  [0.2, -0.6],
  [-0.05, -0.45],
  [-0.15, -0.1],
  [-0.1, 0.5],
  [-0.18, 1.06],
  [-0.62, 1.12],
];
const LONG_BACK_S: XY[] = [
  [-0.4, -1.0],
  [-0.98, -0.62],
  [-1.22, 0.2],
  [-1.27, 1.2],
  [-1.12, 1.98],
  [-0.48, 2.02],
  [-0.2, 1.5],
  [-0.2, 0.6],
  [0, -0.6],
];
const SLEEK_F: XY[] = [
  [-0.94, 0.05],
  [-1.0, -0.3],
  [-0.86, -0.72],
  [-0.5, -1.02],
  [0, -1.08],
  [0.5, -1.02],
  [0.86, -0.72],
  [1.0, -0.3],
  [0.94, 0.05],
  [0.84, -0.05],
  [0.72, -0.45],
  [0.4, -0.66],
  [0, -0.72],
  [-0.4, -0.66],
  [-0.72, -0.45],
  [-0.84, -0.05],
];
const SLEEK_S: XY[] = [
  [-0.62, 0.48],
  [-0.96, 0.2],
  [-1.02, -0.26],
  [-0.86, -0.74],
  [-0.4, -1.06],
  [0.2, -1.09],
  [0.66, -0.88],
  [0.9, -0.54],
  [0.75, -0.5],
  [0.45, -0.66],
  [0.1, -0.68],
  [-0.15, -0.45],
  [-0.25, -0.15],
  [-0.3, 0.08],
  [-0.45, -0.05],
  [-0.58, 0.15],
  [-0.5, 0.45],
];
const PART_F: XY[] = [
  [-0.92, 0.15],
  [-1.02, -0.25],
  [-0.9, -0.7],
  [-0.5, -1.04],
  [0, -1.1],
  [0.5, -1.04],
  [0.9, -0.7],
  [1.02, -0.25],
  [0.92, 0.15],
  [0.82, 0.1],
  [0.75, -0.35],
  [0.4, -0.58],
  [0.02, -0.72],
  [-0.4, -0.58],
  [-0.75, -0.35],
  [-0.82, 0.1],
];
const BALD_F: XY[] = [
  [-0.98, -0.3],
  [-0.82, -0.34],
  [-0.84, 0.25],
  [-0.97, 0.3],
  [-1.04, 0.0],
];
const BALD_S: XY[] = [
  [-0.36, -0.1],
  [-0.66, -0.2],
  [-0.92, -0.06],
  [-0.99, 0.2],
  [-0.84, 0.46],
  [-0.66, 0.44],
  [-0.76, 0.2],
  [-0.66, 0.0],
  [-0.48, -0.02],
];
const TAIL_S: XY[] = [
  [-0.86, -0.6],
  [-1.14, -0.46],
  [-1.32, 0.0],
  [-1.4, 0.62],
  [-1.22, 1.18],
  [-1.1, 0.6],
  [-0.98, 0.05],
  [-0.88, -0.3],
];
const TAIL_F: XY[] = [
  [-0.7, -0.75],
  [-1.06, -0.4],
  [-1.22, 0.3],
  [-1.15, 0.98],
  [-0.95, 0.5],
  [-0.85, -0.1],
];

/* ---------- Headwear shapes (×R) ---------- */

const HOOD_F: XY[] = [
  [-1.3, 1.35],
  [-1.34, 0.3],
  [-1.22, -0.6],
  [-0.76, -1.2],
  [0, -1.34],
  [0.76, -1.2],
  [1.22, -0.6],
  [1.34, 0.3],
  [1.3, 1.35],
  [0, 1.45],
];
const HOOD_S: XY[] = [
  [-1.36, 1.35],
  [-1.42, 0.3],
  [-1.24, -0.66],
  [-0.7, -1.22],
  [0.1, -1.34],
  [0.76, -1.16],
  [1.1, -0.7],
  [1.12, 0.0],
  [0.98, 1.0],
  [0.2, 1.45],
];
const SCARF_F: XY[] = [
  [-0.36, 1.2],
  [-0.96, 0.86],
  [-1.15, 0.1],
  [-1.09, -0.6],
  [-0.7, -1.1],
  [0, -1.22],
  [0.7, -1.1],
  [1.09, -0.6],
  [1.15, 0.1],
  [0.96, 0.86],
  [0.36, 1.2],
  [0, 1.27],
];
const SCARF_S: XY[] = [
  [-0.8, 1.3],
  [-1.22, 0.8],
  [-1.22, 0.0],
  [-1.06, -0.66],
  [-0.6, -1.13],
  [0.1, -1.23],
  [0.72, -1.03],
  [1.02, -0.55],
  [1.02, 0.2],
  [0.86, 0.96],
  [0.3, 1.18],
];
const TURBAN_F: XY[] = [
  [-1.02, -0.28],
  [-1.14, -0.76],
  [-0.86, -1.22],
  [-0.3, -1.4],
  [0.3, -1.4],
  [0.86, -1.22],
  [1.14, -0.76],
  [1.02, -0.28],
  [0.6, -0.4],
  [0, -0.46],
  [-0.6, -0.4],
];
const HARD_F: XY[] = [
  [-0.98, -0.36],
  [-0.96, -0.86],
  [-0.56, -1.22],
  [0, -1.3],
  [0.56, -1.22],
  [0.96, -0.86],
  [0.98, -0.36],
];
const CAP_F: XY[] = [
  [-1.0, -0.36],
  [-0.96, -0.82],
  [-0.56, -1.14],
  [0, -1.2],
  [0.56, -1.14],
  [0.96, -0.82],
  [1.0, -0.36],
  [0, -0.44],
];
const CAP_S: XY[] = [
  [-1.03, -0.22],
  [-1.0, -0.76],
  [-0.6, -1.12],
  [0.05, -1.2],
  [0.6, -1.02],
  [0.95, -0.62],
  [0.98, -0.42],
  [0.2, -0.44],
  [-0.5, -0.3],
];
const HELMET_F: XY[] = [
  [-1.08, -0.08],
  [-1.12, -0.6],
  [-0.86, -1.04],
  [-0.4, -1.22],
  [0.4, -1.22],
  [0.86, -1.04],
  [1.12, -0.6],
  [1.08, -0.08],
  [0.9, -0.12],
  [0.8, -0.42],
  [0.4, -0.46],
  [-0.4, -0.46],
  [-0.8, -0.42],
  [-0.9, -0.12],
];
const HELMET_S: XY[] = [
  [-1.18, 0.3],
  [-1.14, -0.32],
  [-0.94, -0.84],
  [-0.4, -1.18],
  [0.25, -1.2],
  [0.76, -0.94],
  [1.04, -0.46],
  [0.94, -0.38],
  [0.5, -0.46],
  [0.0, -0.42],
  [-0.3, -0.22],
  [-0.62, 0.0],
  [-0.86, 0.24],
];
const CREST_S: XY[] = [
  [0.62, -1.02],
  [0.48, -1.42],
  [0.0, -1.64],
  [-0.56, -1.56],
  [-1.02, -1.22],
  [-1.08, -0.9],
  [-0.62, -1.14],
  [0, -1.22],
  [0.42, -1.12],
];
const MODERN_F: XY[] = [
  [-1.14, -0.24],
  [-1.04, -0.76],
  [-0.6, -1.14],
  [0, -1.22],
  [0.6, -1.14],
  [1.04, -0.76],
  [1.14, -0.24],
  [0, -0.34],
];
const MODERN_S: XY[] = [
  [-1.14, 0.02],
  [-1.1, -0.62],
  [-0.6, -1.14],
  [0.1, -1.22],
  [0.76, -0.97],
  [1.12, -0.46],
  [1.2, -0.28],
  [0.9, -0.32],
  [0.0, -0.36],
  [-0.6, -0.2],
];
const BEARD_F: XY[] = [
  [-0.93, 0.0],
  [-0.9, 0.52],
  [-0.62, 1.0],
  [0, 1.24],
  [0.62, 1.0],
  [0.9, 0.52],
  [0.93, 0.0],
  [0.78, 0.06],
  [0.6, 0.42],
  [0.28, 0.42],
  [0, 0.38],
  [-0.28, 0.42],
  [-0.6, 0.42],
  [-0.78, 0.06],
];
const BEARD_S: XY[] = [
  [-0.26, -0.06],
  [-0.3, 0.52],
  [-0.05, 0.98],
  [0.36, 1.2],
  [0.74, 1.02],
  [0.92, 0.62],
  [0.93, 0.38],
  [0.74, 0.42],
  [0.5, 0.4],
  [0.22, 0.44],
  [0.04, 0.3],
  [-0.12, -0.06],
];
const STACHE: XY[] = [
  [0, 0.42],
  [0.18, 0.37],
  [0.38, 0.45],
  [0.44, 0.6],
  [0.22, 0.53],
  [0, 0.53],
  [-0.22, 0.53],
  [-0.44, 0.6],
  [-0.38, 0.45],
  [-0.18, 0.37],
];

/** Which hair parts a headwear hides. */
const COVERS_ALL = new Set<CastMember["headwear"]>(["hood", "headscarf", "turban"]);
const COVERS_TOP = new Set<CastMember["headwear"]>(["helmet", "hard-hat", "hat", "cap"]);

/** Hair shown under long or tied styles with long hair: the "feminine" cue for lashes. */
export const longHaired = (m: CastMember): boolean =>
  m.hair === "long" || m.hair === "braids" || m.hair === "bun" || m.hair === "ponytail";

/** Circles drawn as one merged, outlined blob (curly hair, laurel...). */
const Cloud: React.FC<{ circles: Array<[number, number, number]>; color: string; light: Pt }> = ({
  circles,
  color,
  light,
}) => (
  <g>
    {circles.map(([x, y, r], i) => (
      <circle key={`i${i}`} cx={x} cy={y} r={r + LINE / 2} fill={INK} />
    ))}
    {circles.map(([x, y, r], i) => (
      <circle key={`s${i}`} cx={x} cy={y} r={r - LINE / 2} fill={shadeOf(color)} />
    ))}
    {circles.map(([x, y, r], i) => (
      <circle
        key={`b${i}`}
        cx={x + light.x * r * 0.18}
        cy={y + light.y * r * 0.18}
        r={Math.max(0.5, r - LINE / 2 - r * 0.2)}
        fill={color}
      />
    ))}
  </g>
);

const curlyCloud = (R: number, front: boolean, top: boolean): Array<[number, number, number]> => {
  const out: Array<[number, number, number]> = [];
  const from = front ? 165 : 130;
  const to = front ? 375 : 345;
  const k = top ? 0.92 : 1.04;
  for (let a = from; a <= to; a += 21) {
    const r = (a * Math.PI) / 180;
    out.push([
      (Math.cos(r) * k * 1.0 + (front ? 0 : -0.06)) * R,
      (Math.sin(r) * k * 1.0 - 0.04) * R,
      0.32 * R * (top ? 0.8 : 1),
    ]);
  }
  out.push([(front ? 0 : -0.08) * R, -0.32 * R, 0.82 * R * k]);
  if (front) {
    out.push([-1.02 * R, 0.1 * R, 0.26 * R], [1.02 * R, 0.1 * R, 0.26 * R]);
  } else {
    out.push([-1.04 * R, 0.28 * R, 0.3 * R], [-0.84 * R, 0.56 * R, 0.26 * R]);
  }
  return out;
};

const Braid: React.FC<{ from: Pt; to: Pt; R: number; color: string; light: Pt; swing: number }> = ({
  from,
  to,
  R,
  color,
  light,
  swing,
}) => {
  const n = 6;
  const segs: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const sw = Math.sin(t * Math.PI * 0.5) * swing;
    segs.push([from.x + (to.x - from.x) * t + sw, from.y + (to.y - from.y) * t, R * (0.19 - t * 0.04)]);
  }
  const end = segs[n - 1]!;
  return (
    <g>
      <Cloud circles={segs} color={color} light={light} />
      {segs.slice(0, -1).map(([x, y, r], i) => (
        <path
          key={i}
          d={`M ${fp({ x: x - r * 0.7, y: y + r * 0.2 })} Q ${fp({ x, y: y + r * 0.75 })} ${fp({ x: x + r * 0.7, y: y + r * 0.2 })}`}
          fill="none"
          stroke={INK}
          strokeWidth={2.2}
          opacity={0.6}
        />
      ))}
      <path
        d={`M ${fp({ x: end[0] - R * 0.1, y: end[1] + R * 0.12 })} L ${fp({ x: end[0] - R * 0.14, y: end[1] + R * 0.36 })} L ${fp({ x: end[0] + R * 0.14, y: end[1] + R * 0.36 })} L ${fp({ x: end[0] + R * 0.1, y: end[1] + R * 0.12 })} Z`}
        fill={color}
        stroke={INK}
        strokeWidth={FINE}
        strokeLinejoin="round"
      />
      <rect
        x={end[0] - R * 0.12}
        y={end[1] + R * 0.06}
        width={R * 0.24}
        height={R * 0.09}
        rx={R * 0.04}
        fill={shadeOf(color)}
        stroke={INK}
        strokeWidth={2.5}
      />
    </g>
  );
};

/* ---------- Back layer ---------- */

export const HeadBack: React.FC<HeadProps> = ({ uid, member, d, front, light, sway }) => {
  const R = d.R;
  const hairC = HAIR[member.hairColor];
  const hw = member.headwear;
  const parts: React.ReactNode[] = [];
  if (hw === "headscarf" && !front) {
    const cloth = SECOND[member.outfitColor];
    parts.push(
      <Shaded
        key="scarf-tail"
        id={`${uid}-hst`}
        d={blob(
          [
            [-0.9, 0.8],
            [-1.42, 1.62],
            [-0.92, 1.78],
            [-0.56, 1.1],
          ],
          R,
        )}
        fill={cloth}
        light={light}
        k={5}
      />,
    );
  }
  if (!COVERS_ALL.has(hw)) {
    if (member.hair === "long") {
      parts.push(
        <Shaded
          key="long"
          id={`${uid}-hlb`}
          d={blob(front ? LONG_BACK_F : LONG_BACK_S, R)}
          fill={hairC}
          light={light}
          k={7}
        />,
      );
    }
    if (member.hair === "curly" && !COVERS_TOP.has(hw)) {
      parts.push(<Cloud key="curly" circles={curlyCloud(R, front, false)} color={hairC} light={light} />);
    }
    if (member.hair === "bun" && !COVERS_TOP.has(hw) && hw !== "crown") {
      const c = front ? { x: 0, y: -1.14 * R } : { x: -0.64 * R, y: -0.92 * R };
      parts.push(
        <g key="bun">
          <Shaded
            id={`${uid}-bun`}
            d={ellipsePath(c.x, c.y, 0.4 * R, 0.38 * R)}
            fill={hairC}
            light={light}
            k={5}
          />
          <path
            d={`M ${fp({ x: c.x - 0.22 * R, y: c.y - 0.1 * R })} Q ${fp({ x: c.x, y: c.y - 0.3 * R })} ${fp({ x: c.x + 0.24 * R, y: c.y - 0.04 * R })}`}
            fill="none"
            stroke={INK}
            strokeWidth={2.2}
            opacity={0.5}
          />
        </g>,
      );
    }
    if (member.hair === "ponytail") {
      const tie = front ? { x: -0.78 * R, y: -0.62 * R } : { x: -0.9 * R, y: -0.45 * R };
      parts.push(
        <g key="tail" transform={`rotate(${(front ? 0.4 : 1) * sway} ${tie.x} ${tie.y})`}>
          <Shaded id={`${uid}-tail`} d={blob(front ? TAIL_F : TAIL_S, R)} fill={hairC} light={light} k={5} />
        </g>,
      );
    }
  }
  return <g>{parts}</g>;
};

/* ---------- Front layer ---------- */

export const HeadFront: React.FC<HeadProps> = (props) => {
  const { uid, member, d, front, light, skin, expression, blink, mouth, lookX, lookY, sway } = props;
  const R = d.R;
  const hairC = HAIR[member.hairColor];
  const hw = member.headwear;
  const e: ExprParams = EXPRESSIONS[expression];
  const es = d.eyeScale * e.eyeScale;
  const fx = front ? 0 : 0.3;
  const coverAll = COVERS_ALL.has(hw) || hw === "hood";
  const hoodLike = hw === "hood" || hw === "headscarf";

  // Skull: slightly narrower at the chin; in 3/4 the jaw pushes toward the face side.
  const skullPts: Pt[] = [];
  for (let i = 0; i < 28; i++) {
    const th = (i / 28) * Math.PI * 2;
    const s = Math.sin(th);
    const c = Math.cos(th);
    const k = 1 - 0.08 * Math.max(0, s) ** 2;
    let x = c * 0.96 * R * k;
    const y = s * R;
    if (!front && s > 0.1 && c > 0) x += R * 0.07 * s * c;
    skullPts.push({ x, y });
  }
  const skull = smoothClosed(skullPts);

  const ear = (cx: number, cy: number, flip: number, key: string) => (
    <g key={key}>
      <Shaded
        id={`${uid}-ear${key}`}
        d={ellipsePath(cx, cy, 0.17 * R, 0.23 * R)}
        fill={skin}
        light={light}
        k={3}
      />
      <path
        d={`M ${fp({ x: cx + flip * 0.06 * R, y: cy - 0.1 * R })} Q ${fp({ x: cx - flip * 0.06 * R, y: cy })} ${fp({ x: cx + flip * 0.04 * R, y: cy + 0.1 * R })}`}
        fill="none"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
        opacity={0.6}
      />
    </g>
  );
  const showEars = !coverAll && member.hair !== "long";

  // Eyes
  const eyeY = 0.06 * R;
  const erx = 0.15 * R * es;
  const ery = 0.19 * R * es;
  const eyes = front
    ? [
        { cx: -0.36 * R, sx: 1, inner: 1 },
        { cx: 0.36 * R, sx: 1, inner: -1 },
      ]
    : [
        { cx: -0.02 * R, sx: 1, inner: 1 },
        { cx: 0.6 * R, sx: 0.8, inner: -1 },
      ];
  const lid = clamp(e.lid + (1 - e.lid) * blink, 0, 1);
  const look = { x: lookX, y: clamp(lookY + e.lookY, -1, 1) };
  const lashes = longHaired(member);

  // Mouth (expression + lip sync)
  const talk = clamp(mouth, 0, 1);
  const open = clamp(e.open + talk * (0.85 - e.open * 0.4), 0, 1);
  const mouthC = { x: (front ? 0 : 0.36) * R, y: 0.57 * R };

  // Hair cap
  let cap: React.ReactNode = null;
  let capTop: React.ReactNode = null;
  if (!coverAll) {
    const st = member.hair;
    if (st === "short")
      cap = (
        <Shaded id={`${uid}-cap`} d={blob(front ? SHORT_F : SHORT_S, R)} fill={hairC} light={light} k={6} />
      );
    else if (st === "long")
      cap = (
        <Shaded id={`${uid}-cap`} d={blob(front ? LONG_F : LONG_S, R)} fill={hairC} light={light} k={6} />
      );
    else if (st === "bun" || st === "ponytail")
      cap = (
        <Shaded id={`${uid}-cap`} d={blob(front ? SLEEK_F : SLEEK_S, R)} fill={hairC} light={light} k={5} />
      );
    else if (st === "braids")
      cap = (
        <Shaded id={`${uid}-cap`} d={blob(front ? PART_F : SHORT_S, R)} fill={hairC} light={light} k={6} />
      );
    else if (st === "bald") {
      cap = (
        <g>
          <Shaded id={`${uid}-cap`} d={blob(front ? BALD_F : BALD_S, R)} fill={hairC} light={light} k={3} />
          {front ? (
            <Shaded id={`${uid}-cap2`} d={blob(BALD_F, R, 0, -1)} fill={hairC} light={light} k={3} />
          ) : null}
        </g>
      );
    } else if (st === "curly") {
      const top = COVERS_TOP.has(hw);
      const fringe: Array<[number, number, number]> = front
        ? [
            [-0.66, -0.5, 0.22],
            [-0.34, -0.6, 0.23],
            [0, -0.64, 0.24],
            [0.34, -0.6, 0.23],
            [0.66, -0.5, 0.22],
            [-0.86, -0.2, 0.2],
            [0.86, -0.2, 0.2],
          ].map(([x, y, r]) => [x! * R, y! * R, r! * R] as [number, number, number])
        : [
            [-0.12, -0.56, 0.22],
            [0.2, -0.64, 0.23],
            [0.52, -0.6, 0.22],
            [0.78, -0.44, 0.2],
            [-0.3, -0.3, 0.2],
            [-0.62, -0.42, 0.26],
          ].map(([x, y, r]) => [x! * R, y! * R, r! * R] as [number, number, number]);
      cap = (
        <g>
          {top ? <Cloud circles={curlyCloud(R, front, true)} color={hairC} light={light} /> : null}
          <Cloud circles={fringe} color={hairC} light={light} />
        </g>
      );
    }
    if (st === "braids") {
      capTop = front ? (
        <g>
          <Braid
            from={{ x: -0.9 * R, y: 0.3 * R }}
            to={{ x: -1.0 * R, y: 1.95 * R }}
            R={R}
            color={hairC}
            light={light}
            swing={-sway * 0.3}
          />
          <Braid
            from={{ x: 0.9 * R, y: 0.3 * R }}
            to={{ x: 1.0 * R, y: 1.95 * R }}
            R={R}
            color={hairC}
            light={light}
            swing={-sway * 0.3}
          />
        </g>
      ) : (
        <Braid
          from={{ x: -0.6 * R, y: 0.42 * R }}
          to={{ x: -0.72 * R, y: 1.98 * R }}
          R={R}
          color={hairC}
          light={light}
          swing={-sway * 0.4}
        />
      );
    }
  }

  // Facial hair
  let facial: React.ReactNode = null;
  const fhC = hairC;
  if (member.facialHair === "beard")
    facial = (
      <Shaded
        id={`${uid}-beard`}
        d={front ? blob(BEARD_F, R) : blob(BEARD_S, R)}
        fill={fhC}
        light={light}
        k={5}
      />
    );
  else if (member.facialHair === "stubble")
    facial = <path d={front ? blob(BEARD_F, R) : blob(BEARD_S, R)} fill={fhC} opacity={0.22} />;
  const stache = member.facialHair === "mustache" || member.facialHair === "beard";

  // Glasses
  let glasses: React.ReactNode = null;
  if (member.accessory === "glasses") {
    const gr = 0.25 * R * Math.max(1, es * 0.95);
    const frame = "#3A3240";
    const lens = (cx: number, sx: number, key: string) => (
      <g key={key}>
        <ellipse cx={cx} cy={eyeY} rx={gr * sx} ry={gr} fill="#FFFFFF" opacity={0.16} />
        <path
          d={`M ${fp({ x: cx - gr * sx * 0.45, y: eyeY - gr * 0.5 })} L ${fp({ x: cx - gr * sx * 0.05, y: eyeY - gr * 0.75 })}`}
          stroke="#FFFFFF"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
        />
        <ellipse cx={cx} cy={eyeY} rx={gr * sx} ry={gr} fill="none" stroke={frame} strokeWidth={4.5} />
      </g>
    );
    glasses = front ? (
      <g>
        {lens(-0.36 * R, 1, "l")}
        {lens(0.36 * R, 1, "r")}
        <path
          d={`M ${fp({ x: -0.36 * R + gr, y: eyeY - 2 })} Q ${fp({ x: 0, y: eyeY - gr * 0.5 })} ${fp({ x: 0.36 * R - gr, y: eyeY - 2 })}`}
          fill="none"
          stroke={frame}
          strokeWidth={4}
        />
        <path
          d={`M ${fp({ x: -0.36 * R - gr, y: eyeY - 3 })} L ${fp({ x: -0.92 * R, y: eyeY - 6 })}`}
          stroke={frame}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <path
          d={`M ${fp({ x: 0.36 * R + gr, y: eyeY - 3 })} L ${fp({ x: 0.92 * R, y: eyeY - 6 })}`}
          stroke={frame}
          strokeWidth={4}
          strokeLinecap="round"
        />
      </g>
    ) : (
      <g>
        <path
          d={`M ${fp({ x: -0.02 * R - gr, y: eyeY - 3 })} L ${fp({ x: -0.4 * R, y: eyeY - 6 })}`}
          stroke={frame}
          strokeWidth={4}
          strokeLinecap="round"
        />
        {lens(-0.02 * R, 1, "n")}
        {lens(0.6 * R, 0.78, "f")}
        <path
          d={`M ${fp({ x: -0.02 * R + gr, y: eyeY - 2 })} Q ${fp({ x: 0.3 * R, y: eyeY - gr * 0.45 })} ${fp({ x: 0.6 * R - gr * 0.78, y: eyeY - 2 })}`}
          fill="none"
          stroke={frame}
          strokeWidth={4}
        />
      </g>
    );
  }

  const brC = browOf(
    member.hair === "bald" && (member.hairColor === "white" || member.hairColor === "gray")
      ? HAIR.gray
      : hairC,
  );
  const browY = eyeY - ery - 0.14 * R - e.browRaise * R;
  const elder = member.build === "elder";

  return (
    <g>
      {front && showEars ? [ear(-0.94 * R, 0.14 * R, 1, "l"), ear(0.94 * R, 0.14 * R, -1, "r")] : null}
      <Shaded id={`${uid}-skull`} d={skull} fill={skin} light={light} k={0.16 * R}>
        <ellipse
          cx={-0.36 * R}
          cy={-0.5 * R}
          rx={0.2 * R}
          ry={0.12 * R}
          fill={lightOf(skin, 0.4)}
          opacity={member.hair === "bald" ? 0.9 : 0.5}
          transform={`rotate(-30 ${-0.36 * R} ${-0.5 * R})`}
        />
      </Shaded>
      {!front && showEars ? ear(-0.42 * R, 0.14 * R, -1, "s") : null}

      {/* Cheeks, nose */}
      {front ? (
        <>
          <Blush cx={-0.58 * R} cy={0.38 * R} rx={0.14 * R} ry={0.085 * R} amount={e.blush} />
          <Blush cx={0.58 * R} cy={0.38 * R} rx={0.14 * R} ry={0.085 * R} amount={e.blush} />
          <path
            d={`M ${fp({ x: -0.07 * R, y: 0.3 * R })} Q ${fp({ x: 0, y: 0.38 * R })} ${fp({ x: 0.07 * R, y: 0.3 * R })}`}
            fill="none"
            stroke={shadeOf(shadeOf(skin))}
            strokeWidth={3.5}
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <Blush cx={-0.14 * R} cy={0.38 * R} rx={0.14 * R} ry={0.085 * R} amount={e.blush} />
          <Blush cx={0.8 * R} cy={0.36 * R} rx={0.08 * R} ry={0.075 * R} amount={e.blush} />
          <path
            d={`M ${fp({ x: 0.5 * R, y: 0.12 * R })} Q ${fp({ x: 0.76 * R, y: 0.33 * R })} ${fp({ x: 0.52 * R, y: 0.4 * R })}`}
            fill={shadeOf(skin)}
            stroke={INK}
            strokeWidth={FINE}
            strokeLinecap="round"
          />
        </>
      )}
      {elder ? (
        <g stroke={INK} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.45}>
          {eyes.map((ey, i) => (
            <path
              key={i}
              d={`M ${fp({ x: ey.cx - ey.inner * erx * ey.sx * 1.35, y: eyeY + 0.02 * R })} l ${fp({ x: -ey.inner * 0.08 * R, y: -0.04 * R })} M ${fp({ x: ey.cx - ey.inner * erx * ey.sx * 1.35, y: eyeY + 0.1 * R })} l ${fp({ x: -ey.inner * 0.08 * R, y: 0.03 * R })}`}
            />
          ))}
          <path
            d={`M ${fp({ x: (fx - 0.2) * R, y: -0.5 * R })} Q ${fp({ x: fx * R, y: -0.56 * R })} ${fp({ x: (fx + 0.2) * R, y: -0.5 * R })}`}
          />
        </g>
      ) : null}

      {/* Eyes */}
      {eyes.map((ey, i) => (
        <Eye
          key={i}
          id={`${uid}-eye${i}`}
          cx={ey.cx}
          cy={eyeY}
          rx={erx * ey.sx}
          ry={ery}
          inner={ey.inner}
          cover={lid}
          tilt={e.lidTilt}
          lower={e.lower}
          look={look}
          pupil={e.pupil}
          skin={skin}
          lashes={lashes}
        />
      ))}

      {facial}
      {stache ? (
        <Shaded
          id={`${uid}-stache`}
          d={blob(STACHE, R, front ? 0 : 0.36, front ? 1 : 0.88)}
          fill={fhC}
          light={light}
          k={3}
          strokeWidth={FINE}
        />
      ) : null}
      <g transform={stache ? `translate(0 ${0.05 * R})` : undefined}>
        <Mouth
          id={`${uid}-mouth`}
          cx={mouthC.x}
          cy={mouthC.y}
          R={R}
          e={e}
          open={open}
          squeeze={front ? 1 : 0.9}
        />
      </g>

      {cap}
      {capTop}

      {/* Brows (over the fringe so expressions always read) */}
      {eyes.map((ey, i) => (
        <Brow
          key={i}
          cx={ey.cx + ey.inner * 0.02 * R}
          cy={browY - (i === 1 ? e.browAsym * R : 0)}
          half={0.2 * R * ey.sx}
          inner={ey.inner}
          tilt={e.browTilt}
          arch={e.browArch * R}
          w={0.11 * R}
          color={brC}
        />
      ))}
      {glasses}
      <Headwear {...props} hoodLike={hoodLike} />
    </g>
  );
};

/* ---------- Headwear ---------- */

const Headwear: React.FC<HeadProps & { hoodLike: boolean }> = ({ uid, member, d, front, light, accent }) => {
  const R = d.R;
  const hw = member.headwear;
  const cloth = CLOTH[member.outfitColor];
  const second = SECOND[member.outfitColor];
  switch (hw) {
    case "none":
      return null;
    case "crown": {
      const tips = [-0.78, -0.4, 0, 0.4, 0.78];
      const tipY = [-1.12, -1.2, -1.34, -1.2, -1.12];
      const path: Pt[] = [{ x: -0.82, y: -0.52 }];
      tips.forEach((x, i) => {
        path.push({ x, y: tipY[i]! });
        if (i < tips.length - 1) path.push({ x: x + 0.2, y: -0.86 });
      });
      path.push({ x: 0.82, y: -0.52 });
      const scale = front ? 1 : 0.86;
      const dx = front ? 0 : 0.1;
      const P2 = path.map((p) => ({ x: (p.x * scale + dx) * R, y: p.y * R }));
      const d2 =
        P2.map((p, i) => `${i ? "L" : "M"} ${fp(p)}`).join(" ") +
        ` Q ${fp({ x: dx * R, y: -0.44 * R })} ${fp(P2[0]!)} Z`;
      return (
        <g transform={front ? undefined : `rotate(-7 0 ${-0.6 * R})`}>
          <Shaded id={`${uid}-crown`} d={d2} fill={GOLD} light={light} k={5} />
          <path
            d={`M ${fp({ x: (-0.8 * scale + dx) * R, y: -0.66 * R })} Q ${fp({ x: dx * R, y: -0.58 * R })} ${fp({ x: (0.8 * scale + dx) * R, y: -0.66 * R })}`}
            fill="none"
            stroke={GOLD_DARK}
            strokeWidth={4}
          />
          {tips.map((x, i) => (
            <circle
              key={i}
              cx={(x * scale + dx) * R}
              cy={tipY[i]! * R - 0.05 * R}
              r={0.075 * R}
              fill={GOLD}
              stroke={INK}
              strokeWidth={FINE}
            />
          ))}
          <ellipse
            cx={dx * R}
            cy={-0.62 * R}
            rx={0.09 * R}
            ry={0.1 * R}
            fill="#C8423A"
            stroke={INK}
            strokeWidth={FINE}
          />
          <circle
            cx={(-0.45 * scale + dx) * R}
            cy={-0.63 * R}
            r={0.065 * R}
            fill={accent}
            stroke={INK}
            strokeWidth={2.5}
          />
          <circle
            cx={(0.45 * scale + dx) * R}
            cy={-0.63 * R}
            r={0.065 * R}
            fill={accent}
            stroke={INK}
            strokeWidth={2.5}
          />
          <path
            d={`M ${fp({ x: (-0.3 + dx) * R, y: -1.0 * R })} L ${fp({ x: (-0.36 + dx) * R, y: -0.8 * R })}`}
            stroke={lightOf(GOLD, 0.6)}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      );
    }
    case "laurel": {
      const leafC = "#5E9E45";
      const a = front ? { x: -0.98, y: -0.5 } : { x: -1.0, y: -0.36 };
      const c = front ? { x: 0, y: -0.36 } : { x: -0.05, y: -0.52 };
      const b = front ? { x: 0.98, y: -0.5 } : { x: 0.9, y: -0.6 };
      const at = (t2: number) => ({
        x: ((1 - t2) ** 2 * a.x + 2 * (1 - t2) * t2 * c.x + t2 * t2 * b.x) * R,
        y: ((1 - t2) ** 2 * a.y + 2 * (1 - t2) * t2 * c.y + t2 * t2 * b.y) * R,
      });
      const leaves: React.ReactNode[] = [];
      const N = 11;
      for (let i = 0; i < N; i++) {
        const t2 = i / (N - 1);
        const p = at(t2);
        const q = at(Math.min(1, t2 + 0.02));
        const tang = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        const out = t2 < 0.5 ? 180 : 0;
        for (const side of [-1, 1]) {
          const ang = tang + side * 38 + out;
          leaves.push(
            <ellipse
              key={`${i}${side}`}
              cx={p.x}
              cy={p.y}
              rx={0.17 * R}
              ry={0.075 * R}
              fill={side < 0 ? leafC : shadeOf(leafC)}
              stroke={INK}
              strokeWidth={2.4}
              transform={`rotate(${ang} ${p.x} ${p.y}) translate(${0.13 * R} 0)`}
            />,
          );
        }
      }
      return (
        <g>
          <path
            d={`M ${fp(at(0))} Q ${fp({ x: c.x * R, y: c.y * R })} ${fp(at(1))}`}
            fill="none"
            stroke={INK}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <path
            d={`M ${fp(at(0))} Q ${fp({ x: c.x * R, y: c.y * R })} ${fp(at(1))}`}
            fill="none"
            stroke="#3F7A33"
            strokeWidth={3}
            strokeLinecap="round"
          />
          {leaves}
          {!front ? (
            <path
              d={`M ${fp({ x: -1.0 * R, y: -0.36 * R })} q ${fp({ x: -0.18 * R, y: 0.3 * R })} ${fp({ x: -0.1 * R, y: 0.62 * R })}`}
              fill="none"
              stroke={accent}
              strokeWidth={6}
              strokeLinecap="round"
            />
          ) : null}
        </g>
      );
    }
    case "helmet": {
      const modern = member.outfit === "uniform" || member.outfit === "suit" || member.outfit === "casual";
      if (modern) {
        const olive = member.outfitColor === "green" || member.outfitColor === "brown" ? cloth : "#5F6B45";
        return (
          <g>
            <Shaded
              id={`${uid}-helm`}
              d={blob(front ? MODERN_F : MODERN_S, R)}
              fill={olive}
              light={light}
              k={6}
            />
            <path
              d={
                front
                  ? `M ${fp({ x: -1.12 * R, y: -0.3 * R })} Q 0 ${-0.42 * R} ${fp({ x: 1.12 * R, y: -0.3 * R })}`
                  : `M ${fp({ x: -1.1 * R, y: -0.08 * R })} Q ${fp({ x: 0, y: -0.42 * R })} ${fp({ x: 1.16 * R, y: -0.34 * R })}`
              }
              fill="none"
              stroke={INK}
              strokeWidth={2.5}
              opacity={0.6}
            />
            <path
              d={
                front
                  ? `M ${fp({ x: -0.9 * R, y: -0.25 * R })} Q ${fp({ x: -0.6 * R, y: 1.0 * R })} 0 ${1.05 * R} Q ${fp({ x: 0.6 * R, y: 1.0 * R })} ${fp({ x: 0.9 * R, y: -0.25 * R })}`
                  : `M ${fp({ x: -0.42 * R, y: -0.12 * R })} Q ${fp({ x: -0.2 * R, y: 0.9 * R })} ${fp({ x: 0.4 * R, y: 1.04 * R })}`
              }
              fill="none"
              stroke={LEATHER_STRAP}
              strokeWidth={4}
              opacity={0.9}
            />
            <Highlight
              c={{ x: -0.2 * R, y: -0.55 * R }}
              r={0.6 * R}
              color={olive}
              from={205}
              to={245}
              w={5}
            />
          </g>
        );
      }
      const metal = member.outfitColor === "gold" || member.outfitColor === "brown" ? BRONZE : STEEL;
      const crest =
        member.outfitColor === "white" ||
        member.outfitColor === "gray" ||
        member.outfitColor === "black" ||
        member.outfitColor === "gold"
          ? "#C8423A"
          : cloth;
      const crestShape = front
        ? blob(
            [
              [-0.2, -1.12],
              [-0.24, -1.5],
              [-0.12, -1.68],
              [0.12, -1.68],
              [0.24, -1.5],
              [0.2, -1.12],
            ],
            R,
          )
        : blob(CREST_S, R);
      return (
        <g>
          <Shaded id={`${uid}-crest`} d={crestShape} fill={crest} light={light} k={5} />
          <g stroke={INK} strokeWidth={2} opacity={0.4} fill="none">
            {front
              ? [-0.1, 0, 0.1].map((x) => (
                  <path
                    key={x}
                    d={`M ${fp({ x: x * R, y: -1.18 * R })} L ${fp({ x: x * 1.4 * R, y: -1.6 * R })}`}
                  />
                ))
              : [-0.7, -0.35, 0, 0.3].map((x) => (
                  <path
                    key={x}
                    d={`M ${fp({ x: x * R, y: -1.15 * R })} L ${fp({ x: (x - 0.06) * R, y: -1.5 * R })}`}
                  />
                ))}
          </g>
          <Shaded
            id={`${uid}-helm`}
            d={blob(front ? HELMET_F : HELMET_S, R)}
            fill={metal}
            light={light}
            k={6}
          />
          {front ? (
            <>
              <Shaded
                id={`${uid}-chk1`}
                d={blob(
                  [
                    [-1.06, -0.2],
                    [-1.02, 0.5],
                    [-0.74, 0.6],
                    [-0.72, -0.14],
                  ],
                  R,
                )}
                fill={metal}
                light={light}
                k={3}
              />
              <Shaded
                id={`${uid}-chk2`}
                d={blob(
                  [
                    [1.06, -0.2],
                    [1.02, 0.5],
                    [0.74, 0.6],
                    [0.72, -0.14],
                  ],
                  R,
                )}
                fill={metal}
                light={light}
                k={3}
              />
            </>
          ) : (
            <Shaded
              id={`${uid}-chk`}
              d={blob(
                [
                  [-0.66, -0.26],
                  [-0.18, -0.32],
                  [-0.1, 0.3],
                  [-0.3, 0.64],
                  [-0.58, 0.5],
                ],
                R,
              )}
              fill={metal}
              light={light}
              k={3}
            />
          )}
          <path
            d={
              front
                ? `M ${fp({ x: -0.82 * R, y: -0.5 * R })} Q 0 ${-0.6 * R} ${fp({ x: 0.82 * R, y: -0.5 * R })}`
                : `M ${fp({ x: -0.3 * R, y: -0.36 * R })} Q ${fp({ x: 0.4 * R, y: -0.6 * R })} ${fp({ x: 0.98 * R, y: -0.5 * R })}`
            }
            fill="none"
            stroke={shadeOf(metal)}
            strokeWidth={5}
          />
          <Highlight c={{ x: -0.1 * R, y: -0.5 * R }} r={0.62 * R} color={metal} from={210} to={250} w={5} />
        </g>
      );
    }
    case "hat": {
      const straw =
        member.outfit === "peasant" ||
        member.outfit === "tunic" ||
        member.outfit === "casual" ||
        member.outfit === "toga";
      const felt = straw ? "#DDBB66" : "#5B4636";
      const band = straw ? "#B6403A" : "#2F2A33";
      const brimRx = (straw ? 1.62 : 1.42) * R;
      const dx = front ? 0 : 0.1 * R;
      const crown = blob(
        [
          [-0.76, -0.52],
          [-0.74, -1.16],
          [-0.36, -1.36],
          [0, -1.24],
          [0.36, -1.36],
          [0.74, -1.16],
          [0.76, -0.52],
        ],
        R,
        front ? 0 : 0.1,
      );
      return (
        <g transform={front ? undefined : `rotate(-6 0 ${-0.5 * R})`}>
          <Shaded
            id={`${uid}-brim`}
            d={ellipsePath(dx, -0.52 * R, brimRx, 0.19 * R)}
            fill={felt}
            light={light}
            k={3}
          />
          <Shaded id={`${uid}-hatc`} d={crown} fill={felt} light={light} k={6}>
            <rect x={-0.9 * R + dx} y={-0.78 * R} width={1.8 * R} height={0.2 * R} fill={band} />
          </Shaded>
          {straw ? (
            <g stroke={shadeOf(felt)} strokeWidth={2} opacity={0.8}>
              {[-0.5, -0.2, 0.1, 0.4].map((x) => (
                <path
                  key={x}
                  d={`M ${fp({ x: x * R + dx, y: -1.1 * R })} L ${fp({ x: (x + 0.05) * R + dx, y: -0.82 * R })}`}
                />
              ))}
            </g>
          ) : null}
        </g>
      );
    }
    case "cap": {
      if (member.outfit === "uniform") {
        const capC = cloth;
        return (
          <g transform={front ? undefined : `translate(${0.06 * R} 0)`}>
            <Shaded
              id={`${uid}-capc`}
              d={blob(
                front
                  ? [
                      [-1.12, -0.95],
                      [-1.0, -1.22],
                      [0, -1.32],
                      [1.0, -1.22],
                      [1.12, -0.95],
                      [0.82, -0.55],
                      [-0.82, -0.55],
                    ]
                  : [
                      [-0.98, -0.52],
                      [-1.14, -1.04],
                      [-0.6, -1.28],
                      [0.4, -1.3],
                      [1.05, -1.1],
                      [0.84, -0.56],
                    ],
                R,
              )}
              fill={capC}
              light={light}
              k={6}
            >
              <rect x={-1.3 * R} y={-0.78 * R} width={2.6 * R} height={0.24 * R} fill={INK} opacity={0.75} />
            </Shaded>
            <Shaded
              id={`${uid}-visor`}
              d={
                front
                  ? `M ${fp({ x: -0.8 * R, y: -0.54 * R })} Q 0 ${-0.24 * R} ${fp({ x: 0.8 * R, y: -0.54 * R })} Z`
                  : blob(
                      [
                        [0.5, -0.54],
                        [1.32, -0.42],
                        [1.26, -0.32],
                        [0.56, -0.4],
                      ],
                      R,
                    )
              }
              fill="#2F2A33"
              light={light}
              k={2}
            />
            <circle
              cx={front ? 0 : 0.6 * R}
              cy={-0.92 * R}
              r={0.1 * R}
              fill={accent}
              stroke={INK}
              strokeWidth={2.5}
            />
          </g>
        );
      }
      return (
        <g>
          <Shaded id={`${uid}-capc`} d={blob(front ? CAP_F : CAP_S, R)} fill={cloth} light={light} k={6} />
          <Shaded
            id={`${uid}-visor`}
            d={
              front
                ? `M ${fp({ x: -0.86 * R, y: -0.42 * R })} Q 0 ${-0.1 * R} ${fp({ x: 0.86 * R, y: -0.42 * R })} Q 0 ${-0.5 * R} ${fp({ x: -0.86 * R, y: -0.42 * R })} Z`
                : blob(
                    [
                      [0.7, -0.52],
                      [1.52, -0.42],
                      [1.56, -0.32],
                      [0.82, -0.34],
                    ],
                    R,
                  )
            }
            fill={shadeOf(cloth)}
            light={light}
            k={2}
          />
          <circle
            cx={front ? 0 : 0.05 * R}
            cy={-1.19 * R}
            r={0.07 * R}
            fill={cloth}
            stroke={INK}
            strokeWidth={2.5}
          />
          {front ? null : (
            <path
              d={`M ${fp({ x: 0.05 * R, y: -1.18 * R })} Q ${fp({ x: 0.55 * R, y: -0.95 * R })} ${fp({ x: 0.75 * R, y: -0.45 * R })}`}
              fill="none"
              stroke={INK}
              strokeWidth={2}
              opacity={0.45}
            />
          )}
        </g>
      );
    }
    case "hood": {
      const c = member.outfit === "robe" || member.outfit === "peasant" ? cloth : shadeOf(cloth);
      const outer = blob(front ? HOOD_F : HOOD_S, R);
      const hole = front
        ? ellipsePath(0, 0.12 * R, 0.86 * R, 0.96 * R)
        : ellipsePath(0.34 * R, 0.14 * R, 0.76 * R, 0.93 * R);
      return (
        <g>
          <Shaded id={`${uid}-hood`} d={`${outer} ${hole}`} fill={c} light={light} k={7} evenOdd />
          <path
            d={hole}
            fill="none"
            stroke={shadeOf(c)}
            strokeWidth={6}
            opacity={0.7}
            transform={`translate(${-light.x * 3} ${-light.y * 3})`}
          />
          <path d={hole} fill="none" stroke={INK} strokeWidth={LINE} />
        </g>
      );
    }
    case "headscarf": {
      const outer = blob(front ? SCARF_F : SCARF_S, R);
      const hole = front
        ? ellipsePath(0, 0.1 * R, 0.82 * R, 0.9 * R)
        : ellipsePath(0.36 * R, 0.12 * R, 0.7 * R, 0.88 * R);
      const knot = front ? { x: 0.3 * R, y: 1.12 * R } : { x: 0.42 * R, y: 1.08 * R };
      return (
        <g>
          <Shaded id={`${uid}-scarf`} d={`${outer} ${hole}`} fill={second} light={light} k={6} evenOdd>
            {[0.3, 0.6].map((k) => (
              <path
                key={k}
                d={`M ${fp({ x: -1.1 * R, y: -0.2 * R + k * 0.4 * R })} Q ${fp({ x: 0, y: -1.2 * R + k * R })} ${fp({ x: 1.1 * R, y: -0.2 * R + k * 0.4 * R })}`}
                fill="none"
                stroke={lightOf(second, 0.35)}
                strokeWidth={3}
                opacity={0.6}
              />
            ))}
          </Shaded>
          <path d={hole} fill="none" stroke={INK} strokeWidth={LINE} />
          <g transform={`translate(${knot.x.toFixed(1)} ${knot.y.toFixed(1)})`}>
            <Shaded
              id={`${uid}-knot`}
              d={blob(
                [
                  [0, -0.04],
                  [0.2, 0.06],
                  [0.16, 0.46],
                  [0.04, 0.22],
                  [-0.08, 0.42],
                  [-0.16, 0.06],
                ],
                R,
              )}
              fill={second}
              light={light}
              k={3}
            />
          </g>
        </g>
      );
    }
    case "turban": {
      const c = member.outfitColor === "white" || member.outfitColor === "gold" ? CREAM : lightOf(cloth, 0.3);
      const dx = front ? 0 : 0.08;
      const jewel = { x: (front ? 0 : 0.62) * R, y: -0.66 * R };
      return (
        <g>
          <Shaded
            id={`${uid}-turban`}
            d={blob(TURBAN_F, R, dx, front ? 1 : 0.96)}
            fill={c}
            light={light}
            k={6}
          >
            <g stroke={shadeOf(c)} strokeWidth={5} fill="none" strokeLinecap="round">
              <path
                d={`M ${fp({ x: -0.98 * R, y: -0.52 * R })} Q ${fp({ x: -0.2 * R, y: -1.0 * R })} ${fp({ x: 0.7 * R, y: -1.3 * R })}`}
              />
              <path
                d={`M ${fp({ x: -0.7 * R, y: -0.42 * R })} Q ${fp({ x: 0.2 * R, y: -0.8 * R })} ${fp({ x: 1.04 * R, y: -0.98 * R })}`}
              />
              <path
                d={`M ${fp({ x: -0.9 * R, y: -0.86 * R })} Q ${fp({ x: -0.4 * R, y: -1.2 * R })} ${fp({ x: 0.1 * R, y: -1.38 * R })}`}
              />
            </g>
          </Shaded>
          <path
            d={`M ${fp({ x: jewel.x, y: jewel.y - 0.1 * R })} Q ${fp({ x: jewel.x - 0.1 * R, y: jewel.y - 0.6 * R })} ${fp({ x: jewel.x + 0.12 * R, y: jewel.y - 0.75 * R })}`}
            fill="none"
            stroke={INK}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <path
            d={`M ${fp({ x: jewel.x, y: jewel.y - 0.1 * R })} Q ${fp({ x: jewel.x - 0.1 * R, y: jewel.y - 0.6 * R })} ${fp({ x: jewel.x + 0.12 * R, y: jewel.y - 0.75 * R })}`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinecap="round"
          />
          <circle cx={jewel.x} cy={jewel.y} r={0.13 * R} fill={GOLD} stroke={INK} strokeWidth={FINE} />
          <circle cx={jewel.x} cy={jewel.y} r={0.07 * R} fill={accent} />
        </g>
      );
    }
    case "hard-hat": {
      const y = "#F2C12E";
      const brim = front
        ? `M ${fp({ x: -1.16 * R, y: -0.46 * R })} L ${fp({ x: 1.16 * R, y: -0.46 * R })} L ${fp({ x: 1.16 * R, y: -0.32 * R })} L ${fp({ x: -1.16 * R, y: -0.32 * R })} Z`
        : `M ${fp({ x: -1.14 * R, y: -0.44 * R })} L ${fp({ x: 1.0 * R, y: -0.44 * R })} Q ${fp({ x: 1.42 * R, y: -0.42 * R })} ${fp({ x: 1.44 * R, y: -0.32 * R })} L ${fp({ x: -1.14 * R, y: -0.32 * R })} Z`;
      return (
        <g>
          <Shaded id={`${uid}-hh`} d={blob(HARD_F, R, front ? 0 : 0.03)} fill={y} light={light} k={6}>
            <rect
              x={-0.1 * R + (front ? 0 : 0.03 * R)}
              y={-1.4 * R}
              width={0.2 * R}
              height={1.0 * R}
              fill={lightOf(y, 0.3)}
            />
          </Shaded>
          <Shaded id={`${uid}-hhb`} d={brim} fill={y} light={light} k={2} />
          <rect
            x={(front ? 0.35 : 0.45) * R}
            y={-0.88 * R}
            width={0.2 * R}
            height={0.14 * R}
            rx={0.03 * R}
            fill={accent}
            stroke={INK}
            strokeWidth={2}
          />
        </g>
      );
    }
    case "space-helmet": {
      const cx = front ? 0 : 0.06 * R;
      const cy = -0.08 * R;
      const r = 1.5 * R;
      return (
        <g>
          <circle cx={cx} cy={cy} r={r} fill="#BFE3F5" opacity={0.2} />
          <path
            d={`M ${fp({ x: cx - r * 0.62, y: cy - r * 0.5 })} A ${r * 0.8} ${r * 0.8} 0 0 1 ${fp({ x: cx + r * 0.1, y: cy - r * 0.8 })}`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={0.14 * R}
            strokeLinecap="round"
            opacity={0.65}
          />
          <circle cx={cx - r * 0.72} cy={cy - r * 0.18} r={0.07 * R} fill="#FFFFFF" opacity={0.7} />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={INK} strokeWidth={LINE} />
          <circle cx={cx} cy={cy} r={r - 5} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.5} />
        </g>
      );
    }
  }
  return null;
};

const LEATHER_STRAP = "#4A3A2A";
