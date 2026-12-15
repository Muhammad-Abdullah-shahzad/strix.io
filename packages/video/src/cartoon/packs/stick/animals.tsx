/**
 * Animals in the cinematic stick look: black silhouettes with white faces and the rim light, one accent in
 * the cast colour (collar, wing, bow tie). Same conventions as people: feet at (0,0), facing right (mirrored
 * for left; "front" draws the side view for four-legged animals; the owl is always seen from the front and
 * looks toward its facing). Sizes follow KIND_HEIGHT and the stage's HEAD anchors. Every action maps onto a
 * few readable motions: hops, head tilts, tail wags, gaits, wing poses taken from the person rig.
 */
import React from "react";
import type { CartoonAction, Expression } from "@strix/shared";
import { actionTravel, type CharacterProps } from "../../types";
import type { TimeOfDay } from "@strix/shared";
import {
  ell,
  type Grads,
  LIGHT,
  mix,
  type P,
  RIM,
  RimFill,
  RimStroke,
  rnd,
  shade,
  smooth,
  Stroke,
  useGrads,
} from "./draw";
import { StickHeldProp } from "./held";
import { COLORS, FACE, INK, INK_FAR, TEAR } from "./look";
import { type Arm, IMPLIED, poseAt } from "./pose";

const TAU = Math.PI * 2;
const wave = (t: number, period: number, phase = 0) => Math.sin((t / period) * TAU + phase);
const fract = (x: number) => x - Math.floor(x);

/** Whole-body motion an action gives an animal. */
type Motion = {
  lift: number;
  crouch: number;
  lean: number;
  head: number;
  wag: number;
  wagAmp: number;
  gait: "walk" | "run" | null;
  phase: number;
  tailDown: boolean;
  sit: boolean;
  bow: number;
  spikes: boolean;
  paw: number;
  flap: number;
};

function motionOf(
  action: CartoonAction,
  t: number,
  lt: number,
  gait: "walk" | "run" | null,
  rk: number,
): Motion {
  const m: Motion = {
    lift: 0,
    crouch: 0,
    lean: 0,
    head: 2 * wave(lt, 4.3),
    wag: wave(lt, 1.1),
    wagAmp: 0.35,
    gait,
    phase: fract(t / (gait === "run" ? 0.42 : 0.7) + rk),
    tailDown: false,
    sit: false,
    bow: 0,
    spikes: false,
    paw: 0,
    flap: 0,
  };
  switch (action) {
    case "talk":
    case "explain":
      m.head = 6 * Math.abs(wave(lt, 0.9));
      m.wagAmp = 0.6;
      m.wag = wave(lt, 0.45);
      break;
    case "point":
      m.lean = 6;
      m.head = -4;
      m.wagAmp = 0.2;
      m.paw = 0.6;
      break;
    case "wave":
      m.paw = 0.6 + 0.4 * wave(lt, 0.5);
      m.wag = wave(lt, 0.3);
      m.wagAmp = 1;
      m.flap = 0.6 + 0.4 * wave(lt, 0.35);
      break;
    case "cheer": {
      const u = fract(lt / 0.8);
      m.lift = u < 0.6 ? Math.sin(Math.PI * (u / 0.6)) * 40 : 0;
      m.crouch = u >= 0.6 ? Math.sin(Math.PI * ((u - 0.6) / 0.4)) * 8 : 0;
      m.wag = wave(lt, 0.25);
      m.wagAmp = 1;
      m.head = -8;
      m.flap = Math.abs(wave(lt, 0.3));
      break;
    }
    case "shocked": {
      const hop = t < 0.45 ? Math.sin(Math.PI * (t / 0.45)) : 0;
      m.lift = 36 * hop;
      m.lean = -8;
      m.head = -10;
      m.spikes = true;
      m.wagAmp = 0.05;
      m.flap = hop;
      break;
    }
    case "sad":
      m.head = 18;
      m.lean = 3;
      m.tailDown = true;
      m.wagAmp = 0.08;
      m.crouch = 6;
      break;
    case "angry":
      m.lean = 8;
      m.head = 4 + 3 * Math.sin(t * TAU * 5);
      m.spikes = true;
      m.wagAmp = 0.1;
      m.crouch = 8;
      break;
    case "think":
      m.head = -14 + 3 * wave(lt, 3);
      m.wagAmp = 0.2;
      break;
    case "shrug":
      m.head = -10 * Math.abs(wave(lt, 2.4));
      m.flap = 0.4;
      break;
    case "nod":
      m.head = 14 * Math.max(0, wave(lt, 0.9));
      break;
    case "give":
      m.lean = 5;
      m.head = 6;
      m.paw = 0.4;
      break;
    case "fight": {
      const lunge = Math.max(0, wave(lt, 0.9)) ** 3;
      m.lean = 6 + 10 * lunge;
      m.crouch = 10;
      m.spikes = true;
      m.head = -4;
      m.wag = wave(lt, 0.3);
      m.wagAmp = 0.3;
      break;
    }
    case "bow":
      m.bow = 0.5 + 0.5 * Math.max(0, wave(lt, 3.4));
      m.wag = wave(lt, 0.35);
      m.wagAmp = 0.9;
      break;
    case "sit":
      m.sit = true;
      m.wagAmp = 0.25;
      break;
    case "count-money":
      m.head = 16;
      m.wagAmp = 0.4;
      break;
    default:
      break;
  }
  if (gait) {
    const bob = gait === "run" ? 10 : 4;
    m.lift += Math.abs(Math.sin(m.phase * TAU)) * bob;
    m.lean += gait === "run" ? 4 : 0;
    m.wag = wave(t, 0.3);
    m.wagAmp = 0.7;
  }
  return m;
}

/* ---------- shared drawing ---------- */

type Lit = { g: Grads; rim: string; mir: number };
/** Rim offset toward the light, in a group rotated by `rot` degrees (and mirrored by `mir`). */
const litOff = (l: Lit, amt: number, rot = 0): P => {
  const lx = LIGHT[0] * l.mir;
  const ly = LIGHT[1];
  const c = Math.cos((-rot * Math.PI) / 180);
  const s = Math.sin((-rot * Math.PI) / 180);
  return [(lx * c - ly * s) * amt, (lx * s + ly * c) * amt];
};

/** White eyes for an animal: ovals, closed arcs, "^" joy arcs or ring eyes. */
const Eyes: React.FC<{ eyes: P[]; r: number; ex: Expression; blink: number; joy: boolean; look?: P }> = ({
  eyes,
  r,
  ex,
  blink,
  joy,
  look = [0, 0],
}) => (
  <g>
    {eyes.map(([x, y], i) => {
      const k = eyes.length > 1 && i === 0 ? 0.85 : 1;
      if (blink > 0.5)
        return (
          <Stroke
            key={i}
            d={`M${x - r * k},${y}Q${x},${y + r * 0.6} ${x + r * k},${y}`}
            w={r * 0.55}
            c={FACE}
          />
        );
      if (joy || ex === "happy")
        return (
          <Stroke
            key={i}
            d={`M${x - r * 1.05 * k},${y + r * 0.4}Q${x},${y - r * 1.2} ${x + r * 1.05 * k},${y + r * 0.4}`}
            w={r * 0.6}
            c={FACE}
          />
        );
      if (ex === "surprised" || ex === "angry")
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={r * 1.15 * k} fill={INK} stroke={FACE} strokeWidth={r * 0.45} />
            <circle cx={x + look[0] * r * 0.3} cy={y + look[1] * r * 0.3} r={r * 0.45 * k} fill={FACE} />
          </g>
        );
      return (
        <ellipse
          key={i}
          cx={x + look[0] * r * 0.2}
          cy={y + look[1] * r * 0.2}
          rx={r * 0.72 * k}
          ry={r * (ex === "sad" ? 0.8 : 1)}
          fill={FACE}
        />
      );
    })}
    {ex === "angry" || ex === "sad" || ex === "worried"
      ? eyes.map(([x, y], i) => {
          const inner = i === 0 ? 1 : -1;
          const tilt = ex === "angry" ? 1 : -1;
          const by = y - r * 2.1;
          return (
            <Stroke
              key={`b${i}`}
              d={`M${x - inner * r * 1.2},${by - tilt * r * 0.4}L${x + inner * r * 1.1},${by + tilt * r * 0.4}`}
              w={r * 0.5}
              c={FACE}
            />
          );
        })
      : null}
  </g>
);

/* ---------- dog & cat ---------- */

type QuadDims = {
  bx: number;
  by: number;
  rx: number;
  ry: number;
  hx: number;
  hy: number;
  hr: number;
  leg: number;
  legW: number;
  stride: number;
};
const DOG: QuadDims = {
  bx: -12,
  by: -94,
  rx: 70,
  ry: 33,
  hx: 92,
  hy: -146,
  hr: 44,
  leg: 48,
  legW: 15,
  stride: 30,
};
const CAT: QuadDims = {
  bx: -8,
  by: -60,
  rx: 52,
  ry: 23,
  hx: 60,
  hy: -102,
  hr: 33,
  leg: 31,
  legW: 10,
  stride: 22,
};

const Quadruped: React.FC<
  CharacterProps & { cat: boolean; m: Motion; ex: Expression; t: number; l: Lit }
> = ({ cat, m, ex, t, l, member, mouth, blink, action }) => {
  const Q = cat ? CAT : DOG;
  const col = COLORS[member.outfitColor];
  const k = cat ? 0.72 : 1;
  const bodyY = Q.by + m.crouch * k - m.lift * k;
  const lean = m.lean - m.bow * 16;
  const rad = (d: number) => (d * Math.PI) / 180;
  const hipY = bodyY + Q.ry * 0.45;
  const tiltY = (x: number) => x * Math.sin(rad(lean)) * 0.6 + (m.sit && x < 0 ? 40 * k : 0);
  const out: React.ReactNode[] = [];
  const legPts = (x: number, phase: number, isFront: boolean): P[] => {
    const top: P = [x, hipY + tiltY(x)];
    let foot: P = [x + (isFront ? 6 : -4) * k, 0];
    if (m.gait) {
      const p = fract(phase);
      const stride = Q.stride * (m.gait === "run" ? 1.7 : 1);
      if (p < 0.55) foot = [x + stride / 2 - (p / 0.55) * stride, 0];
      else {
        const u = (p - 0.55) / 0.45;
        foot = [x - stride / 2 + u * stride, -Math.sin(Math.PI * u) * (m.gait === "run" ? 22 : 12) * k];
      }
    }
    if (isFront && m.paw > 0 && !m.gait) foot = [x + 30 * k * m.paw, -48 * k * m.paw];
    if (m.sit && !isFront) foot = [x + 26 * k, 0];
    if (m.bow > 0 && isFront) foot = [x + 34 * k * m.bow, 0];
    if (m.lift > 0 && !m.gait) foot = [foot[0], Math.min(0, foot[1]) - m.lift * 0.6 * k];
    const dx = foot[0] - top[0];
    const dy = foot[1] - top[1];
    const L = Math.hypot(dx, dy) || 1;
    const bend = Math.sqrt(Math.max(0, Q.leg ** 2 - (L / 2) ** 2)) * (isFront ? -0.5 : 0.5);
    const knee: P = [top[0] + dx / 2 + (dy / L) * bend * 0.5, top[1] + dy / 2 - (dx / L) * bend * 0.5];
    return [top, knee, foot];
  };
  const frontX = Q.bx + Q.rx * 0.62;
  const backX = Q.bx - Q.rx * 0.6;
  const legs: [number, number, boolean][] = [
    [backX - 6 * k, m.phase + 0.5, false],
    [frontX - 6 * k, m.phase, true],
    [backX + 6 * k, m.phase, false],
    [frontX + 6 * k, m.phase + 0.5, true],
  ];
  const legNode = (pts: P[], far: boolean, key: string) => {
    const foot = pts[2]!;
    return (
      <g key={key}>
        <RimStroke
          d={smooth(pts)}
          w={Q.legW}
          color={far ? INK_FAR : INK}
          rim={l.rim}
          off={litOff(l, 2.4)}
          o={far ? 0.45 : 0.95}
        />
        <RimStroke
          d={`M${foot[0] - 2},${foot[1] - Q.legW * 0.3}L${foot[0] + Q.legW * 0.6},${foot[1] - Q.legW * 0.3}`}
          w={Q.legW * 1.05}
          color={far ? INK_FAR : INK}
          rim={null}
          off={[0, 0]}
        />
      </g>
    );
  };
  legs.slice(0, 2).forEach(([x, ph, f], i) => out.push(legNode(legPts(x, ph, f), true, `fl${i}`)));
  // tail
  const tailBase: P = [Q.bx - Q.rx * 0.92, bodyY - Q.ry * 0.25 + tiltY(-Q.rx)];
  const wagA = m.wag * m.wagAmp * 26 * k;
  const tail: P[] = cat
    ? [
        tailBase,
        [tailBase[0] - 22 * k, tailBase[1] - 8 * k],
        [tailBase[0] - 30 * k + wagA * 0.4, tailBase[1] - 50 * k],
        [tailBase[0] - 12 * k + wagA, tailBase[1] - 72 * k],
      ]
    : m.tailDown
      ? [tailBase, [tailBase[0] - 18, tailBase[1] + 14], [tailBase[0] - 22 + wagA * 0.3, tailBase[1] + 36]]
      : [tailBase, [tailBase[0] - 22, tailBase[1] - 18], [tailBase[0] - 24 + wagA, tailBase[1] - 48]];
  out.push(
    <RimStroke
      key="tail"
      d={smooth(tail)}
      w={(cat ? 8 : 12) * (cat ? 1 : 1)}
      color={INK}
      rim={l.rim}
      off={litOff(l, 2.4)}
    />,
  );
  // body
  const bc: P = [Q.bx, bodyY];
  const bodyRot = -lean * 0.6 - (m.sit ? 22 : 0);
  const spikes = m.spikes
    ? smooth(
        Array.from({ length: 11 }, (_, i): P => [
          bc[0] - Q.rx * 0.75 + i * Q.rx * 0.15,
          bc[1] - Q.ry * 0.85 - (i % 2 ? 14 : 0) * k,
        ]),
        false,
      ) + `L${bc[0] + Q.rx * 0.75},${bc[1]}L${bc[0] - Q.rx * 0.75},${bc[1]}Z`
    : null;
  out.push(
    <g key="body" transform={`rotate(${bodyRot.toFixed(1)} ${bc[0]} ${bc[1] + (m.sit ? 20 * k : 0)})`}>
      {spikes ? <RimFill d={spikes} fill={INK} rim={l.rim} off={litOff(l, 2.6, bodyRot)} /> : null}
      <RimFill d={ell(bc[0], bc[1], Q.rx, Q.ry)} fill={INK} rim={l.rim} off={litOff(l, 3, bodyRot)} />
    </g>,
  );
  legs.slice(2).forEach(([x, ph, f], i) => out.push(legNode(legPts(x, ph, f), false, `nl${i}`)));
  // neck + head
  const hc: P = [
    Q.hx + (m.bow > 0 ? 6 * m.bow : 0),
    Q.hy + bodyY - Q.by + (m.bow > 0 ? 40 * k * m.bow : 0) + tiltY(Q.rx) * 0.4,
  ];
  const hr = Q.hr;
  const neckA: P = [Q.bx + Q.rx * 0.55, bodyY - Q.ry * 0.4 + tiltY(Q.rx * 0.55)];
  const neckB: P = [hc[0] - hr * 0.3, hc[1] + hr * 0.45];
  out.push(
    <RimStroke
      key="neck"
      d={`M${neckA[0]},${neckA[1]}L${neckB[0]},${neckB[1]}`}
      w={hr * 0.75}
      color={INK}
      rim={l.rim}
      off={litOff(l, 2.6)}
    />,
  );
  const cA: P = [neckA[0] + (neckB[0] - neckA[0]) * 0.62, neckA[1] + (neckB[1] - neckA[1]) * 0.62];
  out.push(
    <Stroke
      key="collar"
      d={`M${cA[0] - hr * 0.3},${cA[1] - hr * 0.22}L${cA[0] + hr * 0.3},${cA[1] + hr * 0.22}`}
      w={hr * 0.26}
      c={col}
    />,
  );
  out.push(<circle key="tag" cx={cA[0] + hr * 0.08} cy={cA[1] + hr * 0.3} r={hr * 0.1} fill="#F2C21A" />);
  const rot = m.head;
  const silBack: string[] = [];
  const sil: string[] = [ell(0, 0, hr)];
  const face: React.ReactNode[] = [];
  const earSw = m.tailDown ? 10 : wave(t, 0.6) * 4 * m.wagAmp;
  if (cat) {
    sil.push(
      `M${-hr * 0.82},${-hr * 0.4}L${-hr * 0.62},${-hr * 1.42}L${-hr * 0.05},${-hr * 0.85}Z`,
      `M${hr * 0.0},${-hr * 0.92}L${hr * 0.5},${-hr * 1.5}L${hr * 0.82},${-hr * 0.45}Z`,
    );
    face.push(
      <path
        key="ei"
        d={`M${hr * 0.18},${-hr * 0.9}L${hr * 0.48},${-hr * 1.28}L${hr * 0.64},${-hr * 0.66}Z`}
        fill={INK_FAR}
      />,
    );
  } else {
    sil.push(ell(hr * 0.78, hr * 0.3, hr * 0.66, hr * 0.42));
    silBack.push(
      smooth(
        [
          [-hr * 0.2, -hr * 0.85],
          [-hr * 0.85, -hr * 0.5 + earSw * 0.5],
          [-hr * 1.0, hr * 0.5 + earSw],
          [-hr * 0.62, hr * 0.55],
        ],
        true,
      ),
    );
  }
  const eyes: P[] = cat
    ? [
        [hr * 0.1, -hr * 0.12],
        [hr * 0.58, -hr * 0.12],
      ]
    : [
        [hr * 0.12, -hr * 0.3],
        [hr * 0.58, -hr * 0.32],
      ];
  face.push(
    <Eyes
      key="eyes"
      eyes={eyes}
      r={hr * (cat ? 0.17 : 0.15)}
      ex={ex}
      blink={blink}
      joy={action === "cheer"}
    />,
  );
  const open = Math.max(
    mouth,
    ex === "surprised" ? 0.5 : 0,
    action === "angry" || action === "fight" ? 0.3 + 0.3 * Math.max(0, Math.sin(t * 9)) : 0,
  );
  const happy = ex === "happy" || action === "cheer" || action === "wave";
  if (cat) {
    face.push(
      <path
        key="cn"
        d={`M${hr * 0.34},${hr * 0.16}l${-hr * 0.12},${-hr * 0.1}h${hr * 0.24}z`}
        fill="#F29AC0"
      />,
    );
    if (open > 0.1)
      face.push(
        <ellipse
          key="co"
          cx={hr * 0.34}
          cy={hr * 0.48}
          rx={hr * 0.14}
          ry={hr * 0.08 + open * hr * 0.16}
          fill={FACE}
        />,
      );
    else
      face.push(
        <Stroke
          key="cm"
          d={`M${hr * 0.14},${hr * 0.34}Q${hr * 0.24},${hr * 0.46} ${hr * 0.34},${hr * 0.24}Q${hr * 0.44},${hr * 0.46} ${hr * 0.56},${hr * 0.34}`}
          w={hr * 0.07}
          c={FACE}
        />,
      );
    [-1, 1].forEach((sg, i) =>
      face.push(
        <Stroke
          key={`wh${i}`}
          d={`M${hr * 0.74},${hr * 0.24 + sg * 3}L${hr * 1.3},${hr * 0.16 + sg * 9}`}
          w={1.6}
          c={FACE}
          o={0.75}
        />,
      ),
    );
  } else {
    face.push(
      <ellipse key="nose" cx={hr * 1.36} cy={hr * 0.12} rx={hr * 0.17} ry={hr * 0.13} fill="#2C2833" />,
    );
    face.push(<circle key="ng" cx={hr * 1.4} cy={hr * 0.07} r={hr * 0.045} fill={FACE} />);
    if (open > 0.08) {
      face.push(
        <path
          key="do"
          d={`M${hr * 0.62},${hr * 0.56}Q${hr * 1.0},${hr * (0.62 + open * 0.55)} ${hr * 1.36},${hr * 0.5}Q${hr * 1.0},${hr * 0.62} ${hr * 0.62},${hr * 0.56}Z`}
          fill={FACE}
        />,
      );
    } else
      face.push(
        <Stroke
          key="dm"
          d={`M${hr * 1.3},${hr * 0.5}Q${hr * 0.98},${hr * (happy ? 0.82 : 0.62)} ${hr * 0.6},${hr * 0.55}`}
          w={hr * 0.07}
          c={FACE}
        />,
      );
    if (happy && open < 0.3)
      face.push(
        <path
          key="tg"
          d={`M${hr * 0.86},${hr * 0.66}q${hr * 0.08},${hr * 0.46} ${hr * 0.3},0z`}
          fill="#EE6F7C"
        />,
      );
  }
  if (ex === "sad")
    face.push(
      <circle
        key="tear"
        cx={eyes[1]![0]}
        cy={eyes[1]![1] + hr * 0.3 + ((t * 20) % 20)}
        r={hr * 0.08}
        fill={TEAR}
      />,
    );
  const ro = litOff(l, hr * 0.075, rot);
  out.push(
    <g key="head" transform={`translate(${hc[0].toFixed(1)} ${hc[1].toFixed(1)}) rotate(${rot.toFixed(1)})`}>
      <g transform={`translate(${ro[0].toFixed(2)} ${ro[1].toFixed(2)})`}>
        {[...silBack, ...sil].map((dd, i) => (
          <path key={i} d={dd} fill={l.rim} />
        ))}
      </g>
      {silBack.map((dd, i) => (
        <path key={`b${i}`} d={dd} fill={INK_FAR} />
      ))}
      {sil.map((dd, i) => (
        <path key={`s${i}`} d={dd} fill={INK} />
      ))}
      {face}
    </g>,
  );
  if (m.spikes && action === "shocked")
    [-40, -10, 20].forEach((a, i) =>
      out.push(
        <Stroke
          key={`sk${i}`}
          d={`M${hc[0] + Math.sin(rad(a)) * hr * 1.4},${hc[1] - Math.cos(rad(a)) * hr * 1.4}L${hc[0] + Math.sin(rad(a)) * hr * 1.9},${hc[1] - Math.cos(rad(a)) * hr * 1.9}`}
          w={4}
          c={l.rim}
        />,
      ),
    );
  return <g>{out}</g>;
};

/* ---------- bird ---------- */

const Bird: React.FC<CharacterProps & { m: Motion; ex: Expression; t: number; l: Lit }> = ({
  m,
  ex,
  t,
  l,
  member,
  mouth,
  blink,
  action,
}) => {
  const col = COLORS[member.outfitColor];
  const hop = m.gait ? Math.abs(Math.sin(m.phase * TAU)) * 10 : 0;
  const by = -40 - m.lift * 0.6 + m.crouch * 0.5 - hop;
  const flap = Math.max(m.flap, m.gait === "run" ? Math.abs(wave(t, 0.15)) : 0);
  const wingA = -20 - flap * 90 + Math.sin(t * 30) * 12 * flap;
  const hc: P = [14, by - 30];
  const hr = 24;
  const legTop = by + 20;
  return (
    <g>
      <Stroke d={`M-6,${legTop}L-8,0M6,${legTop}L8,0M-15,-1L-1,-1M1,-1L17,-1`} w={3.4} c="#E09A2A" />
      <path d={`M-26,${by - 6}L-50,${by - 22}L-46,${by + 8}Z`} fill={shade(col, 0.2)} />
      <RimFill d={ell(-4, by, 30, 25)} fill={INK} rim={l.rim} off={litOff(l, 2.4)} />
      <g transform={`translate(${hc[0]} ${hc[1]}) rotate(${m.head.toFixed(1)})`}>
        <RimFill d={ell(0, 0, hr)} fill={INK} rim={l.rim} off={litOff(l, 2.2, m.head)} />
        <path
          d={`M${hr * 0.8},${-hr * 0.22 - mouth * 4}L${hr * 1.65},${hr * 0.02}L${hr * 0.8},${hr * 0.26 + mouth * 4}Z`}
          fill={l.g.side("#F4B740", 0.3)}
        />
        {mouth > 0.1 ? (
          <Stroke d={`M${hr * 0.85},${hr * 0.03}L${hr * 1.4},${hr * 0.03}`} w={2} c={shade("#F4B740", 0.5)} />
        ) : null}
        <Eyes eyes={[[hr * 0.32, -hr * 0.18]]} r={hr * 0.2} ex={ex} blink={blink} joy={action === "cheer"} />
      </g>
      <g transform={`translate(-6 ${by - 4}) rotate(${wingA.toFixed(1)})`}>
        <RimFill
          d={ell(-14, 0, 22, 12)}
          fill={l.g.side(col, 0.3)}
          rim={l.rim}
          off={litOff(l, 2, wingA)}
          o={0.8}
        />
      </g>
    </g>
  );
};

/* ---------- owl ---------- */

const OWL_AMBER = "#F6A821";
const OWL_BEAK = "#F4B740";

/** Wing angle (0 = hanging, 180 = up) from a person arm spec (front view). */
const wingAngle = (a: Arm): number => {
  if (a.k === "fk") return a.a + Math.max(-30, Math.min(40, a.e * 0.3));
  if (a.k === "mix") return wingAngle(a.from) + (wingAngle(a.to) - wingAngle(a.from)) * a.t;
  switch (a.at) {
    case "chin":
    case "mouth":
    case "brow":
      return 150;
    case "chest":
      return 100;
    case "belly":
      return 70;
    default:
      return 25;
  }
};

const Owl: React.FC<
  CharacterProps & { ex: Expression; t: number; lt: number; gait: "walk" | "run" | null; l: Lit }
> = ({ ex, t, lt, gait, l, action, facing, mouth, blink, holding, frame, fps, seed, theme, member }) => {
  const p = poseAt(
    action,
    { t, lt, gait, sinceArrive: null, speed: 1, front: true, holding, rnd: rnd(seed, 3) },
    0,
  );
  const lift =
    p.lift * 0.8 + (gait ? Math.abs(Math.sin((t / (gait === "run" ? 0.3 : 0.5)) * Math.PI)) * 8 : 0);
  const crouch = p.by * 0.35;
  const W = 72;
  const H = 98;
  const cy = -110 - lift + crouch;
  const tilt =
    (p.lean * 0.15 + (gait ? Math.sin((t / 0.5) * Math.PI) * 6 : 0)) * (facing === "left" ? -1 : 1);
  const lookDir = facing === "right" ? 1 : facing === "left" ? -1 : 0;
  const lx = lookDir * 0.6 + p.lookX * 0.3;
  const ly = p.lookY * 0.4 + p.head * 0.02;
  const sq = 1 - crouch * 0.003;
  const lit: Lit = { ...l, mir: 1 };
  const wing = (side: 1 | -1, a: Arm) => {
    const ang = Math.max(-10, Math.min(175, wingAngle(a)));
    const piv: P = [side * W * 0.8, cy - H * 0.12];
    const rot = -side * ang;
    return (
      <g transform={`translate(${piv[0].toFixed(1)} ${piv[1].toFixed(1)}) rotate(${rot.toFixed(1)})`}>
        <RimFill
          d={smooth(
            [
              [0, -12],
              [side * 24, 6],
              [side * 20, 52],
              [0, 82],
              [-side * 14, 42],
              [-side * 10, 0],
            ],
            true,
          )}
          fill={INK}
          rim={l.rim}
          off={litOff(lit, 3, rot)}
        />
        <Stroke d={`M${side * 4},28l${side * 9},8M${side * 2},46l${side * 9},8`} w={3} c={INK_FAR} />
      </g>
    );
  };
  const tipOf = (side: 1 | -1, a: Arm): P => {
    const ang = (Math.max(-10, Math.min(175, wingAngle(a))) * Math.PI) / 180;
    const piv: P = [side * W * 0.8, cy - H * 0.12];
    return [piv[0] + side * Math.sin(ang) * 76, piv[1] + Math.cos(ang) * 76];
  };
  const eyes: P[] = [
    [-30, cy - H * 0.42],
    [30, cy - H * 0.42],
  ];
  const er = 25;
  const joy = action === "cheer" || (ex === "happy" && action === "wave");
  const beakOpen = Math.max(0, Math.min(1, mouth + (ex === "surprised" ? 0.4 : 0)));
  const tip = tipOf(1, p.armM);
  const col = COLORS[member.outfitColor];
  const body = `M0,${cy - H}C${W * 0.62},${cy - H} ${W},${cy - H * 0.45} ${W},${cy + H * 0.1}C${W},${cy + H * 0.62} ${W * 0.55},${cy + H} 0,${cy + H}C${-W * 0.55},${cy + H} ${-W},${cy + H * 0.62} ${-W},${cy + H * 0.1}C${-W},${cy - H * 0.45} ${-W * 0.62},${cy - H} 0,${cy - H}Z`;
  const tufts = `M-58,${cy - H * 0.62}L-66,${cy - H * 1.18}L-22,${cy - H * 0.9}ZM58,${cy - H * 0.62}L66,${cy - H * 1.18}L22,${cy - H * 0.9}Z`;
  const ro = litOff(lit, 3.2, tilt);
  return (
    <g>
      {[-1, 1].map((sd) => (
        <Stroke
          key={sd}
          d={`M${sd * 24 - 9},-3L${sd * 24 + 9},-3M${sd * 24},${cy + H * 0.9}L${sd * 24},-3`}
          w={6}
          c={OWL_BEAK}
        />
      ))}
      <g
        transform={`rotate(${tilt.toFixed(1)} 0 ${cy + H * 0.6}) translate(0 ${cy}) scale(1 ${sq.toFixed(3)}) translate(0 ${-cy})`}
      >
        <g transform={`translate(${ro[0].toFixed(2)} ${ro[1].toFixed(2)})`}>
          <path d={tufts} fill={l.rim} />
          <path d={body} fill={l.rim} />
        </g>
        <path d={tufts} fill={INK} />
        <path d={body} fill={INK} />
        <path d={ell(0, cy + H * 0.36, W * 0.6, H * 0.56)} fill={INK_FAR} />
        {[0, 1, 2].map((r) =>
          (r === 1 ? [-0.5, 0.5] : [-1, 0, 1]).map((c, j) => {
            const x = c * 20;
            const y = cy + H * 0.12 + r * 19;
            return (
              <Stroke
                key={`${r}-${j}`}
                d={`M${x - 6},${y}L${x},${y + 6}L${x + 6},${y}`}
                w={2.8}
                c={mix(INK_FAR, "#FFFFFF", 0.18)}
              />
            );
          }),
        )}
        {eyes.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={er + 4} fill={OWL_AMBER} />
            <circle cx={x} cy={y} r={er} fill={FACE} />
            {blink > 0.5 ? (
              <>
                <circle cx={x} cy={y} r={er} fill={INK} />
                <Stroke d={`M${x - er * 0.7},${y}Q${x},${y + 9} ${x + er * 0.7},${y}`} w={4.5} c={FACE} />
              </>
            ) : joy ? (
              <>
                <circle cx={x} cy={y} r={er} fill={INK} />
                <Stroke
                  d={`M${x - er * 0.65},${y + 6}Q${x},${y - 14} ${x + er * 0.65},${y + 6}`}
                  w={5}
                  c={FACE}
                />
              </>
            ) : (
              <>
                <circle cx={x + lx * 8} cy={y + ly * 8} r={ex === "surprised" ? 6 : 11} fill={INK} />
                <circle cx={x + lx * 8 + 4} cy={y + ly * 8 - 4} r={3} fill={FACE} />
                {ex === "smug" || ex === "sad" || ex === "worried" ? (
                  <path
                    d={`M${x - er - 1},${y - 3}A${er + 1},${er + 1} 0 0 1 ${x + er + 1},${y - 3}Z`}
                    fill={INK}
                  />
                ) : null}
                {ex === "angry" ? (
                  <path
                    d={`M${x - er - 2},${y - er - 2}L${x + er + 2},${y - er - 2}L${x + (i ? -er - 2 : er + 2)},${y - 1}Z`}
                    fill={INK}
                  />
                ) : null}
              </>
            )}
          </g>
        ))}
        <path
          d={`M-10,${cy - H * 0.22}L10,${cy - H * 0.22}L0,${cy - H * 0.22 + 16 - beakOpen * 4}Z`}
          fill={l.g.side(OWL_BEAK, 0.3)}
        />
        {beakOpen > 0.08 ? (
          <path
            d={`M-8,${cy - H * 0.22 + 5 + beakOpen * 4}L8,${cy - H * 0.22 + 5 + beakOpen * 4}L0,${cy - H * 0.22 + 11 + beakOpen * 12}Z`}
            fill={shade(OWL_BEAK, 0.15)}
          />
        ) : null}
        <path d={`M0,${cy + H * 0.02}l-17,-10v20zM0,${cy + H * 0.02}l17,-10v20z`} fill={l.g.side(col, 0.3)} />
        <circle cx={0} cy={cy + H * 0.02} r={5} fill={shade(col, 0.3)} />
        {wing(-1, p.armO)}
        {wing(1, p.armM)}
        {holding ? (
          <g transform={`translate(${tip[0].toFixed(1)} ${tip[1].toFixed(1)}) scale(0.8)`}>
            <StickHeldProp kind={holding} frame={frame} fps={fps} seed={seed} theme={theme} />
          </g>
        ) : null}
      </g>
    </g>
  );
};

export const Animal: React.FC<CharacterProps & { time?: TimeOfDay }> = (props) => {
  const { member, action, expression, facing, frame, fps, durationInFrames, seed } = props;
  const g = useGrads();
  const t = frame / Math.max(1, fps);
  const lt = t * (0.92 + rnd(seed, 1) * 0.16) + rnd(seed, 2) * 10;
  const tr = actionTravel(action, frame, fps, durationInFrames);
  const ex: Expression = expression === "neutral" ? (IMPLIED[action] ?? "neutral") : expression;
  const l: Lit = { g, rim: RIM[props.time ?? "sunset"], mir: facing === "left" ? -1 : 1 };
  if (member.kind === "owl")
    return (
      <g>
        <Owl {...props} ex={ex} t={t} lt={lt} gait={tr.gait} l={l} />
        {g.node()}
      </g>
    );
  const m = motionOf(action, t, lt, tr.gait, rnd(seed, 4));
  const flip = facing === "left" ? "scale(-1,1)" : undefined;
  return (
    <g transform={flip}>
      {member.kind === "bird" ? (
        <Bird {...props} m={m} ex={ex} t={t} l={l} />
      ) : (
        <Quadruped {...props} cat={member.kind === "cat"} m={m} ex={ex} t={t} l={l} />
      )}
      {g.node()}
    </g>
  );
};
