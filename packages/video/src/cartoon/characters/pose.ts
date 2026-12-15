/**
 * Poses and actions for the person rig. A pose is a handful of numbers (body offset, lean, head tilt,
 * arm and leg angles or hand targets); every action is a keyframed, eased loop of poses plus a little
 * procedural motion (breathing, weight shift, trembling, gaits). Pure: frame maths + seeded random.
 *
 * Conventions (character facing right; the drawing is mirrored for "left"):
 *  - x forward (the facing side), y down (stage units), lengths in average-adult units (× Dims.s).
 *  - Limb angles: 0 = hanging down, 90 = forward horizontal, 180 = straight up, negative = backward.
 *    Front view: forward means outward (the main arm to +x, the other arm to −x).
 *  - Elbow `e`: extra bend of the forearm in the same direction (forearm angle = a + e).
 *  - "M" is the main arm/leg (drawn in front, holds the item, does one-handed gestures); "O" the other.
 */
import type { CartoonAction, HandheldProp } from "@strix/shared";
import { clamp, easeInOut, easeOut, fract, lerpN, type Pt } from "./geom";

export type HandShape = "relaxed" | "fist" | "point" | "open" | "palm" | "flat" | "grip";

/** A body anchor for hand targets (IK). Offsets are added in units × Dims.s, x forward. */
export type Anchor = "chin" | "mouth" | "chest" | "belly" | "hip" | "knee" | "brow";

export type ArmSpec =
  | { k: "fk"; a: number; e: number }
  | { k: "ik"; at: Anchor; dx: number; dy: number; bend: Pt }
  | { k: "mix"; from: ArmSpec; to: ArmSpec; t: number };

export type Foot = { x: number; y: number; toe: number };

/** How a held item sits: follows the fist ("rigid"), stays roughly upright ("auto"), lies on an open palm ("palm"). */
export type ItemMode = "auto" | "rigid" | "palm" | "thrust";

export type Pose = {
  /** Pelvis offset (x forward, y down) from standing. */
  bx: number;
  by: number;
  /** Whole-body lift off the ground (jumps), feet included. */
  lift: number;
  /** Torso lean (deg, + forward). */
  lean: number;
  /** Head tilt (deg, + nod forward/down). */
  head: number;
  lookX: number;
  lookY: number;
  /** Shoulder raise (units, + up). */
  shrug: number;
  armM: ArmSpec;
  armO: ArmSpec;
  /** Additive shoulder/elbow offsets (deg) on top of the arm spec (settles, shakes, swings). */
  dM: [number, number];
  dO: [number, number];
  handM: HandShape;
  handO: HandShape;
  /** Ankle targets relative to the standing spot (units; y down, so lifting a foot is negative). */
  fM: Foot;
  fO: Foot;
  item: ItemMode;
  /** Vertical squash of the body (1 = none). */
  squash: number;
};

export const fk = (a: number, e: number): ArmSpec => ({ k: "fk", a, e });
export const ikAt = (at: Anchor, dx: number, dy: number, bend: Pt = { x: -0.35, y: 1 }): ArmSpec => ({
  k: "ik",
  at,
  dx,
  dy,
  bend,
});

const FOOT0: Foot = { x: 0, y: 0, toe: 0 };

export const REST: Pose = {
  bx: 0,
  by: 0,
  lift: 0,
  lean: 0,
  head: 0,
  lookX: 0.15,
  lookY: 0,
  shrug: 0,
  armM: fk(6, 12),
  armO: fk(5, 10),
  dM: [0, 0],
  dO: [0, 0],
  handM: "relaxed",
  handO: "relaxed",
  fM: FOOT0,
  fO: FOOT0,
  item: "auto",
  squash: 1,
};

const pose = (p: Partial<Pose>, base: Pose = REST): Pose => ({ ...base, ...p });

const mixArm = (a: ArmSpec, b: ArmSpec, t: number): ArmSpec => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  if (a.k === "fk" && b.k === "fk") return fk(lerpN(a.a, b.a, t), lerpN(a.e, b.e, t));
  if (a.k === "ik" && b.k === "ik" && a.at === b.at)
    return {
      k: "ik",
      at: a.at,
      dx: lerpN(a.dx, b.dx, t),
      dy: lerpN(a.dy, b.dy, t),
      bend: { x: lerpN(a.bend.x, b.bend.x, t), y: lerpN(a.bend.y, b.bend.y, t) },
    };
  return { k: "mix", from: a, to: b, t };
};

const mixFoot = (a: Foot, b: Foot, t: number): Foot => ({
  x: lerpN(a.x, b.x, t),
  y: lerpN(a.y, b.y, t),
  toe: lerpN(a.toe, b.toe, t),
});

/** Blend two poses (t = 0 → a). */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const n = (k: keyof Pose) => lerpN(a[k] as number, b[k] as number, t);
  return {
    bx: n("bx"),
    by: n("by"),
    lift: n("lift"),
    lean: n("lean"),
    head: n("head"),
    lookX: n("lookX"),
    lookY: n("lookY"),
    shrug: n("shrug"),
    squash: n("squash"),
    armM: mixArm(a.armM, b.armM, t),
    armO: mixArm(a.armO, b.armO, t),
    dM: [lerpN(a.dM[0], b.dM[0], t), lerpN(a.dM[1], b.dM[1], t)],
    dO: [lerpN(a.dO[0], b.dO[0], t), lerpN(a.dO[1], b.dO[1], t)],
    handM: t < 0.5 ? a.handM : b.handM,
    handO: t < 0.5 ? a.handO : b.handO,
    fM: mixFoot(a.fM, b.fM, t),
    fO: mixFoot(a.fO, b.fO, t),
    item: t < 0.5 ? a.item : b.item,
  };
}

type Key = [at: number, pose: Pose];

/** Cyclic keyframes: u in [0,1); keys sorted by `at`, eased (in-out) between neighbours. */
function loopKeys(keys: Key[], u: number, ease: (t: number) => number = easeInOut): Pose {
  const x = fract(u);
  for (let i = 0; i < keys.length; i++) {
    const [t0, p0] = keys[i]!;
    const next = keys[(i + 1) % keys.length]!;
    const t1 = i + 1 < keys.length ? next[0] : 1 + keys[0]![0];
    if (x >= t0 && x < t1) return mixPose(p0, next[1], ease((x - t0) / Math.max(1e-6, t1 - t0)));
  }
  // x is before the first key: wrap from the last one.
  const [tl, pl] = keys[keys.length - 1]!;
  const [tf, pf] = keys[0]!;
  return mixPose(pl, pf, ease((x + 1 - tl) / Math.max(1e-6, tf + 1 - tl)));
}

export type ActionCtx = {
  /** Seconds since the scene started. */
  t: number;
  /** Loop time: seconds scaled by a per-actor tempo, plus a per-actor phase. */
  lt: number;
  fps: number;
  frame: number;
  durationInFrames: number;
  gait: "walk" | "run" | null;
  /** Stride factor 0.35..1 while walking/running (slows into the mark, speeds up leaving), and when the gait ended (s). */
  travel: number;
  gaitEnd: number | null;
  front: boolean;
  holding: HandheldProp | undefined;
  /** Mouth openness (talking) this frame. */
  mouth: number;
  /** Seeded random in [0,1) for a key. */
  rnd: (key: string) => number;
};

const TAU = Math.PI * 2;
const sin = (x: number) => Math.sin(x);
const wave = (t: number, period: number, phase = 0) => sin((t / period) * TAU + phase);

/** Damped wobble that starts at 1 and settles to 0 over ~0.5 s: the cut-in settle. */
export const settleAt = (t: number): number => (t < 0 ? 0 : Math.exp(-t * 7) * Math.cos(t * 15));

const BLADES: ReadonlySet<HandheldProp> = new Set(["sword", "torch", "flag", "spear"]);

/* ---------- Gaits ---------- */

function gaitPose(c: ActionCtx, kind: "walk" | "run"): Pose {
  const run = kind === "run";
  const period = run ? 0.56 : 0.98;
  // Stride shrinks as the travel slows to its mark (walk-in) or grows as it speeds up (walk-out).
  const speed = clamp(c.travel, 0.35, 1);
  const ph = fract(c.t / period + c.rnd("gait") * 0.5);
  const stride = (run ? 118 : 64) * speed;
  const liftH = run ? 46 : 20;
  const stance = run ? 0.36 : 0.56;
  const foot = (phase: number): Foot => {
    const p = fract(phase);
    if (p < stance) {
      const k = p / stance;
      return { x: stride / 2 - k * stride, y: 0, toe: k > 0.75 ? (k - 0.75) * 60 : 0 };
    }
    const k = (p - stance) / (1 - stance);
    const e = easeInOut(k);
    return {
      x: -stride / 2 + e * stride,
      y: -liftH * Math.sin(Math.PI * k) - (run ? 18 * Math.sin(Math.PI * Math.min(1, k * 1.6)) : 0),
      toe: lerpN(18, -14, k),
    };
  };
  const fM = foot(ph);
  const fO = foot(ph + 0.5);
  const bob = run ? 9 : 4;
  const by = -bob * 0.5 * (1 - Math.cos(TAU * 2 * ph)) + (run ? 8 : 2);
  const swing = Math.cos(TAU * ph);
  if (c.front) {
    // Seen from the front: march in place (the stage moves the body).
    const lift = (p: number) => Math.max(0, Math.sin(TAU * p)) * (run ? 30 : 16);
    return pose({
      by: by * 0.6,
      fM: { x: 0, y: -lift(ph), toe: 0 },
      fO: { x: 0, y: -lift(ph + 0.5), toe: 0 },
      armM: fk(10 + 8 * swing, 20),
      armO: fk(10 - 8 * swing, 20),
      handM: run ? "fist" : "relaxed",
      handO: run ? "fist" : "relaxed",
    });
  }
  const A = run ? 48 : 26;
  return pose({
    by,
    lean: run ? 12 : 3,
    head: run ? -4 : 0,
    lookX: 0.7,
    fM,
    fO,
    armM: fk(-A * swing + (run ? 10 : 2), run ? 88 + 10 * swing : 14 + 10 * Math.max(0, -swing)),
    armO: fk(A * swing + (run ? 10 : 2), run ? 88 - 10 * swing : 14 + 10 * Math.max(0, swing)),
    handM: run ? "fist" : "relaxed",
    handO: run ? "fist" : "relaxed",
  });
}

/* ---------- Actions ---------- */

function idlePose(c: ActionCtx): Pose {
  const shift = wave(c.lt, 6.2);
  return pose({
    bx: 5 * shift,
    lean: 1.2 * shift,
    head: 2 * wave(c.lt, 5.1, 1),
    lookX: 0.15 + 0.35 * wave(c.lt, 7.3, 2),
    lookY: 0.12 * wave(c.lt, 4.7),
    dM: [2 * wave(c.lt, 3.6), 3 * wave(c.lt, 3.6, 0.5)],
    dO: [2 * wave(c.lt, 3.6, 1), 3 * wave(c.lt, 3.6, 1.5)],
    fM: { x: 6, y: 0, toe: 0 },
    fO: { x: -4, y: 0, toe: 0 },
  });
}

function actionPose(action: CartoonAction, c: ActionCtx): Pose {
  const lt = c.lt;
  switch (action) {
    case "idle":
      return idlePose(c);

    case "talk": {
      const base = pose({ handM: "open", armO: fk(8, 18), lookX: 0.6 });
      const p = loopKeys(
        [
          [0, pose({ armM: fk(26, 74) }, base)],
          [0.22, pose({ armM: fk(34, 52), head: 3 }, base)],
          [0.5, pose({ armM: fk(22, 86), head: -1 }, base)],
          [0.74, pose({ armM: fk(38, 58), head: 2, handM: "flat" }, base)],
        ],
        lt / 2.3,
      );
      return { ...p, by: 1.5 * Math.abs(wave(lt, 1.15)), bx: 3 * wave(lt, 5) };
    }

    case "explain": {
      const base = pose({ handM: "open", handO: "open", lookX: 0.7 });
      const p = loopKeys(
        [
          [0, pose({ armM: fk(28, 84), armO: fk(14, 70) }, base)],
          [0.3, pose({ armM: fk(62, 32), armO: fk(20, 64), lean: 4, head: 3, handM: "flat" }, base)],
          [0.55, pose({ armM: fk(58, 38), armO: fk(18, 60), lean: 3, head: 1, handM: "flat" }, base)],
          [0.8, pose({ armM: fk(34, 72), armO: fk(30, 84), head: -2, handO: "flat" }, base)],
        ],
        lt / 3.2,
      );
      return { ...p, by: 1.5 * Math.abs(wave(lt, 1.6)) };
    }

    case "point": {
      const jab = Math.max(0, wave(lt, 1.9)) ** 3;
      return pose({
        armM: fk(96 - 4 * jab, 2),
        dM: [0, 0],
        armO: c.front ? fk(14, 24) : ikAt("hip", -4, -6, { x: -1, y: 0.4 }),
        handM: "point",
        handO: c.front ? "relaxed" : "fist",
        lean: 3 + 2 * jab,
        bx: 3 * jab,
        lookX: 1,
        lookY: -0.15,
        head: -2,
        fM: { x: 12, y: 0, toe: 0 },
        fO: { x: -8, y: 0, toe: 0 },
      });
    }

    case "wave": {
      const w = wave(lt, 0.78);
      return pose({
        // 3/4: the near hand waves beside the back of the head (out to the side), clear of the face.
        armM: c.front ? fk(100, 52 + 22 * w) : fk(-68, -(82 + 22 * w)),
        handM: "palm",
        armO: fk(6, 14),
        head: 4 + 1.5 * w,
        lookX: 0.5,
        bx: 3 * wave(lt, 2.4),
        lean: -2,
      });
    }

    case "cheer": {
      const u = fract(lt / 1.05);
      // crouch → jump → land → recover
      const crouch =
        u < 0.18
          ? easeInOut(u / 0.18)
          : u < 0.3
            ? 1 - easeOut((u - 0.18) / 0.12)
            : u > 0.72 && u < 0.84
              ? easeOut((u - 0.72) / 0.12) * 0.8
              : u >= 0.84
                ? 0.8 * (1 - easeInOut((u - 0.84) / 0.16))
                : 0;
      const air = u >= 0.26 && u <= 0.74 ? Math.sin(Math.PI * ((u - 0.26) / 0.48)) : 0;
      const pump = Math.sin(TAU * u);
      return pose({
        by: 14 * crouch,
        lift: 34 * air,
        squash: 1 - 0.04 * crouch + 0.02 * air,
        armM: fk(158 + 8 * pump, 12 - 8 * pump),
        armO: fk(150 + 8 * pump, 16 - 8 * pump),
        handM: "fist",
        handO: "fist",
        head: -6,
        lookY: -0.4,
        lookX: 0.3,
        fM: { x: 6, y: -6 * air, toe: 12 * air },
        fO: { x: -4, y: -10 * air, toe: 12 * air },
      });
    }

    case "shocked": {
      const jolt = Math.max(0, wave(lt, 2.8)) ** 8;
      const tremble = Math.sin(c.t * TAU * 0.7) * 1.3; // a slow sway: fast trembles read as shaking on video
      return pose({
        lean: -9 - 3 * jolt,
        bx: -7 + tremble - 4 * jolt,
        by: 3,
        shrug: 7 + 3 * jolt,
        head: -6,
        armM: fk(88 + 6 * jolt, 80),
        armO: fk(80 + 6 * jolt, 86),
        handM: "palm",
        handO: "palm",
        lookX: 0.8,
        fM: { x: 16, y: 0, toe: -6 },
        fO: { x: -12, y: 0, toe: 0 },
      });
    }

    case "sad": {
      const sigh = wave(lt, 4.2);
      return pose({
        lean: 9 + 1.5 * sigh,
        head: 18 + 2 * sigh,
        shrug: -5 + 2 * sigh,
        by: 5,
        bx: -3,
        armM: fk(-2, 6),
        armO: fk(-1, 5),
        lookY: 0.7,
        lookX: 0.1,
        fM: { x: 4, y: 0, toe: 0 },
        fO: { x: -2, y: 0, toe: 0 },
      });
    }

    case "angry": {
      const u = fract(lt / 2.2);
      const raise =
        u < 0.25 ? easeInOut(u / 0.25) : u < 0.6 ? 1 : u < 0.8 ? 1 - easeInOut((u - 0.6) / 0.2) : 0;
      const shake = Math.sin(c.t * TAU * 2.4) * raise;
      return pose({
        lean: 10,
        head: 5,
        shrug: 5,
        bx: 4,
        by: 4,
        // fist shaken at chest height out in front (clear of the face); the other fist on the hip
        armM: fk(lerpN(8, 78, raise) + 3 * shake, lerpN(48, 26, raise) + 10 * shake),
        armO: c.front ? fk(12, 40) : ikAt("hip", -4, -6, { x: -1, y: 0.4 }),
        handM: "fist",
        handO: "fist",
        lookX: 0.9,
        fM: { x: 14, y: 0, toe: 0 },
        fO: { x: -10, y: 0, toe: 0 },
      });
    }

    case "think": {
      const tap = Math.max(0, wave(lt, 1.6)) ** 6;
      return pose({
        armM: ikAt("chin", 4, 6 - 4 * tap, { x: -0.25, y: 1 }),
        armO: ikAt("belly", 6, -2, { x: -0.6, y: 1 }),
        handM: "fist",
        handO: "relaxed",
        head: -6 + 1.5 * wave(lt, 3.1),
        lookX: 0.55,
        lookY: -0.85,
        bx: 3 * wave(lt, 4.5),
        fM: { x: 6, y: 0, toe: 0 },
        fO: { x: -4, y: 0, toe: 0 },
      });
    }

    case "shrug": {
      const up = pose({
        shrug: 12,
        armM: fk(c.front ? 18 : -4, c.front ? 92 : -80),
        armO: fk(c.front ? 18 : 12, c.front ? 92 : 74),
        handM: "flat",
        handO: "flat",
        head: -5,
        lookX: 0.5,
        lookY: -0.2,
        lean: -2,
      });
      const down = pose({
        shrug: 1,
        armM: fk(c.front ? 10 : -2, c.front ? 60 : -48),
        armO: fk(c.front ? 10 : 8, c.front ? 60 : 46),
        handM: "flat",
        handO: "flat",
        head: 1,
        lookX: 0.5,
      });
      return loopKeys(
        [
          [0, up],
          [0.4, up],
          [0.62, down],
          [0.86, down],
        ],
        lt / 2.6,
      );
    }

    case "nod": {
      const n0 = pose({ head: -1, lookY: 0.1 });
      const n1 = pose({ head: 15, lookY: 0.35, by: 1.5 });
      const n2 = pose({ head: 12, lookY: 0.3, by: 1 });
      const p = loopKeys(
        [
          [0, n0],
          [0.15, n1],
          [0.32, n0],
          [0.47, n2],
          [0.64, n0],
        ],
        lt / 1.9,
      );
      return { ...p, bx: 2 * wave(lt, 5) };
    }

    case "walk-in":
    case "walk-out":
    case "run": {
      if (c.gait) return gaitPose(c, c.gait);
      const p = idlePose(c);
      if (c.gaitEnd !== null) {
        // Arrived: a small forward settle as the momentum dies.
        const s = settleAt(c.t - c.gaitEnd);
        return { ...p, lean: p.lean + 5 * s, by: p.by + 3 * Math.abs(s) };
      }
      return p;
    }

    case "give": {
      const p = loopKeys(
        [
          [0, pose({ armM: fk(70, 16), lean: 4 })],
          [0.4, pose({ armM: fk(80, 6), lean: 7, bx: 4 })],
          [0.65, pose({ armM: fk(78, 8), lean: 6, bx: 3 })],
        ],
        lt / 2.4,
      );
      return {
        ...p,
        handM: "flat",
        item: "palm",
        armO: fk(6, 14),
        head: 5,
        lookX: 1,
        lookY: 0.35,
        fM: { x: 16, y: 0, toe: 0 },
        fO: { x: -6, y: 0, toe: 0 },
      };
    }

    case "fight": {
      const weapon = c.holding && BLADES.has(c.holding) ? c.holding : null;
      const stance = { fM: { x: 26, y: 0, toe: 0 }, fO: { x: -22, y: 0, toe: 0 }, by: 10, lookX: 1 };
      if (weapon === "spear") {
        return loopKeys(
          [
            [
              0,
              pose({
                ...stance,
                armM: fk(62, 34),
                armO: fk(70, 30),
                lean: 2,
                item: "thrust",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.22,
              pose({
                ...stance,
                armM: fk(90, 0),
                armO: fk(80, 10),
                lean: 12,
                bx: 14,
                item: "thrust",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.4,
              pose({
                ...stance,
                armM: fk(86, 4),
                armO: fk(78, 12),
                lean: 10,
                bx: 10,
                item: "thrust",
                handM: "grip",
                handO: "fist",
              }),
            ],
          ],
          lt / 1.1,
        );
      }
      if (weapon) {
        return loopKeys(
          [
            [
              0,
              pose({
                ...stance,
                armM: fk(168, 26),
                armO: fk(48, 92),
                lean: -4,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.28,
              pose({
                ...stance,
                armM: fk(70, -6),
                armO: fk(40, 96),
                lean: 12,
                bx: 12,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.42,
              pose({
                ...stance,
                armM: fk(44, -4),
                armO: fk(40, 96),
                lean: 13,
                bx: 13,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.72,
              pose({
                ...stance,
                armM: fk(128, 40),
                armO: fk(46, 92),
                lean: 2,
                bx: 2,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
          ],
          lt / 1.05,
        );
      }
      const guard = pose({
        ...stance,
        armM: fk(46, 112),
        armO: fk(42, 116),
        handM: "fist",
        handO: "fist",
        lean: 7,
        head: 3,
      });
      const p = loopKeys(
        [
          [0, guard],
          [0.12, { ...guard, armM: fk(88, 0), lean: 12, bx: 8 }],
          [0.28, guard],
          [0.5, guard],
          [0.62, { ...guard, armO: fk(86, 2), lean: 12, bx: 8 }],
          [0.78, guard],
        ],
        lt / 1.3,
      );
      return { ...p, by: p.by + 3 * Math.abs(wave(lt, 0.8)) };
    }

    case "bow": {
      const down = pose({
        lean: 40,
        head: 14,
        bx: -16,
        by: 4,
        armM: ikAt("belly", 14, 2, { x: -0.3, y: 1 }),
        armO: fk(-35, 70),
        lookY: 0.8,
        lookX: 0.4,
      });
      const up = pose({
        lean: 2,
        head: 0,
        armM: ikAt("belly", 14, 2, { x: -0.3, y: 1 }),
        armO: fk(-30, 70),
        lookX: 0.4,
      });
      return loopKeys(
        [
          [0, down],
          [0.36, down],
          [0.58, up],
          [0.84, up],
        ],
        lt / 3.6,
      );
    }

    case "sit": {
      const look = wave(lt, 6.5);
      return pose({
        by: 76,
        bx: -10,
        lean: -3 + 1.5 * wave(lt, 4.3),
        head: 2 * wave(lt, 5.3, 1),
        lookX: 0.3 + 0.4 * look,
        armM: ikAt("knee", -4, -10, { x: -0.6, y: 0.8 }),
        armO: ikAt("knee", -2, -12, { x: -0.6, y: 0.8 }),
        handM: "relaxed",
        handO: "relaxed",
        fM: { x: 66, y: 0, toe: 0 },
        fO: { x: 62, y: 0, toe: 0 },
      });
    }

    case "count-money": {
      const u = fract(lt / 0.62);
      const flick = u < 0.35 ? Math.sin(Math.PI * (u / 0.35)) : 0;
      return pose({
        lean: 5,
        head: 17,
        lookX: 0.5,
        lookY: 1,
        armM: ikAt("belly", 40, -14, { x: -0.6, y: 1 }),
        armO: ikAt("belly", 42 - 4 * flick, -34 + 12 * flick, { x: -0.6, y: 1 }),
        handM: "flat",
        handO: "point",
        item: "palm",
        bx: 2 * wave(lt, 3.3),
      });
    }
  }
  return idlePose(c);
}

/** The action's pose this frame, with breathing, the cut-in settle and the build's stoop folded in. */
export function poseAt(action: CartoonAction, c: ActionCtx, stoop: number): Pose {
  const p = actionPose(action, c);
  const breathe = wave(c.t + c.rnd("breath") * 4, 3.4);
  const s = c.gait ? 0 : settleAt(c.t);
  const lean = p.lean + stoop + 2.5 * s;
  return {
    ...p,
    by: p.by + 4 * s,
    shrug: p.shrug + 1.2 * breathe,
    lean,
    head: p.head + stoop * 0.6,
    dM: [p.dM[0] + 7 * s + 1.5 * breathe, p.dM[1] + 6 * s],
    dO: [p.dO[0] + 6 * s + 1.5 * breathe, p.dO[1] + 5 * s],
    squash: p.squash * (1 + 0.008 * breathe),
  };
}

/** Expression an action implies when the storyboard left it neutral. */
export const IMPLIED_EXPRESSION: Partial<
  Record<CartoonAction, "happy" | "sad" | "angry" | "surprised" | "worried" | "smug">
> = {
  cheer: "happy",
  wave: "happy",
  shocked: "surprised",
  sad: "sad",
  angry: "angry",
  shrug: "worried",
  "count-money": "smug",
};
