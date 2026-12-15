/**
 * Pure helpers for the progress view: fold live engine events onto the job's steps, the timeline rows,
 * the log lines, and the overall phase.
 */
import {
  STEP_LABELS,
  TIMELINE_STEPS,
  overallProgress as sharedOverallProgress,
  type JobKind,
  type JobState,
  type ProgressEvent,
  type StepState,
  type VideoSummary,
} from "@strix/shared";
import { formatMs } from "@/lib/format";

export type StepId = StepState["step"];

/** 1 → "1st", 2 → "2nd", 11 → "11th", 23 → "23rd". */
export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** "Next in line" for 1, else "2nd in line". */
export function queueLabel(position: number | null): string {
  if (!position || position <= 1) return "Next in line";
  return `${ordinal(position)} in line`;
}

/** Labels that replace STEP_LABELS for one video (product videos read the product page in the research slot). */
export type StepLabels = Partial<Record<string, string>>;

/** Product videos (scriptMode "ai-product"): the first step reads the product page instead of researching. */
export const PRODUCT_STEP_LABELS: StepLabels = { research: "Reading the product page" };

/** The step labels for a video, from its input (unknown or older videos: the usual labels). */
export const stepLabelsFor = (input: { scriptMode?: string } | null | undefined): StepLabels | undefined =>
  input?.scriptMode === "ai-product" ? PRODUCT_STEP_LABELS : undefined;

export const stepLabel = (step: string, labels?: StepLabels): string =>
  labels?.[step] ?? STEP_LABELS[step as StepId] ?? step;

/** What a step does to one scene, for "scene 2/11" progress labels. */
const SCENE_VERBS: Partial<Record<string, string>> = {
  storyboard: "Staging",
  voice: "Recording",
  align: "Timing the words in",
  visuals: "Designing",
  compose: "Assembling",
  render: "Drawing",
};

/** Other short engine labels, by step. */
const FIXED_MESSAGES: Partial<Record<string, Record<string, string>>> = {
  render: { bundling: "Getting the templates ready" },
  qa: { duration: "Checking the length", measured: "Comparing what it hears with the script" },
};

/**
 * A running step's engine label in plain words: "scene 2/11" during render reads
 * "Drawing scene 2 of 11", "bundling" reads "Getting the templates ready". Anything else is tidied
 * (no middle dots) and starts with a capital.
 */
export function plainStepMessage(step: string, message: string | null | undefined): string | null {
  const m = message?.trim();
  if (!m) return null;
  const scene = /^scenes?\s+(\d+)\s*(?:\/|of)\s*(\d+)$/i.exec(m);
  if (scene) return `${SCENE_VERBS[step] ?? "Working on"} scene ${scene[1]} of ${scene[2]}`;
  const fixed = FIXED_MESSAGES[step]?.[m.toLowerCase()];
  if (fixed) return fixed;
  const t = m.replace(/\s+·\s+/g, ", ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const KIND_LABELS: Record<JobKind, string> = {
  generate: "Making your video",
  "regen-scene": "Re-staging a scene",
  "edit-scene": "Updating a scene",
  "swap-voice": "Swapping the voice",
  duplicate: "Making a copy",
};

const clampPct = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/**
 * Apply engine events that arrived after the job snapshot onto its steps (a copy).
 * Same rules as the server's job-state.applyEvent, so the view moves between `job` updates.
 */
export function applyEvents(steps: readonly StepState[], events: readonly ProgressEvent[]): StepState[] {
  const out = steps.map((s) => ({ ...s }));
  for (const e of events) {
    if (e.type !== "step" && e.type !== "progress") continue;
    const s = out.find((x) => x.step === e.step);
    if (!s) continue;
    if (e.type === "progress") {
      if (s.status !== "running") continue;
      s.pct = clampPct(e.pct);
      if (e.message) s.message = e.message;
      continue;
    }
    switch (e.status) {
      case "started":
        Object.assign(s, { status: "running", pct: 0, durationMs: null, message: null });
        break;
      case "cached":
        Object.assign(s, {
          status: "cached",
          pct: null,
          durationMs: e.durationMs ?? null,
          message: e.message ?? s.message,
        });
        break;
      case "succeeded":
        Object.assign(s, {
          status: "done",
          pct: null,
          durationMs: e.durationMs ?? null,
          message: e.message ?? s.message,
        });
        break;
      case "failed":
        Object.assign(s, {
          status: "failed",
          pct: null,
          durationMs: e.durationMs ?? null,
          message: e.message ?? s.message,
        });
        break;
    }
  }
  return out;
}

/**
 * Overall percentage for the bar. The server sends `job` updates only when a step changes status,
 * so the view works it out from live step progress in between, with the same weights as the server
 * (`overallProgress` in @strix/shared), and never shows less than the server's figure.
 */
export function overallProgress(steps: readonly StepState[], serverProgress: number): number {
  // Nothing has run yet (queued): skipped steps alone don't count as progress.
  if (!steps.some((s) => s.status !== "waiting" && s.status !== "skipped")) return Math.round(serverProgress);
  return Math.min(100, Math.round(Math.max(serverProgress, sharedOverallProgress(steps))));
}

const waiting = (step: StepId): StepState => ({
  step,
  status: "waiting",
  pct: null,
  durationMs: null,
  message: null,
});

export interface TimelineRow extends StepState {
  label: string;
  /** For "package": the titles-and-tags step that runs alongside, when it has started. */
  meta: StepState | null;
}

/** The 11 timeline steps (meta folded into package). Jobs other than "generate" show only their own steps. */
export function timelineRows(steps: readonly StepState[], labels?: StepLabels): TimelineRow[] {
  const byStep = new Map(steps.map((s) => [s.step, s]));
  const meta = byStep.get("meta") ?? null;
  return TIMELINE_STEPS.filter((step) => !steps.length || byStep.has(step)).map((step) => ({
    ...(byStep.get(step) ?? waiting(step)),
    label: stepLabel(step, labels),
    meta: step === "package" && meta && meta.status !== "waiting" && meta.status !== "skipped" ? meta : null,
  }));
}

/** The step running now: the job's own pointer, else the last running step in timeline order. */
export function runningStep(job: JobState | null, steps: readonly StepState[]): StepState | null {
  const running = steps.filter((s) => s.status === "running");
  if (!running.length) return null;
  const pointer = running.find((s) => s.step === job?.currentStep);
  if (pointer) return pointer;
  const order = [...TIMELINE_STEPS, "meta"] as StepId[];
  return [...running].sort((a, b) => order.indexOf(b.step) - order.indexOf(a.step))[0] ?? null;
}

export type Phase = "connecting" | "queued" | "running" | "done" | "failed" | "cancelled" | "lost";

export function phaseOf(
  job: JobState | null,
  summary: VideoSummary | null,
  done: boolean,
  streamError: boolean,
): Phase {
  if (done && summary) {
    if (summary.status === "ready" || summary.status === "needs-review") return "done";
    if (summary.status === "failed") return "failed";
    if (summary.status === "cancelled") return "cancelled";
  }
  if (job) {
    switch (job.status) {
      case "queued":
        return "queued";
      case "running":
        return "running";
      case "succeeded":
        return "done";
      case "failed":
        return "failed";
      case "cancelled":
        return "cancelled";
    }
  }
  if (summary) {
    if (summary.status === "ready" || summary.status === "needs-review") return "done";
    if (summary.status === "failed") return "failed";
    if (summary.status === "cancelled") return "cancelled";
    if (summary.status === "queued") return "queued";
    if (summary.status === "generating") return "running";
  }
  return streamError ? "lost" : "connecting";
}

/* ---------- Log ---------- */

export interface LogLine {
  key: string;
  tone: "info" | "warn" | "error" | "success" | "muted";
  step: string | null;
  text: string;
}

export function logLines(events: readonly ProgressEvent[], labels?: StepLabels): LogLine[] {
  const lines: LogLine[] = [];
  // Progress ticks are frequent (render workers run in parallel): log one line per 10% per step.
  const lastBucket = new Map<string, number>();
  events.forEach((e, i) => {
    const key = String(i);
    switch (e.type) {
      case "job":
        if (e.status === "started") lines.push({ key, tone: "muted", step: null, text: "Started" });
        else if (e.status === "succeeded") lines.push({ key, tone: "success", step: null, text: "Finished" });
        else
          lines.push({
            key,
            tone: "error",
            step: null,
            text: e.message ? `Stopped: ${e.message}` : "Stopped",
          });
        break;
      case "step": {
        const label = stepLabel(e.step, labels);
        const msg = e.message ? `: ${e.message}` : "";
        if (e.status === "started") {
          lastBucket.delete(e.step);
          lines.push({ key, tone: "muted", step: e.step, text: `${label} started` });
        } else if (e.status === "cached")
          lines.push({ key, tone: "muted", step: e.step, text: `${label} reused from an earlier run${msg}` });
        else if (e.status === "succeeded")
          lines.push({
            key,
            tone: "success",
            step: e.step,
            text: `${label} done${e.durationMs != null ? ` in ${formatMs(e.durationMs)}` : ""}${msg}`,
          });
        else lines.push({ key, tone: "error", step: e.step, text: `${label} failed${msg}` });
        break;
      }
      case "progress": {
        const bucket = Math.floor(clampPct(e.pct) / 10);
        if (bucket <= (lastBucket.get(e.step) ?? -1)) break;
        lastBucket.set(e.step, bucket);
        const plain = plainStepMessage(e.step, e.message);
        lines.push({
          key,
          tone: "info",
          step: e.step,
          text: plain
            ? `${plain}, ${stepLabel(e.step, labels).toLowerCase()} at ${clampPct(e.pct)}%`
            : `${stepLabel(e.step, labels)} at ${clampPct(e.pct)}%`,
        });
        break;
      }
      case "log":
        lines.push({ key, tone: e.level, step: e.step ?? null, text: e.message });
        break;
    }
  });
  return lines;
}
