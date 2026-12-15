/**
 * Stick-figure rig: body proportions per build, the 20 actions as keyframed poses, and a solver that turns
 * a pose into joint positions. Character faces right (+x); the drawing is mirrored for "left".
 *
 * Angles (deg): 0 = hanging down, 90 = forward horizontal, 180 = straight up, negative = backward. In the
 * front view "forward" means outward (main arm to +x, other arm to −x). Elbow `e` is the extra bend of the
 * forearm in the same rotation (forearm angle = a + e). "M" = main arm/leg (front, holds the item).
 * Lengths are stage units (an average adult is 400 tall), pose offsets are multiplied by Dims.s.
 */
import type { CartoonAction, CastMember, HandheldProp } from "@strix/shared";

export type Pt = [number, number];
export type Hand = "relaxed" | "fist" | "point" | "open" | "palm" | "flat" | "grip";
export type Anchor = "chin" | "mouth" | "brow" | "chest" | "belly" | "hip" | "knee";
export type Arm =
  | { k: "fk"; a: number; e: number }
  | { k: "ik"; at: Anchor; dx: number; dy: number }
  | { k: "mix"; from: Arm; to: Arm; t: number };
export type Foot = { x: number; y: number; toe: number };
/** How a held item sits: upright ("auto"), along the fist ("rigid"), along the forearm ("thrust"), on the palm. */
export type ItemMode = "auto" | "rigid" | "palm" | "thrust";

export type Pose = {
  bx: number;
  by: number;
  lift: number;
  lean: number;
  head: number;
  lookX: number;
  lookY: number;
  shrug: number;
  armM: Arm;
  armO: Arm;
  handM: Hand;
  handO: Hand;
  fM: Foot;
  fO: Foot;
  item: ItemMode;
  /** 0..1: sitting on a little stool (drawn by the character). */
  seat: number;
};

/* ---------- proportions ---------- */

export type Dims = {
  s: number;
  R: number;
  hip: number;
  torso: number;
  neck: number;
  upper: number;
  fore: number;
  thigh: number;
  shin: number;
  foot: number;
  /** Hip half-spread in the front view. */
  hipW: number;
  /** Belly bulge (broad builds draw the torso as a round body). */
  belly: number;
  /** Forward lean (deg) of an elder. */
  stoop: number;
  /** Shoulder attach point below the neck. */
  shoulderDrop: number;
};

const AVERAGE: Dims = {
  s: 1,
  R: 50,
  hip: 170,
  torso: 122,
  neck: 8,
  upper: 68,
  fore: 64,
  thigh: 90,
  shin: 88,
  foot: 15,
  hipW: 9,
  belly: 0,
  stoop: 0,
  shoulderDrop: 16,
};

export function dimsFor(m: CastMember): Dims {
  switch (m.build) {
    case "slim":
      return { ...AVERAGE, R: 47, hip: 176, torso: 127, upper: 71, fore: 66, thigh: 93, shin: 91, hipW: 8 };
    case "broad":
      return {
        ...AVERAGE,
        R: 53,
        hip: 160,
        torso: 124,
        neck: 10,
        upper: 66,
        fore: 62,
        thigh: 85,
        shin: 83,
        hipW: 13,
        belly: 38,
        foot: 17,
      };
    case "child":
      return {
        s: 0.62,
        R: 46,
        hip: 97,
        torso: 80,
        neck: 8,
        upper: 45,
        fore: 42,
        thigh: 50,
        shin: 49,
        foot: 11,
        hipW: 7,
        belly: 0,
        stoop: 0,
        shoulderDrop: 12,
      };
    case "elder":
      return {
        ...AVERAGE,
        s: 0.97,
        R: 48,
        hip: 162,
        torso: 118,
        upper: 66,
        fore: 62,
        thigh: 86,
        shin: 84,
        stoop: 12,
        belly: 8,
      };
    default:
      return AVERAGE;
  }
}

/* ---------- pose helpers ---------- */

export const fk = (a: number, e: number): Arm => ({ k: "fk", a, e });
export const ik = (at: Anchor, dx: number, dy: number): Arm => ({ k: "ik", at, dx, dy });
const F0: Foot = { x: 0, y: 0, toe: 0 };

export const REST: Pose = {
  bx: 0,
  by: 0,
  lift: 0,
  lean: 0,
  head: 0,
  lookX: 0.2,
  lookY: 0,
  shrug: 0,
  armM: fk(10, 10),
  armO: fk(8, 8),
  handM: "relaxed",
  handO: "relaxed",
  fM: F0,
  fO: F0,
  item: "auto",
  seat: 0,
};

const pose = (p: Partial<Pose>, base: Pose = REST): Pose => ({ ...base, ...p });
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const fract = (x: number) => x - Math.floor(x);
const easeIO = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const TAU = Math.PI * 2;
const wave = (t: number, period: number, phase = 0) => Math.sin((t / period) * TAU + phase);

const mixArm = (a: Arm, b: Arm, t: number): Arm => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  if (a.k === "fk" && b.k === "fk") return fk(lerp(a.a, b.a, t), lerp(a.e, b.e, t));
  if (a.k === "ik" && b.k === "ik" && a.at === b.at)
    return ik(a.at, lerp(a.dx, b.dx, t), lerp(a.dy, b.dy, t));
  return { k: "mix", from: a, to: b, t };
};
const mixFoot = (a: Foot, b: Foot, t: number): Foot => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  toe: lerp(a.toe, b.toe, t),
});

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const n = (k: "bx" | "by" | "lift" | "lean" | "head" | "lookX" | "lookY" | "shrug" | "seat") =>
    lerp(a[k], b[k], t);
  return {
    bx: n("bx"),
    by: n("by"),
    lift: n("lift"),
    lean: n("lean"),
    head: n("head"),
    lookX: n("lookX"),
    lookY: n("lookY"),
    shrug: n("shrug"),
    seat: n("seat"),
    armM: mixArm(a.armM, b.armM, t),
    armO: mixArm(a.armO, b.armO, t),
    handM: t < 0.5 ? a.handM : b.handM,
    handO: t < 0.5 ? a.handO : b.handO,
    fM: mixFoot(a.fM, b.fM, t),
    fO: mixFoot(a.fO, b.fO, t),
    item: t < 0.5 ? a.item : b.item,
  };
}

type Key = [at: number, pose: Pose];

/** Cyclic eased keyframes, u in [0,1). */
function loopKeys(keys: Key[], u: number, ease: (t: number) => number = easeIO): Pose {
  const x = fract(u);
  for (let i = 0; i < keys.length; i++) {
    const [t0, p0] = keys[i]!;
    const next = keys[(i + 1) % keys.length]!;
    const t1 = i + 1 < keys.length ? next[0] : 1 + keys[0]![0];
    if (x >= t0 && x < t1) return mixPose(p0, next[1], ease((x - t0) / Math.max(1e-6, t1 - t0)));
  }
  const [tl, pl] = keys[keys.length - 1]!;
  const [tf, pf] = keys[0]!;
  return mixPose(pl, pf, ease((x + 1 - tl) / Math.max(1e-6, tf + 1 - tl)));
}

/** Damped settle at a cut (starts at 1, gone after ~0.5 s). */
export const settleAt = (t: number): number => (t < 0 ? 0 : Math.exp(-t * 7) * Math.cos(t * 15));

export type ActionCtx = {
  /** Seconds since the scene started. */
  t: number;
  /** Per-actor loop time (tempo + phase). */
  lt: number;
  gait: "walk" | "run" | null;
  /** Seconds since the gait ended (arrival), or null. */
  sinceArrive: number | null;
  /** Travel speed factor 0..1 (stride shrinks as the actor slows to its mark). */
  speed: number;
  front: boolean;
  holding: HandheldProp | undefined;
  rnd: number;
};

const BLADES: ReadonlySet<HandheldProp> = new Set(["sword", "torch", "flag"]);

/* ---------- gaits ---------- */

function gaitPose(c: ActionCtx, kind: "walk" | "run"): Pose {
  const run = kind === "run";
  const period = run ? 0.5 : 0.9;
  const ph = fract(c.t / period + c.rnd * 0.5);
  const stride = (run ? 120 : 70) * c.speed;
  const liftH = run ? 50 : 24;
  const stance = run ? 0.38 : 0.56;
  const foot = (phase: number): Foot => {
    const p = fract(phase);
    if (p < stance) {
      const k = p / stance;
      return { x: stride / 2 - k * stride, y: 0, toe: k > 0.75 ? (k - 0.75) * 70 : 0 };
    }
    const k = (p - stance) / (1 - stance);
    return { x: -stride / 2 + easeIO(k) * stride, y: -liftH * Math.sin(Math.PI * k), toe: lerp(20, -10, k) };
  };
  const bob = run ? 12 : 5;
  const by = -bob * 0.5 * (1 - Math.cos(TAU * 2 * ph)) + (run ? 10 : 2);
  const swing = Math.cos(TAU * ph);
  if (c.front) {
    const lift = (p: number) => Math.max(0, Math.sin(TAU * p)) * (run ? 34 : 18);
    return pose({
      by: by * 0.6,
      fM: { x: 0, y: -lift(ph), toe: 0 },
      fO: { x: 0, y: -lift(ph + 0.5), toe: 0 },
      armM: fk(16 + 14 * swing, 24),
      armO: fk(16 - 14 * swing, 24),
      handM: run ? "fist" : "relaxed",
      handO: run ? "fist" : "relaxed",
    });
  }
  if (run) return runPose(ph, c.speed);
  const A = 32;
  return pose({
    by,
    lean: run ? 16 : 4,
    head: run ? -6 : 0,
    lookX: 0.8,
    fM: foot(ph),
    fO: foot(ph + 0.5),
    armM: fk(-A * swing + (run ? 14 : 3), run ? 92 + 12 * swing : 14 + 14 * Math.max(0, -swing)),
    armO: fk(A * swing + (run ? 14 : 3), run ? 92 - 12 * swing : 14 + 14 * Math.max(0, swing)),
    handM: run ? "fist" : "relaxed",
    handO: run ? "fist" : "relaxed",
  });
}

/**
 * Side-view run: a six-key cycle per leg (contact, down, passing/support, push-off, kick-up, knee-high
 * reach), body lowest on "down" and highest in the float, strong forward lean, arms pumping opposite the legs.
 */
const RUN_KEYS: [number, number, number, number][] = [
  // phase, foot x (× stride), foot height, toe angle
  [0.0, 0.48, 0, 14],
  [0.12, 0.16, 0, 0],
  [0.25, -0.12, 0, 0],
  [0.38, -0.42, -6, -32],
  [0.52, -0.5, -66, -40],
  [0.7, -0.02, -78, -8],
  [0.86, 0.44, -34, 18],
  [1.0, 0.48, 0, 14],
];

function runFoot(p: number, stride: number): Foot {
  const q = fract(p);
  let i = 0;
  while (i < RUN_KEYS.length - 2 && RUN_KEYS[i + 1]![0] <= q) i++;
  const a = RUN_KEYS[i]!;
  const b = RUN_KEYS[i + 1]!;
  const k = easeIO((q - a[0]) / (b[0] - a[0]));
  return { x: lerp(a[1], b[1], k) * stride, y: lerp(a[2], b[2], k), toe: lerp(a[3], b[3], k) };
}

function runPose(ph: number, speed: number): Pose {
  const stride = 130 * speed;
  const by = 3 + 9 * Math.cos(TAU * 2 * (ph - 0.12));
  const swing = Math.cos(TAU * ph);
  return pose({
    by,
    lean: 18 + 5 * speed,
    head: -8,
    lookX: 0.9,
    fM: runFoot(ph, stride),
    fO: runFoot(ph + 0.5, stride),
    armM: fk(-52 * swing + 16, 96 + 14 * swing),
    armO: fk(52 * swing + 16, 96 - 14 * swing),
    handM: "fist",
    handO: "fist",
  });
}

/* ---------- actions ---------- */

function idlePose(c: ActionCtx): Pose {
  const shift = wave(c.lt, 5.6);
  return pose({
    bx: 5 * shift,
    lean: 1.5 * shift,
    head: 3 * wave(c.lt, 4.6, 1),
    lookX: 0.2 + 0.4 * wave(c.lt, 6.8, 2),
    lookY: 0.15 * wave(c.lt, 4.1),
    armM: fk(9 + 3 * wave(c.lt, 3.4), 10 + 4 * wave(c.lt, 3.4, 0.6)),
    armO: fk(8 + 3 * wave(c.lt, 3.4, 1.2), 9 + 4 * wave(c.lt, 3.4, 1.7)),
    fM: { x: 8, y: 0, toe: 0 },
    fO: { x: -6, y: 0, toe: 0 },
  });
}

function actionPose(action: CartoonAction, c: ActionCtx): Pose {
  const lt = c.lt;
  switch (action) {
    case "idle":
      return idlePose(c);

    case "talk": {
      const base = pose({ handM: "open", armO: fk(10, 16), lookX: 0.7 });
      const p = loopKeys(
        [
          [0, pose({ armM: fk(30, 80) }, base)],
          [0.22, pose({ armM: fk(44, 50), head: 4 }, base)],
          [0.5, pose({ armM: fk(26, 92), head: -2 }, base)],
          [0.74, pose({ armM: fk(48, 56), head: 3, handM: "palm" }, base)],
        ],
        lt / 2.1,
      );
      return { ...p, by: 2 * Math.abs(wave(lt, 1.05)), bx: 3 * wave(lt, 4.6) };
    }

    case "explain": {
      const base = pose({ handM: "open", handO: "open", lookX: 0.8 });
      const p = loopKeys(
        [
          [0, pose({ armM: fk(34, 76), armO: fk(28, 84) }, base)],
          [
            0.3,
            pose(
              { armM: fk(70, 26), armO: fk(52, 46), lean: 6, head: 4, handM: "palm", handO: "palm" },
              base,
            ),
          ],
          [
            0.55,
            pose(
              { armM: fk(64, 34), armO: fk(46, 52), lean: 5, head: 1, handM: "palm", handO: "palm" },
              base,
            ),
          ],
          [0.8, pose({ armM: fk(40, 70), armO: fk(32, 78), head: -3 }, base)],
        ],
        lt / 3,
      );
      return { ...p, by: 2 * Math.abs(wave(lt, 1.5)) };
    }

    case "point": {
      const jab = Math.max(0, wave(lt, 1.7)) ** 3;
      return pose({
        armM: fk(100 - 4 * jab, 0),
        armO: c.front ? fk(30, -100) : ik("hip", -2, -8),
        handM: "point",
        handO: c.front ? "fist" : "fist",
        lean: 4 + 3 * jab,
        bx: 4 * jab,
        lookX: 1,
        lookY: -0.2,
        head: -3,
        fM: { x: 16, y: 0, toe: 0 },
        fO: { x: -10, y: 0, toe: 0 },
      });
    }

    case "wave": {
      const w = wave(lt, 0.7);
      return pose({
        armM: c.front ? fk(150 + 6 * w, 30 + 26 * w) : fk(104 + 4 * w, 58 + 26 * w),
        handM: "palm",
        armO: fk(8, 12),
        head: 5 + 2 * w,
        lookX: 0.5,
        bx: 3 * wave(lt, 2.3),
        lean: -3,
        fM: { x: 8, y: 0, toe: 0 },
        fO: { x: -6, y: 0, toe: 0 },
      });
    }

    case "cheer": {
      const u = fract(lt / 1);
      const crouch =
        u < 0.18
          ? easeIO(u / 0.18)
          : u < 0.3
            ? 1 - easeOut((u - 0.18) / 0.12)
            : u > 0.72 && u < 0.84
              ? easeOut((u - 0.72) / 0.12) * 0.8
              : u >= 0.84
                ? 0.8 * (1 - easeIO((u - 0.84) / 0.16))
                : 0;
      const air = u >= 0.26 && u <= 0.74 ? Math.sin(Math.PI * ((u - 0.26) / 0.48)) : 0;
      const pump = Math.sin(TAU * u);
      return pose({
        by: 22 * crouch,
        lift: 56 * air,
        armM: c.front ? fk(160 + 6 * pump, 8 - 10 * pump) : fk(128 + 6 * pump, 30 - 8 * pump),
        armO: c.front ? fk(152 + 6 * pump, 12 - 10 * pump) : fk(-150 - 6 * pump, -14 + 8 * pump),
        handM: "fist",
        handO: "fist",
        head: -8,
        lookY: -0.4,
        lookX: 0.3,
        lean: -2,
        fM: { x: 10, y: -16 * air, toe: 14 * air },
        fO: { x: -8, y: -26 * air, toe: 14 * air },
      });
    }

    case "shocked": {
      // A jump back on the cut-in, then a swaying recoil.
      const hop = c.t < 0.45 ? Math.sin(Math.PI * (c.t / 0.45)) : 0;
      const jolt = Math.max(0, wave(lt, 2.6)) ** 8;
      const tremble = Math.sin(c.t * TAU * 0.7) * 1.6; // a slow sway: fast trembles read as shaking on video
      return pose({
        lean: -3 - 3 * jolt,
        bx: tremble - 3 * jolt - 6 * hop,
        by: 4,
        lift: 30 * hop,
        shrug: 9 + 3 * jolt,
        head: -8,
        armM: c.front ? fk(132 + 6 * jolt, 46) : fk(112 + 6 * jolt, 46),
        armO: c.front ? fk(126 + 6 * jolt, 50) : fk(-118 - 6 * jolt, -44),
        handM: "palm",
        handO: "palm",
        lookX: 0.9,
        fM: { x: 22, y: -10 * hop, toe: -8 },
        fO: { x: -16, y: -14 * hop, toe: 0 },
      });
    }

    case "sad": {
      const sigh = wave(lt, 4);
      return pose({
        lean: 14 + 2 * sigh,
        head: 26 + 3 * sigh,
        shrug: -7 + 2 * sigh,
        by: 8,
        bx: -3,
        armM: fk(-2, 4),
        armO: fk(-1, 3),
        lookY: 0.8,
        lookX: 0.1,
        fM: { x: 4, y: 0, toe: 0 },
        fO: { x: -2, y: 0, toe: 0 },
      });
    }

    case "angry": {
      const u = fract(lt / 2);
      const raise = u < 0.22 ? easeIO(u / 0.22) : u < 0.6 ? 1 : u < 0.8 ? 1 - easeIO((u - 0.6) / 0.2) : 0;
      const shake = Math.sin(c.t * TAU * 2.4) * raise;
      // stomp: the main foot lifts and slams as the fist comes down
      const stomp = u > 0.62 && u < 0.8 ? Math.sin(Math.PI * ((u - 0.62) / 0.18)) : 0;
      return pose({
        lean: 12,
        head: 6,
        shrug: 7,
        bx: 5,
        by: 6 + 3 * stomp,
        armM: c.front
          ? fk(lerp(30, 150, raise) + 6 * shake, lerp(60, 30, raise) + 8 * shake)
          : fk(lerp(34, 100, raise) + 6 * shake, lerp(70, 62, raise) + 8 * shake),
        armO: fk(20, 70),
        handM: "fist",
        handO: "fist",
        lookX: 0.9,
        fM: { x: 18, y: -22 * stomp, toe: 0 },
        fO: { x: -12, y: 0, toe: 0 },
      });
    }

    case "think": {
      const tap = Math.max(0, wave(lt, 1.5)) ** 6;
      return pose({
        armM: ik("chin", 6, 4 - 5 * tap),
        armO: ik("belly", 10, 4),
        handM: "fist",
        handO: "relaxed",
        head: -10 + 2 * wave(lt, 3),
        lookX: 0.5,
        lookY: -0.9,
        bx: 3 * wave(lt, 4.2),
        lean: -2,
        fM: { x: 8, y: 0, toe: 0 },
        fO: { x: -6, y: 0, toe: 0 },
      });
    }

    case "shrug": {
      const up = pose({
        shrug: 14,
        armM: fk(22, 110),
        armO: fk(22, 110),
        handM: "palm",
        handO: "palm",
        head: -8,
        lookX: 0.5,
        lookY: -0.2,
      });
      const down = pose({
        shrug: 1,
        armM: fk(14, 70),
        armO: fk(14, 68),
        handM: "flat",
        handO: "flat",
        head: 2,
        lookX: 0.5,
      });
      return loopKeys(
        [
          [0, up],
          [0.4, up],
          [0.62, down],
          [0.86, down],
        ],
        lt / 2.4,
      );
    }

    case "nod": {
      const n0 = pose({ head: -2, lookY: 0.1 });
      const n1 = pose({ head: 20, lookY: 0.4, by: 2 });
      const n2 = pose({ head: 15, lookY: 0.3, by: 1 });
      const p = loopKeys(
        [
          [0, n0],
          [0.15, n1],
          [0.32, n0],
          [0.47, n2],
          [0.64, n0],
        ],
        lt / 1.8,
      );
      return { ...p, bx: 2 * wave(lt, 5) };
    }

    case "walk-in":
    case "walk-out":
    case "run": {
      if (c.gait) return gaitPose(c, c.gait);
      const p = idlePose(c);
      if (c.sinceArrive !== null) {
        const s = settleAt(c.sinceArrive);
        return { ...p, lean: p.lean + 7 * s, by: p.by + 4 * Math.abs(s) };
      }
      return p;
    }

    case "give": {
      const p = loopKeys(
        [
          [0, pose({ armM: fk(74, 14), lean: 5 })],
          [0.4, pose({ armM: fk(84, 4), lean: 9, bx: 5 })],
          [0.65, pose({ armM: fk(82, 6), lean: 8, bx: 4 })],
        ],
        lt / 2.3,
      );
      return {
        ...p,
        handM: "flat",
        item: "palm",
        armO: fk(8, 12),
        head: 6,
        lookX: 1,
        lookY: 0.35,
        fM: { x: 18, y: 0, toe: 0 },
        fO: { x: -8, y: 0, toe: 0 },
      };
    }

    case "fight": {
      const weapon = c.holding && (BLADES.has(c.holding) || c.holding === "spear") ? c.holding : null;
      const stance = { fM: { x: 30, y: 0, toe: 0 }, fO: { x: -26, y: 0, toe: 0 }, by: 14, lookX: 1 };
      if (weapon === "spear") {
        return loopKeys(
          [
            [
              0,
              pose({
                ...stance,
                armM: fk(66, 30),
                armO: fk(74, 26),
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
                armM: fk(92, 0),
                armO: fk(84, 8),
                lean: 14,
                bx: 16,
                item: "thrust",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.4,
              pose({
                ...stance,
                armM: fk(88, 4),
                armO: fk(80, 10),
                lean: 12,
                bx: 12,
                item: "thrust",
                handM: "grip",
                handO: "fist",
              }),
            ],
          ],
          lt / 1.05,
        );
      }
      if (weapon) {
        return loopKeys(
          [
            // Wind-up: arm raised up and back, blade behind the head (not across the face).
            [
              0,
              pose({
                ...stance,
                armM: fk(212, -6),
                armO: fk(50, 92),
                lean: -6,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.28,
              pose({
                ...stance,
                armM: fk(74, -8),
                armO: fk(42, 96),
                lean: 14,
                bx: 14,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.42,
              pose({
                ...stance,
                armM: fk(48, -6),
                armO: fk(42, 96),
                lean: 15,
                bx: 15,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            // Guard below eye level, then a quick lift back into the wind-up (the arm passes the face only briefly).
            [
              0.7,
              pose({
                ...stance,
                armM: fk(104, -12),
                armO: fk(48, 92),
                lean: 2,
                bx: 2,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
            [
              0.86,
              pose({
                ...stance,
                armM: fk(108, -12),
                armO: fk(48, 92),
                lean: 0,
                bx: 1,
                item: "rigid",
                handM: "grip",
                handO: "fist",
              }),
            ],
          ],
          lt / 1,
        );
      }
      const guard = pose({
        ...stance,
        armM: fk(50, 112),
        armO: fk(44, 118),
        handM: "fist",
        handO: "fist",
        lean: 8,
        head: 4,
      });
      const p = loopKeys(
        [
          [0, guard],
          [0.12, { ...guard, armM: fk(92, 0), lean: 14, bx: 10 }],
          [0.28, guard],
          [0.5, guard],
          [0.62, { ...guard, armO: fk(90, 2), lean: 14, bx: 10 }],
          [0.78, guard],
        ],
        lt / 1.2,
      );
      return { ...p, by: p.by + 4 * Math.abs(wave(lt, 0.75)) };
    }

    case "bow": {
      // Hips go back as the chest goes forward, so the head stays near the mark (close-ups can find it).
      const down = pose({
        lean: 42,
        head: 18,
        bx: -55,
        by: 6,
        armM: fk(30, 8),
        armO: fk(-26, 60),
        lookY: 0.8,
        lookX: 0.4,
      });
      const up = pose({ lean: 3, head: 0, armM: fk(14, 10), armO: fk(-10, 30), lookX: 0.4 });
      return loopKeys(
        [
          [0, up],
          [0.12, down],
          [0.82, down],
          [0.95, up],
        ],
        // Scene time: the bow starts on the cut and is held, so the head sits where the stage expects it.
        c.t / 4.2,
      );
    }

    case "sit": {
      const look = wave(lt, 6.2);
      return pose({
        seat: 1,
        by: 84,
        bx: -10,
        lean: -2 + 2 * wave(lt, 4.1),
        head: 3 * wave(lt, 5.1, 1),
        lookX: 0.3 + 0.45 * look,
        armM: ik("knee", 0, -10),
        armO: ik("knee", 4, -12),
        handM: "relaxed",
        handO: "relaxed",
        fM: { x: 66, y: 0, toe: 0 },
        fO: { x: 58, y: 0, toe: 0 },
      });
    }

    case "count-money": {
      const u = fract(lt / 0.6);
      const flick = u < 0.35 ? Math.sin(Math.PI * (u / 0.35)) : 0;
      return pose({
        lean: 7,
        head: 20,
        lookX: 0.5,
        lookY: 1,
        armM: ik("belly", 46, -16),
        armO: ik("belly", 48 - 6 * flick, -38 + 14 * flick),
        handM: "flat",
        handO: "point",
        item: "palm",
        bx: 2 * wave(lt, 3.2),
        fM: { x: 6, y: 0, toe: 0 },
        fO: { x: -4, y: 0, toe: 0 },
      });
    }
  }
  return idlePose(c);
}

/** The action's pose this frame, with breathing, the cut-in settle and the build's stoop folded in. */
export function poseAt(action: CartoonAction, c: ActionCtx, stoop: number): Pose {
  const p = actionPose(action, c);
  const breathe = wave(c.t + c.rnd * 4, 3.2);
  const s = c.gait ? 0 : settleAt(c.t);
  return {
    ...p,
    by: p.by + 5 * s,
    shrug: p.shrug + 1.6 * breathe,
    lean: p.lean + stoop + 3 * s,
    head: p.head + stoop * 0.7,
  };
}

/** Expression an action implies when the storyboard left it neutral. */
export const IMPLIED: Partial<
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

/* ---------- solver ---------- */

export type ArmJ = {
  sh: Pt;
  el: Pt;
  hand: Pt;
  /** forearm direction angle (deg, rig convention) */ fa: number;
  shape: Hand;
  side: 1 | -1;
};
export type LegJ = { hip: Pt; knee: Pt; ankle: Pt; toe: number; side: 1 | -1 };
export type Skel = {
  front: boolean;
  pelvis: Pt;
  neck: Pt;
  /** unit vector up the spine */
  up: Pt;
  headC: Pt;
  /** head rotation (deg, SVG clockwise) */
  headRot: number;
  /** extra head drop in the front view (nods) */
  nod: number;
  armM: ArmJ;
  armO: ArmJ;
  legM: LegJ;
  legO: LegJ;
  item: ItemMode;
  seat: number;
  lookX: number;
  lookY: number;
  lean: number;
};

const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (a: Pt) => Math.hypot(a[0], a[1]);
const rad = (d: number) => (d * Math.PI) / 180;
/** Direction for a rig angle (0 down, 90 forward/outward by `side`, 180 up). */
export const dirOf = (a: number, side = 1): Pt => [Math.sin(rad(a)) * side, Math.cos(rad(a))];
/** Rig angle of a direction. */
const angOf = (v: Pt, side = 1): number => (Math.atan2(v[0] * side, v[1]) * 180) / Math.PI;

/** Two-bone IK: joint position, with the bend toward `hint`. */
function ik2(a: Pt, target: Pt, l1: number, l2: number, hint: Pt): { j: Pt; end: Pt } {
  const v = sub(target, a);
  const d = clamp(len(v), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const u = mul(v, 1 / (len(v) || 1));
  const end = add(a, mul(u, d));
  const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sin = Math.sqrt(1 - cos * cos);
  const n: Pt = [-u[1], u[0]];
  const s = n[0] * hint[0] + n[1] * hint[1] >= 0 ? 1 : -1;
  const j = add(a, add(mul(u, l1 * cos), mul(n, l1 * sin * s)));
  return { j, end };
}

export function solve(d: Dims, p: Pose, front: boolean): Skel {
  const s = d.s;
  const lift = p.lift * s;
  const pelvis: Pt = [p.bx * s, -d.hip + p.by * s - lift];
  const lean = front ? 0 : p.lean;
  const up: Pt = [Math.sin(rad(lean)), -Math.cos(rad(lean))];
  // Front view: a forward lean foreshortens the spine (bows read as the head dropping).
  const tl = front ? d.torso * (0.5 + 0.5 * Math.cos(rad(Math.min(70, Math.abs(p.lean))))) : d.torso;
  const neck = add(pelvis, mul(up, tl + d.neck - p.shrug * 0.3 * s));
  const headRot = front ? 0 : lean + p.head;
  const nod = front ? p.head * 0.35 * s : 0;
  const hd: Pt = front ? [0, -1] : [Math.sin(rad(lean + p.head * 0.4)), -Math.cos(rad(lean + p.head * 0.4))];
  const headC = add(add(neck, mul(hd, d.R * 0.98)), [front ? 0 : d.R * 0.04, nod]);

  // legs
  const legOf = (foot: Foot, side: 1 | -1, isM: boolean): LegJ => {
    const hip: Pt = front ? add(pelvis, [side * d.hipW, 0]) : add(pelvis, [isM ? 2 : -2, 0]);
    const restX = front ? side * (d.hipW + 12) : isM ? 8 : -6;
    const fx = front ? side * Math.abs(foot.x) * 0.25 : foot.x;
    const target: Pt = [restX + fx * s, foot.y * s - lift];
    const hint: Pt = front ? [side, 0.05] : [1, -0.1];
    const { j, end } = ik2(hip, target, d.thigh, d.shin, hint);
    return { hip, knee: j, ankle: end, toe: foot.toe, side };
  };
  const legM = legOf(p.fM, 1, true);
  const legO = legOf(p.fO, -1, false);

  const shoulder = add(pelvis, mul(up, tl - d.shoulderDrop + p.shrug * 0.5 * s));
  const fwd: Pt = [-up[1], up[0]]; // perpendicular to the spine, toward +x when upright
  const fwdX = front ? 0 : 1;
  const anchor = (at: Anchor, side: number, isM: boolean): Pt => {
    const H = (x: number, y: number): Pt => {
      const c = Math.cos(rad(headRot));
      const sn = Math.sin(rad(headRot));
      return add(headC, [x * c - y * sn, x * sn + y * c]);
    };
    switch (at) {
      case "chin":
        return H(fwdX * d.R * 0.55, d.R * 0.95);
      case "mouth":
        return H(fwdX * d.R * 0.8, d.R * 0.4);
      case "brow":
        return H(fwdX * d.R * 0.9, -d.R * 0.35);
      case "chest":
        return add(add(pelvis, mul(up, tl * 0.72)), mul(fwd, fwdX * (10 + d.belly * 0.6)));
      case "belly":
        return add(add(pelvis, mul(up, tl * 0.35)), mul(fwd, fwdX * (12 + d.belly)));
      case "hip":
        return front ? add(pelvis, [side * (d.hipW + 16), -6]) : add(pelvis, [10, -4]);
      case "knee":
        return (isM ? legM : legO).knee;
    }
  };

  const armOf = (spec: Arm, side: 1 | -1, isM: boolean, shape: Hand): ArmJ => {
    const sh: Pt = front ? add(shoulder, [side * 4, 0]) : shoulder;
    const fwdSide = front ? side : 1;
    const resolve = (sp: Arm): [number, number] => {
      if (sp.k === "fk") return [sp.a + (front ? 14 : lean * 0.5), sp.e];
      if (sp.k === "mix") {
        const A = resolve(sp.from);
        const B = resolve(sp.to);
        return [lerp(A[0], B[0], sp.t), lerp(A[1], B[1], sp.t)];
      }
      const base = anchor(sp.at, side, isM);
      const target = add(base, [(front ? side * sp.dx * 0.3 : sp.dx) * s, sp.dy * s]);
      const hint: Pt = front ? [side, 0.7] : [-0.45, 1];
      const { j, end } = ik2(sh, target, d.upper, d.fore, hint);
      const a = angOf(sub(j, sh), fwdSide);
      let fa = angOf(sub(end, j), fwdSide);
      while (fa - a > 200) fa -= 360;
      while (fa - a < -200) fa += 360;
      return [a, fa - a];
    };
    const [a, e] = resolve(spec);
    const el = add(sh, mul(dirOf(a, fwdSide), d.upper));
    const hand = add(el, mul(dirOf(a + e, fwdSide), d.fore));
    return { sh, el, hand, fa: a + e, shape, side: fwdSide as 1 | -1 };
  };
  const armM = armOf(p.armM, 1, true, p.handM);
  const armO = armOf(p.armO, -1, false, p.handO);
  return {
    front,
    pelvis,
    neck,
    up,
    headC,
    headRot,
    nod,
    armM,
    armO,
    legM,
    legO,
    item: p.item,
    seat: p.seat,
    lookX: p.lookX,
    lookY: p.lookY,
    lean,
  };
}
