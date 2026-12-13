/**
 * Frame-driven motion helpers. Everything is a pure function of (frame, fps, seed):
 * no CSS transitions, no Math.random, no Date — renders are deterministic.
 */
import { Easing, interpolate, random, spring, type SpringConfig } from "remotion";

export const SPRINGS = {
  /** Calm settle for big surfaces. */
  soft: { damping: 18, stiffness: 110, mass: 0.8 },
  /** Default UI entrance. */
  snappy: { damping: 16, stiffness: 190, mass: 0.6 },
  /** A little overshoot for badges / pops. */
  pop: { damping: 12, stiffness: 200, mass: 0.6 },
  /** Heavy, slow: camera moves. */
  heavy: { damping: 20, stiffness: 80, mass: 1.2 },
} satisfies Record<string, Partial<SpringConfig>>;

export type SpringName = keyof typeof SPRINGS;

/** Spring from 0 → 1 starting at `delay` frames. */
export const springAt = (frame: number, fps: number, delay = 0, config: SpringName = "snappy"): number =>
  spring({ frame: frame - delay, fps, config: SPRINGS[config] });

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Clamped interpolate with an optional easing. */
export const lerp = (
  frame: number,
  input: readonly number[],
  output: readonly number[],
  easing?: (t: number) => number,
): number => interpolate(frame, input, output, easing ? { ...CLAMP, easing } : CLAMP);

/** 0 → 1 over `length` frames from `start`, ease-out. */
export const fadeIn = (frame: number, start: number, length: number): number =>
  lerp(frame, [start, start + Math.max(1, length)], [0, 1], Easing.out(Easing.cubic));

/** Seconds → frames. */
export const sec = (seconds: number, fps: number): number => Math.round(seconds * fps);

/** Sine wave in [-1, 1] with a period in seconds. */
export const wave = (frame: number, fps: number, periodSec: number, phase = 0): number =>
  Math.sin((frame / fps / periodSec) * Math.PI * 2 + phase);

/**
 * Start frames for `count` items revealed one after another, spread over a fraction of the scene
 * so long scenes pace the reveal with the narration and short scenes still finish early.
 */
export function staggerFrames(
  count: number,
  durationInFrames: number,
  fps: number,
  opts: { start?: number; span?: number; minGapSec?: number; maxGapSec?: number } = {},
): number[] {
  const start = opts.start ?? 2;
  const span = opts.span ?? 0.5;
  const minGap = (opts.minGapSec ?? 0.1) * fps;
  const maxGap = (opts.maxGapSec ?? 0.9) * fps;
  const available = Math.max(0, durationInFrames * span - start);
  const gap = count > 1 ? Math.min(maxGap, Math.max(minGap, available / (count - 1))) : 0;
  return Array.from({ length: count }, (_, i) => Math.round(start + i * gap));
}

/** Frame by which the entrance choreography should be done (~0.9 s, or 45% of short scenes). */
export const entranceEnd = (durationInFrames: number, fps: number): number =>
  Math.max(6, Math.min(Math.round(fps * 0.9), Math.round(durationInFrames * 0.45)));

/** Deterministic variant picker: same (seed, scene, key) → same layout/motion variant. */
export const variantOf = (seed: number, sceneIndex: number, key: string, count: number): number =>
  Math.min(count - 1, Math.floor(random(`variant:${seed}:${sceneIndex}:${key}`) * count));

/** Slow linear "camera" progress across the whole scene (0 → 1). */
export const sceneProgress = (frame: number, durationInFrames: number): number =>
  lerp(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1]);

/** CSS blur filter, omitted when negligible (filters are expensive to render). */
export const blurFilter = (px: number): string | undefined => (px > 0.25 ? `blur(${px.toFixed(2)}px)` : undefined);
