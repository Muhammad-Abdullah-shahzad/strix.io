/**
 * Body proportions per build, in stage units (an average adult is CHARACTER_HEIGHT = 400 tall, feet at
 * y = 0, up is −y). Lengths are the rig's bones; widths are the drawn thickness of each part.
 */
import type { CastMember } from "@strix/shared";

export type Dims = {
  /** Length scale relative to an average adult (pose offsets are multiplied by it). */
  s: number;
  /** Head radius. */
  R: number;
  /** Half widths: shoulders, waist, hips. */
  sh: number;
  ww: number;
  hw: number;
  armW: number;
  legW: number;
  upperArm: number;
  foreArm: number;
  thigh: number;
  shin: number;
  /** Pelvis (hip joints) to shoulder line. */
  torso: number;
  neck: number;
  /** Ankle height above the ground. */
  ankle: number;
  handR: number;
  footL: number;
  /** Default forward lean (deg) and head-forward tilt: elders stoop. */
  stoop: number;
  /** Belly bulge (units). */
  belly: number;
  /** Bigger eyes for children. */
  eyeScale: number;
};

const AVERAGE: Dims = {
  s: 1,
  R: 48,
  sh: 44,
  ww: 35,
  hw: 38,
  armW: 23,
  legW: 27,
  upperArm: 66,
  foreArm: 60,
  thigh: 78,
  shin: 74,
  torso: 124,
  neck: 15,
  ankle: 12,
  handR: 13,
  footL: 36,
  stoop: 0,
  belly: 0,
  eyeScale: 1,
};

const scaleLengths = (d: Dims, s: number): Dims => ({
  ...d,
  s,
  upperArm: d.upperArm * s,
  foreArm: d.foreArm * s,
  thigh: d.thigh * s,
  shin: d.shin * s,
  torso: d.torso * s,
  neck: d.neck * s,
  ankle: d.ankle * s,
  footL: d.footL * Math.sqrt(s),
});

export function dimsFor(member: CastMember): Dims {
  let d: Dims;
  switch (member.build) {
    case "slim":
      d = { ...scaleLengths(AVERAGE, 1.03), R: 46, sh: 37, ww: 28, hw: 31, armW: 19, legW: 22, handR: 12.5 };
      break;
    case "broad":
      d = { ...AVERAGE, R: 50, sh: 57, ww: 54, hw: 50, armW: 31, legW: 34, handR: 15, belly: 10, footL: 40 };
      break;
    case "child":
      d = {
        ...scaleLengths(AVERAGE, 0.64),
        R: 41,
        sh: 29,
        ww: 25,
        hw: 26,
        armW: 16,
        legW: 19,
        handR: 10.5,
        eyeScale: 1.18,
      };
      break;
    case "elder":
      d = {
        ...scaleLengths(AVERAGE, 0.97),
        R: 47,
        sh: 41,
        ww: 37,
        hw: 38,
        armW: 21,
        legW: 25,
        handR: 12.5,
        stoop: 8,
        belly: 5,
      };
      break;
    default:
      d = { ...AVERAGE };
  }
  if (member.outfit === "spacesuit") {
    d = {
      ...d,
      sh: d.sh + 9,
      ww: d.ww + 12,
      hw: d.hw + 9,
      armW: d.armW + 9,
      legW: d.legW + 9,
      handR: d.handR + 2.5,
      footL: d.footL + 4,
    };
  }
  if (member.outfit === "armor") d = { ...d, sh: d.sh + 4 };
  return d;
}

/** Standing hip (pelvis) height above the ground. */
export const hipHeight = (d: Dims): number => d.ankle + d.thigh + d.shin;

/** Head centre above the neck top, as a share of R. */
export const HEAD_UP = 0.86;

/** Rest-pose head centre and top (y, negative = up) for a person: used for bubbles and framing. */
export function headMetrics(d: Dims): { headCenterY: number; headTopY: number } {
  const neckTop = -(hipHeight(d) + d.torso + d.neck);
  const c = neckTop - d.R * HEAD_UP;
  return { headCenterY: c, headTopY: c - d.R };
}
