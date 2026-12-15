/**
 * Dog, cat and bird: simpler rigs than people (body capsule, IK legs, head with eyes/brows/jaw, ears,
 * tail or wings), sized by KIND_HEIGHT, feet at (0,0), drawn facing right and mirrored for "left".
 * "front" keeps the body side-on and turns the face to the camera. Every action maps to the nearest
 * thing the animal can do (talk → jaw, cheer → jump, sad → ears and tail down, give → item in the mouth…).
 */
import React, { useId } from "react";
import { random } from "remotion";
import type { CartoonAction, CastMember } from "@strix/shared";
import { HeldProp } from "../props";
import { CHARACTER_HEIGHT, KIND_HEIGHT, type CharacterProps, type Expression } from "../types";
import { Disc, LimbFill, LimbInk, LIGHT, Shaded } from "./draw";
import { Brow, Eye, EXPRESSIONS } from "./face";
import {
  add,
  clamp,
  ellipsePath,
  easeInOut,
  fp,
  fract,
  ik2,
  lerpN,
  P,
  rot,
  smoothClosed,
  type Pt,
} from "./geom";
import { CLOTH, FINE, INK, lightOf, MOUTH_IN, shadeOf, TONGUE } from "./palette";
import { travelInfo } from "./person";
import { IMPLIED_EXPRESSION, settleAt } from "./pose";

/* ---------- Colours ---------- */

const DOG_FUR: Record<CastMember["hairColor"], string> = {
  black: "#3B3438",
  brown: "#B57B48",
  blonde: "#E4B868",
  red: "#C8743A",
  gray: "#9EA0A8",
  white: "#F2EEE8",
};
const CAT_FUR: Record<CastMember["hairColor"], string> = {
  black: "#3A3540",
  brown: "#8E6A4E",
  blonde: "#E8CF9A",
  red: "#E39047",
  gray: "#9C9DA6",
  white: "#F4F1EC",
};
const BEAK = "#F2A33A";

/* ---------- Pose ---------- */

type APose = {
  /** Body shift (x forward), crouch (units down, legs bend), lift (jump, feet too). */
  x: number;
  crouch: number;
  lift: number;
  /** Body pitch (deg, + = front down). */
  pitch: number;
  /** 0 stand … 1 sit. */
  sit: number;
  /** Head pitch (+ = nose down) and roll-like tilt (dog head tilt). */
  head: number;
  tilt: number;
  jaw: number;
  /** Ears: −1 flat/down … +1 perked up. */
  ear: number;
  /** Tail angle (deg up from straight back), wag amplitude (deg) and rate (Hz). */
  tail: number;
  wag: number;
  wagHz: number;
  /** Near front paw target offset from its rest spot (units), 0,0 = on the ground. */
  paw: Pt;
  /** Bird wings: raise (deg, + = up/out) and flap. */
  wing: number;
  flap: number;
  flapHz: number;
  lookX: number;
  lookY: number;
  gait: "walk" | "run" | null;
  /** Item placement: in the mouth, or on the ground in front. */
  item: "mouth" | "ground";
};

const A0: APose = {
  x: 0,
  crouch: 0,
  lift: 0,
  pitch: 0,
  sit: 0,
  head: 0,
  tilt: 0,
  jaw: 0,
  ear: 0,
  tail: 25,
  wag: 6,
  wagHz: 0.8,
  paw: P(0, 0),
  wing: 0,
  flap: 0,
  flapHz: 0,
  lookX: 0.4,
  lookY: 0,
  gait: null,
  item: "mouth",
};

const TAU = Math.PI * 2;
const sw = (t: number, period: number, ph = 0) => Math.sin((t / period) * TAU + ph);

function animalPose(
  action: CartoonAction,
  t: number,
  lt: number,
  gait: "walk" | "run" | null,
  gaitEnd: number | null,
): APose {
  const a = (p: Partial<APose>): APose => ({ ...A0, ...p });
  switch (action) {
    case "idle":
      return a({
        head: 3 * sw(lt, 5),
        tilt: 3 * sw(lt, 7.3),
        lookX: 0.4 + 0.4 * sw(lt, 6.1),
        ear: 0.1 * sw(lt, 3.3),
        x: 2 * sw(lt, 5.5),
      });
    case "talk":
      return a({ head: 4 * sw(lt, 0.9), tail: 35, wag: 14, wagHz: 1.6, ear: 0.3, lookX: 0.6 });
    case "explain":
      return a({
        sit: 1,
        head: 3 * sw(lt, 1.1),
        paw: P(14, -30 - 10 * Math.max(0, sw(lt, 1.6))),
        tail: 20,
        wag: 10,
        wagHz: 1.2,
        ear: 0.4,
        lookX: 0.6,
        wing: 200 + 15 * sw(lt, 1.6),
        flap: 0,
      });
    case "point":
      return a({
        paw: P(8, -34),
        tail: 2,
        wag: 1,
        head: -4,
        ear: 0.9,
        lookX: 1,
        x: 4,
        wing: 215,
        flap: 3,
        flapHz: 1,
      });
    case "wave":
      return a({
        sit: 1,
        paw: P(22, -78 + 10 * sw(lt, 0.7)),
        tail: 30,
        wag: 16,
        wagHz: 2,
        ear: 0.6,
        tilt: 6,
        wing: 118 + 26 * sw(lt, 0.7),
      });
    case "cheer": {
      const u = fract(lt / 0.9);
      const air = u > 0.2 && u < 0.8 ? Math.sin(Math.PI * ((u - 0.2) / 0.6)) : 0;
      const crouch =
        u <= 0.2
          ? Math.sin(Math.PI * (u / 0.2)) * 8
          : u >= 0.8
            ? Math.sin(Math.PI * ((u - 0.8) / 0.2)) * 8
            : 0;
      return a({
        lift: 34 * air,
        crouch,
        pitch: -8 * air,
        tail: 60,
        wag: 24,
        wagHz: 3,
        ear: 1,
        jaw: 0.5,
        head: -6,
        wing: 125,
        flap: 35,
        flapHz: 3.4,
      });
    }
    case "shocked": {
      const s = Math.max(0, settleAt(t));
      return a({
        lift: 26 * s,
        x: -10,
        pitch: -10,
        tail: 70,
        wag: 0,
        ear: 1,
        head: -8,
        jaw: 0.3,
        wing: 105,
        flap: 10,
        flapHz: 6,
      });
    }
    case "sad":
      return a({
        crouch: 10,
        head: 18 + 2 * sw(lt, 4),
        ear: -1,
        tail: -35,
        wag: 2,
        wagHz: 0.3,
        lookY: 0.6,
        lookX: 0.1,
        wing: -8,
        pitch: 4,
      });
    case "angry": {
      const tremble = Math.sin(t * TAU * 8) * 1.2;
      return a({
        crouch: 8,
        pitch: 7,
        x: 6 + tremble,
        head: 6,
        jaw: 0.28,
        ear: -0.5,
        tail: 50,
        wag: 0,
        lookX: 1,
        wing: 40,
        flap: 8,
        flapHz: 5,
      });
    }
    case "think":
      return a({
        sit: 1,
        tilt: 14 + 3 * sw(lt, 3),
        head: -6,
        lookX: 0.5,
        lookY: -0.8,
        ear: 0.2,
        tail: 10,
        wag: 3,
        wagHz: 0.4,
        wing: 175,
      });
    case "shrug": {
      const s = sw(lt, 2.4);
      return a({
        sit: 1,
        tilt: 10 * s,
        ear: 0.2 * s,
        head: -4,
        tail: 15,
        wag: 4,
        wing: 60 + 30 * Math.abs(s),
      });
    }
    case "nod":
      return a({ head: Math.max(0, sw(lt, 0.95)) * 16, tail: 30, wag: 10, wagHz: 1.2, ear: 0.3 });
    case "walk-in":
    case "walk-out":
    case "run": {
      if (gait)
        return a({
          gait,
          tail: gait === "run" ? 10 : 30,
          wag: gait === "run" ? 4 : 10,
          wagHz: 2,
          ear: gait === "run" ? -0.4 : 0.3,
          lookX: 0.8,
          wing: gait === "run" ? 40 : 0,
          flap: gait === "run" ? 30 : 0,
          flapHz: 4,
        });
      const p = animalPose("idle", t, lt, null, null);
      if (gaitEnd !== null) return { ...p, pitch: p.pitch + 6 * settleAt(t - gaitEnd) };
      return p;
    }
    case "give":
      return a({ sit: 1, head: 2, lookX: 1, tail: 35, wag: 14, wagHz: 1.8, ear: 0.4, x: 4 });
    case "fight": {
      const u = fract(lt / 0.8);
      const lunge = u < 0.25 ? easeInOut(u / 0.25) : 1 - easeInOut((u - 0.25) / 0.75);
      return a({
        crouch: 6,
        pitch: 8,
        x: 16 * lunge,
        jaw: 0.6 * lunge,
        head: 4,
        ear: -0.6,
        tail: 55,
        wag: 0,
        lookX: 1,
        wing: 90,
        flap: 40,
        flapHz: 4,
      });
    }
    case "bow":
      return a({
        pitch: 22 + 3 * sw(lt, 2.5),
        crouch: 2,
        head: 6,
        tail: 70,
        wag: 22,
        wagHz: 2.5,
        ear: 0.4,
        lookX: 0.8,
        wing: 25,
      });
    case "sit":
      return a({
        sit: 1,
        head: 2 * sw(lt, 5),
        tilt: 3 * sw(lt, 6.3),
        lookX: 0.4 + 0.3 * sw(lt, 6.8),
        tail: 0,
        wag: 5,
        wagHz: 0.5,
      });
    case "count-money":
      return a({
        sit: 1,
        head: 22 + 4 * Math.max(0, sw(lt, 0.7)),
        lookY: 1,
        lookX: 0.6,
        tail: 20,
        wag: 6,
        item: "ground",
      });
  }
  return A0;
}

/* ---------- Quadruped (dog, cat) ---------- */

type Quad = {
  hip: Pt;
  shoulder: Pt;
  sitHip: Pt;
  sitShoulder: Pt;
  bodyW: number;
  legW: number;
  upper: number;
  lower: number;
  paw: number;
  neck: Pt;
  headR: number;
  tailLen: number;
  tailW: number;
  tailCurl: number;
};

const DOG: Quad = {
  hip: P(-40, -80),
  shoulder: P(30, -82),
  sitHip: P(-20, -40),
  sitShoulder: P(12, -80),
  bodyW: 72,
  legW: 22,
  upper: 31,
  lower: 31,
  paw: 8,
  neck: P(36, -58),
  headR: 40,
  tailLen: 50,
  tailW: 13,
  tailCurl: 40,
};

const CAT: Quad = {
  hip: P(-34, -58),
  shoulder: P(22, -59),
  sitHip: P(-14, -30),
  sitShoulder: P(8, -58),
  bodyW: 48,
  legW: 13,
  upper: 22.5,
  lower: 22.5,
  paw: 6,
  neck: P(22, -36),
  headR: 29,
  tailLen: 76,
  tailW: 9,
  tailCurl: 80,
};

type QuadLook = { fur: string; light: string; ear: string; stripes: boolean };

const quadLook = (m: CastMember): QuadLook => {
  if (m.kind === "cat") {
    const fur = CAT_FUR[m.hairColor];
    return {
      fur,
      light: m.hairColor === "white" ? "#FFFFFF" : lightOf(fur, 0.55),
      ear: shadeOf(fur),
      stripes: m.hairColor === "red" || m.hairColor === "brown" || m.hairColor === "gray",
    };
  }
  const fur = DOG_FUR[m.hairColor];
  return {
    fur,
    light: m.hairColor === "white" ? "#FFFFFF" : lightOf(fur, 0.5),
    ear: m.hairColor === "white" ? "#C9A27E" : shadeOf(shadeOf(fur)),
    stripes: false,
  };
};

const Leg: React.FC<{
  root: Pt;
  target: Pt;
  q: Quad;
  bend: Pt;
  color: string;
  light: Pt;
  toeCol: string;
}> = ({ root, target, q, bend, color, light, toeCol }) => {
  const { joint, end } = ik2(root, target, q.upper, q.lower, bend);
  const pawC = add(end, P(q.paw * 0.45, 0));
  return (
    <g>
      <LimbInk pts={[root, joint, end]} w={q.legW} />
      <LimbFill pts={[root, joint, end]} w={q.legW} color={color} light={light} />
      <ellipse cx={pawC.x} cy={pawC.y} rx={q.paw * 1.45 + 4} ry={q.paw + 4} fill={INK} />
      <ellipse cx={pawC.x} cy={pawC.y} rx={q.paw * 1.45} ry={q.paw} fill={toeCol} />
      <path
        d={`M ${fp(add(pawC, P(q.paw * 0.55, q.paw * 0.1)))} l 0 ${q.paw * 0.6} M ${fp(add(pawC, P(q.paw * 1.0, q.paw * 0.05)))} l 0 ${q.paw * 0.55}`}
        stroke={INK}
        strokeWidth={2}
        opacity={0.35}
        strokeLinecap="round"
      />
    </g>
  );
};

const QuadHead: React.FC<{
  uid: string;
  cat: boolean;
  front: boolean;
  r: number;
  look: QuadLook;
  light: Pt;
  expression: Expression;
  blink: number;
  jaw: number;
  ear: number;
  lookX: number;
  lookY: number;
}> = ({ uid, cat, front, r, look, light, expression, blink, jaw, ear, lookX, lookY }) => {
  const e = EXPRESSIONS[expression];
  const open = clamp(jaw, 0, 1);
  const lid = clamp(e.lid * 0.6 + (1 - e.lid * 0.6) * blink, 0, 1);
  const es = e.eyeScale * (cat ? 1.1 : 1);
  const eyeY = cat ? -0.12 * r : -0.2 * r;
  const eyes = front
    ? [
        { x: -0.36 * r, sx: 1, inner: 1 },
        { x: 0.36 * r, sx: 1, inner: -1 },
      ]
    : cat
      ? [
          { x: 0.02 * r, sx: 1, inner: 1 },
          { x: 0.58 * r, sx: 0.8, inner: -1 },
        ]
      : [
          { x: 0.1 * r, sx: 1, inner: 1 },
          { x: 0.62 * r, sx: 0.8, inner: -1 },
        ];
  const ex = (cat ? 0.21 : 0.19) * r * es;
  const ey = (cat ? 0.25 : 0.23) * r * es;
  const browC = shadeOf(shadeOf(look.fur));
  const muzzleC = look.light;
  const pink = "#E07F86";

  const earRot = ear * -28;
  const dogEar = (root: Pt, flip: number, key: string, far: boolean) => (
    <g
      key={key}
      transform={`translate(${root.x} ${root.y}) rotate(${(flip * earRot).toFixed(1)}) scale(${flip} 1)`}
    >
      <Shaded
        id={`${uid}-ear${key}`}
        d={smoothClosed(
          [
            P(0, -2),
            P(r * 0.26, -r * 0.06),
            P(r * 0.16, r * 0.86),
            P(-r * 0.16, r * 1.02),
            P(-r * 0.32, r * 0.46),
          ],
          0.9,
        )}
        fill={far ? shadeOf(look.ear) : look.ear}
        light={light}
        k={4}
      />
    </g>
  );
  const catEar = (base: Pt, flip: number, key: string, far: boolean) => (
    <g
      key={key}
      transform={`translate(${base.x} ${base.y}) rotate(${(flip * (-ear * 10 + (ear < 0 ? 34 * -ear : 0))).toFixed(1)}) scale(${flip} 1)`}
    >
      <Shaded
        id={`${uid}-ear${key}`}
        d={`M ${-r * 0.34},${r * 0.12} Q ${-r * 0.32},${-r * 0.48} ${-r * 0.06},${-r * 0.66} Q ${r * 0.14},${-r * 0.3} ${r * 0.32},${r * 0.08} Z`}
        fill={far ? shadeOf(look.fur) : look.fur}
        light={light}
        k={3}
      />
      <path
        d={`M ${-r * 0.2},${r * 0.04} Q ${-r * 0.19},${-r * 0.3} ${-r * 0.06},${-r * 0.44} Q ${r * 0.06},${-r * 0.2} ${r * 0.15},${r * 0.04} Z`}
        fill={far ? shadeOf(pink) : pink}
        opacity={0.85}
      />
    </g>
  );
  const whiskers = (x0: number, y0: number, dir: number, key: string) => (
    <g key={key} stroke={INK} strokeWidth={2} opacity={0.5} strokeLinecap="round">
      <path
        d={`M ${x0},${y0} l ${dir * r * 0.55},${-r * 0.1} M ${x0},${y0 + r * 0.08} l ${dir * r * 0.55},${r * 0.06}`}
      />
    </g>
  );

  const parts: React.ReactNode[] = [];
  if (front) {
    if (cat)
      parts.push(
        catEar(P(-r * 0.56, -r * 0.6), 1, "l", false),
        catEar(P(r * 0.56, -r * 0.6), -1, "r", false),
      );
    else parts.push(dogEar(P(-r * 0.74, -r * 0.52), -1, "l", false));
    parts.push(
      <Shaded
        key="skull"
        id={`${uid}-skull`}
        d={ellipsePath(0, 0, r * (cat ? 1.08 : 1), r * 0.92)}
        fill={look.fur}
        light={light}
        k={r * 0.14}
      />,
    );
    if (!cat) parts.push(dogEar(P(r * 0.74, -r * 0.52), 1, "r", false));
    const my = cat ? 0.46 * r : 0.52 * r;
    if (open > 0.05) {
      parts.push(
        <ellipse
          key="mi"
          cx={0}
          cy={my + open * r * 0.12}
          rx={r * (cat ? 0.14 : 0.22)}
          ry={open * r * 0.2 + 2}
          fill={MOUTH_IN}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      parts.push(
        <ellipse
          key="tg"
          cx={0}
          cy={my + open * r * 0.22}
          rx={r * (cat ? 0.08 : 0.13)}
          ry={open * r * 0.08 + 1}
          fill={TONGUE}
        />,
      );
    }
    if (cat) {
      parts.push(
        <Shaded
          key="mz1"
          id={`${uid}-mz1`}
          d={ellipsePath(-r * 0.15, r * 0.32, r * 0.19, r * 0.15)}
          fill={muzzleC}
          light={light}
          k={2}
          strokeWidth={FINE}
        />,
      );
      parts.push(
        <Shaded
          key="mz2"
          id={`${uid}-mz2`}
          d={ellipsePath(r * 0.15, r * 0.32, r * 0.19, r * 0.15)}
          fill={muzzleC}
          light={light}
          k={2}
          strokeWidth={FINE}
        />,
      );
      parts.push(
        <path
          key="nose"
          d={`M ${-r * 0.1},${r * 0.14} L ${r * 0.1},${r * 0.14} L 0,${r * 0.25} Z`}
          fill={pink}
          stroke={INK}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />,
      );
      parts.push(whiskers(-r * 0.3, r * 0.3, -1, "wl"), whiskers(r * 0.3, r * 0.3, 1, "wr"));
    } else {
      parts.push(
        <Shaded
          key="mz"
          id={`${uid}-mz`}
          d={ellipsePath(0, r * 0.32, r * 0.48, r * 0.32)}
          fill={muzzleC}
          light={light}
          k={3}
          strokeWidth={FINE}
        />,
      );
      parts.push(
        <Disc key="nose" c={P(0, r * 0.18)} r={r * 0.16} color="#2E2830" light={light} outline={false} />,
      );
      parts.push(<path key="ml" d={`M 0,${r * 0.32} L 0,${r * 0.44}`} stroke={INK} strokeWidth={2.5} />);
    }
    if (open < 0.05) {
      const y = cat ? r * 0.42 : r * 0.44;
      parts.push(
        <path
          key="m"
          d={`M ${-r * 0.18},${y - e.curve * r * 0.5} Q ${-r * 0.09},${y + r * 0.09} 0,${y - 1} Q ${r * 0.09},${y + r * 0.09} ${r * 0.18},${y - e.curve * r * 0.5}`}
          fill="none"
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
        />,
      );
    }
  } else if (cat) {
    parts.push(catEar(P(r * 0.46, -r * 0.62), 1, "f", true));
    parts.push(
      <Shaded
        key="skull"
        id={`${uid}-skull`}
        d={ellipsePath(0, 0, r * 1.04, r * 0.9)}
        fill={look.fur}
        light={light}
        k={r * 0.14}
      />,
    );
    parts.push(catEar(P(-r * 0.3, -r * 0.62), 1, "n", false));
    if (open > 0.05) {
      parts.push(
        <ellipse
          key="mi"
          cx={r * 0.44}
          cy={r * 0.5 + open * r * 0.08}
          rx={r * 0.13}
          ry={r * 0.04 + open * r * 0.17}
          fill={MOUTH_IN}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      parts.push(
        <ellipse
          key="tg"
          cx={r * 0.44}
          cy={r * 0.56 + open * r * 0.14}
          rx={r * 0.08}
          ry={r * 0.03 + open * r * 0.06}
          fill={TONGUE}
        />,
      );
    }
    parts.push(
      <Shaded
        key="mz1"
        id={`${uid}-mz1`}
        d={ellipsePath(r * 0.3, r * 0.34, r * 0.19, r * 0.15)}
        fill={muzzleC}
        light={light}
        k={2}
        strokeWidth={FINE}
      />,
    );
    parts.push(
      <Shaded
        key="mz2"
        id={`${uid}-mz2`}
        d={ellipsePath(r * 0.58, r * 0.32, r * 0.16, r * 0.14)}
        fill={muzzleC}
        light={light}
        k={2}
        strokeWidth={FINE}
      />,
    );
    parts.push(
      <path
        key="nose"
        d={`M ${r * 0.34},${r * 0.15} L ${r * 0.54},${r * 0.15} L ${r * 0.44},${r * 0.26} Z`}
        fill={pink}
        stroke={INK}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />,
    );
    parts.push(whiskers(r * 0.7, r * 0.3, 1, "wr"), whiskers(r * 0.18, r * 0.32, -1, "wl"));
  } else {
    parts.push(dogEar(P(r * 0.3, -r * 0.72), 1, "f", true));
    parts.push(
      <Shaded
        key="skull"
        id={`${uid}-skull`}
        d={ellipsePath(0, 0, r, r * 0.9)}
        fill={look.fur}
        light={light}
        k={r * 0.14}
      />,
    );
    const chinY = r * 0.5 + open * r * 0.42;
    parts.push(
      <path
        key="mi"
        d={`M ${fp(P(r * 0.42, r * 0.38))} L ${fp(P(r * 1.26, r * 0.38))} L ${fp(P(r * 1.12, chinY))} L ${fp(P(r * 0.48, chinY + r * 0.06))} Z`}
        fill={MOUTH_IN}
        stroke={INK}
        strokeWidth={FINE}
        strokeLinejoin="round"
      />,
    );
    if (open > 0.1)
      parts.push(
        <ellipse
          key="tg"
          cx={r * 0.82}
          cy={chinY - r * 0.04}
          rx={r * 0.26}
          ry={r * 0.06 + open * r * 0.06}
          fill={TONGUE}
        />,
      );
    parts.push(
      <Shaded
        key="chin"
        id={`${uid}-chin`}
        d={ellipsePath(r * 0.78, chinY, r * 0.38, r * 0.13)}
        fill={muzzleC}
        light={light}
        k={2}
        strokeWidth={FINE}
      />,
    );
    parts.push(
      <Shaded
        key="mz"
        id={`${uid}-mz`}
        d={ellipsePath(r * 0.84, r * 0.22, r * 0.54, r * 0.31)}
        fill={muzzleC}
        light={light}
        k={3}
        strokeWidth={FINE}
      />,
    );
    parts.push(
      <Disc key="nose" c={P(r * 1.32, r * 0.1)} r={r * 0.17} color="#2E2830" light={light} outline={false} />,
    );
    parts.push(
      <path
        key="ml"
        d={`M ${fp(P(r * 1.26, r * 0.26))} Q ${fp(P(r * 1.12, r * 0.48 - e.curve * r * 0.4))} ${fp(P(r * 0.7, r * 0.46 - e.curve * r))}`}
        fill="none"
        stroke={INK}
        strokeWidth={3}
        strokeLinecap="round"
      />,
    );
  }
  if (look.stripes) {
    parts.push(
      <g
        key="stripes"
        stroke={shadeOf(shadeOf(look.fur))}
        strokeWidth={4}
        strokeLinecap="round"
        opacity={0.7}
      >
        <path
          d={`M ${-r * 0.16},${-r * 0.86} q ${r * 0.06},${r * 0.12} 0,${r * 0.24} M ${r * 0.1},${-r * 0.88} q ${r * 0.06},${r * 0.12} 0,${r * 0.24}`}
          fill="none"
        />
      </g>,
    );
  }
  eyes.forEach((eye, i) =>
    parts.push(
      <Eye
        key={`e${i}`}
        id={`${uid}-eye${i}`}
        cx={eye.x}
        cy={eyeY}
        rx={ex * eye.sx}
        ry={ey}
        inner={eye.inner}
        cover={lid}
        tilt={e.lidTilt}
        lower={e.lower}
        look={{ x: lookX, y: lookY + e.lookY }}
        pupil={(cat ? 1.05 : 1.2) * e.pupil}
        skin={look.fur}
        lashes={false}
      />,
    ),
  );
  eyes.forEach((eye, i) =>
    parts.push(
      <Brow
        key={`b${i}`}
        cx={eye.x}
        cy={eyeY - ey - 0.12 * r - e.browRaise * r}
        half={0.15 * r * eye.sx}
        inner={eye.inner}
        tilt={e.browTilt}
        arch={e.browArch * r}
        w={0.09 * r}
        color={browC}
      />,
    ),
  );
  if (!front && !cat) parts.push(dogEar(P(-r * 0.36, -r * 0.62), 1, "n", false));
  return <g>{parts}</g>;
};

const Quadruped: React.FC<CharacterProps & { cat: boolean }> = (props) => {
  const { member, action, facing, holding, mouth, blink, frame, fps, durationInFrames, seed, theme, cat } =
    props;
  const uid = `a${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const q = cat ? CAT : DOG;
  const look = quadLook(member);
  const mirror = facing === "left";
  const front = facing === "front";
  const t = frame / fps;
  const rnd = (k: string) => random(`animal:${seed}:${k}`);
  const lt = t * (0.9 + 0.2 * rnd("tempo")) + rnd("phase") * 10;
  const travel = travelInfo(action, frame, fps, durationInFrames);
  const ap = animalPose(action, t, lt, travel.gait, travel.gaitEnd);
  const L0: Pt = mirror ? { x: -LIGHT.x, y: LIGHT.y } : LIGHT;
  const expression =
    props.expression === "neutral" ? (IMPLIED_EXPRESSION[action] ?? "neutral") : props.expression;
  const breathe = sw(t + rnd("b") * 3, 2.6);

  // Body joints
  const sit = ap.sit;
  let hip = P(lerpN(q.hip.x, q.sitHip.x, sit) + ap.x, lerpN(q.hip.y, q.sitHip.y, sit) + ap.crouch - ap.lift);
  let shoulder = P(
    lerpN(q.shoulder.x, q.sitShoulder.x, sit) + ap.x,
    lerpN(q.shoulder.y, q.sitShoulder.y, sit) + ap.crouch * 0.6 - ap.lift + breathe * 0.8,
  );
  // pitch: + lowers the front, raises the rear
  const pitchK = Math.sin((ap.pitch * Math.PI) / 180) * (q.shoulder.x - q.hip.x) * 1.1;
  shoulder = add(shoulder, P(0, pitchK));
  hip = add(hip, P(0, -pitchK * (sit > 0.5 ? 0 : 0.3)));

  // Legs (gait)
  const restF = { near: P(q.shoulder.x + 4 + ap.x * 0.3, 0), far: P(q.shoulder.x - 8 + ap.x * 0.3, 0) };
  const restH = { near: P(q.hip.x - 2, 0), far: P(q.hip.x - 12, 0) };
  const pawLift = ap.lift > 0 ? ap.lift * 0.55 : 0;
  const pawY = -q.paw - pawLift;
  let fNear = add(restF.near, P(0, pawY));
  let fFar = add(restF.far, P(0, pawY));
  let hNear = add(restH.near, P(0, pawY));
  let hFar = add(restH.far, P(0, pawY));
  if (ap.gait) {
    const run = ap.gait === "run";
    const period = run ? 0.42 : 0.8;
    const ph = fract(t / period + rnd("g"));
    const stride = (run ? 56 : 34) * (cat ? 0.75 : 1) * clamp(travel.speed, 0.4, 1);
    const stance = run ? 0.4 : 0.62;
    const foot = (phase: number): Pt => {
      const p = fract(phase);
      if (p < stance) return P(stride / 2 - (p / stance) * stride, 0);
      const k = (p - stance) / (1 - stance);
      return P(-stride / 2 + easeInOut(k) * stride, -(run ? 22 : 14) * Math.sin(Math.PI * k));
    };
    const off = run ? [0, 0.1, 0.5, 0.6] : [0.25, 0.75, 0, 0.5];
    fNear = add(fNear, foot(ph + off[0]!));
    fFar = add(fFar, foot(ph + off[1]!));
    hNear = add(hNear, foot(ph + off[2]!));
    hFar = add(hFar, foot(ph + off[3]!));
    const bob = (run ? 7 : 2.5) * Math.sin(ph * TAU * 2);
    const rock = run ? 7 * Math.sin(ph * TAU) : 0;
    hip = add(hip, P(0, bob + rock * 0.6));
    shoulder = add(shoulder, P(0, bob - rock * 0.6));
  }
  // raised front paw (point / wave / explain)
  if (ap.paw.x !== 0 || ap.paw.y !== 0) {
    const base = sit > 0.5 ? P(q.sitShoulder.x + 8, pawY) : fNear;
    fNear = add(base, P(ap.paw.x * (cat ? 0.75 : 1), ap.paw.y * (cat ? 0.75 : 1)));
  }
  if (sit > 0.5) {
    fNear = ap.paw.x !== 0 || ap.paw.y !== 0 ? fNear : P(shoulder.x + 6, pawY);
    fFar = P(shoulder.x - 6, pawY);
  }

  // Head
  const neckRot = ap.head * 0.6;
  const headBase = add(
    shoulder,
    rot(P(q.neck.x * (sit > 0.5 ? 0.6 : 1), q.neck.y * (sit > 0.5 ? 1.1 : 1)), neckRot - ap.pitch * 0.5),
  );
  const headC = add(headBase, P(0, mouth * 2));
  const headRot = ap.head * 0.5 + ap.tilt - ap.pitch * 0.3;
  const jaw = Math.max(ap.jaw, mouth * 0.9, EXPRESSIONS[expression].open * 0.5);

  // Tail
  const tailBase = add(hip, P(-q.bodyW * 0.42, -q.bodyW * 0.15));
  const wag = ap.wag * Math.sin(t * TAU * ap.wagHz + seed);
  const ta = ap.tail + wag + (sit > 0.5 ? -20 : 0);
  const tdir = (deg: number) => P(-Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180));
  const tailPts: Pt[] = [tailBase];
  const N = 7;
  for (let i = 1; i <= N; i++) {
    const prev = tailPts[i - 1]!;
    const dir = tdir(ta + (q.tailCurl * (i - 1)) / (N - 1) - (cat ? 30 * Math.max(0, 1 - i / 3) : 0));
    tailPts.push(add(prev, P((dir.x * q.tailLen) / N, (dir.y * q.tailLen) / N)));
  }

  const farC = shadeOf(look.fur);
  const neckA = add(shoulder, P(q.bodyW * 0.1, -q.bodyW * 0.18));
  const neckB = add(headC, P(-q.headR * 0.3, q.headR * 0.35));
  const collarA = add(neckA, P((neckB.x - neckA.x) * 0.35, (neckB.y - neckA.y) * 0.35));
  const collarB = add(neckA, P((neckB.x - neckA.x) * 0.55, (neckB.y - neckA.y) * 0.55));

  // Item
  let item: React.ReactNode = null;
  const kind = holding ?? (action === "count-money" ? "coin" : undefined);
  if (kind) {
    const sc = cat ? 0.5 : 0.65;
    if (ap.item === "ground") {
      const at = P(shoulder.x + q.headR * 1.1, -2);
      item = (
        <g
          transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) scale(${sc})${mirror ? " scale(-1 1)" : ""}`}
        >
          <HeldProp kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} />
        </g>
      );
    } else {
      const m = front ? rot(P(0, q.headR * 0.55), headRot) : rot(P(q.headR * 0.85, q.headR * 0.58), headRot);
      const at = add(headC, m);
      item = (
        <g
          transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${front ? 70 : 90}) scale(${sc})${mirror ? " scale(-1 1)" : ""}`}
        >
          <HeldProp kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} />
        </g>
      );
    }
  }

  const haunch = sit > 0.5;
  const pawUp = ap.paw.y < -20;
  const nearFront = (
    <Leg
      root={add(shoulder, P(6, q.bodyW * 0.18))}
      target={fNear}
      q={q}
      bend={P(-1, pawUp ? -0.6 : 0.1)}
      color={look.fur}
      light={L0}
      toeCol={look.fur}
    />
  );
  const legRootF = (dx: number) => add(shoulder, P(dx, q.bodyW * 0.18));
  const legRootH = (dx: number) => add(hip, P(dx, q.bodyW * 0.12));
  return (
    <g transform={mirror ? "scale(-1 1)" : undefined}>
      {/* tail */}
      <LimbInk pts={tailPts} w={q.tailW} />
      <LimbFill pts={tailPts} w={q.tailW} color={look.fur} light={L0} />
      {cat && look.stripes ? (
        <LimbFill pts={tailPts.slice(N - 1)} w={q.tailW} color={shadeOf(shadeOf(look.fur))} light={L0} />
      ) : null}
      {/* far legs */}
      {haunch ? null : (
        <Leg root={legRootH(-6)} target={hFar} q={q} bend={P(1, 0)} color={farC} light={L0} toeCol={farC} />
      )}
      <Leg root={legRootF(-6)} target={fFar} q={q} bend={P(-1, 0.1)} color={farC} light={L0} toeCol={farC} />
      {/* body */}
      <LimbInk pts={[hip, shoulder]} w={q.bodyW} />
      <LimbFill pts={[hip, shoulder]} w={q.bodyW} color={look.fur} light={L0} />
      <ellipse
        cx={shoulder.x + q.bodyW * 0.18}
        cy={shoulder.y + q.bodyW * 0.12}
        rx={q.bodyW * 0.26}
        ry={q.bodyW * 0.3}
        fill={look.light}
        opacity={member.hairColor === "white" ? 0 : 0.9}
      />
      {look.stripes ? (
        <g stroke={shadeOf(shadeOf(look.fur))} strokeWidth={5} strokeLinecap="round" opacity={0.6}>
          {[0.25, 0.45, 0.65].map((k) => {
            const p = P(lerpN(hip.x, shoulder.x, k), lerpN(hip.y, shoulder.y, k) - q.bodyW * 0.42);
            return <path key={k} d={`M ${fp(p)} l ${-3} ${q.bodyW * 0.3}`} />;
          })}
        </g>
      ) : null}
      {/* near legs */}
      {haunch ? (
        <g>
          <Leg
            root={add(hip, P(10, 0))}
            target={P(hip.x + q.upper * 1.0, pawY)}
            q={q}
            bend={P(0.2, -1)}
            color={look.fur}
            light={L0}
            toeCol={look.fur}
          />
          <Shaded
            id={`${uid}-haunch`}
            d={ellipsePath(hip.x + 4, hip.y + 2, q.bodyW * 0.52, q.bodyW * 0.42)}
            fill={look.fur}
            light={L0}
            k={5}
          />
        </g>
      ) : (
        <Leg
          root={legRootH(4)}
          target={hNear}
          q={q}
          bend={P(1, 0)}
          color={look.fur}
          light={L0}
          toeCol={look.fur}
        />
      )}
      {pawUp ? null : nearFront}
      {/* neck + collar + head */}
      <LimbInk pts={[neckA, neckB]} w={q.headR * 0.95} />
      <LimbFill pts={[neckA, neckB]} w={q.headR * 0.95} color={look.fur} light={L0} />
      <LimbInk pts={[collarA, collarB]} w={q.headR * 1.0} />
      <LimbFill pts={[collarA, collarB]} w={q.headR * 1.0} color="#B6403A" light={L0} />
      <circle
        cx={(collarA.x + collarB.x) / 2 + 4}
        cy={(collarA.y + collarB.y) / 2 + q.headR * 0.5}
        r={q.headR * 0.14}
        fill={theme.accent}
        stroke={INK}
        strokeWidth={2.5}
      />
      <g transform={`translate(${headC.x.toFixed(1)} ${headC.y.toFixed(1)}) rotate(${headRot.toFixed(1)})`}>
        <QuadHead
          uid={uid}
          cat={cat}
          front={front}
          r={q.headR}
          look={look}
          light={rot(L0, -headRot)}
          expression={expression}
          blink={blink}
          jaw={jaw}
          ear={ap.ear}
          lookX={front ? ap.lookX * 0.3 : ap.lookX}
          lookY={ap.lookY}
        />
      </g>
      {pawUp ? nearFront : null}
      {item}
    </g>
  );
};

/* ---------- Bird ---------- */

const Bird: React.FC<CharacterProps> = (props) => {
  const { member, action, facing, holding, mouth, blink, frame, fps, durationInFrames, seed, theme } = props;
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const mirror = facing === "left";
  const front = facing === "front";
  const t = frame / fps;
  const rnd = (k: string) => random(`bird:${seed}:${k}`);
  const lt = t * (0.9 + 0.2 * rnd("tempo")) + rnd("phase") * 10;
  const travel = travelInfo(action, frame, fps, durationInFrames);
  const ap = animalPose(action, t, lt, travel.gait, travel.gaitEnd);
  const L0: Pt = mirror ? { x: -LIGHT.x, y: LIGHT.y } : LIGHT;
  const expression =
    props.expression === "neutral" ? (IMPLIED_EXPRESSION[action] ?? "neutral") : props.expression;
  const e = EXPRESSIONS[expression];
  const plume = CLOTH[member.outfitColor];
  const belly = member.outfitColor === "white" ? "#FFFFFF" : lightOf(plume, 0.55);
  const H = KIND_HEIGHT.bird * CHARACTER_HEIGHT;
  const k = H / 100;

  // Hops for walking, jumps for cheer
  let lift = ap.lift * 0.8;
  if (ap.gait)
    lift = Math.abs(Math.sin(t * Math.PI * (ap.gait === "run" ? 5 : 3))) * (ap.gait === "run" ? 22 : 14);
  const sitDown = ap.sit > 0.5 && action === "sit" ? 14 : 0;
  const pitch = ap.pitch * 0.8 + (ap.gait === "run" ? 10 : 0);
  const peck = action === "count-money" ? Math.max(0, Math.sin(lt * TAU * 1.4)) ** 4 : 0;
  const headPitch = ap.head * 0.7 + peck * 30;
  const jaw = clamp(Math.max(ap.jaw, mouth * 0.9, e.open * 0.4), 0, 1);
  const flap = ap.flap * Math.sin(t * TAU * ap.flapHz);
  const wingA = ap.wing + flap;
  const legH = 22 - sitDown;
  const bodyC = P(0, -50 + sitDown);
  const headC = P(front ? 0 : 20, -74 + sitDown);
  const tail = ap.tail * 0.4;

  const lid = clamp(e.lid + (1 - e.lid) * blink, 0, 1);
  const eyes = front ? [P(-9, -78 + sitDown), P(9, -78 + sitDown)] : [P(25, -80 + sitDown)];

  let item: React.ReactNode = null;
  const kind = holding ?? (action === "count-money" ? "coin" : undefined);
  if (kind) {
    const at = ap.item === "ground" ? P(36, -2) : front ? P(0, -62 + sitDown) : P(52, -70 + sitDown);
    item = (
      <g
        transform={`translate(${at.x} ${at.y}) rotate(${ap.item === "ground" ? 0 : 90}) scale(0.4)${mirror ? " scale(-1 1)" : ""}`}
      >
        <HeldProp kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} />
      </g>
    );
  }

  const wing = (pivot: Pt, flip: number, key: string, far: boolean) => (
    <g key={key} transform={`translate(${pivot.x} ${pivot.y}) scale(${flip} 1) rotate(${wingA.toFixed(1)})`}>
      <Shaded
        id={`${uid}-w${key}`}
        d={smoothClosed([P(4, -6), P(-8, -8), P(-36, 10), P(-46, 30), P(-20, 22), P(2, 10)], 0.8)}
        fill={far ? shadeOf(plume) : plume}
        light={L0}
        k={3}
      />
      <path d="M -24,16 L -40,26 M -16,12 L -32,24" stroke={INK} strokeWidth={2} opacity={0.4} />
    </g>
  );
  const legs = (
    <g stroke={BEAK} strokeWidth={4} strokeLinecap="round" fill="none">
      {(front ? [-8, 8] : [-6, 6]).map((x) => (
        <g key={x}>
          <path d={`M ${x},${-legH - 2} L ${x + (front ? 0 : 2)},0`} stroke={INK} strokeWidth={8} />
          <path d={`M ${x},${-legH - 2} L ${x + (front ? 0 : 2)},0`} />
          <path d={`M ${x - 7},1 L ${x + 9},1`} stroke={INK} strokeWidth={7} />
          <path d={`M ${x - 7},1 L ${x + 9},1`} />
        </g>
      ))}
    </g>
  );

  return (
    <g transform={`${mirror ? "scale(-1 1) " : ""}translate(0 ${(-lift).toFixed(1)}) scale(${k})`}>
      {sitDown ? null : legs}
      <g transform={`rotate(${pitch.toFixed(1)} 0 -40)`}>
        {/* tail */}
        <g transform={`translate(-26 -48) rotate(${(-tail).toFixed(1)})`}>
          <Shaded
            id={`${uid}-tail`}
            d={smoothClosed([P(4, -6), P(-30, -22), P(-36, -12), P(-30, 2), P(4, 6)], 0.6)}
            fill={shadeOf(plume)}
            light={L0}
            k={3}
          />
        </g>
        {front ? wing(P(-24, -58 + sitDown), 1, "l", false) : wing(P(4, -64 + sitDown), 1, "far", true)}
        {/* body + head as one outlined shape */}
        <circle cx={bodyC.x} cy={bodyC.y} r={31 + 2} fill={INK} />
        <g transform={`rotate(${headPitch.toFixed(1)} ${headC.x} ${headC.y + 10})`}>
          <circle cx={headC.x} cy={headC.y} r={22 + 2} fill={INK} />
        </g>
        <Shaded
          id={`${uid}-body`}
          d={ellipsePath(bodyC.x, bodyC.y, 31, 29)}
          fill={plume}
          light={L0}
          k={5}
          stroke={false}
        >
          <ellipse cx={front ? 0 : 8} cy={bodyC.y + 8} rx={front ? 18 : 20} ry={18} fill={belly} />
        </Shaded>
        <g transform={`rotate(${headPitch.toFixed(1)} ${headC.x} ${headC.y + 10})`}>
          <Shaded
            id={`${uid}-head`}
            d={ellipsePath(headC.x, headC.y, 22, 22)}
            fill={plume}
            light={L0}
            k={4}
            stroke={false}
          />
          {/* crest */}
          <g
            transform={action === "shocked" ? `rotate(20 ${headC.x - 4} ${headC.y - 20})` : undefined}
            fill={plume}
            stroke={INK}
            strokeWidth={FINE}
            strokeLinejoin="round"
          >
            <path d={`M ${headC.x - 10},${headC.y - 18} q -8,-12 -18,-12 q 8,4 10,14 Z`} />
            <path d={`M ${headC.x - 4},${headC.y - 21} q -2,-15 -12,-19 q 5,8 4,20 Z`} />
          </g>
          {/* beak */}
          {front ? (
            <g>
              <path
                d={`M ${-7},${headC.y + 4} L 7,${headC.y + 4} L 0,${headC.y + 14 + jaw * 4} Z`}
                fill={BEAK}
                stroke={INK}
                strokeWidth={FINE}
                strokeLinejoin="round"
              />
              {jaw > 0.1 ? (
                <path
                  d={`M ${-5},${headC.y + 6 + jaw * 4} L 5,${headC.y + 6 + jaw * 4} L 0,${headC.y + 12 + jaw * 9} Z`}
                  fill={shadeOf(BEAK)}
                  stroke={INK}
                  strokeWidth={2.5}
                />
              ) : null}
            </g>
          ) : (
            <g>
              <path
                d={`M ${headC.x + 16},${headC.y + 2} L ${headC.x + 34},${headC.y + 6 + jaw * 8} L ${headC.x + 16},${headC.y + 10 + jaw * 6} Z`}
                fill={MOUTH_IN}
                stroke={INK}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
              <path
                d={`M ${headC.x + 15},${headC.y - 4} Q ${headC.x + 30},${headC.y - 4} ${headC.x + 37},${headC.y + 4} L ${headC.x + 15},${headC.y + 5} Z`}
                fill={BEAK}
                stroke={INK}
                strokeWidth={FINE}
                strokeLinejoin="round"
              />
              <path
                d={`M ${headC.x + 15},${headC.y + 6 + jaw * 7} L ${headC.x + 31},${headC.y + 7 + jaw * 11} L ${headC.x + 15},${headC.y + 12 + jaw * 7} Z`}
                fill={shadeOf(BEAK)}
                stroke={INK}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            </g>
          )}
          {eyes.map((p, i) => (
            <Eye
              key={i}
              id={`${uid}-eye${i}`}
              cx={p.x}
              cy={p.y}
              rx={6 * e.eyeScale}
              ry={7 * e.eyeScale}
              inner={front ? (i ? -1 : 1) : -1}
              cover={lid}
              tilt={e.lidTilt}
              lower={e.lower}
              look={{ x: front ? 0 : ap.lookX, y: ap.lookY + e.lookY }}
              pupil={1.2 * e.pupil}
              skin={plume}
              lashes={false}
            />
          ))}
          {eyes.map((p, i) => (
            <Brow
              key={`b${i}`}
              cx={p.x}
              cy={p.y - 11 - e.browRaise * 22}
              half={5}
              inner={front ? (i ? -1 : 1) : -1}
              tilt={e.browTilt}
              arch={1}
              w={3}
              color={shadeOf(shadeOf(plume))}
            />
          ))}
        </g>
        {front ? wing(P(24, -58 + sitDown), -1, "r", false) : wing(P(-6, -60 + sitDown), 1, "near", false)}
        {item}
      </g>
    </g>
  );
};

export const Animal: React.FC<CharacterProps> = (props) => {
  if (props.member.kind === "bird") return <Bird {...props} />;
  const cat = props.member.kind === "cat";
  // Dog art is drawn at KIND_HEIGHT.dog; the cat at KIND_HEIGHT.cat (≈ 0.35 × 400 incl. ears).
  return <Quadruped {...props} cat={cat} />;
};
