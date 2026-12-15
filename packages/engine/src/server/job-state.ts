/**
 * Engine progress → the contract's StepState / JobState. Pure functions, shared by the live job (built
 * from ProgressEvents) and finished jobs (rebuilt from job_steps).
 */
import {
  STEPS,
  usesStoryboard,
  type JobKind,
  type JobState,
  type ProgressEvent,
  type StepState,
  type Style,
} from "@strix/shared";

export type StepId = StepState["step"];

/** The timeline's steps plus meta (it runs alongside the voice; the timeline folds it into package). */
export const STEP_IDS: readonly StepId[] = [...STEPS, "meta"];

const isStepId = (s: string): s is StepId => (STEP_IDS as readonly string[]).includes(s);

/** Every step waiting; the storyboard is skipped for styles that don't use one. */
export function initialSteps(style: Style): StepState[] {
  return STEP_IDS.map((step) => ({
    step,
    status: step === "storyboard" && !usesStoryboard(style) ? "skipped" : "waiting",
    pct: null,
    durationMs: null,
    message: null,
  }));
}

/** Fold one engine event into the step list (in place). Returns true when a step changed status. */
export function applyEvent(steps: StepState[], e: ProgressEvent): boolean {
  if (e.type !== "step" && e.type !== "progress") return false;
  if (!isStepId(e.step)) return false;
  const s = steps.find((x) => x.step === e.step);
  if (!s) return false;
  if (e.type === "progress") {
    if (s.status !== "running") return false;
    s.pct = Math.max(0, Math.min(100, Math.round(e.pct)));
    if (e.message) s.message = e.message;
    return false;
  }
  const before = s.status;
  switch (e.status) {
    case "started":
      s.status = "running";
      s.pct = 0;
      s.durationMs = null;
      s.message = null;
      break;
    case "cached":
      s.status = "cached";
      s.pct = null;
      s.durationMs = e.durationMs ?? null;
      s.message = e.message ?? s.message;
      break;
    case "succeeded":
      s.status = "done";
      s.pct = null;
      s.durationMs = e.durationMs ?? null;
      s.message = e.message ?? s.message;
      break;
    case "failed":
      s.status = "failed";
      s.pct = null;
      s.durationMs = e.durationMs ?? null;
      s.message = e.message ?? s.message;
      break;
  }
  return before !== s.status || e.status === "started";
}

/** The step running now (the latest one started), or null. */
export function currentStep(steps: readonly StepState[], order: readonly StepId[] = []): string | null {
  const running = steps.filter((s) => s.status === "running").map((s) => s.step);
  if (!running.length) return null;
  // Story styles run the storyboard alongside voice/align: prefer the step started last.
  for (let i = order.length - 1; i >= 0; i--) if (running.includes(order[i]!)) return order[i]!;
  return running[running.length - 1]!;
}

/**
 * A finished job's steps from its job_steps rows (the last row per step wins: QA fixes re-run steps).
 * Steps without a row were not needed ("skipped") on a successful job, never reached otherwise.
 */
export function stepsFromRecords(
  records: ReadonlyArray<{ step: string; status: string; durationMs: number }>,
  style: Style,
  jobStatus: JobState["status"],
): StepState[] {
  const steps = initialSteps(style);
  for (const r of records) {
    if (!isStepId(r.step)) continue;
    const s = steps.find((x) => x.step === r.step)!;
    s.status = r.status === "cached" ? "cached" : r.status === "failed" ? "failed" : "done";
    s.durationMs = r.durationMs;
    s.pct = null;
  }
  for (const s of steps) {
    if (s.status !== "waiting") continue;
    if (jobStatus === "succeeded") s.status = "skipped";
  }
  return steps;
}

export function toJobKind(kind: string): JobKind {
  return (
    (["generate", "regen-scene", "edit-scene", "swap-voice", "duplicate"] as const).find((k) => k === kind) ??
    "generate"
  );
}

export function toJobStatus(status: string): JobState["status"] {
  return (
    (["queued", "running", "succeeded", "failed", "cancelled"] as const).find((k) => k === status) ?? "failed"
  );
}
