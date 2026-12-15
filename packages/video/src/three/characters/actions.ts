/**
 * The 20 cartoon actions for the 3D person rig, as eased keyframed loops plus a little procedural motion
 * (breathing, weight shift, trembling, gaits). Pure: frame maths only; per-actor tempo and phase come
 * from the seed. Walk/run legs follow `actionTravel`'s gait (the stage moves the body).
 */
import { random } from "remotion";
import { SEATED_ACTIONS, type CartoonAction, type HandheldProp, type Seat } from "@strix/shared";
import { actionTravel } from "../../cartoon/types";
import type { Character3DProps, Look3D } from "../types";
import { easeInOut, easeOut, fract, lerp, smooth, type V3 } from "./parts";
import {
  REST,
  makeDims,
  mixPose,
  resolve,
  solveBody,
  type ArmT,
  type BodyXf,
  type Dims,
  type Pose,
  type RArm,
  type RPose,
} from "./rig";

export type ActCtx = {
  d: Dims;
  /** Seconds since the scene started. */
  t: number;
  /** Loop time: seconds × per-actor tempo + per-actor phase. */
  lt: number;
  fps: number;
  frame: number;
  durationInFrames: number;
  holding?: HandheldProp;
  /** Sitting on furniture: the lower body sits, the upper body does the action. */
  seat?: Seat;
  elder: boolean;
  child: boolean;
};

const TAU = Math.PI * 2;
const sin = (x: number) => Math.sin(x * TAU);
const cos = (x: number) => Math.cos(x * TAU);
/**
 * A soft bounce 0..1, `x` cycles per unit, rounded at the bottom (unlike |sin|, whose sharp floor reads as
 * a jolt every beat). Every rhythmic motion here stays under ~3 Hz: faster reads as shaking on video.
 */
const bounce = (x: number) => 0.5 - 0.5 * Math.cos(x * TAU * 2);

type Key = [at: number, pose: RPose];

/** Cyclic keyframes (u wraps to 0..1), eased between neighbours. */
function loop(keys: Key[], u: number, ease: (t: number) => number = easeInOut): RPose {
  const x = fract(u);
  const n = keys.length;
  for (let i = 0; i < n; i++) {
    const [t0, p0] = keys[i]!;
    const [t1raw, p1] = keys[(i + 1) % n]!;
    const t1 = i + 1 < n ? t1raw : 1 + keys[0]![0];
    if (x >= t0 && x < t1) return mixPose(p0, p1, ease((x - t0) / Math.max(1e-6, t1 - t0)));
  }
  const [tl, pl] = keys[n - 1]!;
  const [tf, pf] = keys[0]!;
  return mixPose(pl, pf, ease((x + 1 - tl) / Math.max(1e-6, tf + 1 - tl)));
}

/** Arms held when carrying something in the main hand: forearm forward so the item stands up. */
export const HOLD_M: ArmT = { at: "sh", o: [0.14, -0.6, 0.46], pole: [0.25, -0.3, -1] };

const LONG_ITEMS: ReadonlyArray<HandheldProp> = ["sword", "spear", "torch", "flag"];

const addT = (p: RPose, which: "armM" | "armO", v: V3): RPose => ({
  ...p,
  [which]: { ...p[which], T: [p[which].T[0] + v[0], p[which].T[1] + v[1], p[which].T[2] + v[2]] },
});

/** Breathing, weight shift, small head turns and arm settle, scaled by `k`. */
function idleLayer(p: RPose, c: ActCtx, k = 1): RPose {
  const b = sin(c.lt / 3.4);
  const w = sin(c.lt / 5.2);
  const s = c.d.s;
  let out: RPose = {
    ...p,
    shrug: p.shrug + 0.007 * b * k,
    chest: p.chest - 1.2 * b * k,
    x: p.x + 0.018 * w * k,
    hipRoll: p.hipRoll + 2.2 * w * k,
    side: p.side - 1.6 * w * k,
    head: [
      p.head[0] + 1.5 * sin(c.lt / 4.1) * k,
      p.head[1] + 5 * sin(c.lt / 6.3 + 0.2) * k,
      p.head[2] + 2 * w * k,
    ],
    footO: [p.footO[0], p.footO[1] + Math.max(0, w) * 0.012 * k, p.footO[2] + 0.01 * k],
    toeO: p.toeO + Math.max(0, w) * 6 * k,
  };
  out = addT(out, "armM", [0, 0.006 * b * k * s, 0.01 * sin(c.lt / 3.7) * k * s]);
  out = addT(out, "armO", [0, 0.006 * b * k * s, 0.01 * sin(c.lt / 4.3 + 0.3) * k * s]);
  return out;
}

/** Walk or run cycle. `u` is the cycle phase. */
function gaitPose(c: ActCtx, run: boolean, base: Pose): RPose {
  const { d } = c;
  const period = run ? 0.62 : 1.0;
  const u = c.t / period;
  const stride = run ? 0.78 : 0.46;
  const footAt = (ph: number): [number, number, number] => {
    const f = fract(ph);
    const stance = run ? 0.42 : 0.6;
    if (f < stance) {
      const g = f / stance;
      return [lerp(stride / 2, -stride / 2, g), 0, g > 0.7 ? (g - 0.7) * (run ? 70 : 45) : 0];
    }
    const g = (f - stance) / (1 - stance);
    return [
      lerp(-stride / 2, stride / 2, easeInOut(g)),
      Math.sin(Math.PI * g) * (run ? 0.2 : 0.1),
      lerp(run ? 18 : 12, -8, g),
    ];
  };
  const [zM, yM, toeM] = footAt(u);
  const [zO, yO, toeO] = footAt(u + 0.5);
  const bob = run ? 0.045 * Math.abs(cos(u)) : 0.018 * (1 - Math.abs(sin(u)));
  const swing = sin(u);
  const holding = !!c.holding;
  const armM: ArmT = holding
    ? { ...HOLD_M, o: [HOLD_M.o[0], HOLD_M.o[1] + 0.03 * swing, HOLD_M.o[2] - 0.05 * swing] }
    : run
      ? { at: "sh", o: [0.12, -0.42, 0.28 - 0.32 * swing], pole: [0.2, -0.3, -1] }
      : { at: "sh", o: [0.14, -0.9, 0.12 - 0.36 * swing], pole: [0.2, 0, -1] };
  const armO: ArmT = run
    ? { at: "sh", o: [0.12, -0.42, 0.28 + 0.32 * swing], pole: [0.2, -0.3, -1] }
    : { at: "sh", o: [0.14, -0.9, 0.12 + 0.36 * swing], pole: [0.2, 0, -1] };
  return resolve(d, {
    ...base,
    lift: run ? 0.05 * Math.max(0, Math.sin(u * TAU * 2)) : 0,
    drop: (run ? 0.06 : 0.02) + (run ? 0 : bob),
    hipYaw: 7 * swing,
    hipRoll: 2.5 * sin(u * 2),
    twist: -5 * swing,
    lean: run ? 15 : 4,
    head: [run ? -4 : 0, 2 * swing, 0],
    armM,
    armO,
    handM: run ? "fist" : base.handM,
    handO: run ? "fist" : "relaxed",
    footM: [0, yM, zM],
    footO: [0, yO, zO],
    toeM,
    toeO,
  });
}

/** Seat height (m, for an average adult) of each piece of furniture. */
export const SEAT_HEIGHT: Record<Seat, number> = { chair: 0.46, sofa: 0.42, bed: 0.48, desk: 0.46 };

/** Height of the hip joint (m) of someone sitting on a seat of this kind. */
export const seatHip = (d: Dims, seat: Seat | undefined): number =>
  Math.min((seat ? SEAT_HEIGHT[seat] : 0.46) * d.s, d.hipY * 0.62);

/**
 * The same pose sitting down: the hips go to the seat and the legs fold (in bed they lie straight under the
 * blanket); the upper body keeps its action. Hands that would hang through the seat rest on the knees.
 */
function seatedPose(p: RPose, c: ActCtx, seat: Seat): RPose {
  const { d } = c;
  const seatH = seatHip(d, seat);
  const drop = (d.hipY - seatH) / d.s;
  const knee: V3 = [d.hipW + 0.02, -d.chestY + 0.06, d.thigh * 0.8];
  const low = -d.chestY + 0.03;
  const rest = (a: RArm): RArm => (a.T[1] < low ? { T: knee, P: [0.4, 0, -1] } : a);
  const bed = seat === "bed";
  const flatY = (seatH - d.ankleY - 0.03 * d.s) / d.s;
  const flatZ = ((d.thigh + d.shin) * 0.97) / d.s;
  return {
    ...p,
    seat: seatH,
    drop,
    lift: 0,
    x: 0,
    z: 0,
    squash: 1,
    hipRoll: p.hipRoll * 0.25,
    hipYaw: 0,
    lean: Math.max(-12, Math.min(16, p.lean)) + (seat === "sofa" || bed ? -5 : 0),
    armM: rest(p.armM),
    armO: rest(p.armO),
    footM: bed ? [0.02, flatY, flatZ] : [0.03, 0, (d.thigh * 0.92) / d.s],
    footO: bed ? [0.02, flatY, flatZ] : [0.05, 0, (d.thigh * 0.86) / d.s],
    toeM: bed ? -60 : 0,
    toeO: bed ? -60 : 0,
  };
}

/** Evaluate an action to a resolved pose for this frame (sitting on `c.seat` when it is set). */
export function actionPose(action: CartoonAction, c: ActCtx): RPose {
  const seat = c.seat && SEATED_ACTIONS.has(action) ? c.seat : undefined;
  const p = standingPose(action, seat === c.seat ? c : { ...c, seat });
  if (!seat) return p;
  return seatedPose(p, c, seat);
}

function standingPose(action: CartoonAction, c: ActCtx): RPose {
  const { d, lt } = c;
  const P = (p: Partial<Pose>, base: Pose = REST) => resolve(d, p, base);
  const holding = c.holding;
  const longItem = holding ? LONG_ITEMS.includes(holding) : false;
  // Base standing pose: elders stoop a little; holders carry their item forward.
  const base: Pose = {
    ...REST,
    ...(c.elder ? { lean: 7, head: [7, 0, 0] as V3, drop: 0.02 } : {}),
    ...(holding ? { armM: HOLD_M, handM: "fist" as const } : {}),
  };
  const B = (p: Partial<Pose>) => P(p, base);

  switch (action) {
    case "idle":
      return idleLayer(B({}), c);

    case "talk": {
      const keys: Key[] = holding
        ? [
            [0, B({ armO: { at: "sh", o: [0.2, -0.6, 0.42], pole: [0.4, -0.4, -1] }, handO: "open" })],
            [
              0.3,
              B({
                armO: { at: "sh", o: [0.32, -0.46, 0.5], pole: [0.4, -0.4, -1] },
                handO: "open",
                head: [2, -4, 4],
              }),
            ],
            [
              0.62,
              B({
                armO: { at: "sh", o: [0.24, -0.55, 0.38], pole: [0.4, -0.4, -1] },
                handO: "open",
                head: [-2, 3, -2],
              }),
            ],
          ]
        : [
            [0, B({ armM: { at: "sh", o: [0.2, -0.62, 0.42], pole: [0.4, -0.4, -1] }, handM: "open" })],
            [
              0.28,
              B({
                armM: { at: "sh", o: [0.34, -0.45, 0.52], pole: [0.4, -0.4, -1] },
                handM: "open",
                head: [2, -4, 5],
              }),
            ],
            [
              0.55,
              B({
                armM: { at: "sh", o: [0.22, -0.58, 0.44], pole: [0.4, -0.4, -1] },
                armO: { at: "sh", o: [0.2, -0.62, 0.38], pole: [0.4, -0.4, -1] },
                handM: "open",
                handO: "open",
                head: [-2, 3, -3],
              }),
            ],
            [0.8, B({ armM: { at: "sh", o: [0.16, -0.75, 0.3], pole: [0.4, -0.3, -1] }, handM: "relaxed" })],
          ];
      const p = loop(keys, lt / 3.4);
      return idleLayer(
        { ...p, head: [p.head[0] + 2.5 * sin(lt * 0.9), p.head[1], p.head[2]], lean: p.lean + 2 },
        c,
        0.6,
      );
    }

    case "explain": {
      const spread = (k: number, tilt: number): RPose =>
        B({
          lean: 5,
          armM: holding
            ? HOLD_M
            : { at: "sh", o: [0.14 + 0.34 * k, -0.42 + 0.06 * k, 0.6 - 0.12 * k], pole: [0.5, -0.6, -1] },
          armO: { at: "sh", o: [0.14 + 0.34 * k, -0.44 + 0.06 * k, 0.6 - 0.12 * k], pole: [0.5, -0.6, -1] },
          handM: holding ? "fist" : "open",
          handO: "open",
          head: [0, 4 * tilt, 6 * tilt],
          brow: 0.25,
        });
      const p = loop(
        [
          [0, spread(0, -1)],
          [0.4, spread(1, 1)],
          [0.6, spread(0.85, 1)],
          [0.85, spread(0.15, -1)],
        ],
        lt / 2.6,
      );
      return idleLayer({ ...p, drop: p.drop + 0.01 * bounce(lt / 2.6) }, c, 0.5);
    }

    case "point": {
      const pump = 0.5 + 0.5 * sin(lt / 1.4);
      const p = B({
        armM: { at: "sh", o: [0.42, 0.1 + 0.04 * pump, 0.9], pole: [0.3, -1, 0] },
        handM: holding ? "fist" : "point",
        armO: { at: "hip", o: [0.06, 0.02, -0.01], pole: [1, -0.1, -0.4] },
        handO: "fist",
        twist: 10,
        lean: 3,
        head: [-3, 14, 0],
        lookX: 0.7,
        brow: 0.3,
      });
      return idleLayer(p, c, 0.5);
    }

    case "wave": {
      const w = sin(lt * 1.7);
      const p = B({
        armM: { at: "sh", o: [0.46 + 0.16 * w, 0.62, 0.22], pole: [1, -0.7, 0.1] },
        handM: "open",
        side: -4,
        head: [0, 5, 8],
        mouth: 0.05,
      });
      return idleLayer(p, c, 0.7);
    }

    case "cheer": {
      // Two jumps, then the fists stay up with a soft bounce: hopping for a whole scene reads as jitter.
      const per = c.child ? 0.8 : 0.95;
      const jumps = 2;
      const jumping = c.t < per * jumps;
      const u = jumping ? fract(c.t / per) : 0;
      // crouch (0-0.2), jump (0.2-0.7), land (0.7-0.85), recover
      const air = u > 0.2 && u < 0.7 ? Math.sin(((u - 0.2) / 0.5) * Math.PI) : 0;
      const crouch =
        u < 0.2
          ? Math.sin((u / 0.2) * Math.PI)
          : u > 0.7 && u < 0.95
            ? Math.sin(((u - 0.7) / 0.25) * Math.PI)
            : 0;
      const pump = jumping ? 0 : bounce((c.t - per * jumps) / 1.8);
      const up = 0.78 + 0.16 * air + 0.07 * pump;
      return B({
        lift: air * (c.child ? 0.2 : 0.15),
        drop: crouch * 0.08 + pump * 0.022,
        squash: 1 - crouch * 0.05 + air * 0.03,
        armM: { at: "sh", o: [0.36, up, 0.16], pole: [1, 0, -0.2] },
        armO: { at: "sh", o: [0.36, up, 0.16], pole: [1, 0, -0.2] },
        handM: "fist",
        handO: "fist",
        head: [-10, 0, 0],
        footM: [0.02, air * 0.03, 0],
        footO: [0.02, air * 0.03, 0],
        toeM: air * 25,
        toeO: air * 25,
        mouth: 0.45,
        lookY: 0.3,
      });
    }

    case "shocked": {
      // One jolt as the scene starts, then the pose holds (it used to snap back to rest every 3.2 s).
      const t = c.t;
      const jolt = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) : 0;
      const k = smooth(0, 0.18, t);
      const rest = B({});
      const shock = B({
        z: -0.09,
        lift: jolt * 0.06,
        lean: -11,
        head: [-8, 0, 0],
        // Hands thrown up beside the head, palms out (never in front of the face: close-ups frame it).
        armM: holding
          ? { at: "sh", o: [0.4, 0.06, 0.3], pole: [1, -1, -0.2] }
          : { at: "sh", o: [0.36, 0.48, 0.2], pole: [1, -1, -0.2] },
        armO: { at: "sh", o: [0.36, 0.48, 0.2], pole: [1, -1, -0.2] },
        handM: holding ? "fist" : "open",
        handO: "open",
        footM: [0.04, 0, -0.04],
        footO: [0.04, 0, 0.03],
        mouth: 0.55,
        brow: 0.6,
        shrug: 0.03,
      });
      const p = mixPose(rest, shock, k);
      // A slow disbelieving head shake and breathing, no tremble.
      return idleLayer({ ...p, head: [p.head[0], p.head[1] + 4 * sin(lt / 1.6) * k, p.head[2]] }, c, 0.5);
    }

    case "sad": {
      const sigh = smooth(0, 0.3, fract(lt / 4.5)) * (1 - smooth(0.35, 0.8, fract(lt / 4.5)));
      const p = B({
        lean: 12 + (c.elder ? 4 : 0),
        shrug: -0.03 + sigh * 0.03,
        head: [24 - sigh * 6, -4, 6],
        armM: holding
          ? { ...HOLD_M, o: [0.06, -0.78, 0.3] }
          : { at: "sh", o: [0.02, -0.95, 0.2], pole: [0.3, 0, -1] },
        armO: { at: "sh", o: [0.02, -0.95, 0.18], pole: [0.3, 0, -1] },
        lookY: -0.6,
        drop: 0.02,
      });
      return idleLayer(p, c, 0.5);
    }

    case "angry": {
      const stomp = fract(lt / 2.4);
      const lift = stomp < 0.18 ? Math.sin((stomp / 0.18) * Math.PI) : 0;
      const hit = stomp > 0.16 && stomp < 0.36 ? Math.sin(((stomp - 0.16) / 0.2) * Math.PI) : 0;
      const shake = sin(lt * 1.4);
      const p = B({
        lean: 9,
        head: [6, 0, 0],
        drop: 0.03 + hit * 0.03,
        armM: holding
          ? { at: "sh", o: [0.2, 0.25 + 0.06 * shake, 0.5], pole: [0.6, -1, 0] }
          : { at: "sh", o: [0.22, 0.12 + 0.06 * shake, 0.52], pole: [0.6, -1, 0] },
        handM: "fist",
        armO: { at: "hip", o: [0.05, 0.03, 0.06], pole: [1, -0.2, -0.6] },
        handO: "fist",
        footM: [0.06, lift * 0.1, 0.05],
        footO: [0.06, 0, -0.04],
        brow: -0.2,
        shrug: 0.02,
      });
      return p;
    }

    case "think": {
      const tap = Math.max(0, sin(lt / 1.3)) ** 4;
      // The fist rises a hand-length above the wrist target: small heads (lowpoly) need it lower still.
      const low = Math.max(0, 0.4 - d.headH / d.s) * 0.35;
      const p = B({
        // Fist under the chin, a little to the side, so the mouth stays clear in close-ups.
        armM: holding
          ? HOLD_M
          : { at: "chin", o: [0.055, -0.07 - low - 0.012 * tap, 0.07], pole: [0.5, -1, 0.1] },
        handM: "fist",
        armO: { at: "belly", o: [-0.02, 0.1, 0.09], pole: [1, -0.4, -0.2] },
        handO: "relaxed",
        head: [-6, 12, 9],
        lookX: 0.6,
        lookY: 0.7,
        lean: 2,
      });
      return idleLayer(p, c, 0.8);
    }

    case "shrug": {
      const up = B({
        shrug: 0.065,
        armM: holding ? HOLD_M : { at: "sh", o: [0.52, -0.42, 0.36], pole: [0.3, -1, -0.6] },
        armO: { at: "sh", o: [0.52, -0.42, 0.36], pole: [0.3, -1, -0.6] },
        handM: holding ? "fist" : "open",
        handO: "open",
        head: [-2, 0, 13],
        brow: 0.55,
        lean: -2,
      });
      const down = B({ head: [0, 0, 3] });
      return idleLayer(
        loop(
          [
            [0, down],
            [0.22, up],
            [0.62, up],
            [0.88, down],
          ],
          lt / 2.4,
        ),
        c,
        0.4,
      );
    }

    case "nod": {
      const n = sin(lt * 1.5);
      const clasp: Partial<Pose> = holding
        ? {}
        : {
            armM: { at: "belly", o: [0.0, -0.06, 0.08], pole: [1, -0.4, -0.5] },
            armO: { at: "belly", o: [0.0, -0.06, 0.08], pole: [1, -0.4, -0.5] },
          };
      const p = B({ ...clasp, head: [5 + 11 * n, 0, 3], drop: 0.008 * (1 + n), lookY: -0.1 });
      return idleLayer(p, c, 0.5);
    }

    case "walk-in":
    case "walk-out":
    case "run": {
      const tr = actionTravel(action, c.frame, c.fps, c.durationInFrames);
      const run = action === "run";
      // Blend a third of a second between stride and stand, so the legs never snap at the start or the end.
      const settle = Math.round(0.3 * c.fps);
      // Arrived (or not yet leaving): idle; just after a run, catch breath.
      const standing = (): RPose => {
        const idle = idleLayer(B({}), c);
        if (!run) return idle;
        const since = c.t - Math.round(0.8 * c.fps) / c.fps;
        const pant = Math.max(0, 1 - since / 2.5);
        return {
          ...idle,
          shrug: idle.shrug + pant * 0.012 * sin(c.t * 1.2),
          lean: idle.lean + pant * 6,
          mouth: pant * 0.3,
        };
      };
      if (tr.gait) {
        const gp = gaitPose(c, tr.gait === "run", base);
        const moving = run ? { ...gp, mouth: 0.15 } : gp;
        if (action !== "walk-out") return moving;
        const start = Math.max(
          Math.round(0.4 * c.fps),
          c.durationInFrames - Math.round(1.4 * c.fps) - Math.round(0.1 * c.fps),
        );
        const k = Math.min(1, (c.frame - start + 1) / settle);
        return k < 1 ? mixPose(standing(), moving, easeInOut(k)) : moving;
      }
      if (action !== "walk-out") {
        const arrive = Math.round((run ? 0.8 : 1.4) * c.fps);
        const k = (c.frame - arrive + 1) / settle;
        if (c.frame >= arrive && k < 1) {
          const last = gaitPose({ ...c, t: (arrive - 1) / c.fps }, run, base);
          return mixPose(last, standing(), easeInOut(k));
        }
      }
      return standing();
    }

    case "give": {
      const offer = B({
        lean: 9,
        armM: { at: "sh", o: [0.14, -0.22, 0.94], pole: [0.3, -1, -0.3] },
        handM: holding ? "fist" : "open",
        wristM: holding ? [0, 0, 0] : [0, 0, -60],
        head: [8, 0, 0],
        footM: [0, 0, 0.08],
        lookY: -0.2,
      });
      const rest = B({
        armM: holding ? HOLD_M : { at: "sh", o: [0.16, -0.62, 0.4], pole: [0.3, -0.3, -1] },
        handM: holding ? "fist" : "open",
      });
      return idleLayer(
        loop(
          [
            [0, rest],
            [0.3, offer],
            [0.75, offer],
          ],
          lt / 3.4,
        ),
        c,
        0.4,
      );
    }

    case "fight": {
      const stance: Partial<Pose> = {
        drop: 0.07,
        lean: 9,
        footM: [0.05, 0, -0.12],
        footO: [0.05, 0, 0.14],
        twist: -8,
        head: [4, -6, 0],
      };
      if (longItem || holding === "shield") {
        const wind = B({
          ...stance,
          twist: -18,
          armM: { at: "sh", o: [0.3, 0.8, -0.15], pole: [1, -0.4, -0.5] },
          handM: "fist",
          armO: { at: "chest", o: [0.12, 0.0, 0.18], pole: [1, -0.6, -0.4] },
        });
        const slash = B({
          ...stance,
          twist: 22,
          lean: 16,
          armM: { at: "sh", o: [0.02, -0.3, 0.92], pole: [0.6, -0.4, -0.6] },
          handM: "fist",
          armO: { at: "sh", o: [0.3, -0.7, 0.2], pole: [0.4, 0, -1] },
        });
        return loop(
          [
            [0, wind],
            [0.32, wind],
            [0.42, slash],
            [0.7, slash],
          ],
          lt / 1.5,
          easeOut,
        );
      }
      const guard = B({
        ...stance,
        armM: { at: "chin", o: [0.13, -0.17, 0.22], pole: [0.6, -1, -0.3] },
        armO: { at: "chin", o: [0.16, -0.25, 0.16], pole: [0.6, -1, -0.3] },
        handM: "fist",
        handO: "fist",
      });
      const jabMr = {
        ...B({
          ...stance,
          twist: 14,
          armM: { at: "sh", o: [-0.15, 0.08, 0.98], pole: [1, -1, 0] },
          handM: "fist",
          handO: "fist",
        }),
        armO: guard.armO,
      };
      const jabO = {
        ...B({
          ...stance,
          twist: -22,
          armO: { at: "sh", o: [-0.15, 0.08, 0.98], pole: [1, -1, 0] },
          handM: "fist",
          handO: "fist",
        }),
        armM: guard.armM,
      };
      const p = loop(
        [
          [0, guard],
          [0.12, jabMr],
          [0.26, guard],
          [0.5, guard],
          [0.62, jabO],
          [0.76, guard],
        ],
        lt / 1.6,
        easeOut,
      );
      return { ...p, drop: p.drop + 0.015 * bounce(lt * 0.625) };
    }

    case "bow": {
      const down = B({
        lean: 48,
        z: -0.05,
        drop: 0.02,
        head: [12, 0, 0],
        armM: holding ? HOLD_M : { at: "belly", o: [0.02, 0.02, 0.05], pole: [1, -0.4, -0.3] },
        armO: { at: "sh", o: [0.42, -0.78, -0.3], pole: [0.3, 0, -1] },
        handM: holding ? "fist" : "open",
        handO: "open",
        lookY: -0.5,
      });
      const up = B({
        armM: holding ? HOLD_M : { at: "belly", o: [0.02, 0.0, 0.06], pole: [1, -0.4, -0.3] },
        handM: holding ? "fist" : "open",
      });
      return loop(
        [
          [0, up],
          [0.25, down],
          [0.55, down],
          [0.8, up],
        ],
        lt / 3.6,
      );
    }

    case "sit": {
      const seatH = Math.min(0.46 * d.s, d.hipY * 0.62);
      const drop = (d.hipY - seatH) / d.s;
      const knee: V3 = [d.hipW + 0.02, -d.chestY + 0.06, d.thigh * 0.8];
      const sitBase: Partial<Pose> = {
        seat: seatH,
        drop,
        lean: 4 + (c.elder ? 5 : 0),
        footM: [0.03, 0, (d.thigh * 0.92) / d.s],
        footO: [0.05, 0, (d.thigh * 0.86) / d.s],
        armM: holding ? HOLD_M : { at: "c", o: knee, pole: [0.4, 0, -1] },
        armO: { at: "c", o: knee, pole: [0.4, 0, -1] },
      };
      const rest = B(sitBase);
      const gest = B({
        ...sitBase,
        armM: holding ? HOLD_M : { at: "sh", o: [0.24, -0.48, 0.5], pole: [0.4, -0.5, -1] },
        handM: holding ? "fist" : "open",
        head: [0, 6, 5],
      });
      const p = loop(
        [
          [0, rest],
          [0.5, rest],
          [0.62, gest],
          [0.85, gest],
        ],
        lt / 5,
      );
      return {
        ...p,
        shrug: p.shrug + 0.006 * sin(lt / 3.4),
        head: [p.head[0] + 2 * sin(lt / 4.2), p.head[1] + 5 * sin(lt / 6), p.head[2]],
      };
    }

    case "count-money": {
      const u = fract(lt / 0.75);
      const flick = u < 0.4 ? easeInOut(u / 0.4) : 1 - easeInOut((u - 0.4) / 0.6);
      const p = B({
        lean: 7,
        head: [20, 0, 3],
        lookY: -0.7,
        armO: { at: "belly", o: [0.04, 0.03, 0.2], pole: [1, -0.6, -0.4] },
        handO: "open",
        wristO: [0, 0, 70],
        armM: { at: "belly", o: [0.03 + 0.08 * flick, 0.08 + 0.05 * flick, 0.22], pole: [1, -0.6, -0.4] },
        handM: holding ? "fist" : "relaxed",
        mouth: 0.12 * Math.max(0, sin(lt * 1.33)),
      });
      return idleLayer(p, c, 0.4);
    }

    /* ---------- Everyday actions (product stories) ---------- */

    case "use-phone": {
      // Both hands on the phone in front of the chest, thumbs working, eyes down on it.
      const tap = Math.max(0, sin(lt * 1.3)) ** 3;
      const scroll = Math.max(0, sin(lt * 0.45 + 0.2)) ** 6;
      const p = B({
        lean: 5,
        head: [17 - 3 * scroll, 0, 2],
        lookY: -0.8,
        armM: { at: "chest", o: [0.035, -0.05 + 0.006 * tap, 0.16], pole: [1, -0.6, -0.4] },
        armO: { at: "chest", o: [0.06, -0.075 - 0.008 * scroll, 0.15], pole: [1, -0.6, -0.4] },
        handM: "fist",
        handO: "relaxed",
        shrug: 0.01,
      });
      return idleLayer(p, c, 0.4);
    }

    case "type": {
      // Hands on a keyboard in front of the belly, fingers drumming, eyes on the screen.
      const a = sin(lt * 3.1);
      const b = sin(lt * 2.7 + 0.25);
      const p = B({
        lean: 8,
        head: [8 + 2 * sin(lt / 3.1), 3 * sin(lt / 4.7), 0],
        lookY: -0.4,
        armM: { at: "belly", o: [0.09, 0.04 + 0.012 * a, 0.25], pole: [1, -0.5, -0.5] },
        armO: { at: "belly", o: [0.09, 0.04 + 0.012 * b, 0.25], pole: [1, -0.5, -0.5] },
        handM: "open",
        handO: "open",
        wristM: [0, 0, -70],
        wristO: [0, 0, -70],
      });
      return idleLayer(p, c, 0.25);
    }

    case "listen": {
      // Headphones on: a loose bounce on the beat, the head rolling with it.
      const beat = sin(lt * 1.6);
      const slow = sin(lt * 0.8);
      return B({
        drop: 0.012 * (1 + beat),
        head: [4 + 5 * beat, 7 * sin(lt * 0.4), 5 * slow],
        shrug: 0.006 * beat,
        hipRoll: 3 * slow,
        side: -2 * slow,
        armM: holding ? HOLD_M : { at: "sh", o: [0.16, -0.9, 0.12 + 0.06 * beat], pole: [0.2, 0, -1] },
        armO: { at: "sh", o: [0.16, -0.9, 0.1 - 0.06 * beat], pole: [0.2, 0, -1] },
        lookY: 0.1,
      });
    }

    case "dance": {
      const b = sin(lt * 1.9);
      const b2 = bounce(lt * 0.95);
      return B({
        drop: 0.03 + 0.035 * b2,
        hipRoll: 9 * b,
        side: -6 * b,
        twist: 11 * b,
        x: 0.03 * b,
        head: [-2, 8 * b, 6 * b],
        armM: holding
          ? HOLD_M
          : { at: "sh", o: [0.42, 0.1 + 0.4 * Math.max(0, b), 0.38], pole: [1, -0.6, -0.2] },
        armO: { at: "sh", o: [0.42, 0.1 + 0.4 * Math.max(0, -b), 0.38], pole: [1, -0.6, -0.2] },
        handM: "fist",
        handO: "fist",
        footM: [0.04, Math.max(0, b) * 0.06, 0],
        footO: [0.04, Math.max(0, -b) * 0.06, 0],
        toeM: Math.max(0, b) * 20,
        toeO: Math.max(0, -b) * 20,
        mouth: 0.22,
      });
    }

    case "carry": {
      // Both arms forward under a load at belly height, leaning back a little against the weight.
      const p = B({
        lean: -4,
        head: [-2, 0, 0],
        armM: { at: "belly", o: [0.03, 0.0, 0.26], pole: [1, -0.6, -0.4] },
        armO: { at: "belly", o: [0.2, 0.03, 0.24], pole: [1, -0.6, -0.4] },
        handM: "open",
        handO: "open",
        wristM: [0, 0, -40],
      });
      return idleLayer(p, c, 0.35);
    }

    case "drink":
    case "eat": {
      // The cup (or the bite) comes up to the mouth, a pause, and back down.
      const eat = action === "eat";
      const u = fract(lt / (eat ? 2.6 : 3.8));
      const up = smooth(0.08, 0.3, u) * (1 - smooth(0.55, 0.78, u));
      const low = B({ armM: HOLD_M, handM: "fist" });
      const sip = B({
        armM: { at: "mouth", o: [0.07, -0.07, 0.09], pole: [1, -0.5, 0] },
        handM: "fist",
        head: [eat ? 2 : -9, 0, 0],
        lookY: eat ? -0.2 : 0.2,
      });
      const p = mixPose(low, sip, up);
      const chew = eat && u > 0.5 ? 0.22 * bounce(lt * 1.2) : 0;
      return idleLayer({ ...p, mouth: p.mouth + chew }, c, 0.5);
    }

    case "stressed": {
      // Both hands on the head, shoulders up, a small tremble.
      const top = d.torsoH - d.chestY + d.neck;
      const hand: ArmT = {
        at: "c",
        o: [d.headW * 0.5 + 0.015, top + d.headH * 0.66, d.headD * 0.12],
        pole: [1, 0.3, -0.3],
      };
      const p = B({
        lean: 6,
        shrug: 0.04,
        head: [12, 0, 0],
        armM: hand,
        armO: hand,
        handM: "open",
        handO: "open",
        brow: -0.1,
        lookY: -0.3,
        mouth: 0.1,
      });
      // A slow head shake under the hands (a fast body tremble reads as a rendering glitch on video).
      return idleLayer(
        { ...p, head: [p.head[0] + 2.5 * sin(lt * 0.5), p.head[1] + 7 * sin(lt * 0.45), p.head[2]] },
        c,
        0.4,
      );
    }

    case "search": {
      // A hand shading the eyes, looking one way and the other.
      const top = d.torsoH - d.chestY + d.neck;
      const turn = sin(lt / 3.2);
      const p = B({
        armM: holding
          ? HOLD_M
          : { at: "c", o: [d.headW * 0.34, top + d.headH * 0.84, d.headD * 0.5 + 0.02], pole: [1, -0.4, 0] },
        handM: holding ? "fist" : "open",
        wristM: [0, 0, -70],
        armO: { at: "hip", o: [0.06, 0.02, -0.01], pole: [1, -0.1, -0.4] },
        handO: "fist",
        head: [-2, 30 * turn, 0],
        twist: 9 * turn,
        lookX: 0.6 * turn,
        lean: 4,
        brow: 0.3,
      });
      return idleLayer(p, c, 0.4);
    }

    case "photo": {
      // The phone held up beside the face, framing a shot; a small squeeze when it clicks.
      const click = Math.max(0, sin(lt / 1.6)) ** 8;
      const p = B({
        armM: { at: "sh", o: [0.3, 0.1, 0.78], pole: [0.6, -1, 0] },
        handM: "fist",
        armO: { at: "hip", o: [0.06, 0.02, -0.01], pole: [1, -0.1, -0.4] },
        handO: "fist",
        head: [-2, 10, 5],
        lookX: 0.4,
        lean: 3 - click * 2,
        brow: 0.2,
      });
      return idleLayer(p, c, 0.4);
    }

    case "relax": {
      // Leaning back with the hands behind the head, a slow breath.
      const top = d.torsoH - d.chestY + d.neck;
      const hand: ArmT = {
        at: "c",
        o: [d.headW * 0.5, top + d.headH * 0.42, -d.headD * 0.3],
        pole: [1, 0.1, -0.5],
      };
      const p = B({
        lean: -11,
        head: [-6, 0, 0],
        armM: holding ? HOLD_M : hand,
        armO: hand,
        handM: holding ? "fist" : "open",
        handO: "open",
        lookY: 0.3,
      });
      return idleLayer(p, c, 0.6);
    }

    case "exercise": {
      // Curls: the weight comes up to the shoulder and down, knees soft.
      const u = fract(lt / 1.5);
      const k = u < 0.5 ? easeInOut(u / 0.5) : 1 - easeInOut((u - 0.5) / 0.5);
      return B({
        drop: 0.03 + 0.01 * k,
        footM: [0.07, 0, 0],
        footO: [0.07, 0, 0],
        armM: { at: "sh", o: [0.1, -0.85 + 0.95 * k, 0.18 + 0.3 * k], pole: [0.2, -0.3, -1] },
        handM: "fist",
        armO: { at: "hip", o: [0.06, 0.02, 0], pole: [1, -0.1, -0.4] },
        handO: "fist",
        head: [0, 6, 0],
        brow: -0.15 * k,
        mouth: 0.15 * k,
      });
    }

    case "write": {
      // Something to write on in the other hand, the pen moving across it.
      const s1 = sin(lt * 2.2);
      const p = B({
        lean: 7,
        head: [18, 0, 3],
        lookY: -0.7,
        armO: { at: "belly", o: [0.06, 0.06, 0.2], pole: [1, -0.6, -0.4] },
        handO: "open",
        wristO: [0, 0, 70],
        armM: {
          at: "belly",
          o: [0.02 + 0.04 * s1, 0.1 + 0.008 * sin(lt * 2.9), 0.22],
          pole: [1, -0.6, -0.4],
        },
        handM: "fist",
      });
      return idleLayer(p, c, 0.4);
    }

    case "sleep": {
      // Head dropped to one side, arms slack, a slow deep breath (the face closes its eyes).
      const br = sin(lt / 4.2);
      const slack: ArmT = { at: "sh", o: [0.04, -0.95, 0.16], pole: [0.3, 0, -1] };
      return B({
        lean: 9 + 2 * br,
        head: [24 + 3 * br, 8, 12],
        shrug: -0.02 + 0.012 * br,
        armM: slack,
        armO: slack,
        lookY: -0.6,
      });
    }

    case "cook": {
      // A pan held out in front, the other hand stirring.
      const st = lt * 1.4;
      const p = B({
        lean: 6,
        head: [12, 0, 0],
        lookY: -0.5,
        armM: { at: "belly", o: [0.12, 0.1, 0.3], pole: [1, -0.6, -0.4] },
        handM: "fist",
        armO: { at: "belly", o: [0.02 + 0.05 * cos(st), 0.2, 0.3 + 0.04 * sin(st)], pole: [1, -0.6, -0.4] },
        handO: "fist",
      });
      return idleLayer(p, c, 0.4);
    }
  }
}

/** Per-actor tempo and phase from the seed. */
export function actorTempo(seed: number, elder: boolean, child: boolean): { tempo: number; phase: number } {
  const tempo = (0.9 + random(`a3d-tempo-${seed}`) * 0.22) * (elder ? 0.85 : child ? 1.08 : 1);
  return { tempo, phase: random(`a3d-phase-${seed}`) * 10 };
}

/** Blocky arms are a whole stud thick: a hand reaching forward at head height would hide the face, so lower it a little. */
function clearFace(d: Dims, p: RPose): RPose {
  const shY = d.torsoH - d.chestY - d.shoulderDrop;
  const fix = (a: RPose["armM"]): RPose["armM"] => {
    const [x, y, z] = a.T;
    if (z > 0.22 && y > shY - 0.14 && y < shY + 0.3 && x < d.shoulderW + 0.3)
      return { ...a, T: [x + 0.04, Math.min(y, shY - 0.14), z] };
    return a;
  };
  return { ...p, armM: fix(p.armM), armO: fix(p.armO) };
}

export type PersonPose = { d: Dims; pose: RPose; xf: BodyXf; sM: 1 | -1; sHead: 1 | -1; yaw: number };

/**
 * A person's solved pose for this frame: the one path both person components and `headMetrics3D` use, so
 * close-up framing and bubble anchors match the drawn head exactly.
 */
export function personPose(
  look: Look3D,
  p: Pick<
    Character3DProps,
    "member" | "action" | "facing" | "holding" | "seat" | "frame" | "fps" | "durationInFrames" | "seed"
  >,
): PersonPose {
  const d = makeDims(look, p.member.build);
  const elder = p.member.build === "elder";
  const child = p.member.build === "child";
  // Staging: turned to a side, gesture with the upstage arm (the far one) so it never crosses the face;
  // the head still turns and the eyes still look towards the camera side.
  const sM: 1 | -1 = p.facing === "right" ? 1 : -1;
  const sHead: 1 | -1 = p.facing === "left" ? 1 : -1;
  const t = p.frame / p.fps;
  const { tempo, phase } = actorTempo(p.seed, elder, child);
  const raw = actionPose(p.action, {
    d,
    t,
    lt: t * tempo + phase,
    fps: p.fps,
    frame: p.frame,
    durationInFrames: p.durationInFrames,
    holding: p.holding,
    seat: p.seat,
    elder,
    child,
  });
  const pose = look === "blocky" ? clearFace(d, raw) : raw;
  const yaw = ((p.facing === "right" ? 60 : p.facing === "left" ? -60 : 0) * Math.PI) / 180;
  return { d, pose, xf: solveBody(d, pose, sM, sHead), sM, sHead, yaw };
}
