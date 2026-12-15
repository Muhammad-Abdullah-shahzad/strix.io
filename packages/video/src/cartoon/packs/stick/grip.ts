/**
 * Keeps held props off the face. Some gestures bring the main (prop) hand up to the face (think's hand on
 * chin, raised arms in cheer/wave/shocked, talking hands); with a prop in that hand the prop would cross
 * the face, which close-ups then frame as half a face behind a scroll. For each (build, action, prop, view)
 * the action is sampled once over its loop; if the prop ever covers the face, the arms swap roles (the empty
 * hand makes the gesture, the prop hand takes the other arm's lower pose), else the prop is carried low and
 * out to the side (poles held forward, or behind the shoulder when the head comes forward, as in a bow).
 */
import type { CartoonAction, HandheldProp } from "@strix/shared";
import { withEverydayHeld } from "@strix/shared";
import { type ArmJ, type Dims, fk, type ItemMode, type Pose, poseAt, type Pt, solve } from "./pose";

/** Extent of each held prop in its own frame (grip at 0,0, pointing up = −y), held-prop art units. */
export const HELD_BOX: Record<HandheldProp, [number, number, number, number]> = withEverydayHeld({
  coin: [-17, -33, 17, 1],
  "money-bag": [-48, -62, 48, 10],
  scroll: [-18, -69, 18, 19],
  book: [-24, -64, 24, -2],
  sword: [-26, -146, 26, 26],
  shield: [-52, -56, 52, 56],
  spear: [-11, -206, 11, 100],
  torch: [-16, -104, 16, 22],
  flag: [-4, -188, 90, 30],
  crown: [-36, -60, 36, -6],
  phone: [-15, -52, 15, 4],
  "test-tube": [-14, -84, 14, 8],
  lightbulb: [-24, -76, 24, -8],
  bread: [-30, -68, 30, 24],
});

const deg = (d: number) => (d * Math.PI) / 180;

/** Where and how a held item sits in a hand: rotation (deg, 0 = upright) and a lift from the hand centre. */
export function itemPlacement(arm: ArmJ, mode: ItemMode): { rot: number; lift: Pt } {
  const dirDeg = (a: number): Pt => [Math.sin(deg(a)) * arm.side, Math.cos(deg(a))];
  let upv: Pt;
  let lift: Pt = [0, 0];
  switch (mode) {
    case "rigid":
      upv = dirDeg(arm.fa + 90);
      break;
    case "thrust":
      upv = dirDeg(arm.fa);
      break;
    case "palm":
      upv = [0, -1];
      lift = [0, -9];
      break;
    default: {
      const tilt = Math.max(-25, Math.min(25, (arm.fa - 60) * 0.25));
      upv = [Math.sin(deg(tilt)), -Math.cos(deg(tilt))];
    }
  }
  return { rot: (Math.atan2(upv[0], -upv[1]) * 180) / Math.PI, lift };
}

/** Does the prop in the main hand cover the face (eyes and mouth area, plus a margin)? */
function coversFace(d: Dims, p: Pose, front: boolean, kind: HandheldProp): boolean {
  const sk = solve(d, p, front);
  const arm = sk.armM;
  const { rot, lift } = itemPlacement(arm, sk.item);
  const r = deg(rot);
  const sc = Math.max(0.7, d.s);
  const [x0, y0, x1, y1] = HELD_BOX[kind];
  const fx = sk.headC[0] + (front ? 0 : d.R * 0.3);
  const fy = sk.headC[1] + d.R * 0.1;
  const lim = d.R * 0.85;
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 12; j++) {
      const lx = (x0 + ((x1 - x0) * i) / 6) * sc;
      const ly = (y0 + ((y1 - y0) * j) / 12) * sc;
      const wx = arm.hand[0] + lift[0] + lx * Math.cos(r) - ly * Math.sin(r);
      const wy = arm.hand[1] + lift[1] + lx * Math.sin(r) + ly * Math.cos(r);
      if (Math.hypot(wx - fx, wy - fy) < lim) return true;
    }
  return false;
}

export type Grip = "main" | "swap" | "carry" | "carry-back" | "carry-wide" | "dip" | "low-swing";

/** Long props carried upright, held forward / out to the side so the pole clears the head. */
const POLES: ReadonlySet<HandheldProp> = new Set(["spear", "flag", "torch", "sword"]);
/** Weapons keep their fight choreography; on small figures the swing is kept below head height. */
const FIGHT_WEAPONS: ReadonlySet<HandheldProp> = new Set(["sword", "spear", "torch", "flag"]);

/** The pose with the prop moved off the face. */
export function gripPose(p: Pose, grip: Grip, kind: HandheldProp): Pose {
  if (grip === "main") return p;
  if (grip === "swap")
    return { ...p, armM: p.armO, armO: p.armM, handM: "grip", handO: p.handM, item: "auto" };
  if (grip === "low-swing") {
    const arm = p.armM;
    return arm.k === "fk" && arm.a > 80
      ? { ...p, armM: fk(80 + (arm.a - 80) * 0.25, Math.max(arm.e, 0)) }
      : p;
  }
  // Dipping the colours: the pole points forward and down, clear of a bowed head.
  if (grip === "dip") return { ...p, armM: fk(64, 4), handM: "grip", item: "thrust" };
  const pole = POLES.has(kind);
  const arm =
    grip === "carry-back" ? fk(-24, 10) : grip === "carry-wide" ? fk(48, 22) : pole ? fk(32, 40) : fk(20, 62);
  return { ...p, armM: arm, handM: "grip", item: "auto" };
}

const CACHE = new Map<string, Grip>();
const TRAVEL: ReadonlySet<CartoonAction> = new Set(["walk-in", "walk-out", "run"]);

/** How to hold `kind` during `action` so it never covers the face (stable for the whole action). */
export function gripFor(d: Dims, action: CartoonAction, kind: HandheldProp, front: boolean): Grip {
  const key = `${d.R}|${d.hip}|${d.torso}|${d.stoop}|${action}|${kind}|${front ? 1 : 0}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const samples: Pose[] = [];
  for (let t = 0; t < 7.2; t += 0.3)
    for (const rnd of [0.1, 0.6])
      samples.push(
        poseAt(
          action,
          { t, lt: t, gait: null, sinceArrive: t, speed: 1, front, holding: kind, rnd },
          d.stoop,
        ),
      );
  // Walk and run cycles swing the arms fast: sample two strides finely.
  if (TRAVEL.has(action))
    for (let t = 0; t < 2; t += 0.04)
      samples.push(
        poseAt(
          action,
          {
            t,
            lt: t,
            gait: action === "run" ? "run" : "walk",
            sinceArrive: null,
            speed: 1,
            front,
            holding: kind,
            rnd: 0.3,
          },
          d.stoop,
        ),
      );
  const clear = (g: Grip) => samples.every((p) => !coversFace(d, gripPose(p, g, kind), front, kind));
  const fight = action === "fight" && FIGHT_WEAPONS.has(kind);
  const options: Grip[] = fight
    ? ["main", "low-swing"]
    : [
        ...(["main", "swap", "carry", front ? "carry-wide" : "carry-back"] as const),
        ...(POLES.has(kind) ? (["dip"] as const) : []),
      ];
  const grip: Grip = options.find(clear) ?? (fight ? "low-swing" : "carry");
  CACHE.set(key, grip);
  return grip;
}
