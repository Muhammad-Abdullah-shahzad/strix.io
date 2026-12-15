/**
 * The 3D person rig: proportions per look and build, a pose model, and two-bone IK for arms and legs.
 * Pure maths (three.js math classes only), evaluated once per frame per character.
 *
 * Conventions (character space, before the facing turn): metres, y up, the character looks toward +z,
 * its right side is at -x. "M" is the main arm/leg (the front one, holds the item, does one-handed
 * gestures): the right side (-x) when facing front or right, the left side (+x) when facing left.
 * Poses are written side-normalised: x = outward from the body on that limb's side.
 */
import * as THREE from "three";
import type { CastMember } from "@strix/shared";
import type { Look3D } from "../types";
import type { V3 } from "./parts";

export type Dims = {
  /** Overall scale vs an average adult of this look. */
  s: number;
  H: number;
  hipY: number;
  hipW: number;
  thigh: number;
  shin: number;
  ankleY: number;
  footL: number;
  footW: number;
  legW: number;
  shinW: number;
  pelvisH: number;
  torsoH: number;
  torsoW: number;
  torsoD: number;
  waistW: number;
  chestY: number;
  shoulderW: number;
  shoulderDrop: number;
  upper: number;
  fore: number;
  hand: number;
  armW: number;
  foreW: number;
  neck: number;
  neckW: number;
  headW: number;
  headH: number;
  headD: number;
};

const BASE: Record<Look3D, Omit<Dims, "s" | "H">> = {
  // The classic 6-part blocky avatar (head 1.3 × 1.25, torso 2 × 2 × 1, limbs 1 × 2 × 1 studs; 1 stud = 0.32 m),
  // with elbows and knees: each limb is two blocks plus a hand / a shoe.
  blocky: {
    hipY: 0.64,
    hipW: 0.16,
    thigh: 0.32,
    shin: 0.27,
    ankleY: 0.05,
    footL: 0.36,
    footW: 0.32,
    legW: 0.32,
    shinW: 0.32,
    pelvisH: 0.1,
    torsoH: 0.64,
    torsoW: 0.64,
    torsoD: 0.32,
    waistW: 0.64,
    chestY: 0.32,
    shoulderW: 0.48,
    shoulderDrop: 0.032,
    upper: 0.29,
    fore: 0.21,
    hand: 0.12,
    armW: 0.32,
    foreW: 0.32,
    neck: 0,
    neckW: 0.2,
    headW: 0.42,
    headH: 0.4,
    headD: 0.4,
  },
  lowpoly: {
    hipY: 0.89,
    hipW: 0.088,
    thigh: 0.42,
    shin: 0.4,
    ankleY: 0.07,
    footL: 0.24,
    footW: 0.1,
    legW: 0.145,
    shinW: 0.11,
    pelvisH: 0.17,
    torsoH: 0.5,
    torsoW: 0.38,
    torsoD: 0.22,
    waistW: 0.3,
    chestY: 0.28,
    shoulderW: 0.19,
    shoulderDrop: 0.05,
    upper: 0.29,
    fore: 0.26,
    hand: 0.1,
    armW: 0.1,
    foreW: 0.085,
    neck: 0.08,
    neckW: 0.09,
    headW: 0.21,
    headH: 0.25,
    headD: 0.23,
  },
  toon: {
    hipY: 0.63,
    hipW: 0.1,
    thigh: 0.3,
    shin: 0.27,
    ankleY: 0.06,
    footL: 0.22,
    footW: 0.13,
    legW: 0.15,
    shinW: 0.13,
    pelvisH: 0.18,
    torsoH: 0.48,
    torsoW: 0.4,
    torsoD: 0.3,
    waistW: 0.42,
    chestY: 0.26,
    shoulderW: 0.215,
    shoulderDrop: 0.08,
    upper: 0.24,
    fore: 0.22,
    hand: 0.12,
    armW: 0.115,
    foreW: 0.105,
    neck: 0.05,
    neckW: 0.12,
    headW: 0.52,
    headH: 0.5,
    headD: 0.47,
  },
};

/** Proportions for a look and build. Heights: child ≈ 1.05 m, elder ≈ 1.64 m, others ≈ 1.7 m. */
export function makeDims(look: Look3D, build: CastMember["build"]): Dims {
  const b = { ...BASE[look] };
  const scaleLen = (k: number, keys: Array<keyof typeof b>) =>
    keys.forEach((key) => (b[key] = (b[key] as number) * k));
  const legs: Array<keyof typeof b> = ["hipY", "thigh", "shin", "ankleY"];
  const torso: Array<keyof typeof b> = ["torsoH", "chestY", "pelvisH", "shoulderDrop"];
  const arms: Array<keyof typeof b> = ["upper", "fore", "hand"];
  const widths: Array<keyof typeof b> = [
    "torsoW",
    "torsoD",
    "waistW",
    "legW",
    "shinW",
    "armW",
    "foreW",
    "hipW",
    "shoulderW",
    "neckW",
    "footW",
    "footL",
  ];
  const head: Array<keyof typeof b> = ["headW", "headH", "headD", "neck"];
  let s = 1;
  if (build === "slim") {
    scaleLen(0.86, ["torsoW", "torsoD", "waistW", "legW", "shinW", "armW", "foreW", "neckW"]);
    b.shoulderW -= (BASE[look].torsoW - b.torsoW) / 2;
    b.hipW *= 0.9;
    scaleLen(1.02, legs);
  } else if (build === "broad") {
    const tw = b.torsoW;
    scaleLen(1.22, ["torsoW", "waistW"]);
    scaleLen(1.25, ["torsoD"]);
    scaleLen(1.2, ["legW", "shinW", "armW", "foreW", "neckW"]);
    b.shoulderW += (b.torsoW - tw) / 2 + (b.armW - BASE[look].armW) / 2;
    b.hipW *= 1.15;
    scaleLen(1.02, legs);
    scaleLen(1.03, torso);
  } else if (build === "child") {
    s = 0.62;
    const hk = look === "toon" ? 0.86 : look === "blocky" ? 0.84 : 0.8;
    const tw = b.torsoW;
    scaleLen(0.52, legs);
    scaleLen(0.56, torso);
    scaleLen(0.58, arms);
    scaleLen(0.66, widths);
    scaleLen(hk, head);
    b.shoulderW = b.torsoW / 2 + b.armW / 2 - (look === "blocky" ? 0 : (tw * 0.66 - b.torsoW) / 2);
  } else if (build === "elder") {
    s = 0.97;
    scaleLen(0.96, legs);
    scaleLen(0.97, torso);
    b.torsoD *= 1.06;
    b.waistW *= 1.06;
  }
  const H = b.hipY + b.torsoH + b.neck + b.headH;
  return { ...b, s: s * (H / (BASE[look].hipY + BASE[look].torsoH + BASE[look].neck + BASE[look].headH)), H };
}

/* ---------- Pose ---------- */

export type HandShape = "relaxed" | "fist" | "point" | "open";
/** Where a hand target is measured from (chest space). "sh" offsets are in arm lengths, "c" in plain metres from the chest pivot, the rest in metres × s. */
export type Anchor = "sh" | "chin" | "mouth" | "chest" | "belly" | "hip" | "top" | "knee" | "c";
export type ArmT = { at: Anchor; o: V3; pole?: V3 };

export type Pose = {
  /** Root offsets (m × s): sideways toward the main side, forward; lift (jumps); squash (1 = none). */
  x: number;
  z: number;
  lift: number;
  squash: number;
  /** Hips lowered (m × s), hip roll/yaw (deg, + toward the main side). */
  drop: number;
  hipRoll: number;
  hipYaw: number;
  /** Spine: lean forward, side bend toward the main side, twist (main shoulder forward), deg. */
  lean: number;
  side: number;
  twist: number;
  /** Chest extra lean (deg). */
  chest: number;
  /** Head: nod (+ down), turn (+ toward the main side), tilt (+ toward the main side), deg. */
  head: V3;
  shrug: number;
  armM: ArmT;
  armO: ArmT;
  wristM: V3;
  wristO: V3;
  handM: HandShape;
  handO: HandShape;
  /** Ankle offsets from standing (m × s; x outward, y up, z forward) and heel lift (deg). */
  footM: V3;
  footO: V3;
  toeM: number;
  toeO: number;
  /** Gaze (-1..1, x toward the main side, y up). */
  lookX: number;
  lookY: number;
  /** Extra mouth opening and brow raise on top of the expression. */
  mouth: number;
  brow: number;
  /** A seat under the hips (sit). */
  seat: number;
};

export const HANG_M: ArmT = { at: "sh", o: [0.13, -0.95, 0.1], pole: [0.25, 0, -1] };
export const HANG_O: ArmT = { at: "sh", o: [0.12, -0.95, 0.08], pole: [0.25, 0, -1] };

export const REST: Pose = {
  x: 0,
  z: 0,
  lift: 0,
  squash: 1,
  drop: 0,
  hipRoll: 0,
  hipYaw: 0,
  lean: 0,
  side: 0,
  twist: 0,
  chest: 0,
  head: [0, 0, 0],
  shrug: 0,
  armM: HANG_M,
  armO: HANG_O,
  wristM: [0, 0, 0],
  wristO: [0, 0, 0],
  handM: "relaxed",
  handO: "relaxed",
  footM: [0, 0, 0],
  footO: [0, 0, 0],
  toeM: 0,
  toeO: 0,
  lookX: 0,
  lookY: 0,
  mouth: 0,
  brow: 0,
  seat: 0,
};

/** Resolved pose: arm targets as side-normalised chest-space points (m) and elbow pole directions. */
export type RArm = { T: V3; P: V3 };
export type RPose = Omit<Pose, "armM" | "armO"> & { armM: RArm; armO: RArm };

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const lerpV = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Chest-space anchor points (side-normalised x). The chest pivot is `chestY` above the hip joint. */
export function anchor(d: Dims, at: Anchor): V3 {
  const top = d.torsoH - d.chestY;
  switch (at) {
    case "sh":
      return [d.shoulderW, top - d.shoulderDrop, 0];
    case "chin":
      return [0, top + d.neck + d.headH * 0.14, d.headD * 0.5];
    case "mouth":
      return [0, top + d.neck + d.headH * 0.28, d.headD * 0.55];
    case "chest":
      return [0, top - d.torsoH * 0.28, d.torsoD * 0.55];
    case "belly":
      return [0, top - d.torsoH * 0.72, d.torsoD * 0.6];
    case "hip":
      return [d.waistW * 0.5, -d.chestY + d.torsoH * 0.14, 0];
    case "top":
      return [0, top + d.neck + d.headH, 0];
    case "knee":
      return [d.hipW, -d.chestY - d.thigh * 0.85, d.thigh * 0.4];
    case "c":
      return [0, 0, 0];
  }
}

const armLen = (d: Dims) => d.upper + d.fore;

export function resolveArm(d: Dims, a: ArmT): RArm {
  const base = anchor(d, a.at);
  const k = a.at === "sh" ? armLen(d) : a.at === "c" ? 1 : d.s;
  const o: V3 = [a.o[0] * k, a.o[1] * k, a.o[2] * k];
  return { T: add(base, o), P: a.pole ?? [0.25, 0, -1] };
}

export function resolve(d: Dims, p: Partial<Pose>, base: Pose = REST): RPose {
  const full = { ...base, ...p };
  return { ...full, armM: resolveArm(d, full.armM), armO: resolveArm(d, full.armO) };
}

const NUM_KEYS = [
  "x",
  "z",
  "lift",
  "squash",
  "drop",
  "hipRoll",
  "hipYaw",
  "lean",
  "side",
  "twist",
  "chest",
  "shrug",
  "toeM",
  "toeO",
  "lookX",
  "lookY",
  "mouth",
  "brow",
  "seat",
] as const;

export function mixPose(a: RPose, b: RPose, t: number): RPose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = { ...a };
  for (const k of NUM_KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  out.head = lerpV(a.head, b.head, t);
  out.wristM = lerpV(a.wristM, b.wristM, t);
  out.wristO = lerpV(a.wristO, b.wristO, t);
  out.footM = lerpV(a.footM, b.footM, t);
  out.footO = lerpV(a.footO, b.footO, t);
  out.armM = { T: lerpV(a.armM.T, b.armM.T, t), P: lerpV(a.armM.P, b.armM.P, t) };
  out.armO = { T: lerpV(a.armO.T, b.armO.T, t), P: lerpV(a.armO.P, b.armO.P, t) };
  out.handM = t < 0.5 ? a.handM : b.handM;
  out.handO = t < 0.5 ? a.handO : b.handO;
  return out;
}

/* ---------- IK ---------- */

const DOWN = new THREE.Vector3(0, -1, 0);
const tmp = {
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  c: new THREE.Vector3(),
  d: new THREE.Vector3(),
};

/** Two-bone IK: from root S toward target T with bone lengths a, b and a pole direction. Returns the joint and end points. */
export function twoBone(
  S: THREE.Vector3,
  T: THREE.Vector3,
  a: number,
  b: number,
  pole: THREE.Vector3,
): { J: THREE.Vector3; E: THREE.Vector3 } {
  const dir = tmp.a.copy(T).sub(S);
  let dist = dir.length();
  if (dist < 1e-5) {
    dir.set(0, -1, 0);
    dist = 1e-5;
  } else dir.divideScalar(dist);
  dist = Math.min(dist, (a + b) * 0.9995);
  dist = Math.max(dist, Math.abs(a - b) + 0.02 * (a + b));
  const cosA = Math.min(1, Math.max(-1, (a * a + dist * dist - b * b) / (2 * a * dist)));
  const sinA = Math.sqrt(1 - cosA * cosA);
  const p = tmp.b.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (p.lengthSq() < 1e-8) {
    p.set(0, 0, -1).addScaledVector(dir, -dir.z);
    if (p.lengthSq() < 1e-8) p.set(1, 0, 0);
  }
  p.normalize();
  const J = S.clone()
    .addScaledVector(dir, a * cosA)
    .addScaledVector(p, a * sinA);
  const E = S.clone().addScaledVector(dir, dist);
  return { J, E };
}

/** Rotation taking the rest direction (down) to `dir`, avoiding the flip at straight up. */
export function aimQuat(dir: THREE.Vector3): THREE.Quaternion {
  const v = tmp.c.copy(dir).normalize();
  if (v.y > 0.995) v.set(0.0998, 0.995, 0).normalize();
  return new THREE.Quaternion().setFromUnitVectors(DOWN, v);
}

export type Q4 = [number, number, number, number];
const qa = (q: THREE.Quaternion): Q4 => [q.x, q.y, q.z, q.w];

export type ArmXf = { side: 1 | -1; S: V3; qU: Q4; qF: Q4; wrist: V3; hand: HandShape };
export type LegXf = { side: 1 | -1; H: V3; qT: Q4; qK: Q4; qA: Q4 };
export type BodyXf = {
  root: V3;
  squash: number;
  hips: { p: V3; r: V3 };
  spine: V3;
  chest: V3;
  head: V3;
  arms: [ArmXf, ArmXf];
  legs: [LegXf, LegXf];
};

const D = Math.PI / 180;

/**
 * Solve a resolved pose into joint transforms. `sM` is the main (gesturing) arm's side (-1 right, +1 left);
 * `sHead` is the side the head turns and tilts towards for positive pose angles (defaults to `sM`).
 */
export function solveBody(d: Dims, p: RPose, sM: 1 | -1, sHead: 1 | -1 = sM): BodyXf {
  const s = d.s;
  const hipsP: V3 = [0, d.hipY - p.drop * s, 0];
  const hipsR: V3 = [0, sM * p.hipYaw * D, -sM * p.hipRoll * D];
  const qHips = new THREE.Quaternion().setFromEuler(new THREE.Euler(hipsR[0], hipsR[1], hipsR[2]));
  const qHipsInv = qHips.clone().invert();

  const arm = (side: 1 | -1, a: RArm, wrist: V3, hand: HandShape): ArmXf => {
    const S = new THREE.Vector3(side * d.shoulderW, d.torsoH - d.chestY - d.shoulderDrop + p.shrug * s, 0);
    const T = new THREE.Vector3(side * a.T[0], a.T[1], a.T[2]);
    const pole = new THREE.Vector3(side * a.P[0], a.P[1], a.P[2]).normalize();
    const { J, E } = twoBone(S, T, d.upper, d.fore, pole);
    const u = J.clone().sub(S).normalize();
    const f = E.clone().sub(J).normalize();
    const qU = aimQuat(u);
    const qUF = new THREE.Quaternion().setFromUnitVectors(u, f);
    const qF = qU.clone().invert().multiply(qUF).multiply(qU);
    return {
      side,
      S: [S.x, S.y, S.z],
      qU: qa(qU),
      qF: qa(qF),
      wrist: [wrist[0] * D, side * wrist[1] * D, side * wrist[2] * D],
      hand,
    };
  };

  const leg = (side: 1 | -1, f: V3, toe: number): LegXf => {
    const Hl = new THREE.Vector3(side * d.hipW, 0, 0);
    const Hw = Hl.clone()
      .applyQuaternion(qHips)
      .add(new THREE.Vector3(hipsP[0], hipsP[1], hipsP[2]));
    const A = new THREE.Vector3(side * (d.hipW + f[0] * s), d.ankleY + f[1] * s, f[2] * s);
    const pole = new THREE.Vector3(side * 0.12, 0, 1).normalize();
    const { J, E } = twoBone(Hw, A, d.thigh, d.shin, pole);
    const t = J.clone().sub(Hw).normalize();
    const sh = E.clone().sub(J).normalize();
    const qT = aimQuat(t);
    const qTS = new THREE.Quaternion().setFromUnitVectors(t, sh);
    const qShin = qTS.clone().multiply(qT);
    const qFoot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), toe * D);
    return {
      side,
      H: [Hl.x, Hl.y, Hl.z],
      qT: qa(qHipsInv.clone().multiply(qT)),
      qK: qa(qT.clone().invert().multiply(qShin)),
      qA: qa(qShin.clone().invert().multiply(qFoot)),
    };
  };

  return {
    root: [sM * p.x * s, p.lift * s, p.z * s],
    squash: p.squash,
    hips: { p: hipsP, r: hipsR },
    spine: [p.lean * D, -sM * p.twist * D, -sM * p.side * D],
    chest: [p.chest * D, 0, 0],
    head: [p.head[0] * D, sHead * p.head[1] * D, -sHead * p.head[2] * D],
    arms: [arm(sM, p.armM, p.wristM, p.handM), arm(-sM as 1 | -1, p.armO, p.wristO, p.handO)],
    legs: [leg(sM, p.footM, p.toeM), leg(-sM as 1 | -1, p.footO, p.toeO)],
  };
}
