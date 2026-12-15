/**
 * Pose maths for the host character. A "rig" is the set of numbers the owl drawing reads; poses are
 * rigs, and every frame is a blend of the idle rig and the scene's pose rig. Pure (Node-safe).
 */
import type { HostPose } from "@strix/shared";

export type Rig = {
  /** Wing angles in degrees from hanging down; negative raises the wing outward. */
  wingR: number;
  wingL: number;
  /** Wing oscillation amplitude (deg) and rate (Hz), for waving, gesturing, tapping. */
  waveR: number;
  waveL: number;
  waveHz: number;
  /** Head tilt (deg, positive = clockwise). */
  headTilt: number;
  /** Gaze, -1..1 (x right, y down). */
  lookX: number;
  lookY: number;
  eyeScale: number;
  pupilScale: number;
  /** Brows: lift (px), tilt (deg, positive = inner ends up), extra lift of the right brow. */
  browRaise: number;
  browTilt: number;
  browAsym: number;
  /** 0 = eyes open; ~0.4 = smiling "∩" eyes. */
  lowerLid: number;
  /** 1 = fully open; lower values for a thoughtful squint. */
  upperLid: number;
  /** Body lean (deg). */
  lean: number;
  /** Rhythmic bounce amplitude (px in owl units). */
  bounce: number;
  /** Extra beak opening on top of the lip sync. */
  mouthBias: number;
};

export const IDLE: Rig = {
  wingR: -6,
  wingL: -6,
  waveR: 0,
  waveL: 0,
  waveHz: 0.8,
  headTilt: 0,
  lookX: 0,
  lookY: 0,
  eyeScale: 1,
  pupilScale: 1,
  browRaise: 0,
  browTilt: 0,
  browAsym: 0,
  lowerLid: 0,
  upperLid: 1,
  lean: 0,
  bounce: 0,
  mouthBias: 0,
};

const pose = (r: Partial<Rig>): Rig => ({ ...IDLE, ...r });

/** Poses for a portrait frame, where the content sits above the host. */
export const POSES: Record<HostPose, Rig> = {
  idle: IDLE,
  explain: pose({ wingR: -58, waveR: 10, waveHz: 0.8, wingL: -10, headTilt: 5, browRaise: 4, bounce: 2 }),
  point: pose({
    wingR: -122,
    waveR: 5,
    waveHz: 1.4,
    wingL: -12,
    headTilt: -7,
    lookX: 0.55,
    lookY: -0.8,
    browRaise: 6,
    lean: -3,
  }),
  think: pose({
    wingL: 112,
    wingR: -8,
    headTilt: 9,
    lookX: -0.55,
    lookY: -0.7,
    browAsym: 11,
    browTilt: -3,
    upperLid: 0.8,
  }),
  surprised: pose({
    wingR: -100,
    wingL: -100,
    waveR: 4,
    waveL: 4,
    waveHz: 3,
    eyeScale: 1.14,
    pupilScale: 0.7,
    browRaise: 16,
    mouthBias: 0.5,
  }),
  cheer: pose({
    wingR: -148,
    wingL: -148,
    waveR: 14,
    waveL: 14,
    waveHz: 1.6,
    lowerLid: 0.42,
    browRaise: 8,
    bounce: 7,
  }),
  wave: pose({ wingR: -146, waveR: 24, waveHz: 1.7, wingL: -10, lowerLid: 0.38, headTilt: 7, browRaise: 6 }),
};

/** The same rig with left and right swapped (gesture with the other wing, look the other way). */
export const mirrorRig = (r: Rig): Rig => ({
  ...r,
  wingR: r.wingL,
  wingL: r.wingR,
  waveR: r.waveL,
  waveL: r.waveR,
  headTilt: -r.headTilt,
  lookX: -r.lookX,
  lean: -r.lean,
  browAsym: r.browAsym,
});

/**
 * The rig for a pose. `contentSide` is where the scene content is relative to the host: "up" in
 * portrait, "left" in landscape/square (the host stands in a right-hand column). `mirror` flips
 * one-wing gestures for variety.
 */
export function poseRig(name: HostPose, contentSide: "up" | "left", mirror: boolean): Rig {
  if (name === "point" && contentSide === "left") {
    return pose({
      wingL: -100,
      waveL: 5,
      waveHz: 1.4,
      wingR: -10,
      headTilt: 6,
      lookX: -0.85,
      lookY: -0.25,
      browRaise: 6,
      lean: 3,
    });
  }
  const r = POSES[name];
  const oneSided = name === "explain" || name === "wave";
  return oneSided && mirror ? mirrorRig(r) : r;
}

const KEYS = Object.keys(IDLE) as Array<keyof Rig>;

/** Linear blend a → b (t in 0..1). */
export function mixRig(a: Rig, b: Rig, t: number): Rig {
  const out = { ...a };
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/** Whether the left wing is drawn in front of the head (hand-to-chin). */
export const leftWingInFront = (name: HostPose): boolean => name === "think";
