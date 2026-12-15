/**
 * Faces of the cinematic stick look: white features on a black head. Oval eyes, white brows only when the
 * feeling needs them, a white mouth shape; ring eyes for shock and anger, "^ ^" eyes for joy. Head-local
 * units (centre 0,0, radius R, facing +x; the front view is centred). No rings or stray lines on the face.
 */
import React from "react";
import type { Expression } from "@strix/shared";
import { type P, smooth, Stroke } from "./draw";
import { ANGER, FACE, INK, TEAR } from "./look";

export type FaceOpts = {
  R: number;
  front: boolean;
  expression: Expression;
  /** Lip sync 0..1. */
  mouth: number;
  /** 0 open .. 1 closed. */
  blink: number;
  lookX: number;
  lookY: number;
  /** Laughing joy ("^ ^" eyes and a wide grin). */
  joy: boolean;
  /** Seconds (tears, sweat). */
  t: number;
};

/** Eye centres for a head (also used by glasses). */
export function eyeSpots(R: number, front: boolean, lookX = 0, lookY = 0): P[] {
  const lx = lookX * R * 0.05;
  const ly = lookY * R * 0.05;
  const y = -R * 0.1 + ly;
  return front
    ? [
        [-R * 0.3 + lx, y],
        [R * 0.3 + lx, y],
      ]
    : [
        [R * 0.16 + lx, y],
        [R * 0.56 + lx, y],
      ];
}

type Brow = { raise: number; tilt: number; arch: number; one?: boolean } | null;
const BROWS: Record<Expression, Brow> = {
  neutral: null,
  happy: null,
  sad: { raise: 0.02, tilt: -0.16, arch: 0 },
  angry: { raise: -0.04, tilt: 0.2, arch: 0 },
  surprised: { raise: 0.1, tilt: 0, arch: 0.06 },
  worried: { raise: 0.05, tilt: -0.17, arch: 0.02 },
  smug: { raise: 0.06, tilt: 0.04, arch: 0, one: true },
};

export const Face: React.FC<{ o: FaceOpts }> = ({ o }) => {
  const { R, front, expression: ex } = o;
  const sw = R * 0.075;
  const eyes = eyeSpots(R, front, o.lookX, o.lookY);
  const out: React.ReactNode[] = [];
  const closed = o.blink > 0.5;
  const ringEyes = ex === "surprised" || ex === "angry";
  const ex0 = eyes[0]!;
  const ex1 = eyes[1]!;
  const far = front ? 1 : 0.82; // the far eye is a little smaller in 3/4 view

  eyes.forEach(([x, y], i) => {
    const k = i === 0 ? far : 1;
    const key = `e${i}`;
    if (closed) {
      out.push(
        <Stroke
          key={key}
          d={`M${x - R * 0.1 * k},${y + R * 0.01}Q${x},${y + R * 0.06} ${x + R * 0.1 * k},${y + R * 0.01}`}
          w={sw * 0.85}
          c={FACE}
        />,
      );
      return;
    }
    if (o.joy || ex === "happy") {
      out.push(
        <Stroke
          key={key}
          d={`M${x - R * 0.12 * k},${y + R * 0.05}Q${x},${y - R * 0.15} ${x + R * 0.12 * k},${y + R * 0.05}`}
          w={sw}
          c={FACE}
        />,
      );
      return;
    }
    if (ringEyes) {
      const r = R * (ex === "surprised" ? 0.155 : 0.14) * k;
      out.push(<circle key={key} cx={x} cy={y} r={r} fill={INK} stroke={FACE} strokeWidth={sw * 0.85} />);
      out.push(
        <circle
          key={`${key}p`}
          cx={x + o.lookX * r * 0.25}
          cy={y + o.lookY * r * 0.25}
          r={r * 0.42}
          fill={FACE}
        />,
      );
      return;
    }
    if (ex === "smug") {
      // half-lidded: the lower half of the oval under a flat lid
      const rx = R * 0.09 * k;
      const ry = R * 0.11;
      out.push(
        <path
          key={key}
          d={`M${x - rx},${y - ry * 0.05}A${rx},${ry} 0 0 0 ${x + rx},${y - ry * 0.05}Z`}
          fill={FACE}
        />,
      );
      return;
    }
    const sq = ex === "sad" ? 0.85 : 1;
    out.push(
      <ellipse
        key={key}
        cx={x}
        cy={y + (ex === "sad" ? R * 0.02 : 0)}
        rx={R * 0.085 * k}
        ry={R * 0.118 * sq * (1 - o.blink * 0.8)}
        fill={FACE}
      />,
    );
  });

  // brows (white strokes), inner end toward the other eye
  const b = BROWS[ex];
  if (b) {
    eyes.forEach(([x, y], i) => {
      if (b.one && i === 0) return;
      const inner = i === 0 ? 1 : -1;
      const k = i === 0 ? far : 1;
      const bw = R * 0.17 * k;
      const by = y - R * (0.24 + b.raise) - (ringEyes ? R * 0.05 : 0);
      const yi = by + b.tilt * R * 0.5;
      const yo = by - b.tilt * R * 0.5;
      out.push(
        <Stroke
          key={`b${i}`}
          d={`M${x - inner * bw},${yo}Q${x},${by - b.arch * R - (yi + yo - 2 * by) * 0.1} ${x + inner * bw},${yi}`}
          w={sw * 0.9}
          c={FACE}
        />,
      );
    });
  }

  // mouth
  const mx = front ? 0 : R * 0.4;
  const my = R * 0.36;
  const mw = R * 0.2;
  const open = Math.max(0, Math.min(1, o.mouth));
  const talking = open > 0.06;
  if (o.joy || ex === "happy") {
    const h = R * (o.joy ? 0.2 : 0.1) + open * R * 0.16;
    const w = mw * (o.joy ? 1.35 : 1.15);
    out.push(
      <path
        key="m"
        d={`M${mx - w},${my - R * 0.03}Q${mx},${my + R * 0.01} ${mx + w},${my - R * 0.03}Q${mx + w * 0.92},${my + h} ${mx},${my + h}Q${mx - w * 0.92},${my + h} ${mx - w},${my - R * 0.03}Z`}
        fill={FACE}
      />,
    );
  } else if (ex === "surprised") {
    const ry = R * (0.11 + open * 0.06);
    out.push(<ellipse key="m" cx={mx} cy={my + R * 0.04} rx={R * 0.09} ry={ry} fill={FACE} />);
    out.push(<ellipse key="mi" cx={mx} cy={my + R * 0.04} rx={R * 0.045} ry={ry * 0.55} fill={INK} />);
  } else if (talking) {
    const h = R * 0.05 + open * R * 0.17;
    const w = mw * (ex === "angry" ? 1.05 : 0.9);
    const frown = ex === "sad" || ex === "worried" ? 1 : 0;
    out.push(
      <path
        key="m"
        d={`M${mx - w},${my + frown * R * 0.03}Q${mx},${my - R * 0.02 - frown * R * 0.04} ${mx + w},${my + frown * R * 0.03}Q${mx + w * 0.85},${my + h} ${mx},${my + h}Q${mx - w * 0.85},${my + h} ${mx - w},${my + frown * R * 0.03}Z`}
        fill={FACE}
      />,
    );
  } else {
    switch (ex) {
      case "sad":
        out.push(
          <Stroke
            key="m"
            d={`M${mx - mw * 0.9},${my + R * 0.06}Q${mx},${my - R * 0.08} ${mx + mw * 0.9},${my + R * 0.06}`}
            w={sw}
            c={FACE}
          />,
        );
        break;
      case "angry":
      case "worried": {
        const pts: P[] = [];
        const n = 4;
        for (let i = 0; i <= n; i++)
          pts.push([mx - mw + (i / n) * mw * 2, my + R * 0.03 + (i % 2 ? -1 : 1) * R * 0.035]);
        out.push(<Stroke key="m" d={smooth(pts)} w={sw} c={FACE} />);
        break;
      }
      case "smug":
        out.push(
          <Stroke
            key="m"
            d={`M${mx - mw * 0.9},${my + R * 0.02}Q${mx + mw * 0.1},${my + R * 0.07} ${mx + mw},${my - R * 0.07}`}
            w={sw}
            c={FACE}
          />,
        );
        break;
      default:
        out.push(
          <Stroke
            key="m"
            d={`M${mx - mw * 0.8},${my}Q${mx},${my + R * 0.1} ${mx + mw * 0.8},${my - R * 0.01}`}
            w={sw}
            c={FACE}
          />,
        );
    }
  }

  // feeling marks
  if (ex === "sad") {
    const u = (o.t * 0.45) % 1;
    const [tx, ty0] = front ? ex0 : ex1;
    const ty = ty0 + R * 0.16 + u * R * 0.45;
    const s = R * 0.055 * Math.min(1, u * 5) * (u > 0.85 ? (1 - u) / 0.15 : 1);
    if (s > 0.3)
      out.push(
        <path
          key="tear"
          d={`M${tx},${ty - s * 2}Q${tx + s * 1.1},${ty} ${tx},${ty + s}Q${tx - s * 1.1},${ty} ${tx},${ty - s * 2}Z`}
          fill={TEAR}
        />,
      );
  }
  if (ex === "worried") {
    const u = (o.t * 0.35) % 1;
    const sx = front ? R * 0.72 : -R * 0.42;
    const sy = -R * 0.5 + u * R * 0.25;
    const s = R * 0.06;
    out.push(
      <path
        key="sweat"
        d={`M${sx},${sy - s * 2}Q${sx + s * 1.1},${sy} ${sx},${sy + s}Q${sx - s * 1.1},${sy} ${sx},${sy - s * 2}Z`}
        fill={TEAR}
        opacity={0.9}
      />,
    );
  }
  if (ex === "angry") {
    const ax = front ? R * 0.55 : -R * 0.2;
    const ay = -R * 0.66;
    const s = R * 0.1 * (1 + 0.12 * Math.sin(o.t * 12));
    out.push(
      <Stroke
        key="vein"
        d={`M${ax - s},${ay - s * 0.3}Q${ax - s * 0.3},${ay - s * 0.3} ${ax - s * 0.3},${ay - s}M${ax + s},${ay - s * 0.3}Q${ax + s * 0.3},${ay - s * 0.3} ${ax + s * 0.3},${ay - s}M${ax - s},${ay + s * 0.3}Q${ax - s * 0.3},${ay + s * 0.3} ${ax - s * 0.3},${ay + s}M${ax + s},${ay + s * 0.3}Q${ax + s * 0.3},${ay + s * 0.3} ${ax + s * 0.3},${ay + s}`}
        w={sw * 0.7}
        c={ANGER}
      />,
    );
  }
  return <g>{out}</g>;
};
