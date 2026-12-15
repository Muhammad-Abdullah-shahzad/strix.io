/**
 * kind "owl": the host owl (host/Owl.tsx) as a cast member. Each action picks the nearest host rig;
 * the expression tweaks brows and lids; walking is a hop. Scaled to KIND_HEIGHT.owl with feet at (0,0).
 */
import React, { useId } from "react";
import { random } from "remotion";
import type { CartoonAction, HostPose } from "@strix/shared";
import { HeldProp } from "../props";
import { CHARACTER_HEIGHT, KIND_HEIGHT, type CharacterProps, type Expression } from "../types";
import { Owl, OWL_BOX } from "../../host/Owl";
import { IDLE, mirrorRig, mixRig, POSES, type Rig } from "../../host/rig";
import { travelInfo } from "./person";
import { settleAt } from "./pose";

/** Owl art spans from the ear tufts (y ≈ 22) to the bottom of the feet (y ≈ 421) in its own box. */
const OWL_TOP = 22;
const OWL_FEET = 421;
export const OWL_SCALE = (KIND_HEIGHT.owl * CHARACTER_HEIGHT) / (OWL_FEET - OWL_TOP);

const ACTION_POSE: Partial<Record<CartoonAction, HostPose>> = {
  explain: "explain",
  talk: "explain",
  give: "explain",
  point: "point",
  think: "think",
  "count-money": "think",
  shocked: "surprised",
  cheer: "cheer",
  fight: "cheer",
  wave: "wave",
};

const EXTRA: Partial<Record<CartoonAction, Partial<Rig>>> = {
  talk: { wingR: -26, waveR: 8, waveHz: 0.9, wingL: -8 },
  sad: { wingR: 2, wingL: 2, headTilt: 7, lookY: 0.7, upperLid: 0.7, browTilt: 7, lean: 0 },
  angry: {
    wingR: -40,
    wingL: -40,
    waveR: 5,
    waveL: 5,
    waveHz: 4,
    browTilt: -10,
    browRaise: -4,
    upperLid: 0.8,
  },
  shrug: { wingR: -64, wingL: -64, browRaise: 9, headTilt: -8 },
  fight: { wingR: -112, wingL: -112, waveHz: 3.2, waveR: 22, waveL: 22, browTilt: -9, lowerLid: 0 },
  bow: { lean: 0, lookY: 0.8, upperLid: 0.75 },
  "count-money": { lookY: 0.9, lookX: 0.1, wingL: 40 },
  nod: {},
  // Keep raised wings beside the head (the host poses tuck them behind it at this size).
  wave: { wingR: -108, waveR: 20, waveHz: 1.6 },
  cheer: { wingR: -124, wingL: -124, waveR: 12, waveL: 12 },
};

const EXPR: Record<Expression, Partial<Rig>> = {
  neutral: {},
  happy: { lowerLid: 0.4, browRaise: 6 },
  sad: { upperLid: 0.7, browTilt: 8, lookY: 0.5 },
  angry: { browTilt: -11, browRaise: -3, upperLid: 0.78 },
  surprised: { eyeScale: 1.14, pupilScale: 0.7, browRaise: 16, mouthBias: 0.4 },
  worried: { browTilt: 9, browRaise: 7, pupilScale: 0.85 },
  smug: { upperLid: 0.62, browAsym: 9, lowerLid: 0.18 },
};

export const OwlActor: React.FC<CharacterProps> = ({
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
}) => {
  const id = `o${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const t = frame / fps + random(`owl:${seed}`) * 7;
  const hp: HostPose = ACTION_POSE[action] ?? "idle";
  let rig: Rig = { ...POSES[hp], ...(EXTRA[action] ?? {}), ...EXPR[expression] };
  if (facing === "left") rig = mirrorRig(rig);
  const settle = settleAt(frame / fps);
  rig = mixRig(IDLE, rig, 1 + 0.12 * settle);
  rig.lookX += facing === "left" ? -0.35 : facing === "right" ? 0.35 : 0;
  rig.lookX += Math.sin(t * 0.41 + seed) * 0.12;
  rig.lookY += Math.sin(t * 0.33 + seed * 1.3) * 0.06;

  const travel = travelInfo(action, frame, fps, durationInFrames);
  let lift = 0;
  let lean = 0;
  if (travel.gait) {
    const hz = travel.gait === "run" ? 3.2 : 2;
    lift = Math.abs(Math.sin(t * Math.PI * hz)) * (travel.gait === "run" ? 46 : 28);
    lean = (facing === "left" ? -1 : 1) * (travel.gait === "run" ? 10 : 5);
    rig.wingR -= travel.gait === "run" ? 30 : 10;
    rig.wingL -= travel.gait === "run" ? 30 : 10;
  }
  if (action === "cheer") lift = Math.max(0, Math.sin(t * Math.PI * 2 * 0.9)) * 34;
  if (action === "shocked") lift = Math.max(0, settle) * 30;
  if (action === "nod") {
    const n = Math.max(0, Math.sin(t * Math.PI * 2 * 1.1));
    rig.lookY += 0.5 * n;
    rig.upperLid = Math.min(rig.upperLid, 1 - 0.25 * n);
    rig.bounce = 6;
    rig.waveHz = 1.1;
  }
  if (action === "talk") rig.bounce = 2;
  if (action === "bow") lean = (facing === "left" ? -1 : 1) * 16 * (0.6 + 0.4 * Math.sin(t * 1.6));

  // Held item at the end of the gesturing wing (right wing unless mirrored).
  let item: React.ReactNode = null;
  const kind = holding ?? (action === "count-money" ? "coin" : undefined);
  if (kind) {
    const right = facing !== "left";
    const ang = right
      ? rig.wingR + (rig.waveR ? Math.sin(t * rig.waveHz * Math.PI * 2) * rig.waveR : 0)
      : rig.wingL;
    const base = right ? { x: 296, y: 266 } : { x: 104, y: 266 };
    const a = (ang * Math.PI) / 180;
    const tipL = { x: 22, y: 136 };
    const tip = right
      ? {
          x: base.x + tipL.x * Math.cos(a) - tipL.y * Math.sin(a),
          y: base.y + tipL.x * Math.sin(a) + tipL.y * Math.cos(a),
        }
      : {
          x: base.x - (tipL.x * Math.cos(a) - tipL.y * Math.sin(a)),
          y: base.y + tipL.x * Math.sin(a) + tipL.y * Math.cos(a),
        };
    item = (
      <g
        transform={`translate(${tip.x.toFixed(1)} ${tip.y.toFixed(1)}) rotate(${(right ? 1 : -1) * Math.max(-40, Math.min(40, ang * 0.25))}) scale(${(0.8 / OWL_SCALE).toFixed(3)})`}
      >
        <HeldProp kind={kind} frame={frame} fps={fps} seed={seed} theme={theme} />
      </g>
    );
  }

  return (
    <g
      transform={`translate(0 ${(-lift).toFixed(1)}) rotate(${lean.toFixed(1)}) scale(${OWL_SCALE.toFixed(4)}) translate(${-OWL_BOX.centerX} ${-OWL_FEET})`}
    >
      <Owl
        rig={rig}
        theme={theme}
        t={t}
        level={Math.max(0, Math.min(1, mouth))}
        blink={blink}
        leftWingFront={hp === "think"}
        id={id}
      />
      {item}
    </g>
  );
};
