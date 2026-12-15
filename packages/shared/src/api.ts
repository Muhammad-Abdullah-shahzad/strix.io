/**
 * The web app ↔ engine server contract (docs/decisions/phase-3.md §2).
 * The server validates requests with these schemas; the web client is typed from them.
 * Everything here is JSON-safe: no Dates, no class instances.
 */
import { z } from "zod";
import {
  StyleSchema,
  StoryLookSchema,
  VoiceConfigSchema,
  BrandKitSchema,
  CaptionLookSchema,
  FormatSchema,
  type VideoInput,
} from "./input";
import type { Meta, QAReport, Script } from "./pipeline";
import { STEPS, type ProgressEvent, type StepName } from "./events";

/** Default local ports (overridable with STRIX_SERVER_PORT / the web app's dev script). */
export const API_PORT = 8787;
export const WEB_PORT = 3200;

/* ---------- Errors ---------- */

/** Every non-2xx response has this body. `issues` lists field errors for 400s. */
export const ApiErrorSchema = z.object({
  error: z.string(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

/* ---------- Harnesses, settings, status ---------- */

export const HarnessIdSchema = z.enum(["claude-code", "codex", "gemini", "anthropic-api", "fixture"]);
export type HarnessId = z.infer<typeof HarnessIdSchema>;

export const HarnessStatusSchema = z.object({
  id: HarnessIdSchema,
  label: z.string(),
  /** Short line for the Settings card, e.g. "Uses your Claude Max or Pro plan". */
  blurb: z.string(),
  installed: z.boolean(),
  version: z.string().nullable(),
  /** null = not checked yet (checking costs a tiny prompt). */
  loggedIn: z.boolean().nullable(),
  /** Exact command(s) to install or log in, shown when not ready. */
  setupHint: z.string().nullable(),
  /** False for harnesses planned but not usable yet (anthropic-api until Phase 6). */
  available: z.boolean(),
});
export type HarnessStatus = z.infer<typeof HarnessStatusSchema>;

export const AppSettingsSchema = z.object({
  harness: HarnessIdSchema,
  /** Optional model override passed to the harness (empty = its default). */
  model: z.string().default(""),
  defaultStyle: StyleSchema,
  defaultVoice: VoiceConfigSchema,
  defaultLanguage: z.string().default("en"),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;
export const AppSettingsUpdateSchema = AppSettingsSchema.partial();
export type AppSettingsUpdate = z.infer<typeof AppSettingsUpdateSchema>;

export const SystemStatusSchema = z.object({
  version: z.string(),
  ffmpeg: z.object({ ok: z.boolean(), version: z.string().nullable() }),
  audio: z.object({ ok: z.boolean(), url: z.string(), detail: z.string().nullable() }),
  harness: HarnessStatusSchema,
  queue: z.object({ running: z.string().nullable(), queued: z.number().int() }),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;

/* ---------- Styles and voices ---------- */

export const StyleCardSchema = z.object({
  id: StyleSchema,
  label: z.string(),
  /** One line on what it looks like. */
  description: z.string(),
  family: z.enum(["kinetic", "story", "shots"]),
  look: StoryLookSchema.nullable(),
  built: z.boolean(),
  defaultCaptions: CaptionLookSchema,
  bestFor: z.enum(["short", "long", "both"]),
  /** URL of a short looping MP4, or null if none yet. */
  previewUrl: z.string().nullable(),
  /** URL of a still frame (JPEG, 360 px wide) from the preview clip, or null if none yet. */
  stillUrl: z.string().nullable(),
});
export type StyleCard = z.infer<typeof StyleCardSchema>;

export const VoiceSchema = z.object({
  id: z.string(),
  /** e.g. "en-us", "en-gb", "es". */
  lang: z.string(),
  gender: z.enum(["female", "male"]).or(z.string()),
  label: z.string(),
});
export type Voice = z.infer<typeof VoiceSchema>;

/* ---------- Videos and jobs ---------- */

export const VideoStatusSchema = z.enum([
  "queued",
  "generating",
  "ready",
  "needs-review",
  "failed",
  "cancelled",
]);
export type VideoStatus = z.infer<typeof VideoStatusSchema>;

export const JobKindSchema = z.enum(["generate", "regen-scene", "edit-scene", "swap-voice", "duplicate"]);
export type JobKind = z.infer<typeof JobKindSchema>;

export const StepStateSchema = z.object({
  step: z.enum([...STEPS, "meta"]),
  status: z.enum(["waiting", "running", "cached", "done", "failed", "skipped"]),
  /** 0–100 while running. */
  pct: z.number().nullable(),
  durationMs: z.number().nullable(),
  /** The step's one-line summary (e.g. "164 words · template town-rule"). */
  message: z.string().nullable(),
});
export type StepState = z.infer<typeof StepStateSchema>;

export const JobStateSchema = z.object({
  id: z.string(),
  kind: JobKindSchema,
  /** regen-scene / edit-scene: the 0-based scene the job changes; null for other kinds. */
  sceneIndex: z.number().int().nullable(),
  status: z.enum(["queued", "running", "succeeded", "failed", "cancelled"]),
  /** 1-based place in the queue while queued; null otherwise. */
  queuePosition: z.number().int().nullable(),
  currentStep: z.string().nullable(),
  /** Overall 0–100. */
  progress: z.number(),
  steps: z.array(StepStateSchema),
  error: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});
export type JobState = z.infer<typeof JobStateSchema>;

export const VideoSummarySchema = z.object({
  id: z.string(),
  /** The first generated title, else the topic, else the first words of the script. */
  title: z.string(),
  topic: z.string().nullable(),
  status: VideoStatusSchema,
  style: StyleSchema,
  format: FormatSchema,
  durationSec: z.number().nullable(),
  createdAt: z.string(),
  thumbnailUrl: z.string().nullable(),
  videoUrl: z.string().nullable(),
  /** The latest job (running/queued/finished), for live badges. */
  job: JobStateSchema.nullable(),
  /** The first paragraph of the written description (the reel caption), once the metadata is written. */
  caption: z.string().nullable().optional(),
  /** The video's hashtags ("#audio"), once the metadata is written. */
  hashtags: z.array(z.string()).optional(),
  /** When it went live on YouTube, and its YouTube id. */
  publishedAt: z.string().nullable().optional(),
  youtubeVideoId: z.string().nullable().optional(),
});
export type VideoSummary = z.infer<typeof VideoSummarySchema>;

export const SceneDetailSchema = z.object({
  index: z.number().int(),
  id: z.string(),
  narration: z.string(),
  startSec: z.number(),
  endSec: z.number(),
  /** Component name (e.g. "BigNumber") or "Stage" for story scenes without a card. */
  visualType: z.string(),
  visualPrompt: z.string(),
  /** The scene's editable on-screen text fields, by key (e.g. { title: "THE DOUBLE SALE", bubble: "Tell no one..." }). */
  onScreenText: z.record(z.string(), z.string()),
  /** Story styles: set, time of day and who is on stage (for the scene list). */
  stage: z
    .object({
      set: z.string(),
      time: z.string().nullable(),
      actors: z.array(z.object({ name: z.string(), action: z.string(), holding: z.string().nullable() })),
    })
    .nullable(),
  /** Small JPEG of the scene's middle frame, once rendered. */
  thumbUrl: z.string().nullable(),
  regeneratedCount: z.number().int(),
});
export type SceneDetail = z.infer<typeof SceneDetailSchema>;

export interface VideoDetail {
  summary: VideoSummary;
  input: VideoInput;
  script: Script | null;
  scenes: SceneDetail[];
  meta: Meta | null;
  qa: QAReport | null;
  files: { video: string | null; thumbnail: string | null; srt: string | null };
  /** Per-step time, tokens and cost of the last generate run. */
  steps: Array<{
    step: string;
    status: string;
    durationMs: number;
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
  }>;
}

/* ---------- Requests ---------- */

/** `input` is a raw VideoInput (validated by the server with parseVideoInput). */
export const CreateVideoRequestSchema = z.object({
  input: z.unknown(),
  watermark: z.boolean().default(false),
});
export type CreateVideoRequest = z.input<typeof CreateVideoRequestSchema>;
export const CreateVideoResponseSchema = z.object({ id: z.string(), job: JobStateSchema });
export type CreateVideoResponse = z.infer<typeof CreateVideoResponseSchema>;

export const DuplicateRequestSchema = z.object({
  /** New creative variant: research, script and scenes are written again. */
  fresh: z.boolean().default(true),
  /** Fields to change in the copy (e.g. a different style or voice). */
  patch: z.record(z.string(), z.unknown()).default({}),
});
export type DuplicateRequest = z.input<typeof DuplicateRequestSchema>;

export const EditSceneRequestSchema = z
  .object({
    narration: z.string().trim().min(1).max(1200).optional(),
    onScreenText: z.record(z.string(), z.string().max(120)).optional(),
  })
  .refine((v) => v.narration !== undefined || v.onScreenText !== undefined, {
    message: "Change the narration or the on-screen text",
  });
export type EditSceneRequest = z.input<typeof EditSceneRequestSchema>;

/** `POST /api/videos/:id/retry`: resume a failed or cancelled job from its first unfinished step (like `pnpm gen --job`). */

export const SwapVoiceRequestSchema = z.object({ voice: VoiceConfigSchema });
export type SwapVoiceRequest = z.input<typeof SwapVoiceRequestSchema>;

/** Every mutating video endpoint answers with the job it queued. */
export const JobResponseSchema = z.object({ job: JobStateSchema });
export type JobResponse = z.infer<typeof JobResponseSchema>;

/* ---------- Channel profiles ---------- */

export const ChannelProfileInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  niche: z.string().trim().max(120).nullable().default(null),
  audience: z.string().trim().max(120).nullable().default(null),
  tone: z.string().trim().max(120).nullable().default(null),
  language: z.string().trim().default("en"),
  voice: VoiceConfigSchema.nullable().default(null),
  brandKit: BrandKitSchema.nullable().default(null),
  defaultStyle: StyleSchema.default("kinetic-explainer"),
  bannedTopics: z.array(z.string().trim().min(1)).max(50).default([]),
});
export type ChannelProfileInput = z.input<typeof ChannelProfileInputSchema>;
export type ChannelProfile = z.output<typeof ChannelProfileInputSchema> & {
  id: string;
  createdAt: string;
  videoCount: number;
};

/* ---------- Server-sent events ---------- */

/**
 * `GET /api/videos/:id/events` sends `snapshot` first (the job as it stands), then `progress` events
 * (the engine's own ProgressEvent) and `job` updates, and ends with `done`. A ProgressEvent's `jobId` is
 * the video id (the run folder name), not JobState.id. When the followed job finishes and another job of
 * the same video is queued behind it, the stream follows that one (a `job` event) before `done`.
 * `GET /api/events` sends `video` events whenever any video's status or job changes.
 */
export type VideoStreamEvent =
  | { type: "snapshot"; job: JobState | null; summary: VideoSummary }
  | { type: "progress"; event: ProgressEvent }
  | { type: "job"; job: JobState }
  | { type: "done"; summary: VideoSummary };

export type GlobalStreamEvent = { type: "video"; summary: VideoSummary } | { type: "ping" };

/** Steps shown on the progress timeline, in order (meta runs alongside and is folded into "package"). */
export const TIMELINE_STEPS: readonly StepName[] = STEPS;

/** Plain-language step names for the UI. */
export const STEP_LABELS: Record<StepName | "meta", string> = {
  research: "Research",
  script: "Script",
  scenes: "Scene plan",
  storyboard: "Storyboard",
  voice: "Voice",
  align: "Word timing",
  visuals: "Visuals",
  compose: "Compose",
  render: "Render",
  qa: "Quality check",
  package: "Package",
  meta: "Titles and tags",
};

/**
 * Share of the overall progress bar per step (sums to 100; meta runs alongside and counts for nothing).
 * The engine server computes JobState.progress with overallProgress; the UI can use it between `job` events.
 */
export const STEP_WEIGHTS: Record<StepName | "meta", number> = {
  research: 6,
  script: 6,
  scenes: 6,
  storyboard: 6,
  voice: 10,
  align: 8,
  visuals: 2,
  compose: 4,
  render: 38,
  qa: 10,
  package: 4,
  meta: 0,
};

/** Overall 0–100 from step states: finished, cached and skipped steps count in full, a running one by its pct. */
export function overallProgress(steps: readonly StepState[]): number {
  let total = 0;
  for (const s of steps) {
    const w = STEP_WEIGHTS[s.step];
    if (s.status === "done" || s.status === "cached" || s.status === "skipped") total += w;
    else if (s.status === "running") total += (w * (s.pct ?? 0)) / 100;
  }
  return Math.min(100, Math.round(total));
}
