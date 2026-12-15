/**
 * Animals (dog, cat, bird) and the owl narrator for every look, sized by KIND_HEIGHT_3D (head tops at
 * 0.765 m for the dog and owl, 0.51 m for the cat, 0.34 m for the bird). Simple rigs: a body, four legs
 * (or two legs and wings), a head with a decal face, a tail; every action maps to a readable animal pose
 * (walk = trot / hop, wave = sit and wave a paw / a wing, talk = jaw or beak flaps with `mouth`).
 * The owl follows the 2D host's rig poses (explain, point, think, surprised, cheer, wave). Deterministic.
 */
import React from "react";
import * as THREE from "three";
import type { CartoonAction, CastMember, HostPose } from "@strix/shared";
import { actionTravel } from "../../cartoon/types";
import { IDLE, POSES, mixRig, type Rig } from "../../host/rig";
import type { Character3DProps, Look3D } from "../types";
import { blockyFaceBand, faceShell, faceTexture, type FaceKey, type FaceVariant } from "./face";
import { CLOTH, GOLD, HAIR, INK } from "./palette";
import {
  Ball,
  Box,
  Cap,
  Cone,
  Cyl,
  LookCtx,
  M,
  ReceiveShadowCtx,
  easeInOut,
  geom,
  mixHex,
  useLook,
  type V3,
} from "./parts";

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/* ---------- Face on a head ---------- */

/** A head (ellipsoid / box of size s) with the decal face on its front. */
const FacedHead: React.FC<{ s: V3; c: string; k: FaceKey }> = ({ s, c, k }) => {
  const look = useLook();
  const up = faceTexture(k, "upper");
  const lo = faceTexture(k, "lower");
  if (look === "blocky")
    return (
      <group>
        <Box s={s} c={c} />
        {([up, lo] as const).map((t, i) => (
          <M
            key={i}
            g={blockyFaceBand(
              s[0],
              s[1],
              s[2],
              Math.min(0.025, 0.18 * Math.min(s[0], s[1], s[2])),
              i === 0 ? "upper" : "lower",
            )}
            c="#FFFFFF"
            o={{ map: t, raw: true, decal: true, rough: 0.72 }}
            shadow={false}
          />
        ))}
      </group>
    );
  return (
    <group scale={s}>
      {look === "lowpoly" ? (
        <M g={geom("head-low", () => new THREE.SphereGeometry(0.5, 10, 7))} c={c} />
      ) : (
        <Ball s={1} c={c} />
      )}
      <M g={faceShell(look, "upper")} c="#FFFFFF" o={{ map: up, raw: true, decal: true }} shadow={false} />
      <M g={faceShell(look, "lower")} c="#FFFFFF" o={{ map: lo, raw: true, decal: true }} shadow={false} />
    </group>
  );
};

const faceKey = (
  p: Character3DProps,
  variant: FaceVariant,
  brow: string,
  extra: { lookX?: number; lookY?: number; browAdd?: number; mouth?: number } = {},
): FaceKey => ({
  look: p.look,
  variant,
  expression: p.expression,
  blink: p.blink,
  mouth: variant === "cat" ? Math.min(1, p.mouth + (extra.mouth ?? 0)) : 0,
  lookX: extra.lookX ?? 0,
  lookY: extra.lookY ?? 0,
  brow,
  iris: "#5B8A3C",
  skin: "#000000",
  stubble: null,
  browAdd: extra.browAdd ?? 0,
  lashes: false,
});

/* ---------- Quadruped pose ---------- */

type QPose = {
  lift: number;
  pitch: number;
  roll: number;
  head: V3;
  jaw: number;
  wag: number;
  tailUp: number;
  legs: [number, number, number, number];
  sit: number;
  paw: number;
  ears: number;
  lookY: number;
  browAdd: number;
};

const Q0: QPose = {
  lift: 0,
  pitch: 0,
  roll: 0,
  head: [0, 0, 0],
  jaw: 0,
  wag: 0,
  tailUp: 0,
  legs: [0, 0, 0, 0],
  sit: 0,
  paw: 0,
  ears: 0,
  lookY: 0,
  browAdd: 0,
};

function quadPose(
  action: CartoonAction,
  frame: number,
  fps: number,
  dur: number,
  seed: number,
  cat: boolean,
): QPose {
  const t = frame / fps + (seed % 97) * 0.13;
  const wagHz = cat ? 0.6 : 2.2;
  const base: QPose = {
    ...Q0,
    wag: Math.sin(t * TAU * wagHz) * (cat ? 0.25 : 0.45),
    head: [Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.5) * 0.12, 0],
    lift: Math.sin(t * TAU * 0.4) * 0.004,
  };
  const gait = (run: boolean): QPose => {
    const T = run ? (cat ? 0.36 : 0.32) : cat ? 0.62 : 0.5;
    const ph = (frame / fps / T) * TAU;
    const a = run ? 0.75 : 0.42;
    const legs: QPose["legs"] = run
      ? [
          Math.sin(ph) * a,
          Math.sin(ph + 0.6) * a,
          Math.sin(ph + Math.PI) * a,
          Math.sin(ph + Math.PI + 0.6) * a,
        ]
      : [Math.sin(ph) * a, Math.sin(ph + Math.PI) * a, Math.sin(ph + Math.PI) * a, Math.sin(ph) * a];
    return {
      ...base,
      legs,
      lift: Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.015),
      pitch: run ? Math.sin(ph) * 0.08 : 0,
      head: [run ? 0.1 : 0.03, 0, 0],
      wag: Math.sin(ph * 0.5) * 0.5,
      tailUp: run ? -0.6 : 0,
    };
  };
  switch (action) {
    case "walk-in":
    case "walk-out":
    case "run": {
      const tr = actionTravel(action, frame, fps, dur);
      if (tr.gait) return gait(tr.gait === "run");
      return base;
    }
    case "talk":
    case "explain":
      return {
        ...base,
        head: [Math.sin(t * 5) * 0.08 - 0.05, base.head[1], Math.sin(t * 1.3) * 0.12],
        browAdd: 0.4,
      };
    case "nod":
      return { ...base, head: [Math.max(0, Math.sin(t * TAU * 1.4)) * 0.35, 0, 0] };
    case "think":
      return { ...base, head: [-0.15, 0.2, 0.32], lookY: 1, wag: base.wag * 0.3 };
    case "shrug":
      return {
        ...base,
        head: [0, 0, Math.sin(t * 2) * 0.3],
        lift: Math.max(0, Math.sin(t * TAU * 0.8)) * 0.02,
      };
    case "point":
      return { ...base, head: [-0.05, 0, 0], paw: 0.8, wag: 0, tailUp: -0.9 };
    case "give":
      return { ...base, paw: 0.6 + 0.2 * Math.sin(t * 3), head: [0.1, 0, 0.1] };
    case "wave":
      return { ...base, sit: 1, paw: 0.75 + 0.25 * Math.sin(t * TAU * 1.6), head: [-0.1, 0, 0.15] };
    case "cheer": {
      const h = Math.abs(Math.sin(t * TAU * 1.2));
      return {
        ...base,
        lift: h * 0.1,
        legs: [-h * 0.6, -h * 0.6, h * 0.5, h * 0.5],
        wag: Math.sin(t * TAU * 4) * 0.7,
        head: [-0.2, 0, 0],
        browAdd: 1,
        ears: 1,
      };
    }
    case "shocked": {
      const u = Math.min(1, frame / (0.35 * fps));
      const jump = Math.sin(u * Math.PI) * 0.12;
      return {
        ...base,
        lift: jump,
        pitch: -0.15,
        head: [-0.25, 0, Math.sin(t * 40) * 0.03],
        ears: 1,
        tailUp: 0.4,
        wag: 0,
        browAdd: 1,
      };
    }
    case "sad":
      return {
        ...base,
        head: [0.45, 0, 0.1],
        tailUp: 1.1,
        wag: base.wag * 0.15,
        ears: -1,
        browAdd: -0.5,
        lift: 0,
      };
    case "angry": {
      const bark = Math.max(0, Math.sin(t * TAU * 1.1)) ** 3;
      return {
        ...base,
        pitch: 0.12,
        head: [0.05, 0, 0],
        jaw: bark * 0.8,
        wag: 0,
        tailUp: -0.8,
        lift: bark * 0.01,
      };
    }
    case "fight": {
      const c = (t * 0.9) % 1;
      const pounce = c < 0.5 ? easeInOut(c / 0.5) : 1 - easeInOut((c - 0.5) / 0.5);
      return {
        ...base,
        pitch: 0.28 - pounce * 0.5,
        lift: pounce * 0.06,
        jaw: pounce * 0.7,
        legs: [-pounce * 0.5, -pounce * 0.5, 0.2, 0.2],
        tailUp: -0.5,
      };
    }
    case "bow":
      return {
        ...base,
        pitch: 0.34 * easeInOut(Math.min(1, frame / (0.6 * fps))),
        head: [-0.3, 0, 0],
        wag: Math.sin(t * TAU * 3) * 0.6,
      };
    case "sit":
      return { ...base, sit: 1 };
    case "count-money":
      return { ...base, sit: 1, head: [0.45, Math.sin(t * 2.2) * 0.25, 0] };
    case "idle":
    default:
      return base;
  }
}

/* ---------- Dog and cat ---------- */

type QDims = {
  legLen: number;
  legW: number;
  body: V3;
  bodyY: number;
  head: V3;
  neck: V3;
  hipX: number;
  hipZ: number;
  tail: number;
};
const DOG: QDims = {
  legLen: 0.27,
  legW: 0.08,
  body: [0.26, 0.26, 0.6],
  bodyY: 0.4,
  head: [0.28, 0.26, 0.25],
  neck: [0, 0.2, 0.33],
  hipX: 0.085,
  hipZ: 0.21,
  tail: 0.24,
};
const CAT: QDims = {
  legLen: 0.17,
  legW: 0.05,
  body: [0.16, 0.16, 0.4],
  bodyY: 0.25,
  head: [0.2, 0.18, 0.17],
  neck: [0, 0.15, 0.22],
  hipX: 0.05,
  hipZ: 0.14,
  tail: 0.3,
};

const Quadruped: React.FC<Character3DProps & { cat: boolean }> = (p) => {
  const look = useLook();
  const { member: m, action, frame, fps, durationInFrames, seed, theme, cat } = p;
  const Dm = cat ? CAT : DOG;
  const q = quadPose(action, frame, fps, durationInFrames, seed, cat);
  const fur = HAIR[m.hairColor];
  const furDark = mixHex(fur, INK, 0.22);
  const belly = mixHex(fur, "#FFF8EC", 0.45);
  const collar = CLOTH[m.outfitColor];
  const blocky = look === "blocky";
  // sit: pivot about the rear hips, front rises; rear legs fold forward.
  const sitA = -0.62 * q.sit;
  const pitch = q.pitch + sitA;
  const hipY = Dm.bodyY - Dm.body[1] * 0.25 - q.sit * Dm.legLen * 0.62;
  const rearZ = -Dm.hipZ;
  const frontLocal = new THREE.Vector3(0, 0, Dm.hipZ * 2).applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch);
  const frontH = hipY + q.lift + frontLocal.y;
  const frontScale = Math.max(0.6, Math.min(1.8, frontH / (Dm.legLen + Dm.legW * 0.3)));
  const mouth = Math.min(1, p.mouth + q.jaw);
  const k = faceKey(p, cat ? "cat" : "dog", mixHex(furDark, INK, 0.3), {
    lookY: q.lookY,
    browAdd: q.browAdd,
    mouth: q.jaw,
  });
  const legGeo = (i: number) => {
    const front = i < 2;
    const sideX = i % 2 === 0 ? -1 : 1;
    let a = q.legs[i]!;
    let sc = 1;
    if (front) {
      a += -pitch;
      sc = q.sit > 0 ? frontScale : 1;
      if (i === 0 && q.paw > 0) a = -pitch - q.paw * 1.5;
    } else if (q.sit > 0) a = a * (1 - q.sit) - 1.25 * q.sit - pitch;
    else a -= pitch;
    const pz = front ? Dm.hipZ * 2 : 0;
    return (
      <group key={i} position={[sideX * Dm.hipX, 0, pz]} rotation={[a, 0, 0]} scale={[1, sc, 1]}>
        <Cap d={Dm.legW} len={Dm.legLen} p={[0, -Dm.legLen / 2, 0]} c={fur} />
        <Ball
          s={[Dm.legW * 1.2, Dm.legW * 0.7, Dm.legW * 1.5]}
          p={[0, -Dm.legLen + Dm.legW * 0.3, Dm.legW * 0.3]}
          c={cat ? fur : belly}
        />
      </group>
    );
  };
  const tailCurl = cat ? 0.9 : 0;
  return (
    <group position={[0, q.lift, 0]}>
      <group position={[0, hipY, rearZ]} rotation={[pitch, 0, q.roll]}>
        {/* body */}
        <Ball s={Dm.body} p={[0, Dm.body[1] * 0.25, Dm.hipZ]} c={fur} />
        <Ball
          s={[Dm.body[0] * 0.8, Dm.body[1] * 0.5, Dm.body[2] * 0.7]}
          p={[0, Dm.body[1] * 0.02, Dm.hipZ * 1.15]}
          c={belly}
        />
        {[0, 1, 2, 3].map(legGeo)}
        {/* tail */}
        <group
          position={[0, Dm.body[1] * 0.45, -Dm.body[2] * 0.42 + Dm.hipZ]}
          rotation={[-0.7 - tailCurl * 0.4 + q.tailUp, q.wag, 0]}
        >
          <Cap d={cat ? 0.035 : 0.05} len={Dm.tail} p={[0, Dm.tail / 2, 0]} c={cat ? fur : furDark} />
          {cat ? (
            <group position={[0, Dm.tail, 0]} rotation={[tailCurl * 0.9, 0, 0]}>
              <Cap d={0.035} len={Dm.tail * 0.45} p={[0, Dm.tail * 0.2, 0]} c={furDark} />
            </group>
          ) : null}
        </group>
        {/* collar */}
        <group position={[0, Dm.body[1] * 0.42, Dm.hipZ * 2 + Dm.body[2] * 0.12]} rotation={[0.5, 0, 0]}>
          <Cyl s={[Dm.body[0] * 0.95, 0.03, Dm.body[1] * 0.75]} c={collar} square={blocky} />
          <Ball
            s={cat ? 0.035 : 0.04}
            p={[0, -0.03, Dm.body[1] * 0.36]}
            c={cat ? GOLD : theme.accent}
            o={{ metal: 0.3, rough: 0.35 }}
            round
          />
        </group>
        {/* head (kept upright against the body pitch) */}
        <group
          position={[Dm.neck[0], Dm.neck[1], Dm.neck[2] + Dm.hipZ * 0.6]}
          rotation={[-pitch * 0.85 + q.head[0], q.head[1], q.head[2]]}
        >
          <group position={[0, Dm.head[1] * 0.3, Dm.head[2] * 0.15]}>
            <FacedHead s={Dm.head} c={fur} k={k} />
            {cat ? (
              <>
                {[-1, 1].map((s) => (
                  <group
                    key={s}
                    position={[s * Dm.head[0] * 0.3, Dm.head[1] * 0.42, -Dm.head[2] * 0.05]}
                    rotation={[-0.1 * q.ears, 0, s * (-0.2 - 0.1 * q.ears)]}
                  >
                    <Cone s={[0.07, 0.09, 0.04]} p={[0, 0.04, 0]} c={fur} seg={blocky ? 4 : 3} />
                    <Cone s={[0.04, 0.055, 0.02]} p={[0, 0.035, 0.012]} c="#E9A3B0" seg={blocky ? 4 : 3} />
                  </group>
                ))}
                <Ball
                  s={[Dm.head[0] * 0.42, Dm.head[1] * 0.3, Dm.head[2] * 0.25]}
                  p={[0, -Dm.head[1] * 0.24, Dm.head[2] * 0.4]}
                  c={belly}
                />
              </>
            ) : (
              <>
                {/* muzzle, nose, jaw */}
                <Box
                  s={[Dm.head[0] * 0.55, Dm.head[1] * 0.38, Dm.head[2] * 0.5]}
                  p={[0, -Dm.head[1] * 0.22, Dm.head[2] * 0.6]}
                  c={belly}
                  round={0.035}
                />
                <Box
                  s={[0.06, 0.045, 0.04]}
                  p={[0, -Dm.head[1] * 0.1, Dm.head[2] * 0.86]}
                  c="#2A2423"
                  o={{ rough: 0.3 }}
                  round={0.018}
                />
                <group position={[0, -Dm.head[1] * 0.38, Dm.head[2] * 0.4]} rotation={[mouth * 0.55, 0, 0]}>
                  <Box
                    s={[Dm.head[0] * 0.45, 0.035, Dm.head[2] * 0.42]}
                    p={[0, -0.01, Dm.head[2] * 0.2]}
                    c={belly}
                    round={0.014}
                  />
                  {mouth > 0.15 ? (
                    <Box
                      s={[Dm.head[0] * 0.3, 0.015, Dm.head[2] * 0.3]}
                      p={[0, 0.012, Dm.head[2] * 0.22]}
                      c="#EE7F93"
                    />
                  ) : null}
                </group>
                {mouth > 0.15 ? (
                  <Box
                    s={[Dm.head[0] * 0.42, 0.02, Dm.head[2] * 0.38]}
                    p={[0, -Dm.head[1] * 0.37, Dm.head[2] * 0.6]}
                    c="#5A2A2A"
                  />
                ) : null}
                {[-1, 1].map((s) => (
                  <group
                    key={s}
                    position={[s * Dm.head[0] * 0.46, Dm.head[1] * 0.3, -Dm.head[2] * 0.08]}
                    rotation={[0, 0, s * (0.25 + 0.35 * q.ears) + Math.sin((frame / fps) * 6) * 0.04]}
                  >
                    <Ball s={[0.065, 0.17, 0.05]} p={[s * 0.01, -0.07, 0]} c={furDark} />
                  </group>
                ))}
              </>
            )}
          </group>
        </group>
      </group>
    </group>
  );
};

/* ---------- Bird ---------- */

const Bird: React.FC<Character3DProps> = (p) => {
  const look = useLook();
  const { member: m, action, frame, fps, durationInFrames, seed } = p;
  const t = frame / fps + (seed % 53) * 0.11;
  const body = CLOTH[m.outfitColor];
  const belly = mixHex(body, "#FFF6E6", 0.55);
  const beakC = "#F4B740";
  let hop = 0;
  let flapM = 0.15;
  let flapO = 0.15;
  let lean = 0.15;
  let head: V3 = [Math.sin(t * 1.7) * 0.1, Math.sin(t * 0.8) * 0.3, 0];
  let low = 0;
  const flap = (hz: number, a: number) => 0.4 + a * (0.5 + 0.5 * Math.sin(t * TAU * hz));
  switch (action) {
    case "walk-in":
    case "walk-out":
    case "run": {
      const tr = actionTravel(action, frame, fps, durationInFrames);
      if (tr.gait === "run") {
        hop = 0.06 + Math.abs(Math.sin(t * TAU * 2)) * 0.05;
        flapM = flapO = flap(5, 1.2);
        lean = 0.5;
      } else if (tr.gait) hop = Math.abs(Math.sin(t * TAU * 2.4)) * 0.05;
      break;
    }
    case "talk":
    case "explain":
      head = [Math.sin(t * 6) * 0.12 - 0.05, head[1] * 0.5, Math.sin(t * 1.5) * 0.15];
      flapM = action === "explain" ? flap(1.2, 0.4) : 0.15;
      break;
    case "cheer":
      hop = Math.abs(Math.sin(t * TAU * 1.4)) * 0.08;
      flapM = flapO = flap(4, 1.1);
      break;
    case "wave":
      flapM = flap(2, 0.8) + 0.4;
      break;
    case "point":
    case "give":
      flapM = 1.1;
      head = [0, 0.2, 0];
      break;
    case "shocked":
      hop = Math.sin(Math.min(1, frame / (0.35 * fps)) * Math.PI) * 0.08;
      flapM = flapO = 1.3;
      lean = -0.1;
      break;
    case "sad":
      head = [0.45, 0, 0.1];
      flapM = flapO = 0;
      lean = 0.3;
      break;
    case "angry":
      lean = 0.45;
      flapM = flapO = 0.9 + 0.2 * Math.sin(t * 20);
      head = [-0.1, 0, 0];
      break;
    case "fight":
      lean = 0.5 + 0.2 * Math.sin(t * 8);
      flapM = flapO = flap(6, 1);
      break;
    case "think":
      head = [-0.2, 0.3, 0.3];
      break;
    case "nod":
      head = [Math.max(0, Math.sin(t * TAU * 1.6)) * 0.4, 0, 0];
      break;
    case "shrug":
      flapM = flapO = 0.5;
      head = [0, 0, 0.3];
      break;
    case "bow":
      lean = 0.9;
      break;
    case "sit":
    case "count-money":
      low = 0.04;
      head = action === "count-money" ? [0.4, 0, 0] : head;
      break;
    default:
      break;
  }
  const mouth = p.mouth;
  const k = faceKey(p, "bird", INK);
  const blocky = look === "blocky";
  return (
    <group position={[0, hop - low, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.03, 0.08, 0]}>
          <Cyl s={[0.014, 0.08, 0.014]} p={[0, -0.04, 0]} c="#E0913A" />
          <Box s={[0.035, 0.008, 0.045]} p={[0, -0.078, 0.012]} c="#E0913A" />
        </group>
      ))}
      <group position={[0, 0.15, 0]} rotation={[lean, 0, 0]}>
        <Ball s={[0.16, 0.16, 0.2]} c={body} />
        <Ball s={[0.12, 0.12, 0.1]} p={[0, -0.02, 0.06]} c={belly} />
        <Box s={[0.08, 0.02, 0.12]} p={[0, 0.02, -0.12]} r={[-0.5, 0, 0]} c={mixHex(body, INK, 0.2)} />
        {[-1, 1].map((s) => (
          <group
            key={s}
            position={[s * 0.075, 0.04, -0.005]}
            rotation={[0, 0, s * (s === -1 ? flapM : flapO)]}
          >
            <Ball s={[0.03, 0.1, 0.14]} p={[0, -0.04, -0.01]} c={mixHex(body, INK, 0.15)} />
          </group>
        ))}
      </group>
      <group position={[0, 0.27, 0.03]} rotation={head}>
        <FacedHead s={[0.13, 0.12, 0.12]} c={body} k={k} />
        <Cone
          s={[0.045, 0.06, 0.04]}
          p={[0, 0.0, 0.085]}
          r={[Math.PI / 2 - 0.15, 0, 0]}
          c={beakC}
          seg={blocky ? 4 : 8}
        />
        <group position={[0, -0.012, 0.06]} rotation={[mouth * 0.5, 0, 0]}>
          <Cone
            s={[0.035, 0.04, 0.02]}
            p={[0, -0.006, 0.018]}
            r={[Math.PI / 2 + 0.1, 0, 0]}
            c={mixHex(beakC, "#9A6414", 0.4)}
            seg={blocky ? 4 : 8}
          />
        </group>
        <Box s={[0.02, 0.05, 0.05]} p={[0, 0.07, -0.01]} r={[-0.4, 0, 0]} c={mixHex(body, INK, 0.25)} />
      </group>
    </group>
  );
};

/* ---------- The owl narrator ---------- */

const OWL = {
  plume: "#8B5A3C",
  plumeDark: "#6B4129",
  belly: "#EBD5B3",
  disc: "#E5C79D",
  beak: "#F4B740",
  beakDark: "#9A6414",
  brow: "#5A3520",
  feet: "#E0A030",
};

const HOST_POSE: Partial<Record<CartoonAction, HostPose>> = {
  talk: "explain",
  explain: "explain",
  give: "explain",
  "count-money": "explain",
  point: "point",
  think: "think",
  shocked: "surprised",
  cheer: "cheer",
  wave: "wave",
};

const Owl: React.FC<Character3DProps> = (p) => {
  const look = useLook();
  const { action, frame, fps, durationInFrames, seed, theme, facing } = p;
  const t = frame / fps + (seed % 41) * 0.17;
  const hp = HOST_POSE[action];
  const into = easeInOut(Math.min(1, frame / (0.4 * fps)));
  const rig: Rig = hp ? mixRig(IDLE, POSES[hp], into) : IDLE;
  const osc = Math.sin(t * TAU * rig.waveHz);
  let wingM = rig.wingR + rig.waveR * osc;
  let wingO = rig.wingL + rig.waveL * osc;
  let bob = rig.bounce * 0.004 * Math.abs(Math.sin(t * TAU * 1.6)) + Math.sin(t * TAU * 0.45) * 0.004;
  let roll = rig.lean * DEG;
  let headPitch = Math.sin(t * 0.9) * 0.04;
  let squat = 0;
  let lean = 0;
  let feet = [0, 0];
  const tilt = rig.headTilt * DEG + Math.sin(t * 0.7) * 0.03;
  switch (action) {
    case "walk-in":
    case "walk-out":
    case "run": {
      const tr = actionTravel(action, frame, fps, durationInFrames);
      if (tr.gait === "walk") {
        const ph = t * TAU * 2;
        roll = Math.sin(ph) * 0.1;
        bob = Math.abs(Math.sin(ph)) * 0.02;
        feet = [Math.max(0, Math.sin(ph)) * 0.04, Math.max(0, -Math.sin(ph)) * 0.04];
        wingM = wingO = -14;
      } else if (tr.gait === "run") {
        bob = Math.abs(Math.sin(t * TAU * 3)) * 0.07;
        wingM = wingO = -60 + Math.sin(t * TAU * 6) * 30;
        lean = 0.25;
      }
      break;
    }
    case "sad":
      headPitch = 0.35;
      wingM = wingO = 4;
      squat = 0.03;
      break;
    case "angry":
      wingM = wingO = -40 + Math.sin(t * TAU * 3) * 8;
      lean = 0.12;
      break;
    case "fight":
      wingM = -110 + Math.sin(t * TAU * 2) * 40;
      wingO = -60;
      lean = 0.15;
      break;
    case "shrug":
      wingM = wingO = -55;
      bob += Math.max(0, Math.sin(t * TAU * 0.8)) * 0.015;
      break;
    case "nod":
      headPitch = Math.max(0, Math.sin(t * TAU * 1.4)) * 0.3;
      break;
    case "bow":
      lean = 0.45 * easeInOut(Math.min(1, frame / (0.6 * fps)));
      wingM = wingO = 10;
      break;
    case "sit":
      squat = 0.08;
      break;
    default:
      break;
  }
  const sM = facing === "left" ? 1 : -1;
  const k = faceKey(p, "owl", OWL.brow, {
    lookX: sM * -rig.lookX,
    lookY: -rig.lookY,
    browAdd: rig.browRaise / 12,
  });
  const blocky = look === "blocky";
  const mouth = Math.min(1, p.mouth + rig.mouthBias);
  const wing = (side: 1 | -1, deg: number) => {
    // deg: from hanging down; negative raises outward, positive swings across the body (in front).
    const out = side * -deg * DEG;
    const across = Math.max(0, deg) / 110;
    return (
      <group
        key={side}
        position={[side * 0.24, 0.44, 0.0]}
        rotation={[-across * 1.1, 0, out * (1 - across * 0.5)]}
      >
        <Ball s={[0.1, 0.36, 0.26]} p={[side * 0.02, -0.15, 0]} c={OWL.plumeDark} />
        <Ball s={[0.06, 0.12, 0.18]} p={[side * 0.03, -0.3, -0.01]} c={OWL.plume} />
      </group>
    );
  };
  return (
    <group position={[0, bob - squat, 0]} rotation={[lean, 0, roll]}>
      {[-1, 1].map((s, i) => (
        <group key={s} position={[s * 0.09, 0.03 + feet[i]!, 0.1]}>
          {[-1, 0, 1].map((tz) => (
            <Box
              key={tz}
              s={[0.03, 0.03, 0.08]}
              p={[tz * 0.03, 0, 0.03]}
              r={[0, tz * 0.4, 0]}
              c={OWL.feet}
              round={0.012}
            />
          ))}
        </group>
      ))}
      <Ball s={[0.52, 0.5, 0.44]} p={[0, 0.3, 0]} c={OWL.plume} />
      <Ball s={[0.36, 0.36, 0.18]} p={[0, 0.27, 0.15]} c={OWL.belly} />
      {/* belly chevrons */}
      {[0.32, 0.22, 0.12].map((y, i) => (
        <Box
          key={y}
          s={[0.06, 0.02, 0.02]}
          p={[(i - 1) * 0.06, y, 0.235 - Math.abs(i - 1) * 0.01]}
          r={[0, 0, 0.5]}
          c={mixHex(OWL.belly, OWL.plume, 0.45)}
        />
      ))}
      {/* bow tie in the theme accent */}
      <group position={[0, 0.46, 0.2]}>
        {[-1, 1].map((s) => (
          <Cone
            key={s}
            s={[0.07, 0.07, 0.04]}
            p={[s * 0.035, 0, 0]}
            r={[0, 0, (s * Math.PI) / 2]}
            c={theme.accent}
            seg={blocky ? 4 : 3}
          />
        ))}
        <Box s={[0.03, 0.035, 0.04]} c={mixHex(theme.accent, INK, 0.2)} />
      </group>
      {wing(sM, wingM)}
      {wing(-sM as 1 | -1, wingO)}
      <group position={[0, 0.58, 0]} rotation={[headPitch, 0, sM * -tilt]}>
        <Ball s={[0.54, 0.42, 0.44]} c={OWL.plume} />
        {[-1, 1].map((s) => (
          <Cone
            key={s}
            s={[0.09, 0.12, 0.06]}
            p={[s * 0.19, 0.21, -0.02]}
            r={[0, 0, s * -0.35]}
            c={OWL.plumeDark}
            seg={blocky ? 4 : 4}
          />
        ))}
        <group position={[0, -0.01, 0.06]}>
          <FacedHead s={[0.46, 0.34, 0.34]} c={OWL.disc} k={k} />
        </group>
        <Cone
          s={[0.07, 0.1, 0.05]}
          p={[0, -0.04, 0.245]}
          r={[Math.PI - 0.35, 0, 0]}
          c={OWL.beak}
          seg={blocky ? 4 : 6}
        />
        <group position={[0, -0.08, 0.22]} rotation={[mouth * 0.6, 0, 0]}>
          <Box s={[0.05, 0.02, 0.05]} p={[0, -0.005, 0.02]} c={OWL.beakDark} round={0.01} />
        </group>
      </group>
    </group>
  );
};

/* ---------- Dispatch ---------- */

/** Base yaw so four-legged animals show their side when "facing front". */
const QUAD_FRONT_YAW = 32 * DEG;

export const Animal: React.FC<Character3DProps> = (p) => {
  const kind: CastMember["kind"] = p.member.kind;
  const yaw = kind === "person" ? 0 : animalYaw(kind, p.facing);
  return (
    <LookCtx.Provider value={p.look}>
      <ReceiveShadowCtx.Provider value={p.look === "blocky"}>
        <group rotation={[0, yaw, 0]}>
          {kind === "dog" ? (
            <Quadruped {...p} cat={false} />
          ) : kind === "cat" ? (
            <Quadruped {...p} cat />
          ) : kind === "bird" ? (
            <Bird {...p} />
          ) : (
            <Owl {...p} />
          )}
        </group>
      </ReceiveShadowCtx.Provider>
    </LookCtx.Provider>
  );
};

/** Facing turn (radians about +y; + turns towards +x) of an animal. */
export const animalYaw = (
  kind: Exclude<CastMember["kind"], "person">,
  facing: Character3DProps["facing"],
): number => {
  const quad = kind === "dog" || kind === "cat";
  return facing === "right"
    ? (quad ? 90 : 60) * DEG
    : facing === "left"
      ? -(quad ? 90 : 60) * DEG
      : quad
        ? QUAD_FRONT_YAW
        : 0;
};

/**
 * An animal's head before the facing turn: centre (m, feet at the origin, +z = the way it faces), half
 * extents, and head top / mouth heights. Mirrors the transforms above for a standing or sitting animal.
 */
export function animalHead(
  kind: Exclude<CastMember["kind"], "person">,
  action: CartoonAction,
): { c: V3; half: V3; top: number; mouth: number } {
  const stand = animalHeights("toon", kind);
  if (kind === "dog" || kind === "cat") {
    const Dm = kind === "cat" ? CAT : DOG;
    const sit = action === "sit" || action === "wave" || action === "count-money" ? 1 : 0;
    const pitch = -0.62 * sit;
    const hipY = Dm.bodyY - Dm.body[1] * 0.25 - sit * Dm.legLen * 0.62;
    const X = new THREE.Vector3(1, 0, 0);
    const neck = new THREE.Vector3(Dm.neck[0], Dm.neck[1], Dm.neck[2] + Dm.hipZ * 0.6).applyAxisAngle(
      X,
      pitch,
    );
    const inner = new THREE.Vector3(0, Dm.head[1] * 0.3, Dm.head[2] * 0.15).applyAxisAngle(X, pitch * 0.15);
    const c: V3 = [0, hipY + neck.y + inner.y, -Dm.hipZ + neck.z + inner.z];
    const standY = Dm.bodyY - Dm.body[1] * 0.25 + Dm.neck[1] + Dm.head[1] * 0.3;
    return {
      c,
      half: [Dm.head[0] / 2, Dm.head[1] / 2, Dm.head[2] / 2],
      top: c[1] + (stand.headTop - standY),
      mouth: c[1] + (stand.mouth - standY),
    };
  }
  if (kind === "bird") {
    const low = action === "sit" || action === "count-money" ? 0.04 : 0;
    const c: V3 = [0, 0.27 - low, 0.03];
    return { c, half: [0.065, 0.06, 0.06], top: stand.headTop - low, mouth: stand.mouth - low };
  }
  const squat = action === "sit" ? 0.08 : 0;
  const c: V3 = [0, 0.58 - squat, 0.03];
  return { c, half: [0.27, 0.21, 0.22], top: stand.headTop - squat, mouth: stand.mouth - squat };
}

/** Head-top / mouth heights (m) of each animal (match KIND_HEIGHT_3D × 1.7 m). */
export const animalHeights = (look: Look3D, kind: Exclude<CastMember["kind"], "person">) => {
  void look;
  switch (kind) {
    case "dog":
      return { headTop: 0.765, mouth: 0.6 };
    case "cat":
      return { headTop: 0.51, mouth: 0.41 };
    case "bird":
      return { headTop: 0.34, mouth: 0.27 };
    case "owl":
      return { headTop: 0.79, mouth: 0.53 };
  }
};
