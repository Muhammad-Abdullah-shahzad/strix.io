/**
 * A cinematic stick person: a large solid black head with a simple white face, black stick limbs with
 * round ends, and one coloured garment (hoodie, tunic, robe, coat...) with sleeves on the arms. A thin rim
 * light (golden at dusk, cool at night) runs along the lit edge of the whole silhouette. Feet at (0,0),
 * facing right (mirrored for left); the rim stays on the screen side of the light.
 */
import React from "react";
import type { CastMember, Expression, HandheldProp, TimeOfDay } from "@strix/shared";
import { actionTravel, type CharacterProps } from "../../types";
import {
  ell,
  LIGHT,
  limb,
  lerpP,
  mix,
  type P,
  poly,
  RIM,
  RimFill,
  RimStroke,
  rnd,
  rpoly,
  shade,
  smooth,
  Stroke,
  tint,
  useGrads,
} from "./draw";
import { eyeSpots, Face } from "./face";
import { gripFor, gripPose, itemPlacement } from "./grip";
import { HAND_BEHIND, NO_MIRROR, StickHeldProp } from "./held";
import { COLORS, GOLD, INK, INK_FAR, STEEL, WOOD, WOOD_DARK } from "./look";
import { type ArmJ, dimsFor, type Dims, IMPLIED, type LegJ, poseAt, type Skel, solve } from "./pose";
import {
  FacialMarks,
  Glasses,
  hairTone,
  type HeadCtx,
  Headwear,
  HeadwearBack,
  silhouette,
  SpaceHelmet,
} from "./traits";

/** Characters accept the scene's time of day when the stage passes it (rim colour); default dusk. */
export type StickCharacterProps = CharacterProps & { time?: TimeOfDay };

type Garment = {
  sleeves: "none" | "short" | "long";
  /** Skirt length below the hip (× s), 0 = none. */
  skirt: number;
  flare: number;
};

const GARMENT: Record<CastMember["outfit"], Garment> = {
  toga: { sleeves: "none", skirt: 118, flare: 34 },
  armor: { sleeves: "short", skirt: 56, flare: 30 },
  robe: { sleeves: "long", skirt: 158, flare: 38 },
  royal: { sleeves: "long", skirt: 160, flare: 44 },
  tunic: { sleeves: "short", skirt: 70, flare: 28 },
  peasant: { sleeves: "short", skirt: 64, flare: 27 },
  suit: { sleeves: "long", skirt: 0, flare: 0 },
  "lab-coat": { sleeves: "long", skirt: 112, flare: 30 },
  uniform: { sleeves: "long", skirt: 0, flare: 0 },
  casual: { sleeves: "long", skirt: 0, flare: 0 },
  dress: { sleeves: "short", skirt: 104, flare: 48 },
  spacesuit: { sleeves: "long", skirt: 0, flare: 0 },
};

const WHITE_CLOTH = "#ECE8E1";
const deg = (d: number) => (d * Math.PI) / 180;

/** x of a leg polyline at height y (clamped to its ends). */
function legXAt(l: LegJ, y: number): number {
  for (const [a, b] of [
    [l.hip, l.knee],
    [l.knee, l.ankle],
  ] as [P, P][]) {
    const lo = Math.min(a[1], b[1]);
    const hi = Math.max(a[1], b[1]);
    if (y >= lo && y <= hi && hi - lo > 0.01) return a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
  }
  return y < l.hip[1] ? l.hip[0] : l.ankle[0];
}

/** Hand shapes at the end of an arm (silhouette capsules). */
function handPaths(arm: ArmJ, k: number): { fill: string[]; strokes: { d: string; w: number }[] } {
  const [hx, hy] = arm.hand;
  const dir = (a: number): P => [Math.sin(deg(a)) * arm.side, Math.cos(deg(a))];
  const fingers = (spread: number[], L: number, w: number) =>
    spread.map((s) => {
      const d = dir(arm.fa + s);
      return { d: `M${hx},${hy}L${hx + d[0] * L * k},${hy + d[1] * L * k}`, w: w * k };
    });
  switch (arm.shape) {
    case "fist":
    case "grip":
      return { fill: [ell(hx, hy, 10.5 * k)], strokes: [] };
    case "point": {
      const d = dir(arm.fa);
      return {
        fill: [ell(hx, hy, 9 * k)],
        strokes: [{ d: `M${hx},${hy}L${hx + d[0] * 19 * k},${hy + d[1] * 19 * k}`, w: 6.5 * k }],
      };
    }
    case "open":
      return { fill: [ell(hx, hy, 8.5 * k)], strokes: fingers([-30, 0, 30], 14, 5.5) };
    case "palm":
      return { fill: [ell(hx, hy, 9 * k)], strokes: fingers([-48, -16, 16, 48], 15, 5.5) };
    case "flat":
      return { fill: [ell(hx, hy, 8.5 * k)], strokes: fingers([-10, 12], 14, 5.5) };
    default:
      return { fill: [ell(hx, hy, 8 * k)], strokes: [] };
  }
}

export const Person: React.FC<StickCharacterProps> = (props) => {
  const {
    member: m,
    action,
    expression,
    facing,
    holding,
    mouth,
    blink,
    frame,
    fps,
    durationInFrames,
    seed,
    theme,
  } = props;
  const g = useGrads();
  const d: Dims = dimsFor(m);
  const s = d.s;
  const k = m.build === "child" ? 0.8 : 1;
  const t = frame / Math.max(1, fps);
  const front = facing === "front";
  const r0 = rnd(seed, 3);
  const lt = t * (0.92 + rnd(seed, 1) * 0.16) + rnd(seed, 2) * 10;
  const rim = RIM[props.time ?? "sunset"];
  const mir = facing === "left" ? -1 : 1;
  /** Rim offset (local units) toward the light. */
  const off = (amt: number): P => [LIGHT[0] * mir * amt, LIGHT[1] * amt];

  // travel / gait
  const tr = actionTravel(action, frame, fps, durationInFrames);
  let sinceArrive: number | null = null;
  let speed = 1;
  if (action === "walk-in" || action === "run") {
    const len = Math.round((action === "run" ? 0.8 : 1.4) * fps);
    if (frame >= len) sinceArrive = (frame - len) / fps;
    speed = Math.max(0.35, Math.min(1, 1.15 - frame / Math.max(1, len)));
  }
  const p0 = poseAt(action, { t, lt, gait: tr.gait, sinceArrive, speed, front, holding, rnd: r0 }, d.stoop);
  // A held prop never covers the face: swap hands or carry it low for gestures that reach the face.
  const p = holding ? gripPose(p0, gripFor(d, action, holding, front), holding) : p0;
  const sk: Skel = solve(d, p, front);
  const ex: Expression = expression === "neutral" ? (IMPLIED[action] ?? "neutral") : expression;
  const G = GARMENT[m.outfit];
  const space = m.outfit === "spacesuit";
  const oc = m.outfit === "lab-coat" || m.outfit === "toga" ? WHITE_CLOTH : COLORS[m.outfitColor];
  const ocFar = shade(oc, 0.3);
  const accent = theme.accent;
  const LEG = 15 * k;
  const ARM = 13 * k;
  const SLEEVE = (m.build === "broad" ? 27 : 24) * k;
  const R = d.R;
  const sideGrad = (c: string, amt = 0.3) =>
    mir > 0
      ? g.side(c, amt)
      : g.lin(
          [
            [0, tint(c, amt * 0.6)],
            [0.45, c],
            [1, shade(c, amt)],
          ],
          0,
          0,
          1,
          0,
        );

  // torso frame (x forward, y up the spine negative)
  const up = sk.up;
  const fwd: P = [-up[1], up[0]];
  const spineLen = Math.hypot(sk.neck[0] - sk.pelvis[0], sk.neck[1] - sk.pelvis[1]) - d.neck;
  const T = (x: number, y: number): P => [
    sk.pelvis[0] + fwd[0] * x - up[0] * y,
    sk.pelvis[1] + fwd[1] * x - up[1] * y,
  ];
  const sideK = front ? 1 : 0.8;
  const hs = (29 + d.belly * 0.25) * Math.max(0.78, s) * sideK;
  const hh = (25 + d.belly * 0.6) * Math.max(0.78, s) * sideK;
  const yTop = -spineLen;
  const yBot = 10 * s;
  const sway = Math.sin(t * 2.2 + r0 * 6) * 1.5 + (tr.gait ? (tr.gait === "run" ? 6 : 3) : 0);

  const parts: React.ReactNode[] = [];
  const add = (key: string, node: React.ReactNode) => {
    if (node) parts.push(<React.Fragment key={key}>{node}</React.Fragment>);
  };

  /* ---- seat ---- */
  if (sk.seat > 0) {
    const top = sk.pelvis[1] + 8 * s;
    const x0 = sk.pelvis[0] - 40 * s;
    const w = 84 * s;
    add(
      "seat",
      <g>
        <path
          d={poly([
            [x0 + 8 * s, top + 14 * s],
            [x0 + 4 * s, 0],
            [x0 + 14 * s, 0],
            [x0 + 18 * s, top + 14 * s],
          ])}
          fill={WOOD_DARK}
        />
        <path
          d={poly([
            [x0 + w - 18 * s, top + 14 * s],
            [x0 + w - 14 * s, 0],
            [x0 + w - 4 * s, 0],
            [x0 + w - 8 * s, top + 14 * s],
          ])}
          fill={WOOD_DARK}
        />
        <RimFill
          d={rpoly(
            [
              [x0, top],
              [x0 + w, top],
              [x0 + w, top + 16 * s],
              [x0, top + 16 * s],
            ],
            4,
          )}
          fill={g.top(WOOD, 0.3)}
          rim={rim}
          off={off(2)}
          o={0.6}
        />
      </g>,
    );
  }

  /* ---- cape ---- */
  if (m.accessory === "cape") {
    const capeCol = shade(m.outfitColor === "white" ? COLORS.red : COLORS[m.outfitColor], 0.35);
    const hemY = Math.min(-26 * s, sk.pelvis[1] + 125 * s);
    const pts: P[] = front
      ? [
          T(-hs - 4, yTop + 6 * s),
          T(hs + 4, yTop + 6 * s),
          [sk.pelvis[0] + 64 * s, hemY],
          [sk.pelvis[0] - 64 * s, hemY],
        ]
      : [
          T(8 * s, yTop + 2 * s),
          T(-12 * s, yTop + 6 * s),
          [sk.pelvis[0] - (56 + sway * 5) * s, hemY + 6 * s],
          [sk.pelvis[0] - (12 + sway * 2) * s, hemY],
        ];
    add(
      "cape",
      <RimFill d={rpoly(pts, 10)} fill={sideGrad(capeCol, 0.35)} rim={rim} off={off(2.5)} o={0.7} />,
    );
  }

  /* ---- spacesuit pack ---- */
  if (space && !front)
    add(
      "pack",
      <RimFill
        d={rpoly(
          [
            T(-hs + 4, yTop + 6 * s),
            T(-hs - 30 * s, yTop + 6 * s),
            T(-hs - 30 * s, -24 * s),
            T(-hs + 4, -24 * s),
          ],
          8,
        )}
        fill={g.side("#C9CED6", 0.3)}
        rim={rim}
        off={off(2.5)}
        o={0.8}
      />,
    );

  /* ---- limbs ---- */
  const legNode = (l: LegJ, far: boolean) => {
    const footLen = d.foot + 6;
    const foot: P = front
      ? [l.ankle[0] + l.side * footLen * 0.55, l.ankle[1] - 1]
      : [l.ankle[0] + Math.cos(deg(l.toe)) * footLen, l.ankle[1] - Math.sin(deg(l.toe)) * footLen * 0.5];
    const col = far ? INK_FAR : INK;
    if (space) {
      const suit = far ? "#B9BFC8" : "#E4E7EC";
      return (
        <g>
          <RimStroke
            d={limb(l.hip, l.knee, l.ankle)}
            w={30 * s}
            color={suit}
            rim={rim}
            off={off(3)}
            o={far ? 0.5 : 0.9}
          />
          <RimStroke
            d={`M${l.ankle[0]},${l.ankle[1] - 4}L${foot[0]},${foot[1] - 4}`}
            w={22 * s}
            color={far ? "#7D838D" : "#9AA0AA"}
            rim={null}
            off={[0, 0]}
          />
        </g>
      );
    }
    return (
      <g>
        <RimStroke
          d={limb(l.hip, l.knee, l.ankle)}
          w={LEG}
          color={col}
          rim={rim}
          off={off(2.6)}
          o={far ? 0.45 : 0.95}
        />
        <RimStroke
          d={`M${l.ankle[0]},${l.ankle[1] - LEG * 0.3}L${foot[0]},${foot[1] - LEG * 0.3}`}
          w={LEG}
          color={col}
          rim={rim}
          off={off(2.2)}
          o={far ? 0.45 : 0.95}
        />
      </g>
    );
  };

  const armNode = (a: ArmJ, far: boolean, main: boolean) => {
    const col = far ? INK_FAR : INK;
    const scol = far ? ocFar : oc;
    const ro = far ? 0.45 : 0.95;
    const hand = handPaths(a, k * (space ? 1.25 : 1));
    const handCol = space ? (far ? "#7D838D" : "#9AA0AA") : col;
    const handNode = (
      <g>
        {hand.fill.map((dd, i) => (
          <RimFill key={`f${i}`} d={dd} fill={handCol} rim={rim} off={off(2.2)} o={ro} />
        ))}
        {hand.strokes.map((st, i) => (
          <RimStroke key={`s${i}`} d={st.d} w={st.w} color={handCol} rim={rim} off={off(1.8)} o={ro} />
        ))}
      </g>
    );
    const item = main ? holding : undefined;
    const behind = item ? HAND_BEHIND.has(item) : false;
    const itemNode = item ? (
      <ItemInHand
        kind={item}
        arm={a}
        sk={sk}
        frame={frame}
        fps={fps}
        seed={seed}
        theme={theme}
        mirror={facing === "left"}
        s={s}
      />
    ) : null;
    let sleeve: React.ReactNode = null;
    if (space)
      sleeve = (
        <RimStroke
          d={limb(a.sh, a.el, lerpP(a.el, a.hand, 0.85))}
          w={26 * s}
          color={far ? "#B9BFC8" : "#E4E7EC"}
          rim={rim}
          off={off(3)}
          o={ro}
        />
      );
    else if (G.sleeves === "long")
      sleeve = (
        <RimStroke
          d={limb(a.sh, a.el, lerpP(a.el, a.hand, 0.82))}
          w={SLEEVE}
          color={scol}
          rim={rim}
          off={off(2.6)}
          o={ro}
        />
      );
    else if (G.sleeves === "short")
      sleeve = (
        <RimStroke
          d={`M${a.sh[0]},${a.sh[1]}L${lerpP(a.sh, a.el, 0.55).join(",")}`}
          w={SLEEVE * 1.05}
          color={
            m.outfit === "armor" ? (far ? shade(COLORS[m.outfitColor], 0.3) : COLORS[m.outfitColor]) : scol
          }
          rim={rim}
          off={off(2.6)}
          o={ro}
        />
      );
    return (
      <g>
        {space ? null : (
          <RimStroke d={limb(a.sh, a.el, a.hand)} w={ARM} color={col} rim={rim} off={off(2.4)} o={ro} />
        )}
        {sleeve}
        {space ? (
          <Stroke
            d={`M${lerpP(a.sh, a.el, 0.4).join(",")}L${lerpP(a.sh, a.el, 0.6).join(",")}`}
            w={27 * s}
            c={COLORS[m.outfitColor]}
          />
        ) : null}
        {behind ? handNode : null}
        {itemNode}
        {behind ? null : handNode}
      </g>
    );
  };

  /* ---- skirt ---- */
  const skirtNode = (() => {
    if (G.skirt <= 0) return null;
    const L = G.skirt * s;
    const hemY = Math.min(-6 * s, sk.pelvis[1] + L);
    const xs = [legXAt(sk.legM, hemY), legXAt(sk.legO, hemY)];
    const fl = G.flare * s;
    const fx = Math.max(Math.max(...xs) + 14 * s, sk.pelvis[0] + fl);
    const bx = Math.min(Math.min(...xs) - 14 * s, sk.pelvis[0] - fl);
    const wl = T(-hh, -10 * s);
    const wr = T(hh, -10 * s);
    const shape = rpoly([wl, wr, [fx, hemY], [bx, hemY]], 8);
    const col = m.outfit === "armor" ? COLORS[m.outfitColor] : m.outfit === "peasant" ? shade(oc, 0.12) : oc;
    const out: React.ReactNode[] = [
      <RimFill key="sk" d={shape} fill={sideGrad(col, 0.32)} rim={rim} off={off(2.6)} o={0.9} />,
    ];
    if (m.outfit === "armor")
      for (let i = 1; i < 5; i++)
        out.push(
          <Stroke
            key={`st${i}`}
            d={`M${lerpP(wl, wr, i / 5).join(",")}L${lerpP([bx, hemY], [fx, hemY], i / 5).join(",")}`}
            w={2.5}
            c={shade(col, 0.45)}
          />,
        );
    if (m.outfit === "lab-coat") {
      out.push(
        <Stroke
          key="open"
          d={`M${T(front ? 0 : hh * 0.55, -10 * s).join(",")}L${front ? sk.pelvis[0] : fx - 16 * s},${hemY}`}
          w={2.6}
          c={shade(WHITE_CLOTH, 0.3)}
        />,
      );
      const pk = lerpP(lerpP(wl, wr, 0.5), lerpP([bx, hemY], [fx, hemY], 0.5), 0.35);
      out.push(
        <path
          key="pk"
          d={rpoly(
            [
              [pk[0] - 12, pk[1]],
              [pk[0] + 12, pk[1]],
              [pk[0] + 12, pk[1] + 18],
              [pk[0] - 12, pk[1] + 18],
            ],
            3,
          )}
          fill={shade(WHITE_CLOTH, 0.12)}
        />,
      );
    }
    if (m.outfit === "toga")
      out.push(
        <Stroke
          key="trim"
          d={`M${bx + 4},${hemY - 6 * s}L${fx - 4},${hemY - 6 * s}`}
          w={8 * s}
          c={COLORS[m.outfitColor]}
        />,
      );
    if (m.outfit === "royal")
      out.push(
        <Stroke key="hem" d={`M${bx + 3},${hemY - 6 * s}L${fx - 3},${hemY - 6 * s}`} w={9 * s} c={GOLD} />,
      );
    if (m.outfit === "dress")
      out.push(
        <Stroke
          key="fold"
          d={`M${lerpP(wl, wr, 0.5).join(",")}L${(bx + fx) / 2 + 4},${hemY - 4}`}
          w={2.4}
          c={shade(col, 0.25)}
        />,
      );
    return <g>{out}</g>;
  })();

  /* ---- torso ---- */
  const torsoNode = (() => {
    const out: React.ReactNode[] = [];
    const pts: P[] = [
      T(-hs * 0.55, yTop - 3 * s),
      T(-hs, yTop + 10 * s),
      T(-hh, yBot),
      T(hh, yBot),
      T(hs, yTop + 10 * s),
      T(hs * 0.55, yTop - 3 * s),
    ];
    if (m.build === "broad") pts.splice(3, 0, T(hh + d.belly * 0.35 * sideK, (yTop + yBot) * 0.35));
    const body = rpoly(pts, 12 * s);
    if (space) {
      out.push(
        <RimFill
          key="b"
          d={rpoly(
            [
              T(-hs - 10 * s, yTop - 2 * s),
              T(hs + 10 * s, yTop - 2 * s),
              T(hh + 12 * s, yBot + 6 * s),
              T(-hh - 12 * s, yBot + 6 * s),
            ],
            16 * s,
          )}
          fill={sideGrad("#E4E7EC", 0.3)}
          rim={rim}
          off={off(3)}
        />,
      );
      out.push(
        <Stroke
          key="band"
          d={`M${T(-hs - 6 * s, yTop * 0.55).join(",")}L${T(hs + 6 * s, yTop * 0.55).join(",")}`}
          w={16 * s}
          c={COLORS[m.outfitColor]}
        />,
      );
      out.push(
        <path
          key="panel"
          d={rpoly(
            [T(-9 * s, yTop * 0.32), T(11 * s, yTop * 0.32), T(11 * s, yTop * 0.12), T(-9 * s, yTop * 0.12)],
            3,
          )}
          fill="#9AA0AA"
        />,
      );
      return <g>{out}</g>;
    }
    const col = m.outfit === "armor" ? STEEL : m.outfit === "peasant" ? shade(oc, 0.12) : oc;
    out.push(<RimFill key="b" d={body} fill={sideGrad(col, 0.32)} rim={rim} off={off(2.8)} />);
    switch (m.outfit) {
      case "casual": {
        // hoodie: hood down behind the neck, drawstrings, front pocket
        const hood = front
          ? ell(...T(0, yTop + 2 * s), hs * 0.72, 11 * s)
          : ell(...T(-hs * 0.65, yTop + 6 * s), 15 * s, 13 * s);
        out.push(<path key="hood" d={hood} fill={shade(col, 0.28)} />);
        if (front) {
          out.push(
            <Stroke
              key="str"
              d={`M${T(-6 * s, yTop + 8 * s).join(",")}L${T(-7 * s, yTop + 34 * s).join(",")}M${T(6 * s, yTop + 8 * s).join(",")}L${T(7 * s, yTop + 34 * s).join(",")}`}
              w={2.6 * s}
              c={tint(col, 0.55)}
            />,
          );
          out.push(
            <path
              key="pocket"
              d={rpoly(
                [
                  T(-hh * 0.62, yBot - 32 * s),
                  T(hh * 0.62, yBot - 32 * s),
                  T(hh * 0.75, yBot - 8 * s),
                  T(-hh * 0.75, yBot - 8 * s),
                ],
                6,
              )}
              fill={shade(col, 0.14)}
            />,
          );
        } else
          out.push(
            <path
              key="pocket"
              d={rpoly(
                [
                  T(-2 * s, yBot - 30 * s),
                  T(hh * 0.95, yBot - 30 * s),
                  T(hh * 0.95, yBot - 8 * s),
                  T(-2 * s, yBot - 8 * s),
                ],
                6,
              )}
              fill={shade(col, 0.14)}
            />,
          );
        out.push(
          <Stroke
            key="hem"
            d={`M${T(-hh, yBot - 4 * s).join(",")}L${T(hh, yBot - 4 * s).join(",")}`}
            w={6 * s}
            c={shade(col, 0.2)}
          />,
        );
        break;
      }
      case "suit": {
        out.push(
          <path
            key="v"
            d={poly([T(-10 * s, yTop - 1 * s), T(front ? 0 : 4 * s, yTop + 34 * s), T(10 * s, yTop - 1 * s)])}
            fill="#F2EFEA"
          />,
        );
        out.push(
          <path
            key="tie"
            d={poly([
              T(-3.5 * s, yTop + 2 * s),
              T(3.5 * s, yTop + 2 * s),
              T(5.5 * s, yTop + 30 * s),
              T(0, yTop + 38 * s),
              T(-5.5 * s, yTop + 30 * s),
            ])}
            fill={accent}
          />,
        );
        out.push(
          <Stroke
            key="lap"
            d={`M${T(-10 * s, yTop).join(",")}L${T(-2 * s, yTop + 36 * s).join(",")}M${T(10 * s, yTop).join(",")}L${T(2 * s, yTop + 36 * s).join(",")}`}
            w={3}
            c={shade(col, 0.35)}
          />,
        );
        break;
      }
      case "lab-coat": {
        out.push(
          <path
            key="v"
            d={poly([T(-9 * s, yTop - 1 * s), T(0, yTop + 30 * s), T(9 * s, yTop - 1 * s)])}
            fill={COLORS[m.outfitColor]}
          />,
        );
        out.push(
          <Stroke
            key="lap"
            d={`M${T(-11 * s, yTop).join(",")}L${T(0, yTop + 34 * s).join(",")}L${T(0, yBot).join(",")}`}
            w={2.6}
            c={shade(WHITE_CLOTH, 0.3)}
          />,
        );
        break;
      }
      case "uniform": {
        out.push(
          <Stroke
            key="belt"
            d={`M${T(-hh, yBot - 9 * s).join(",")}L${T(hh, yBot - 9 * s).join(",")}`}
            w={8 * s}
            c={INK}
          />,
        );
        [0.3, 0.55, 0.8].forEach((u, i) => {
          const q = T(front ? 0 : 7 * s, yTop + (yBot - yTop) * u * 0.8);
          out.push(<circle key={`b${i}`} cx={q[0]} cy={q[1]} r={3.5 * s} fill={GOLD} />);
        });
        out.push(
          <Stroke
            key="ep"
            d={`M${T(hs * 0.3, yTop + 3 * s).join(",")}L${T(hs, yTop + 9 * s).join(",")}`}
            w={6 * s}
            c={GOLD}
          />,
        );
        break;
      }
      case "armor":
        out.push(
          <Stroke
            key="p1"
            d={`M${T(-hs, yTop * 0.55).join(",")}L${T(hs, yTop * 0.55).join(",")}M${T(-hh, yTop * 0.25).join(",")}L${T(hh, yTop * 0.25).join(",")}`}
            w={3}
            c={shade(STEEL, 0.4)}
          />,
        );
        out.push(
          <Stroke
            key="belt"
            d={`M${T(-hh - 2, yBot - 5 * s).join(",")}L${T(hh + 2, yBot - 5 * s).join(",")}`}
            w={8 * s}
            c={WOOD}
          />,
        );
        out.push(
          <path
            key="shine"
            d={`M${T(hs * 0.2, yTop + 14 * s).join(",")}L${T(hs * 0.55, yTop + 16 * s).join(",")}`}
            stroke="#FFFFFF"
            strokeWidth={4 * s}
            strokeLinecap="round"
            opacity={0.6}
          />,
        );
        break;
      case "tunic":
      case "robe":
        out.push(
          <Stroke
            key="belt"
            d={`M${T(-hh, yBot - 13 * s).join(",")}L${T(hh, yBot - 13 * s).join(",")}`}
            w={7 * s}
            c={m.outfit === "robe" ? GOLD : shade(col, 0.45)}
          />,
        );
        break;
      case "peasant":
        out.push(
          <Stroke
            key="rope"
            d={`M${T(-hh, yBot - 12 * s).join(",")}L${T(hh, yBot - 12 * s).join(",")}L${T(hh - 4 * s, yBot + 10 * s).join(",")}`}
            w={4.5 * s}
            c="#C9A16A"
          />,
        );
        break;
      case "royal": {
        const c1 = T(0, yTop + 3 * s);
        out.push(<path key="ermine" d={ell(c1[0], c1[1], hs * 1.05, 12 * s)} fill="#F4F1EA" />);
        [-15, -5, 5, 15].forEach((x, i) => {
          const q = T(x * s, yTop + (i % 2 ? 1 : 5) * s);
          out.push(<circle key={`er${i}`} cx={q[0]} cy={q[1]} r={2.4 * s} fill={INK} />);
        });
        break;
      }
      case "toga":
        out.push(
          <Stroke
            key="trim"
            d={`M${T(hs * 0.6, yTop + 2 * s).join(",")}L${T(-hh, yBot - 6 * s).join(",")}`}
            w={8 * s}
            c={COLORS[m.outfitColor]}
          />,
        );
        out.push(
          <Stroke
            key="fold"
            d={`M${T(hs * 0.8, yTop * 0.55).join(",")}L${T(-hh * 0.2, yBot - 4 * s).join(",")}`}
            w={2.5}
            c={shade(WHITE_CLOTH, 0.25)}
          />,
        );
        break;
      case "dress":
        out.push(
          <Stroke
            key="waist"
            d={`M${T(-hh, yBot - 8 * s).join(",")}L${T(hh, yBot - 8 * s).join(",")}`}
            w={5 * s}
            c={shade(col, 0.3)}
          />,
        );
        break;
      default:
        break;
    }
    if (m.accessory === "sash")
      out.push(
        <Stroke
          key="sash"
          d={`M${T(hs * 0.9, yTop + 4 * s).join(",")}L${T(-hh, yBot - 6 * s).join(",")}`}
          w={12 * s}
          c={accent}
        />,
      );
    if (m.accessory === "necklace") {
      const pts2: P[] = [-0.9, -0.45, 0, 0.45, 0.9].map((u) =>
        T(u * hs * 0.7, yTop + (5 + (1 - u * u) * 16) * s),
      );
      out.push(<Stroke key="nl" d={smooth(pts2)} w={2.2} c={GOLD} />);
      pts2.forEach(([x, y], i) =>
        out.push(<circle key={`bd${i}`} cx={x} cy={y} r={(i === 2 ? 5.5 : 3.6) * s} fill={GOLD} />),
      );
    }
    return <g>{out}</g>;
  })();

  /* ---- head ---- */
  const hc: HeadCtx = { m, R, front, sway, accent, g };
  const headNode = (() => {
    const rot = sk.headRot;
    // light direction in head-local coordinates (undo the rotation; the mirror is already in `off`)
    const lx = LIGHT[0] * mir;
    const ly = LIGHT[1];
    const cr = Math.cos(deg(-rot));
    const srt = Math.sin(deg(-rot));
    const L: P = [lx * cr - ly * srt, lx * srt + ly * cr];
    const ro = (amt: number) => `translate(${(L[0] * amt).toFixed(2)} ${(L[1] * amt).toFixed(2)})`;
    const sil = silhouette(hc);
    const tone = hairTone(m);
    const headD = ell(0, 0, R);
    const allSil = [...sil.back, headD, ...sil.front];
    const ringGrad = g.lin(
      [
        [0, rim, 0.08],
        [0.55, rim, 0.35],
        [1, rim, 1],
      ],
      0.5 - L[0] * 0.5,
      0.5 - L[1] * 0.5,
      0.5 + L[0] * 0.5,
      0.5 + L[1] * 0.5,
    );
    const eyes = eyeSpots(R, front, sk.lookX, sk.lookY);
    return (
      <g
        transform={`translate(${sk.headC[0].toFixed(1)} ${sk.headC[1].toFixed(1)}) rotate(${rot.toFixed(1)})`}
      >
        <HeadwearBack c={hc} />
        <g transform={ro(R * 0.075)}>
          {allSil.map((dd, i) => (
            <path key={i} d={dd} fill={rim} />
          ))}
        </g>
        {sil.back.map((dd, i) => (
          <path key={`hb${i}`} d={dd} fill={tone} />
        ))}
        <circle cx={0} cy={0} r={R * 1.035} fill="none" stroke={ringGrad} strokeWidth={R * 0.035} />
        <path d={headD} fill={INK} />
        {sil.front.map((dd, i) => (
          <path
            key={`hf${i}`}
            d={dd}
            fill={m.facialHair === "beard" && i === sil.front.length - 1 ? tone : tone}
          />
        ))}
        <Face
          o={{
            R,
            front,
            expression: ex,
            mouth,
            blink,
            lookX: sk.lookX,
            lookY: sk.lookY,
            joy: action === "cheer",
            t: t + r0 * 3,
          }}
        />
        <FacialMarks c={hc} />
        {m.accessory === "glasses" ? <Glasses c={hc} eyes={eyes} /> : null}
        <Headwear c={hc} />
        {m.headwear === "space-helmet" || space ? <SpaceHelmet c={hc} rim={rim} /> : null}
      </g>
    );
  })();

  const neckNode = (
    <RimStroke
      d={`M${T(0, yTop - 2 * s).join(",")}L${sk.neck.join(",")}`}
      w={ARM * 1.1}
      color={INK}
      rim={rim}
      off={off(2.4)}
    />
  );

  /* ---- scarf ---- */
  const scarfNode =
    m.accessory === "scarf" ? (
      <g>
        <Stroke
          d={`M${T(-hs * 0.7, yTop - 2 * s).join(",")}L${T(hs * 0.7, yTop - 4 * s).join(",")}`}
          w={15 * s}
          c={accent}
        />
        <Stroke
          d={smooth(
            front
              ? [T(8 * s, yTop), T(12 * s, yTop + 30 * s), T(10 * s, yTop + 50 * s)]
              : [T(-8 * s, yTop), T(-28 * s - sway * 3, yTop + 18 * s), T(-46 * s - sway * 6, yTop + 28 * s)],
          )}
          w={12 * s}
          c={shade(accent, 0.15)}
        />
      </g>
    ) : null;

  /* ---- motion marks ---- */
  const fx: React.ReactNode[] = [];
  if (tr.gait === "run") {
    [0, 1, 2].forEach((i) => {
      const y = sk.pelvis[1] - 70 + i * 36;
      const x0 = sk.pelvis[0] - 70 - i * 12;
      fx.push(<Stroke key={`sl${i}`} d={`M${x0 - 70},${y}L${x0},${y}`} w={3.5} c={rim} o={0.45} />);
    });
  }
  if (tr.gait) {
    const u = (t * (tr.gait === "run" ? 2.4 : 1.4)) % 1;
    const x = Math.min(sk.legM.ankle[0], sk.legO.ankle[0]) - 16 - u * 30;
    fx.push(
      <circle
        key="dust"
        cx={x}
        cy={-8 - u * 14}
        r={8 + u * 10}
        fill={mix(rim, "#8A7F8F", 0.6)}
        opacity={0.35 * (1 - u)}
      />,
    );
  }
  if (action === "cheer") {
    const on = Math.floor(frame / 5) % 2;
    [sk.armM.hand, sk.armO.hand].forEach((h, i) => {
      const x = h[0] + (i ? -22 : 22);
      const y = h[1] - 20;
      const z = (on ? 9 : 6) * k;
      fx.push(
        <path
          key={`sp${i}`}
          d={`M${x},${y - z}Q${x},${y} ${x + z},${y}Q${x},${y} ${x},${y + z}Q${x},${y} ${x - z},${y}Q${x},${y} ${x},${y - z}Z`}
          fill={rim}
        />,
      );
    });
  }

  /* ---- assemble ---- */
  if (front) {
    add("legO", legNode(sk.legO, false));
    add("legM", legNode(sk.legM, false));
    add("skirt", skirtNode);
    add("armO", armNode(sk.armO, false, false));
    add("torso", torsoNode);
    add("neck", neckNode);
    add("scarf", scarfNode);
    add("head", headNode);
    add("armM", armNode(sk.armM, false, true));
  } else {
    add("armO", armNode(sk.armO, true, false));
    add("legO", legNode(sk.legO, true));
    add("legM", legNode(sk.legM, false));
    add("skirt", skirtNode);
    add("neck", neckNode);
    add("torso", torsoNode);
    add("scarf", scarfNode);
    add("head", headNode);
    add("armM", armNode(sk.armM, false, true));
  }
  parts.unshift(...fx);
  return (
    <g transform={facing === "left" ? "scale(-1,1)" : undefined}>
      {parts}
      {g.node()}
    </g>
  );
};

/** A held prop in the main hand, oriented by the pose's item mode. */
const ItemInHand: React.FC<{
  kind: HandheldProp;
  arm: ArmJ;
  sk: Skel;
  frame: number;
  fps: number;
  seed: number;
  theme: CharacterProps["theme"];
  mirror: boolean;
  s: number;
}> = ({ kind, arm, sk, frame, fps, seed, theme, mirror, s }) => {
  const { rot, lift } = itemPlacement(arm, sk.item);
  const flip = mirror && NO_MIRROR.has(kind) ? " scale(-1,1)" : "";
  return (
    <g
      transform={`translate(${(arm.hand[0] + lift[0]).toFixed(1)} ${(arm.hand[1] + lift[1]).toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${Math.max(0.7, s)})${flip}`}
    >
      <StickHeldProp kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} />
    </g>
  );
};
