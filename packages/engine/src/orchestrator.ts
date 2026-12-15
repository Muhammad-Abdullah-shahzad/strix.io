import fs from "node:fs";
import path from "node:path";
import {
  IMPLEMENTED_STYLES,
  InputValidationError,
  STYLE_INFO,
  parseVideoInput,
  usesStoryboard,
  type MetaLLM,
  type QAReport,
  type Research,
  type ScenePlan,
  type Script,
  type VideoInput,
  type HostCharacter,
} from "@strix/shared";
import { eq, jobs, jobSteps, LOCAL_PROJECT_ID, openDb, videos, type DB } from "@strix/db";
import { Cache } from "./cache";
import { getConfig, type EngineConfig } from "./config";
import { JobCancelledError, keptStep, throwIfCancelled, type JobContext, type StepLogEntry } from "./job";
import { isEdited } from "./edit";
import { WhisperAligner } from "./providers/align";
import { AudioServiceClient } from "./providers/audio-service";
import { createLLMProvider, type ProviderOverride } from "./providers/llm";
import { LocalStorageProvider } from "./providers/storage";
import { ElevenLabsTTSProvider, KokoroTTSProvider } from "./providers/tts";
import { createVisualProvider } from "./providers/visuals";
import { ProgressBus, fmtMs } from "./util/log";
import { commandExists } from "./util/proc";
import { hashOf, seedFrom } from "./util/hash";
import { ensureDir, readJson, writeJson } from "./util/fs";
import { slugify } from "./util/text";
import { researchStep } from "./steps/research";
import { scriptStep } from "./steps/script";
import { scenesStep } from "./steps/scenes";
import { metaStep } from "./steps/meta";
import { assertVoiceSupportsLanguage, voiceStep } from "./steps/voice";
import { alignStep } from "./steps/align";
import { regenerateSceneVisual, visualsStep } from "./steps/visuals";
import { composeStep } from "./steps/compose";
import { renderStep } from "./steps/render";
import { fixableScenes, qaStep } from "./steps/qa";
import { measureVoiceWpm } from "./voice-rate";
import { packageStep } from "./steps/package";
import {
  applyStageOverrides,
  loadStageOverrides,
  restageScene,
  storyboardStep,
  type StoryboardOutput,
} from "./steps/storyboard";
import { getBundle } from "./remotion";
import { researchFromBrief } from "./product/brief";
import {
  productMetaStep,
  productScenesStep,
  productScriptStep,
  productStep,
  withProductAccent,
} from "./product/steps";

export interface GenerateOptions {
  /** Raw input (validated here). Required for a new job. */
  input?: unknown;
  /** Resume or modify an existing run (folder name under runs/). */
  runId?: string;
  /** 0-based scene indexes whose visual should be regenerated. */
  regenScenes?: number[];
  /** Bypass the global cache for LLM steps (new creative variant). */
  fresh?: boolean;
  /** Burn the free-tier watermark in. */
  watermark?: boolean;
  /** Override the input's host character (e.g. "owl"), applied to new jobs and resumes. */
  host?: HostCharacter;
  /** Max QA auto-fix rounds (spec: 2). */
  maxFixes?: number;
  /** AI harness and model for this job (the web app's Settings). Default: LLM_PROVIDER / LLM_MODEL. */
  llm?: ProviderOverride;
  bus?: ProgressBus;
  /** A job row created beforehand (the engine server's queue): it is marked running instead of a new row being inserted. */
  jobId?: string;
  /**
   * Existing runs: use research, script, scenes, storyboard and meta exactly as they are in the run folder,
   * without checking their inputs (scene edits and voice swaps change what those steps would see, and
   * must not rewrite the script). Default: on when the run has been edited (edits.json), else off.
   */
  keepText?: boolean;
  /** Cooperative cancel: checked before every step, per scene in voice/align, and while rendering. */
  signal?: AbortSignal;
  /** Called once the regenScenes have their new visual or staging (before render), so a resumed job doesn't make yet another one. */
  onRegenApplied?: () => Promise<void>;
}

export interface PreparedRun {
  runId: string;
  dir: string;
  input: VideoInput;
}

/**
 * Validate an input and create its run without generating it: runs/<id>/input.json and a videos row with
 * status "queued", in `projectId` (the engine server passes the user's own project; the default is the
 * local CLI's). `generate({ runId })` makes it later (the engine server answers POST /api/videos with
 * the id at once). Throws InputValidationError, with field paths, for anything generate() would refuse.
 */
export async function prepareRun(
  opts: { input: unknown; watermark?: boolean; projectId?: string },
  db?: DB,
): Promise<PreparedRun> {
  const cfg = getConfig();
  const input = parseVideoInput(opts.input);
  const problems = inputProblems(cfg, input);
  if (problems.length) throw new InputValidationError(problems);
  const own = db ? null : await openDb(cfg.env.DATABASE_URL, cfg.root);
  const conn = db ?? own!;
  try {
    const runId = newRunId(cfg, input);
    const dir = ensureDir(path.join(cfg.runsDir, runId));
    writeJson(path.join(dir, "input.json"), input);
    await conn.insert(videos).values({
      id: runId,
      projectId: opts.projectId ?? LOCAL_PROJECT_ID,
      inputJson: input,
      status: "queued",
      format: input.format,
      style: input.style,
      watermark: Boolean(opts.watermark),
    });
    return { runId, dir, input };
  } finally {
    own?.$client.close();
  }
}

export interface GenerateResult {
  runId: string;
  dir: string;
  final: string;
  qa: QAReport;
  steps: StepLogEntry[];
  totalMs: number;
}

function withoutHost(input: VideoInput): Omit<VideoInput, "host"> {
  const { host: _host, ...rest } = input;
  return rest;
}

export async function generate(opts: GenerateOptions): Promise<GenerateResult> {
  const cfg = getConfig();
  const bus = opts.bus ?? new ProgressBus();
  const db = await openDb(cfg.env.DATABASE_URL, cfg.root);
  const started = Date.now();

  // --- Resolve the run (new or existing) -------------------------------------------------
  let input: VideoInput;
  let runId: string;
  let isNew = false;
  if (opts.runId) {
    runId = opts.runId;
    const file = path.join(cfg.runsDir, runId, "input.json");
    if (!fs.existsSync(file)) throw new Error(`No job "${runId}" in ${cfg.runsDir}`);
    input = parseVideoInput(readJson(file));
  } else {
    if (opts.input === undefined) throw new Error("Provide an input (or a job id to resume)");
    input = parseVideoInput(opts.input);
    runId = newRunId(cfg, input);
    isNew = true;
  }
  if (opts.host) {
    input = { ...input, host: { character: opts.host } };
    if (opts.runId) writeJson(path.join(cfg.runsDir, runId, "input.json"), input);
  }
  preflightInput(cfg, input);
  const dir = ensureDir(path.join(cfg.runsDir, runId));
  if (isNew) writeJson(path.join(dir, "input.json"), input);

  // A modification job that fails or is cancelled leaves a finished video as it was.
  const before = isNew
    ? undefined
    : (await db.select({ status: videos.status }).from(videos).where(eq(videos.id, runId)))[0];
  const keepStatus =
    !isNew &&
    fs.existsSync(path.join(dir, "final.mp4")) &&
    (before?.status === "ready" || before?.status === "needs-review")
      ? before.status
      : null;
  const keepText = !isNew && (opts.keepText ?? isEdited(dir));

  let jobId: string;
  if (opts.jobId) {
    jobId = opts.jobId;
    const row = (await db.select({ videoId: jobs.videoId }).from(jobs).where(eq(jobs.id, jobId)))[0];
    if (!row || row.videoId !== runId) throw new Error(`No job "${jobId}" for video "${runId}"`);
  } else {
    const jobCount = (await db.select({ id: jobs.id }).from(jobs).where(eq(jobs.videoId, runId))).length;
    jobId = `${runId}#${jobCount + 1}`;
  }
  if (isNew) {
    await db.insert(videos).values({
      id: runId,
      projectId: LOCAL_PROJECT_ID,
      inputJson: input,
      status: "generating",
      format: input.format,
      style: input.style,
      watermark: Boolean(opts.watermark),
    });
  } else {
    await db.update(videos).set({ status: "generating" }).where(eq(videos.id, runId));
  }
  if (opts.jobId) {
    // A re-queued job (the server stopped mid-run) starts its step records over, like steps-log.json.
    await db.delete(jobSteps).where(eq(jobSteps.jobId, jobId));
    await db
      .update(jobs)
      .set({ status: "running", startedAt: new Date().toISOString(), error: null, finishedAt: null })
      .where(eq(jobs.id, jobId));
  } else {
    await db.insert(jobs).values({
      id: jobId,
      videoId: runId,
      kind: opts.regenScenes?.length ? "regen-scene" : "generate",
      paramsJson: { regenScenes: opts.regenScenes ?? [], fresh: Boolean(opts.fresh) },
      status: "running",
      startedAt: new Date().toISOString(),
    });
  }

  const audio = new AudioServiceClient(cfg.env.AUDIO_SERVICE_URL, cfg.audioServiceDir);
  const ctx: JobContext = {
    cfg,
    db,
    llm: createLLMProvider(cfg, input, opts.llm),
    llmModel: opts.llm?.model || cfg.env.LLM_MODEL,
    tts: cfg.env.TTS_PROVIDER === "kokoro" ? new KokoroTTSProvider(audio) : new ElevenLabsTTSProvider(),
    aligner: new WhisperAligner(audio),
    audio,
    visuals: createVisualProvider(input.style),
    storage: new LocalStorageProvider(cfg.runsDir),
    cache: new Cache(cfg.cacheDir),
    bus,
    runId,
    jobId,
    dir,
    input,
    fresh: Boolean(opts.fresh),
    watermark: Boolean(opts.watermark),
    // The host is left out so adding one keeps the same theme, music and layout variants.
    seed: seedFrom(hashOf(withoutHost(input), opts.fresh ? runId : "")),
    stepLog: [],
    signal: opts.signal,
  };
  // Keep the seed stable across resumes/regens of the same run.
  const seedFile = path.join(dir, ".seed");
  if (fs.existsSync(seedFile)) ctx.seed = Number(fs.readFileSync(seedFile, "utf8"));
  else fs.writeFileSync(seedFile, String(ctx.seed));

  bus.emitEvent({
    type: "job",
    jobId: runId,
    status: "started",
    message:
      `${input.format} · ${input.style} · ${input.language} · LLM: ${ctx.llm.name}` +
      (opts.regenScenes?.length
        ? ` · regenerating scene ${opts.regenScenes.map((i) => i + 1).join(", ")}`
        : "") +
      (keepText ? " · keeping the script and scenes as they are" : ""),
  });

  try {
    if (!(await commandExists("ffmpeg")))
      throw new Error("FFmpeg is not installed or not on PATH (see README).");
    // Start the audio sidecar while the LLM steps run.
    const audioReady = audio.ensureRunning((m) =>
      bus.emitEvent({ type: "log", jobId: runId, level: "info", message: m }),
    );
    audioReady.catch(() => undefined);
    // Bundle the video templates meanwhile too (only does work after a template change).
    getBundle(cfg.root, ctx.cache).catch(() => undefined);

    // Learn how fast this voice talks (cached per voice) so the script is sized for it.
    const voiceWpmPromise =
      input.scriptMode === "user-script" || keepText
        ? Promise.resolve(null)
        : audioReady.then(
            () => measureVoiceWpm(ctx),
            () => null,
          );
    // Product videos (scriptMode "ai-product"): the product page replaces research, and script, scenes and
    // meta are written from its brief (src/product). The page's brand colour is the accent unless one is set.
    const brief = input.scriptMode === "ai-product" ? await productStep(ctx) : null;
    if (brief) ctx.input = withProductAccent(ctx.input, brief);
    // keepText: the text steps' files as they are (each step still runs if its file is missing).
    const research = brief
      ? researchFromBrief(brief)
      : (keepText && (await keptStep<Research>(ctx, "research"))) || (await researchStep(ctx));
    const script =
      (keepText && (await keptStep<Script>(ctx, "script"))) ||
      (brief
        ? await productScriptStep(ctx, brief, research, await voiceWpmPromise)
        : await scriptStep(ctx, research, await voiceWpmPromise));
    const plan =
      (keepText && (await keptStep<ScenePlan>(ctx, "scenes"))) ||
      (brief
        ? await productScenesStep(ctx, script, brief, research)
        : await scenesStep(ctx, script, research));
    const writeMeta = () => (brief ? productMetaStep(ctx, script, brief, research) : metaStep(ctx, script));
    const metaPromise: Promise<MetaLLM> = keepText
      ? keptStep<MetaLLM>(ctx, "meta", { file: "meta-llm.json" }).then((m) => m ?? writeMeta())
      : writeMeta();
    metaPromise.catch(() => undefined);
    // Story styles: the storyboard needs only the scene plan, so it runs while the voice is made.
    const story = usesStoryboard(input.style);
    const storyboardPromise: Promise<StoryboardOutput | null> = !story
      ? Promise.resolve(null)
      : keepText
        ? keptStep<StoryboardOutput>(ctx, "storyboard").then(
            (s) => s ?? storyboardStep(ctx, plan, script, brief),
          )
        : storyboardStep(ctx, plan, script, brief);
    storyboardPromise.catch(() => undefined);

    await audioReady;
    const voice = await voiceStep(ctx, plan);
    const align = await alignStep(ctx, plan, voice);
    const storyboard = await storyboardPromise;
    /** The storyboard with re-staged scenes (--regen-scene, QA fixes) swapped in. */
    const staged = () => (storyboard ? applyStageOverrides(storyboard, loadStageOverrides(ctx)) : null);
    // Story styles re-stage a scene; kinetic gets a new visual.
    const redo = async (i: number, reason: string) =>
      storyboard
        ? restageScene(ctx, plan, staged()!, i, reason)
        : regenerateSceneVisual(ctx, plan, research, i, reason);

    for (const i of opts.regenScenes ?? []) {
      throwIfCancelled(ctx);
      await redo(i, "requested");
    }
    if (opts.regenScenes?.length) await opts.onRegenApplied?.();

    const maxFixes = opts.maxFixes ?? 2;
    const fixes: QAReport["fixes"] = [];
    let attempt = 1;
    let visuals = await visualsStep(ctx, plan);
    let compose = await composeStep(ctx, voice, align, visuals, staged());
    let render = await renderStep(ctx, compose);
    let qa = await qaStep(ctx, script, compose, render, attempt, fixes, staged());
    while (!qa.passed && attempt <= maxFixes) {
      const scenes = fixableScenes(qa);
      if (!scenes.length) break;
      fixes.push({
        attempt,
        scenes,
        reason: qa.checks
          .filter((c) => !c.passed)
          .map((c) => c.id)
          .join(", "),
      });
      for (const i of scenes) await redo(i, "QA auto-fix");
      attempt++;
      visuals = await visualsStep(ctx, plan);
      compose = await composeStep(ctx, voice, align, visuals, staged());
      render = await renderStep(ctx, compose);
      qa = await qaStep(ctx, script, compose, render, attempt, fixes, staged());
    }
    if (research.sensitive.isSensitive && !input.sources.length && !input.sourceUrl) {
      qa = { ...qa, needsReview: true };
      writeJson(path.join(dir, "qa-report.json"), qa);
    }

    const meta = await metaPromise;
    await packageStep(ctx, { research, script, meta, compose, render, qa });

    const totalMs = Date.now() - started;
    await db
      .update(jobs)
      .set({ status: "succeeded", progress: 1, finishedAt: new Date().toISOString() })
      .where(eq(jobs.id, jobId));
    writeJson(path.join(dir, "steps-log.json"), ctx.stepLog);
    bus.emitEvent({
      type: "job",
      jobId: runId,
      status: "succeeded",
      message: `${fmtMs(totalMs)} · ${path.relative(cfg.root, path.join(dir, "final.mp4"))}`,
    });
    return { runId, dir, final: path.join(dir, "final.mp4"), qa, steps: ctx.stepLog, totalMs };
  } catch (err) {
    const cancelled = Boolean(opts.signal?.aborted);
    const message = cancelled ? "Cancelled" : (err as Error).message;
    await db
      .update(jobs)
      .set({
        status: cancelled ? "cancelled" : "failed",
        error: message,
        finishedAt: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId));
    await db
      .update(videos)
      .set({ status: keepStatus ?? (cancelled ? "cancelled" : "failed") })
      .where(eq(videos.id, runId));
    if (cancelled) throw err instanceof JobCancelledError ? err : new JobCancelledError();
    bus.emitEvent({ type: "job", jobId: runId, status: "failed", message: message.split("\n")[0] });
    throw err;
  } finally {
    audio.stop();
    db.$client.close();
  }
}

function newRunId(cfg: EngineConfig, input: VideoInput): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const site = input.productUrl ? new URL(input.productUrl).hostname.replace(/^www\./, "") : undefined;
  const base = `${stamp}-${slugify(input.topic ?? input.script?.slice(0, 40) ?? site ?? "video", 32)}`;
  // Two videos on the same topic in the same second get -2, -3…
  let id = base;
  for (let n = 2; fs.existsSync(path.join(cfg.runsDir, id)); n++) id = `${base}-${n}`;
  return id;
}

function styleProblem(input: VideoInput): string | null {
  if (IMPLEMENTED_STYLES.includes(input.style)) return null;
  const ready = IMPLEMENTED_STYLES.map((s) => `${s} (${STYLE_INFO[s].label})`).join(", ");
  return `Style "${input.style}" (${STYLE_INFO[input.style].label}) is not built yet. Styles you can render now: ${ready}.`;
}

/** Fail fast (before spending LLM calls) on things this phase can't do. */
function preflightInput(cfg: EngineConfig, input: VideoInput): void {
  const style = styleProblem(input);
  if (style) throw new Error(style);
  assertVoiceSupportsLanguage(cfg.env.TTS_PROVIDER, input.language);
}

/** preflightInput's checks as "field: message" lines (InputValidationError format). */
export function inputProblems(cfg: EngineConfig, input: VideoInput): string[] {
  const out: string[] = [];
  const style = styleProblem(input);
  if (style) out.push(`style: ${style}`);
  try {
    assertVoiceSupportsLanguage(cfg.env.TTS_PROVIDER, input.language);
  } catch (e) {
    out.push(`language: ${(e as Error).message}`);
  }
  return out;
}

export async function listRuns(
  limit = 20,
): Promise<Array<{ id: string; status: string; createdAt: string; durationSec: number | null }>> {
  const cfg = getConfig();
  const db: DB = await openDb(cfg.env.DATABASE_URL, cfg.root);
  try {
    const rows = await db.select().from(videos);
    return rows
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((r) => ({ id: r.id, status: r.status, createdAt: r.createdAt, durationSec: r.durationSec }));
  } finally {
    db.$client.close();
  }
}
