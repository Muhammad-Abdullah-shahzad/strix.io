/**
 * Pose → joint positions for the person rig (character facing right, feet at y = 0). Arms are forward
 * kinematics with optional hand targets (2-bone IK); legs are always IK toward ankle targets, so feet
 * stay planted while the body bobs, leans and crouches.
 */
import type { Dims } from "./body";
import { HEAD_UP, hipHeight } from "./body";
import { add, angleOf, dirOf, ik2, len, lerpPt, mul, P, rot, sub, type Pt } from "./geom";
import type { Anchor, ArmSpec, Foot, HandShape, ItemMode, Pose } from "./pose";

export type ArmJoints = {
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  hand: Pt;
  /** Upper-arm and forearm angles (rig convention) and the arm's outward sign. */
  a: number;
  f: number;
  sx: number;
  shape: HandShape;
};

export type LegJoints = { hip: Pt; knee: Pt; ankle: Pt; toe: number; sx: number };

export type Skeleton = {
  front: boolean;
  pelvis: Pt;
  lean: number;
  squash: number;
  /** Torso-local → world. x across (forward), y along the torso (negative = up). */
  T: (x: number, y: number) => Pt;
  shoulderY: number;
  neckTop: Pt;
  headC: Pt;
  /** Head rotation (deg, SVG). */
  headRot: number;
  lookX: number;
  lookY: number;
  armM: ArmJoints;
  armO: ArmJoints;
  legM: LegJoints;
  legO: LegJoints;
  item: ItemMode;
};

/** Which way each side sits: in 3/4 view the main (near) arm hangs at the back edge of the torso. */
export function shoulderXs(d: Dims, front: boolean): { m: number; o: number } {
  return front ? { m: d.sh - d.armW * 0.45, o: -(d.sh - d.armW * 0.45) } : { m: -d.sh * 0.5, o: d.sh * 0.74 };
}

export function hipXs(d: Dims, front: boolean): { m: number; o: number } {
  return front ? { m: d.hw * 0.5, o: -d.hw * 0.5 } : { m: -d.hw * 0.3, o: d.hw * 0.32 };
}

export function solveSkeleton(d: Dims, p: Pose, front: boolean): Skeleton {
  const s = d.s;
  const lift = p.lift * s;
  const pelvis = P(p.bx * s, -hipHeight(d) + p.by * s - lift);
  const lean = p.lean;
  const r = P(Math.cos((lean * Math.PI) / 180), Math.sin((lean * Math.PI) / 180));
  const n = P(-r.y, r.x);
  const squash = p.squash;
  const T = (x: number, y: number) => add(pelvis, add(mul(r, x), mul(n, y * squash)));

  const shoulderY = -d.torso;
  const neckTop = T(0, shoulderY - d.neck - p.shrug * 0.4 * s);
  const headRot = lean + p.head;
  const faceX = front ? 0 : 1;
  const headC = add(neckTop, rot(P(faceX * d.R * 0.06, -d.R * HEAD_UP), headRot));

  // Legs
  const hx = hipXs(d, front);
  const legRestX = front ? { m: hx.m + 3, o: hx.o - 3 } : { m: hx.m - 2, o: hx.o + 7 };
  const leg = (hipX: number, restX: number, foot: Foot, sx: number): LegJoints => {
    const hip = add(pelvis, P(hipX, 0));
    const fx = front ? sx * Math.abs(foot.x) * 0.12 : foot.x;
    const ankle0 = P(restX + fx * s, -d.ankle + foot.y * s - lift);
    const L = d.thigh + d.shin;
    if (front) {
      const v = sub(ankle0, hip);
      const dist = Math.min(len(v), L);
      const end = add(hip, mul(v, dist / Math.max(1e-6, len(v))));
      const knee = add(lerpPt(hip, end, d.thigh / L), P(sx * Math.min(12 * s, 0.18 * (L - dist)), 0));
      return { hip, knee, ankle: end, toe: foot.toe, sx };
    }
    const { joint, end } = ik2(hip, ankle0, d.thigh, d.shin, P(1, -0.15));
    return { hip, knee: joint, ankle: end, toe: foot.toe, sx };
  };
  const legM = leg(hx.m, legRestX.m, p.fM, front ? 1 : 1);
  const legO = leg(hx.o, legRestX.o, p.fO, front ? -1 : 1);

  // Anchors for hand targets
  const anchor = (at: Anchor, side: number, isMain: boolean): Pt => {
    const H = (x: number, y: number) => add(headC, rot(P(x, y), headRot));
    switch (at) {
      case "chin":
        return H(faceX * d.R * 0.32, d.R * 0.98);
      case "mouth":
        return H(faceX * d.R * 0.4, d.R * 0.5);
      case "brow":
        return H(faceX * d.R * 0.5, -d.R * 0.35);
      case "chest":
        return T(faceX * d.sh * 0.3, shoulderY * 0.68);
      case "belly":
        return T(faceX * d.ww * 0.3 + d.belly * 0.5, shoulderY * 0.3);
      case "hip":
        return T(front ? side * (d.hw + 2) : d.hw * 0.75, -8 * s);
      case "knee":
        return (isMain ? legM : legO).knee;
    }
  };

  const shX = shoulderXs(d, front);
  const arm = (
    spec: ArmSpec,
    delta: [number, number],
    sxShoulder: number,
    sx: number,
    isMain: boolean,
    shape: HandShape,
  ): ArmJoints => {
    const shoulder = T(sxShoulder, shoulderY + 9 * s - p.shrug * s);
    const reach = d.foreArm + d.handR * 0.8;
    const resolve = (sp: ArmSpec): [number, number] => {
      if (sp.k === "fk") return [sp.a, sp.e];
      if (sp.k === "mix") {
        const A = resolve(sp.from);
        const B = resolve(sp.to);
        return [A[0] + (B[0] - A[0]) * sp.t, A[1] + (B[1] - A[1]) * sp.t];
      }
      const base = anchor(sp.at, Math.sign(sxShoulder) || 1, isMain);
      const dx = front ? (isMain ? 1 : -1) * sp.dx * 0.28 : sp.dx;
      const target = add(base, P(dx * s, sp.dy * s));
      const bend = P(front ? sx * Math.abs(sp.bend.x) : sp.bend.x, sp.bend.y);
      const { joint, end } = ik2(shoulder, target, d.upperArm, reach, bend);
      const a = angleOf(sub(joint, shoulder), sx);
      let fa = angleOf(sub(end, joint), sx);
      // keep the elbow bend continuous (no ±360 jumps)
      while (fa - a > 200) fa -= 360;
      while (fa - a < -200) fa += 360;
      return [a, fa - a];
    };
    const [a0, e0] = resolve(spec);
    const a = a0 + delta[0];
    const f = a + e0 + delta[1];
    const elbow = add(shoulder, mul(dirOf(a, sx), d.upperArm));
    const wrist = add(elbow, mul(dirOf(f, sx), d.foreArm));
    const hand = add(wrist, mul(dirOf(f, sx), d.handR * 0.8));
    return { shoulder, elbow, wrist, hand, a, f, sx, shape };
  };

  const armM = arm(p.armM, p.dM, shX.m, 1, true, p.handM);
  const armO = arm(p.armO, p.dO, shX.o, front ? -1 : 1, false, p.handO);

  return {
    front,
    pelvis,
    lean,
    squash,
    T,
    shoulderY,
    neckTop,
    headC,
    headRot,
    lookX: p.lookX,
    lookY: p.lookY,
    armM,
    armO,
    legM,
    legO,
    item: p.item,
  };
}
