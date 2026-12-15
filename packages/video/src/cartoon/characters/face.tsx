/**
 * Face features in head-local coordinates (origin at the head centre, radius R, +x toward the face in
 * 3/4 view): eyes with lids, brows, nose, mouth (expression shape + lip sync), blush.
 */
import React from "react";
import type { Expression } from "../types";
import { clamp, fp, type Pt } from "./geom";
import { BLUSH, EYE_WHITE, FINE, INK, MOUTH_IN, TONGUE } from "./palette";

export type ExprParams = {
  /** Brow lift (×R), tilt (deg, + = inner ends up), arch (×R). */
  browRaise: number;
  browTilt: number;
  browArch: number;
  /** Smug: one brow up (×R). */
  browAsym: number;
  /** Upper lid cover 0..1, tilt (deg, + = inner corner lower), lower-lid smile 0..1. */
  lid: number;
  lidTilt: number;
  lower: number;
  eyeScale: number;
  pupil: number;
  /** Mouth width (×R), corner lift (×R, + = smile), opening 0..1, one-sided lift (×R), round "o". */
  mw: number;
  curve: number;
  open: number;
  asym: number;
  round: boolean;
  teeth: boolean;
  blush: number;
  /** Look offset added to the gaze. */
  lookY: number;
};

const BASE: ExprParams = {
  browRaise: 0,
  browTilt: 0,
  browArch: 0.05,
  browAsym: 0,
  lid: 0.1,
  lidTilt: 0,
  lower: 0,
  eyeScale: 1,
  pupil: 1,
  mw: 0.34,
  curve: 0.06,
  open: 0,
  asym: 0,
  round: false,
  teeth: true,
  blush: 0.25,
  lookY: 0,
};

export const EXPRESSIONS: Record<Expression, ExprParams> = {
  neutral: BASE,
  happy: {
    ...BASE,
    browRaise: 0.05,
    browArch: 0.08,
    lid: 0.04,
    lower: 0.42,
    mw: 0.5,
    curve: 0.2,
    open: 0.42,
    blush: 0.55,
  },
  sad: {
    ...BASE,
    browRaise: 0.03,
    browTilt: 18,
    browArch: 0.02,
    lid: 0.3,
    lidTilt: -12,
    mw: 0.3,
    curve: -0.13,
    blush: 0.2,
    lookY: 0.35,
  },
  angry: {
    ...BASE,
    browRaise: -0.07,
    browTilt: -24,
    browArch: 0,
    lid: 0.3,
    lidTilt: 16,
    mw: 0.4,
    curve: -0.1,
    open: 0.26,
    blush: 0.15,
  },
  surprised: {
    ...BASE,
    browRaise: 0.15,
    browArch: 0.1,
    lid: 0,
    eyeScale: 1.14,
    pupil: 0.72,
    mw: 0.24,
    curve: 0,
    open: 0.6,
    round: true,
    teeth: false,
    blush: 0.2,
  },
  worried: {
    ...BASE,
    browRaise: 0.06,
    browTilt: 20,
    browArch: 0.03,
    lid: 0.12,
    lidTilt: -6,
    mw: 0.3,
    curve: -0.08,
    open: 0.12,
    asym: 0.04,
    blush: 0.2,
  },
  smug: {
    ...BASE,
    browRaise: 0.02,
    browAsym: 0.09,
    browTilt: -6,
    lid: 0.45,
    lidTilt: 4,
    mw: 0.36,
    curve: 0.08,
    asym: 0.12,
    blush: 0.3,
  },
};

/** Eye with upper lid (expression + blink), optional smiling lower lid, pupil and catch-light. */
export const Eye: React.FC<{
  id: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  /** +1 when the inner corner (toward the nose) is on +x. */
  inner: number;
  cover: number;
  tilt: number;
  lower: number;
  look: Pt;
  pupil: number;
  skin: string;
  lashes: boolean;
}> = ({ id, cx, cy, rx, ry, inner, cover, tilt, lower, look, pupil, skin, lashes }) => {
  if (cover > 0.9) {
    // Closed: a soft downward arc (lash line).
    return (
      <path
        d={`M ${fp({ x: cx - rx * 1.05, y: cy + ry * 0.05 })} Q ${fp({ x: cx, y: cy + ry * 0.6 })} ${fp({ x: cx + rx * 1.05, y: cy + ry * 0.05 })}`}
        fill="none"
        stroke={INK}
        strokeWidth={4}
        strokeLinecap="round"
      />
    );
  }
  const top = cy - ry;
  const lidY = top + 2 * ry * cover;
  const tOff = Math.tan((tilt * Math.PI) / 180) * rx;
  const xIn = cx + inner * rx * 1.2;
  const xOut = cx - inner * rx * 1.2;
  const yIn = lidY + tOff;
  const yOut = lidY - tOff;
  const sag = ry * 0.25 * (1 - cover);
  const lid = `M ${fp({ x: xOut, y: top - ry })} L ${fp({ x: xIn, y: top - ry })} L ${fp({ x: xIn, y: yIn })} Q ${fp({ x: cx, y: lidY + sag })} ${fp({ x: xOut, y: yOut })} Z`;
  const lidEdge = `M ${fp({ x: xIn, y: yIn })} Q ${fp({ x: cx, y: lidY + sag })} ${fp({ x: xOut, y: yOut })}`;
  const pr = rx * 0.66 * pupil;
  const px = cx + clamp(look.x, -1, 1) * rx * 0.36;
  const py = cy + clamp(look.y, -1, 1) * ry * 0.3 + ry * 0.05;
  const lowTop = cy + ry - 2 * ry * lower;
  return (
    <g>
      <clipPath id={id}>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} />
      </clipPath>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={EYE_WHITE} />
      <g clipPath={`url(#${id})`}>
        <circle cx={px} cy={py} r={pr} fill={INK} />
        <circle cx={px - pr * 0.35} cy={py - pr * 0.38} r={pr * 0.34} fill="#FFFFFF" />
        {lower > 0.01 ? (
          <ellipse
            cx={cx}
            cy={lowTop + ry * 1.25}
            rx={rx * 1.7}
            ry={ry * 1.25}
            fill={skin}
            stroke={INK}
            strokeWidth={FINE}
          />
        ) : null}
        <path d={lid} fill={skin} />
        <path d={lidEdge} fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
      </g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={INK} strokeWidth={FINE} />
      {lashes ? (
        <path
          d={`M ${fp({ x: cx - inner * rx * 0.85, y: Math.min(yOut, cy - ry * 0.55) })} l ${fp({ x: -inner * rx * 0.45, y: -ry * 0.32 })}`}
          stroke={INK}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
      ) : null}
    </g>
  );
};

/** Brow: a thick arched stroke; tilt rotates it about its centre with the inner end up for + values. */
export const Brow: React.FC<{
  cx: number;
  cy: number;
  half: number;
  inner: number;
  tilt: number;
  arch: number;
  w: number;
  color: string;
}> = ({ cx, cy, half, inner, tilt, arch, w, color }) => {
  const a = (-tilt * inner * Math.PI) / 180;
  const rotP = (x: number, y: number) => ({
    x: cx + x * Math.cos(a) - y * Math.sin(a),
    y: cy + x * Math.sin(a) + y * Math.cos(a),
  });
  const p0 = rotP(-half, 0);
  const p1 = rotP(half, 0);
  const c = rotP(0, -arch);
  return (
    <path
      d={`M ${fp(p0)} Q ${fp(c)} ${fp(p1)}`}
      fill="none"
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
    />
  );
};

/** Mouth at (cx, cy): expression shape opened by `open` (0..1, lip sync included). */
export const Mouth: React.FC<{
  id: string;
  cx: number;
  cy: number;
  R: number;
  e: ExprParams;
  open: number;
  squeeze: number;
}> = ({ id, cx, cy, R, e, open, squeeze }) => {
  const w = e.mw * R * (1 - 0.2 * open) * squeeze;
  const lift = e.curve * R;
  const cL = lift - e.asym * R * 0.3;
  const cR = lift + e.asym * R;
  const L = { x: cx - w / 2, y: cy - cL };
  const Rr = { x: cx + (w / 2) * 1, y: cy - cR };
  if (e.round && open > 0.05) {
    const ry = Math.max(3, open * R * 0.3);
    const rx = Math.max(4, w * 0.42);
    return (
      <g>
        <ellipse cx={cx} cy={cy + ry * 0.4} rx={rx} ry={ry} fill={MOUTH_IN} stroke={INK} strokeWidth={FINE} />
        <ellipse cx={cx} cy={cy + ry * 0.95} rx={rx * 0.6} ry={ry * 0.4} fill={TONGUE} />
      </g>
    );
  }
  if (open < 0.06) {
    const mid = { x: cx + (cR - cL) * 0.1, y: cy + lift * 0.9 };
    return (
      <path
        d={`M ${fp(L)} Q ${fp(mid)} ${fp(Rr)}`}
        fill="none"
        stroke={INK}
        strokeWidth={4}
        strokeLinecap="round"
      />
    );
  }
  const h = open * R * 0.5;
  const topC = { x: cx, y: cy - lift * 0.15 + (lift < 0 ? -lift * 0.5 : 0) };
  const botC = { x: cx, y: cy + h + Math.max(0, lift) * 0.9 };
  const d = `M ${fp(L)} Q ${fp(topC)} ${fp(Rr)} Q ${fp(botC)} ${fp(L)} Z`;
  const tH = Math.min(h * 0.45, R * 0.12);
  return (
    <g>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={MOUTH_IN} />
      <g clipPath={`url(#${id})`}>
        <ellipse cx={cx} cy={botC.y - h * 0.1} rx={w * 0.32} ry={h * 0.45 + 2} fill={TONGUE} />
        {e.teeth ? (
          <path
            d={`M ${fp({ x: L.x, y: L.y - 4 })} Q ${fp({ x: topC.x, y: topC.y - 4 })} ${fp({ x: Rr.x, y: Rr.y - 4 })} L ${fp({ x: Rr.x, y: Rr.y + tH })} Q ${fp({ x: topC.x, y: topC.y + tH })} ${fp({ x: L.x, y: L.y + tH })} Z`}
            fill="#FFFFFF"
          />
        ) : null}
      </g>
      <path d={d} fill="none" stroke={INK} strokeWidth={FINE + 0.5} strokeLinejoin="round" />
    </g>
  );
};

export const Blush: React.FC<{ cx: number; cy: number; rx: number; ry: number; amount: number }> = ({
  cx,
  cy,
  rx,
  ry,
  amount,
}) =>
  amount > 0.02 ? <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={BLUSH} opacity={0.5 * amount} /> : null;
