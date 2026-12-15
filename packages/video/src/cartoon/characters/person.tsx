/**
 * The person rig: pose → skeleton → layered drawing (back hair, cape, far arm, legs, skirt, torso,
 * head, near arm + held item). Drawn facing right and mirrored for "left".
 */
import React, { useId } from "react";
import { random } from "remotion";
import { HeldProp } from "../props";
import { actionTravel, type CharacterProps } from "../types";
import { dimsFor, HEAD_UP, type Dims } from "./body";
import { Hand, Limb, LimbFill, LimbInk, LIGHT, Shaded } from "./draw";
import { add, lerpN, lerpPt, P, rot, sub, len, mul, type Pt } from "./geom";
import { HeadBack, HeadFront, type HeadProps } from "./head";
import {
  capeColor,
  capePath,
  outfitStyle,
  Scarf,
  Shoe,
  skirtPath,
  TorsoGarment,
  type OutfitStyle,
} from "./outfit";
import { CLOTH, INK, LINE, SKIN, shadeOf } from "./palette";
import { IMPLIED_EXPRESSION, poseAt, type ActionCtx } from "./pose";
import { solveSkeleton, type ArmJoints, type LegJoints } from "./skeleton";

const ENERGY: Partial<Record<CharacterProps["action"], number>> = {
  run: 1,
  "walk-in": 0.6,
  "walk-out": 0.6,
  cheer: 0.8,
  fight: 0.7,
  wave: 0.4,
  angry: 0.4,
  shocked: 0.5,
};

/** Gait timing that agrees with actionTravel (types.ts). */
export function travelInfo(
  action: CharacterProps["action"],
  frame: number,
  fps: number,
  dur: number,
): { gait: "walk" | "run" | null; speed: number; gaitEnd: number | null } {
  const tr = actionTravel(action, frame, fps, dur);
  if (action === "walk-in" || action === "run") {
    const lenF = Math.round((action === "run" ? 0.8 : 1.4) * fps);
    const k = Math.min(1, frame / lenF);
    return { gait: tr.gait, speed: Math.max(0.35, 1 - k), gaitEnd: frame >= lenF ? lenF / fps : null };
  }
  if (action === "walk-out") {
    const lenF = Math.round(1.4 * fps);
    const start = Math.max(Math.round(0.4 * fps), dur - lenF - Math.round(0.1 * fps));
    const k = Math.max(0, Math.min(1, (frame - start) / lenF));
    return { gait: tr.gait, speed: Math.max(0.45, k), gaitEnd: null };
  }
  return { gait: null, speed: 1, gaitEnd: null };
}

const Arm: React.FC<{
  uid: string;
  arm: ArmJoints;
  d: Dims;
  o: OutfitStyle;
  skin: string;
  light: Pt;
  armor: boolean;
  stripe: string | null;
  children?: React.ReactNode;
  itemFirst?: React.ReactNode;
}> = ({ uid, arm, d, o, skin, light, armor, stripe, children, itemFirst }) => {
  const { shoulder: S, elbow: E, wrist: W } = arm;
  const w = d.armW;
  const sl = o.sleeve;
  const upperC = sl === "none" ? skin : sl === "short" ? skin : o.sleeveC;
  const foreC = sl === "long" || sl === "wide" ? o.sleeveC : skin;
  const handC = o.hands ?? skin;
  const handLight = rot({ x: arm.sx * light.x, y: light.y }, arm.f);
  const toward = (a: Pt, b: Pt, t: number) => lerpPt(a, b, t);
  const parts: React.ReactNode[] = [];
  if (sl === "wide") {
    parts.push(<Limb key="wrist" pts={[toward(E, W, 0.6), W]} w={w * 0.85} color={skin} light={light} />);
    parts.push(<LimbInk key="ink" pts={[S, E, toward(E, W, 0.78)]} w={w} />);
    parts.push(<LimbFill key="up" pts={[S, E]} w={w} color={upperC} light={light} />);
    const cuffEnd = toward(E, W, 0.8);
    const dir = sub(cuffEnd, E);
    const n = mul(P(-dir.y, dir.x), 1 / Math.max(1e-6, len(dir)));
    const flare = w * 0.85;
    const sleeve = `M ${E.x - n.x * w * 0.55},${E.y - n.y * w * 0.55} L ${cuffEnd.x - n.x * flare},${cuffEnd.y - n.y * flare} L ${cuffEnd.x + n.x * flare},${cuffEnd.y + n.y * flare} L ${E.x + n.x * w * 0.55},${E.y + n.y * w * 0.55} Z`;
    parts.push(<Shaded key="wide" id={`${uid}-wide`} d={sleeve} fill={o.sleeveC} light={light} k={4} />);
    parts.push(<circle key="elb" cx={E.x} cy={E.y} r={w * 0.5} fill={o.sleeveC} />);
  } else {
    parts.push(<LimbInk key="ink" pts={[S, E, W]} w={w} />);
    parts.push(<LimbFill key="up" pts={[S, E]} w={w} color={upperC} light={light} />);
    parts.push(<LimbFill key="fore" pts={[E, W]} w={w} color={foreC} light={light} />);
    if (sl === "short")
      parts.push(<Limb key="slv" pts={[S, toward(S, E, 0.5)]} w={w + 8} color={o.sleeveC} light={light} />);
    if (sl === "rolled") {
      parts.push(
        <Limb
          key="roll"
          pts={[toward(S, E, 0.88), toward(E, W, 0.1)]}
          w={w + 7}
          color={o.sleeveC}
          light={light}
        />,
      );
      parts.push(<LimbFill key="up2" pts={[S, toward(S, E, 0.8)]} w={w} color={upperC} light={light} />);
    }
    if (o.cuff && sl === "long")
      parts.push(
        <Limb
          key="cuff"
          pts={[toward(E, W, 0.86), toward(E, W, 0.98)]}
          w={w + 3}
          color={o.cuff}
          light={light}
        />,
      );
    if (stripe)
      parts.push(
        <Limb
          key="stripe"
          pts={[toward(S, E, 0.35), toward(S, E, 0.5)]}
          w={w + 2}
          color={stripe}
          light={light}
        />,
      );
  }
  if (armor) {
    const ang = (Math.atan2(E.y - S.y, E.x - S.x) * 180) / Math.PI;
    parts.push(
      <g
        key="pauldron"
        transform={`translate(${S.x.toFixed(1)} ${S.y.toFixed(1)}) rotate(${ang.toFixed(1)})`}
      >
        <Shaded
          id={`${uid}-pd`}
          d={`M ${-w * 0.5},${-w * 0.95} Q ${w * 1.3},${-w * 1.05} ${w * 1.25},0 Q ${w * 1.3},${w * 1.05} ${-w * 0.5},${w * 0.95} Z`}
          fill={o.metal}
          light={rot(light, -ang)}
          k={4}
        />
      </g>,
    );
  }
  return (
    <g>
      {parts}
      {itemFirst}
      <g
        transform={`translate(${arm.hand.x.toFixed(1)} ${arm.hand.y.toFixed(1)}) scale(${arm.sx} 1) rotate(${(-arm.f).toFixed(1)})`}
      >
        <Hand shape={arm.shape} h={d.handR} color={handC} light={handLight} />
      </g>
      {children}
    </g>
  );
};

const Leg: React.FC<{
  uid: string;
  leg: LegJoints;
  d: Dims;
  o: OutfitStyle;
  skin: string;
  front: boolean;
  light: Pt;
  accent: string;
}> = ({ uid, leg, d, o, skin, front, light, accent }) => {
  const thighC = o.thigh ?? skin;
  const shinC = o.shin ?? skin;
  const w = d.legW;
  return (
    <g>
      <LimbInk pts={[leg.hip, leg.knee, leg.ankle]} w={w} />
      <LimbFill pts={[leg.hip, leg.knee]} w={w} color={thighC} light={light} />
      <LimbFill pts={[leg.knee, leg.ankle]} w={w * 0.94} color={shinC} light={light} />
      <Shoe
        uid={uid}
        at={leg.ankle}
        toe={leg.toe}
        d={d}
        o={o}
        skin={skin}
        front={front}
        sx={leg.sx}
        light={light}
        accent={accent}
      />
    </g>
  );
};

export const Person: React.FC<CharacterProps> = (props) => {
  const { member, action, facing, holding, mouth, blink, frame, fps, durationInFrames, seed, theme } = props;
  const uid = `p${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const front = facing === "front";
  const mirror = facing === "left";
  const d = dimsFor(member);
  const o = outfitStyle(member);
  const skin = SKIN[member.skin];
  const rnd = (k: string) => random(`char:${seed}:${k}`);
  const t = frame / fps;
  const tempo = 0.9 + 0.2 * rnd("tempo");
  const travel = travelInfo(action, frame, fps, durationInFrames);
  const item = holding ?? (action === "count-money" ? "coin" : undefined);
  const ctx: ActionCtx = {
    t,
    lt: t * tempo + rnd("phase") * 10,
    fps,
    frame,
    durationInFrames,
    gait: travel.gait,
    travel: travel.speed,
    gaitEnd: travel.gaitEnd,
    front,
    holding: item,
    mouth,
    rnd,
  };
  const pose = poseAt(action, ctx, d.stoop);
  const sk = solveSkeleton(d, pose, front);
  const L0: Pt = mirror ? { x: -LIGHT.x, y: LIGHT.y } : LIGHT;
  const lightTorso = rot(L0, -sk.lean);
  const lightHead = rot(L0, -sk.headRot);
  const expression =
    props.expression === "neutral" ? (IMPLIED_EXPRESSION[action] ?? "neutral") : props.expression;
  const energy = ENERGY[action] ?? 0.1;
  const sway =
    Math.sin(t * 2 * Math.PI * (travel.gait === "run" ? 1.8 : travel.gait ? 1 : 0.5) + seed) *
      (4 + 14 * energy) -
    sk.lean * 0.6;

  const headProps: HeadProps = {
    uid,
    member,
    d,
    front,
    light: lightHead,
    skin,
    accent: theme.accent,
    expression,
    blink,
    mouth,
    lookX: sk.lookX * (front ? 0.35 : 1),
    lookY: sk.lookY,
    sway,
    t,
  };
  const faceX = front ? 0 : 1;
  const headTf = `translate(${sk.neckTop.x.toFixed(1)} ${sk.neckTop.y.toFixed(1)}) rotate(${sk.headRot.toFixed(2)}) translate(${(faceX * d.R * 0.06).toFixed(1)} ${(-d.R * HEAD_UP).toFixed(1)})`;
  const torsoTf = `translate(${sk.pelvis.x.toFixed(1)} ${sk.pelvis.y.toFixed(1)}) rotate(${sk.lean.toFixed(2)}) scale(1 ${sk.squash.toFixed(4)})`;

  // Held item
  const mode = pose.item;
  let itemNode: React.ReactNode = null;
  let itemOnTop = false;
  if (item) {
    const f = sk.armM.f;
    const ang =
      mode === "rigid"
        ? f + 90
        : mode === "thrust"
          ? f + 6
          : mode === "palm"
            ? 180
            : lerpN(180, f + 90, 0.35);
    const theta = sk.armM.sx * (180 - ang);
    const at = mode === "palm" ? add(sk.armM.hand, P(0, -d.handR * 0.95)) : sk.armM.hand;
    itemOnTop = mode === "palm";
    itemNode = (
      <g
        transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${theta.toFixed(1)})${mirror ? " scale(-1 1)" : ""}`}
      >
        <HeldProp kind={item} frame={frame} fps={fps} seed={seed} theme={theme} />
      </g>
    );
  }

  const armor = member.outfit === "armor";
  const stripe = member.outfit === "spacesuit" ? CLOTH[member.outfitColor] : null;
  const armO = (
    <Arm uid={`${uid}-ao`} arm={sk.armO} d={d} o={o} skin={skin} light={L0} armor={armor} stripe={stripe} />
  );
  const armM = (
    <Arm
      uid={`${uid}-am`}
      arm={sk.armM}
      d={d}
      o={o}
      skin={skin}
      light={L0}
      armor={armor}
      stripe={stripe}
      itemFirst={itemOnTop ? null : itemNode}
    >
      {itemOnTop ? itemNode : null}
    </Arm>
  );

  // Pelvis (trousers seat) and skirt
  const T = d.torso;
  const hwL = front ? d.hw : d.hw * 0.9;
  const hwR = front ? d.hw : d.hw * 0.92;
  const pelvisD = `M ${sk.pelvis.x - hwL},${sk.pelvis.y - 0.3 * T} L ${sk.pelvis.x + hwR},${sk.pelvis.y - 0.3 * T} L ${sk.pelvis.x + hwR},${sk.pelvis.y + d.legW * 0.2} Q ${sk.pelvis.x + hwR},${sk.pelvis.y + d.legW * 0.62} ${sk.pelvis.x + hwR - d.legW * 0.5},${sk.pelvis.y + d.legW * 0.62} L ${sk.pelvis.x - hwL + d.legW * 0.5},${sk.pelvis.y + d.legW * 0.62} Q ${sk.pelvis.x - hwL},${sk.pelvis.y + d.legW * 0.62} ${sk.pelvis.x - hwL},${sk.pelvis.y + d.legW * 0.2} Z`;
  const legsFirst = front ? [sk.legO, sk.legM] : [sk.legO, sk.legM];
  const skirt = o.skirt
    ? skirtPath(
        d,
        [
          sk.T(-(front ? d.ww : d.ww * 0.86) - 3, -0.3 * T),
          sk.T((front ? d.ww : d.ww * 0.9 + d.belly) + 3, -0.3 * T),
        ],
        [sk.legM, sk.legO],
        o.skirt.f,
        o.skirt.flare,
      )
    : null;

  // Cape
  let cape: React.ReactNode = null;
  if (member.accessory === "cape") {
    const flow = travel.gait === "run" ? 46 : travel.gait ? 24 : 6 + 3 * Math.sin(t * 1.7 + seed);
    const sL = sk.T(-d.sh * 0.75, -T + 4);
    const sR = sk.T(d.sh * 0.75, -T + 4);
    cape = (
      <Shaded
        id={`${uid}-cape`}
        d={capePath(d, sL, sR, front, flow, t)}
        fill={capeColor(member)}
        light={L0}
        k={9}
      />
    );
  }

  const neckBase = sk.T(0, -T + 10);
  const neckW = d.R * (member.build === "broad" ? 0.56 : 0.46);

  return (
    <g transform={mirror ? "scale(-1 1)" : undefined}>
      {cape}
      <g transform={headTf}>
        <HeadBack {...headProps} />
      </g>
      {front ? null : armO}
      {/* Legs: trousers seat outline under both legs, fill over them so the trousers read as one piece */}
      {o.pelvis ? (
        <path d={pelvisD} fill="none" stroke={INK} strokeWidth={LINE * 2} strokeLinejoin="round" />
      ) : null}
      {legsFirst.map((l, i) => (
        <Leg
          key={i}
          uid={`${uid}-shoe${i}`}
          leg={l}
          d={d}
          o={o}
          skin={skin}
          front={front}
          light={L0}
          accent={theme.accent}
        />
      ))}
      {o.pelvis ? <path d={pelvisD} fill={o.pelvis} /> : null}
      {skirt && o.skirt ? (
        <Shaded id={`${uid}-skirt`} d={skirt} fill={o.skirt.c} light={L0} k={9}>
          {o.skirt.trim ? <path d={skirt} fill="none" stroke={o.skirt.trim} strokeWidth={16} /> : null}
          {member.outfit === "peasant" ? (
            <rect
              x={sk.pelvis.x + (front ? -d.hw * 0.6 : -d.hw * 0.2)}
              y={sk.pelvis.y - 20}
              width={d.hw * (front ? 1.2 : 1.1)}
              height={d.thigh * 1.25}
              rx={10}
              fill="#F1E9D8"
              stroke={INK}
              strokeWidth={3}
            />
          ) : null}
          {member.outfit === "lab-coat" ? (
            <path
              d={`M ${sk.pelvis.x + (front ? 0 : d.hw * 0.4)},${sk.pelvis.y - 10} L ${sk.pelvis.x + (front ? 0 : d.hw * 0.5)},${sk.pelvis.y + 200}`}
              stroke={INK}
              strokeWidth={3}
            />
          ) : null}
          {member.outfit === "robe" || member.outfit === "dress" || member.outfit === "toga" ? (
            <g stroke={shadeOf(o.skirt.c)} strokeWidth={4} fill="none" strokeLinecap="round">
              <path d={`M ${sk.pelvis.x - d.hw * 0.3},${sk.pelvis.y + 10} l ${-6},${d.thigh * 0.9}`} />
              <path d={`M ${sk.pelvis.x + d.hw * 0.4},${sk.pelvis.y + 14} l ${5},${d.thigh * 0.8}`} />
            </g>
          ) : null}
        </Shaded>
      ) : null}
      <Limb pts={[neckBase, lerpPt(neckBase, sk.neckTop, 1.15)]} w={neckW} color={skin} light={L0} />
      <g transform={torsoTf}>
        <TorsoGarment
          uid={uid}
          m={member}
          d={d}
          o={o}
          front={front}
          light={lightTorso}
          accent={theme.accent}
          skin={skin}
        />
      </g>
      {member.accessory === "scarf" ? (
        <Scarf uid={uid} m={member} neck={sk.T(0, -T - 2)} d={d} front={front} light={L0} sway={sway * 0.4} />
      ) : null}
      <g transform={headTf}>
        <HeadFront {...headProps} />
      </g>
      {front ? armO : null}
      {armM}
    </g>
  );
};
