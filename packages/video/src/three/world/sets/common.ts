import { noise2D } from "@remotion/noise";
import { mixc } from "../parts";

/** Value noise in [-1, 1] at a scale. */
export const n2 = (key: string, x: number, z: number, f: number): number => noise2D(key, x * f, z * f);

export const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Distance (m) from the flat zone around the stage (|x| < 6, -6 < z < 10). */
export const awayFromStage = (x: number, z: number, halfX = 6, back = 6): number =>
  Math.hypot(Math.max(0, Math.abs(x) - halfX), Math.max(0, -z - back), Math.max(0, z - 10));

/** Natural ground: two-tone patches plus darker spots. */
export function natural(
  base: string,
  alt: string,
  spot: string,
  scale = 0.09,
  key = "g",
): (x: number, z: number) => string {
  return (x, z) => {
    const a = n2(`${key}1`, x, z, scale);
    const b = n2(`${key}2`, x, z, scale * 3.1);
    let c = mixc(base, alt, 0.5 + 0.5 * a);
    if (b > 0.5) c = mixc(c, spot, Math.min(0.45, (b - 0.5) * 1.2));
    return c;
  };
}

/** Rolling terrain away from the stage. */
export function rolling(
  amp: number,
  scale = 0.035,
  start = 4,
  ramp = 26,
  key = "h",
): (x: number, z: number) => number {
  return (x, z) => {
    const d = awayFromStage(x, z);
    if (d <= start) return 0;
    const k = smooth(start, start + ramp, d);
    return k * amp * (0.55 + 0.45 * n2(key, x, z, scale)) + k * amp * 0.35 * n2(`${key}b`, x, z, scale * 2.7);
  };
}
