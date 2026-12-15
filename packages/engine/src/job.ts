import fs from "node:fs";
import path from "node:path";
import { jobSteps, type DB } from "@strix/db";
import type { ProgressEvent, StepName, VideoInput } from "@strix/shared";
import type { Cache } from "./cache";
import type { EngineConfig } from "./config";
import type { AudioServiceClient } from "./providers/audio-service";
import type { Aligner } from "./providers/align";
import type { LLMProvider, LLMUsage } from "./providers/llm";
import type { StorageProvider } from "./providers/storage";
import type { TTSProvider } from "./providers/tts";
import type { VisualProvider } from "./providers/visuals";
import { hashOf } from "./util/hash";
import { readJson, writeJson } from "./util/fs";
import type { ProgressBus } from "./util/log";

export type AnyStep = StepName | "meta" | "storyboard";

/** The step names ProgressEvent knows. "storyboard" (story styles) passes through as-is until @strix/shared lists it. */
type EventStep = Extract<ProgressEvent, { type: "step" }>["step"];
const ev = (step: AnyStep): EventStep => step as EventStep;

export interface StepLogEntry {
  step: AnyStep;
  status: "succeeded" | "cached" | "failed";
  inputHash: string;
  durationMs: number;
  tokensIn: number;
  tokensOut: number;
  cacheReadTokens: number;
  costUsd: number;
  attempts: number;
  llmCalls: number;
  model?: string;
  note?: string;
}

export interface JobContext {
  cfg: EngineConfig;
  db: DB;
  llm: LLMProvider;
  /** The model the LLM steps ask for (Settings' model for server jobs, else LLM_MODEL). Part of their cache keys. */
  llmModel: string;
  tts: TTSProvider;
  aligner: Aligner;
  audio: AudioServiceClient;
  visuals: VisualProvider;
  storage: StorageProvider;
  cache: Cache;
  bus: ProgressBus;
  /** Folder name under runs/ and the video id. */
  runId: string;
  /** Database job id (a run can have several jobs: generate, regen-scene…). */
  jobId: string;
  dir: string;
  input: VideoInput;
  /** Bypass the global cache for LLM steps (new creative variant). */
  fresh: boolean;
  watermark: boolean;
  /** Stable seed for this video's creative choices. */
  seed: number;
  stepLog: StepLogEntry[];
  /** Cooperative cancel (the engine server): checked before every step, per scene in voice/align, and while rendering. */
  signal?: AbortSignal;
}

/** Thrown when a job's AbortSignal fires. */
export class JobCancelledError extends Error {
  constructor() {
    super("Cancelled");
    this.name = "JobCancelledError";
  }
}

export function throwIfCancelled(ctx: Pick<JobContext, "signal">): void {
  if (ctx.signal?.aborted) throw new JobCancelledError();
}

/** Collects LLM usage and progress for one step. */
export class StepRecorder {
  usage: LLMUsage[] = [];
  constructor(
    private readonly ctx: JobContext,
    readonly step: AnyStep,
  ) {}
  onUsage = (u: LLMUsage): void => {
    this.usage.push(u);
  };
  progress(pct: number, message?: string): void {
    this.ctx.bus.emitEvent({ type: "progress", jobId: this.ctx.runId, step: ev(this.step), pct, message });
  }
  log(message: string, level: "info" | "warn" | "error" = "info"): void {
    this.ctx.bus.emitEvent({ type: "log", jobId: this.ctx.runId, step: ev(this.step), level, message });
  }
}

const LLM_STEPS = new Set<AnyStep>(["research", "script", "scenes", "meta", "storyboard"]);

interface JobState {
  steps: Record<string, string>;
}

function statePath(ctx: JobContext): string {
  return path.join(ctx.dir, ".state.json");
}

function loadState(ctx: JobContext): JobState {
  const p = statePath(ctx);
  return fs.existsSync(p) ? readJson<JobState>(p) : { steps: {} };
}

/**
 * Run one pipeline step with caching:
 *  1. resume: the job folder already has this step's output for the same input hash;
 *  2. global cache (content-addressed by input hash), unless --fresh for LLM steps;
 *  3. compute.
 * Output is written to runs/<jobId>/<file>.json and recorded in job_steps (tokens, cost, time).
 * `cache: "none"` steps always compute (they cache per item internally, e.g. per scene).
 */
export async function runStep<T>(
  ctx: JobContext,
  step: AnyStep,
  opts: {
    inputs: unknown;
    version: string;
    compute: (rec: StepRecorder) => Promise<T>;
    cache?: "global" | "none";
    file?: string;
    summary?: (value: T) => string;
    /**
     * Global-cache steps: return false to keep a result out of the shared cache (a fallback after a failed
     * LLM call); the job folder still keeps it, so resuming this job reuses it.
     */
    cacheIf?: (value: T) => boolean;
  },
): Promise<T> {
  throwIfCancelled(ctx);
  const inputHash = hashOf(step, opts.version, opts.inputs);
  const file = path.join(ctx.dir, opts.file ?? `${step}.json`);
  const started = Date.now();
  ctx.bus.emitEvent({ type: "step", jobId: ctx.runId, step: ev(step), status: "started" });

  const cacheMode = opts.cache ?? "global";
  if (cacheMode === "global") {
    const state = loadState(ctx);
    let value: T | null = null;
    let note = "";
    if (state.steps[step] === inputHash && fs.existsSync(file)) {
      value = readJson<T>(file);
      note = "resumed";
    } else if (!(ctx.fresh && LLM_STEPS.has(step))) {
      value = ctx.cache.getJson<T>(step, inputHash);
      note = "cache";
    }
    if (value !== null) {
      writeJson(file, value);
      saveStepHash(ctx, step, inputHash);
      await record(
        ctx,
        {
          step,
          status: "cached",
          inputHash,
          durationMs: Date.now() - started,
          tokensIn: 0,
          tokensOut: 0,
          cacheReadTokens: 0,
          costUsd: 0,
          attempts: 0,
          llmCalls: 0,
          note,
        },
        file,
      );
      ctx.bus.emitEvent({
        type: "step",
        jobId: ctx.runId,
        step: ev(step),
        status: "cached",
        message: opts.summary?.(value),
      });
      return value;
    }
  }

  const rec = new StepRecorder(ctx, step);
  try {
    const value = await opts.compute(rec);
    writeJson(file, value);
    if (cacheMode === "global") {
      if (opts.cacheIf?.(value) ?? true) ctx.cache.putJson(step, inputHash, value);
      saveStepHash(ctx, step, inputHash);
    }
    const durationMs = Date.now() - started;
    await record(ctx, summarise(step, "succeeded", inputHash, durationMs, rec), file);
    ctx.bus.emitEvent({
      type: "step",
      jobId: ctx.runId,
      step: ev(step),
      status: "succeeded",
      durationMs,
      message: opts.summary?.(value),
    });
    return value;
  } catch (err) {
    const durationMs = Date.now() - started;
    await record(
      ctx,
      {
        ...summarise(step, "failed", inputHash, durationMs, rec),
        note: (err as Error).message.slice(0, 500),
      },
      null,
    );
    ctx.bus.emitEvent({
      type: "step",
      jobId: ctx.runId,
      step: ev(step),
      status: "failed",
      durationMs,
      message: (err as Error).message.split("\n")[0],
    });
    throw err;
  }
}

/**
 * keepText runs (scene edits, voice swaps, the server's scene regeneration): a step's output exactly as it
 * is in the run folder, without checking its inputs. Recorded as cached ("kept"). Null when the step never
 * wrote its file (the caller then runs the step).
 */
export async function keptStep<T>(
  ctx: JobContext,
  step: AnyStep,
  opts: { file?: string; summary?: (value: T) => string } = {},
): Promise<T | null> {
  throwIfCancelled(ctx);
  const file = path.join(ctx.dir, opts.file ?? `${step}.json`);
  if (!fs.existsSync(file)) return null;
  const started = Date.now();
  ctx.bus.emitEvent({ type: "step", jobId: ctx.runId, step: ev(step), status: "started" });
  const value = readJson<T>(file);
  await record(
    ctx,
    {
      step,
      status: "cached",
      inputHash: loadState(ctx).steps[step] ?? "kept",
      durationMs: Date.now() - started,
      tokensIn: 0,
      tokensOut: 0,
      cacheReadTokens: 0,
      costUsd: 0,
      attempts: 0,
      llmCalls: 0,
      note: "kept",
    },
    file,
  );
  ctx.bus.emitEvent({
    type: "step",
    jobId: ctx.runId,
    step: ev(step),
    status: "cached",
    message: opts.summary?.(value) ?? "kept as it is",
  });
  return value;
}

function summarise(
  step: AnyStep,
  status: StepLogEntry["status"],
  inputHash: string,
  durationMs: number,
  rec: StepRecorder,
): StepLogEntry {
  const sum = (f: (u: LLMUsage) => number) => rec.usage.reduce((s, u) => s + f(u), 0);
  return {
    step,
    status,
    inputHash,
    durationMs,
    tokensIn: sum((u) => u.inputTokens + u.cacheReadTokens + u.cacheWriteTokens),
    tokensOut: sum((u) => u.outputTokens),
    cacheReadTokens: sum((u) => u.cacheReadTokens),
    costUsd: sum((u) => u.costUsd),
    attempts: rec.usage.reduce((m, u) => Math.max(m, u.attempt), rec.usage.length ? 1 : 0),
    llmCalls: rec.usage.length,
    model: rec.usage[0]?.model,
  };
}

function saveStepHash(ctx: JobContext, step: AnyStep, hash: string): void {
  const state = loadState(ctx);
  state.steps[step] = hash;
  writeJson(statePath(ctx), state);
}

async function record(ctx: JobContext, entry: StepLogEntry, outputPath: string | null): Promise<void> {
  ctx.stepLog.push(entry);
  writeJson(path.join(ctx.dir, "steps-log.json"), ctx.stepLog);
  const row = {
    step: entry.step,
    status: entry.status,
    inputHash: entry.inputHash,
    outputPath: outputPath ? path.relative(ctx.cfg.root, outputPath) : null,
    tokensIn: entry.tokensIn,
    tokensOut: entry.tokensOut,
    costUsd: entry.costUsd,
    durationMs: entry.durationMs,
    attempt: Math.max(1, entry.attempts),
  };
  // Upsert: a job the server re-queued after a restart runs again under the same id.
  await ctx.db
    .insert(jobSteps)
    .values({ id: `${ctx.jobId}/${entry.step}/${ctx.stepLog.length}`, jobId: ctx.jobId, ...row })
    .onConflictDoUpdate({ target: jobSteps.id, set: row });
}
