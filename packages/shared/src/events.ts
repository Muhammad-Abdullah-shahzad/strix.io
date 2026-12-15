/** Pipeline step names, in order. */
export const STEPS = [
  "research",
  "script",
  "scenes",
  "storyboard",
  "voice",
  "align",
  "visuals",
  "compose",
  "render",
  "qa",
  "package",
] as const;
export type StepName = (typeof STEPS)[number];

/** Engine progress. `jobId` is the video id (the run folder name under runs/), not a queue job id. */
export type ProgressEvent =
  | { type: "job"; jobId: string; status: "started" | "succeeded" | "failed"; message?: string }
  | {
      type: "step";
      jobId: string;
      step: StepName | "meta";
      status: "started" | "cached" | "succeeded" | "failed";
      durationMs?: number;
      message?: string;
    }
  | { type: "progress"; jobId: string; step: StepName | "meta"; pct: number; message?: string }
  | {
      type: "log";
      jobId: string;
      step?: StepName | "meta";
      level: "info" | "warn" | "error";
      message: string;
    };
