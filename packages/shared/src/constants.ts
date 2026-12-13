/** The product name. Change it here (or via the APP_NAME env var in Node) to rename the app. */
export const APP_NAME = "Strix";

export const FPS = 30;

export const DIMENSIONS = {
  short: { width: 1080, height: 1920 },
  long: { width: 1920, height: 1080 },
} as const;

export const DEFAULT_DURATION_SEC = { short: 45, long: 480 } as const;

/** Allowed relative error between target and actual duration (spec: ±10%). */
export const DURATION_TOLERANCE = 0.1;

/** Narration speed used to size scripts. Kokoro at speed 1.0 reads ≈160 words/min. */
export const WORDS_PER_MINUTE = 160;

export const PACING_SCENE_SEC = {
  fast: { min: 2, max: 3.5 },
  medium: { min: 4, max: 6 },
  slow: { min: 7, max: 10 },
} as const;
