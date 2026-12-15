/**
 * Making a new video for a user: the one path behind POST /api/videos, duplicates and the content
 * calendar (docs/decisions/phase-5.md §3 and §9), so the plan rules can't drift apart.
 *
 * Order: the input is checked first (a bad input is a 400 before any plan rule), then, under the user's
 * lock, the plan rules in the order the upgrade popup names them (video count, style, watermark), the
 * run is prepared, its job queued and `video_generated` recorded.
 */
import { ensureUserProject, recordEvent, usageSummary, type DB } from "@strix/db";
import {
  InputValidationError,
  PLANS,
  parseVideoInput,
  planAllowsStyle,
  type Format,
  type JobKind,
  type JobState,
  type Style,
} from "@strix/shared";
import type { EngineConfig } from "../config";
import { inputProblems, prepareRun } from "../orchestrator";
import { inputError, paywallError } from "./http";
import type { JobParams, JobQueue } from "./queue";
import type { SettingsStore } from "./settings";

/**
 * One plan check and creation at a time per user, so two quick requests (or a request and the calendar's
 * planner) can't both take the last video. One per process: the routes and the planner share it.
 */
const userLocks = new Map<string, Promise<unknown>>();

export async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const run = (userLocks.get(userId) ?? Promise.resolve()).then(fn, fn);
  const tail = run.catch(() => undefined);
  userLocks.set(userId, tail);
  try {
    return await run;
  } finally {
    if (userLocks.get(userId) === tail) userLocks.delete(userId);
  }
}

export interface CreateVideoDeps {
  cfg: EngineConfig;
  db: DB;
  queue: JobQueue;
  settings: SettingsStore;
}

export interface CreateVideoOptions {
  /** A watermark the request named explicitly (true / false); null: the plan decides. */
  watermark?: boolean | null;
  /** "duplicate" queues a duplicate job (with `params.from`). Default "generate". */
  kind?: Extract<JobKind, "generate" | "duplicate">;
  /** Extra job params (duplicate: `fresh`, `from`). The Settings harness and model are added. */
  params?: JobParams;
  /** Extra props for the video_generated event (duplicateOf, calendarEntryId…). */
  event?: Record<string, unknown>;
  /** Field-path prefix for input problems ("patch" for a duplicate). */
  issuePrefix?: string;
  /** Called with the new video's id as soon as its row exists, before its job is queued (the calendar links it here). */
  onCreated?: (videoId: string) => Promise<void>;
}

export interface CreatedVideo {
  id: string;
  job: JobState;
  style: Style;
  format: Format;
  watermark: boolean;
}

/** The AI harness and model the Settings name now (each job records them). */
export function llmParamsOf(settings: SettingsStore): Pick<JobParams, "harness" | "model"> {
  const s = settings.get();
  return { harness: s.harness, ...(s.model ? { model: s.model } : {}) };
}

/** The input's style, after the same checks prepareRun makes. Throws a 400 HttpError for a bad input. */
export function styleOfInput(cfg: EngineConfig, input: unknown, prefix = ""): Style {
  try {
    const parsed = parseVideoInput(input);
    const problems = inputProblems(cfg, parsed);
    if (problems.length) throw new InputValidationError(problems);
    return parsed.style;
  } catch (e) {
    if (e instanceof InputValidationError) throw inputError(e, prefix);
    throw e;
  }
}

/**
 * The plan rules for a new video or a duplicate (docs/decisions/phase-5.md §3), in the order the upgrade
 * popup names them: the video count, the style, then the watermark. Returns whether to burn the
 * watermark in: always on Free (asking for none is a 402), off on Premium unless asked for.
 */
export async function checkNewVideo(
  db: DB,
  userId: string,
  style: Style,
  askedWatermark: boolean | null,
): Promise<boolean> {
  const usage = await usageSummary(db, userId);
  const limits = PLANS[usage.plan].limits;
  if (limits.videos !== null && usage.videosUsed >= limits.videos)
    throw paywallError("video-limit", usage.plan, { resetsAt: usage.periodEnd });
  if (!planAllowsStyle(usage.plan, style)) throw paywallError("locked-style", usage.plan, { style });
  if (limits.watermark && askedWatermark === false) throw paywallError("watermark", usage.plan);
  return limits.watermark || askedWatermark === true;
}

/**
 * Make a new video for `userId` from a raw VideoInput. The Settings voice is used when the input names
 * none. Throws HttpError 400 (bad input) or PaywallHttpError 402 (video-limit, locked-style, watermark).
 */
export async function createVideoForUser(
  deps: CreateVideoDeps,
  userId: string,
  input: unknown,
  opts: CreateVideoOptions = {},
): Promise<CreatedVideo> {
  const { cfg, db, queue, settings } = deps;
  const prefix = opts.issuePrefix ?? "";
  let raw = input;
  // The Settings voice when the input names none.
  if (raw && typeof raw === "object" && !Array.isArray(raw) && !("voice" in raw))
    raw = { ...raw, voice: settings.get().defaultVoice };
  const style = styleOfInput(cfg, raw, prefix);
  return withUserLock(userId, async () => {
    const watermark = await checkNewVideo(db, userId, style, opts.watermark ?? null);
    const projectId = await ensureUserProject(db, userId);
    let runId: string;
    let format: Format;
    try {
      const run = await prepareRun({ input: raw, watermark, projectId }, db);
      [runId, format] = [run.runId, run.input.format];
    } catch (e) {
      if (e instanceof InputValidationError) throw inputError(e, prefix);
      throw e;
    }
    await opts.onCreated?.(runId);
    const job = await queue.enqueue(runId, opts.kind ?? "generate", {
      ...(opts.params ?? {}),
      ...llmParamsOf(settings),
    });
    await recordEvent(db, userId, "video_generated", {
      videoId: runId,
      style,
      format,
      watermark,
      ...(opts.event ?? {}),
    });
    return { id: runId, job, style, format, watermark };
  });
}
