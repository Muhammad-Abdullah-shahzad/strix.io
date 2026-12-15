/**
 * The library and the editor's detail: the videos table joined with each run folder's files. Every read
 * is scoped to one user (videos belong to a user through projects.user_id): another user's video is a 404.
 */
import fs from "node:fs";
import path from "node:path";
import { and, desc, eq, inArray, projects, scenes as scenesTable, videos, type DB } from "@strix/db";
import {
  STYLE_INFO,
  StyleSchema,
  FormatSchema,
  type JobState,
  type Meta,
  type QAReport,
  type SceneDetail,
  type Script,
  type Style,
  type VideoDetail,
  type VideoInput,
  type VideoStatus,
  type VideoSummary,
} from "@strix/shared";
import type { EngineConfig } from "../config";
import { effectiveVisual, drawsCard, loadSceneSources, sceneCount, sceneTextFields } from "../edit";
import type { StepLogEntry } from "../job";
import { readJson } from "../util/fs";
import { versioned } from "./files";
import { isSafeId, notFound } from "./http";
import type { JobQueue, JobRecord } from "./queue";

type VideoRow = typeof videos.$inferSelect;

const readIf = <T>(file: string): T | null => {
  try {
    return fs.existsSync(file) ? readJson<T>(file) : null;
  } catch {
    return null;
  }
};

/** First words of a script, for a title when there is nothing better. */
function firstWords(text: string, n = 8): string {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  return words.length > n ? `${words.slice(0, n).join(" ")}…` : words.join(" ");
}

const VIDEO_STATUSES: readonly VideoStatus[] = [
  "queued",
  "generating",
  "ready",
  "needs-review",
  "failed",
  "cancelled",
];

/** The library status: a running job means generating; a queued first job means queued; else the row's. */
export function videoStatus(
  rowStatus: string,
  job: Pick<JobState, "status"> | null,
  hasVideo: boolean,
): VideoStatus {
  if (job?.status === "running") return "generating";
  if (job?.status === "queued" && !hasVideo) return "queued";
  if (
    (rowStatus === "generating" || rowStatus === "queued" || rowStatus === "draft") &&
    job &&
    job.status !== "queued"
  ) {
    // The job ended without the row saying so (a crash, or a queued first job cancelled): go by the job and files.
    return hasVideo ? "ready" : job.status === "cancelled" ? "cancelled" : "failed";
  }
  if (rowStatus === "draft") return "queued";
  return (VIDEO_STATUSES as readonly string[]).includes(rowStatus) ? (rowStatus as VideoStatus) : "failed";
}

export class VideoService {
  constructor(
    private readonly cfg: EngineConfig,
    private readonly db: DB,
    private readonly queue: JobQueue,
  ) {}

  dir(id: string): string {
    return path.join(this.cfg.runsDir, id);
  }

  async row(id: string): Promise<VideoRow | null> {
    if (!isSafeId(id)) return null;
    return (await this.db.select().from(videos).where(eq(videos.id, id)))[0] ?? null;
  }

  /** The user's projects (a subquery). */
  private projectsOf(userId: string) {
    return this.db.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId));
  }

  /** The video's row if it belongs to `userId`. */
  async ownedRow(id: string, userId: string): Promise<VideoRow | null> {
    if (!isSafeId(id)) return null;
    return (
      (
        await this.db
          .select()
          .from(videos)
          .where(and(eq(videos.id, id), inArray(videos.projectId, this.projectsOf(userId))))
      )[0] ?? null
    );
  }

  /** Which of `ids` belong to `userId`. */
  async ownedIds(ids: readonly string[], userId: string): Promise<Set<string>> {
    if (!ids.length) return new Set();
    const rows = await this.db
      .select({ id: videos.id })
      .from(videos)
      .where(and(inArray(videos.id, [...ids]), inArray(videos.projectId, this.projectsOf(userId))));
    return new Set(rows.map((r) => r.id));
  }

  /** The user's video row, or a 404 (also when its run folder is gone, or it is someone else's). */
  async require(id: string, userId: string): Promise<VideoRow> {
    const row = await this.ownedRow(id, userId);
    if (!row || !fs.existsSync(this.dir(id))) throw notFound(`Video "${id}"`);
    return row;
  }

  async styleOf(id: string): Promise<Style> {
    const row = await this.row(id);
    const s = StyleSchema.safeParse(row?.style);
    return s.success ? s.data : "kinetic-explainer";
  }

  /** The user's library, newest first. Rows whose run folder was deleted are left out. */
  async list(userId: string): Promise<VideoSummary[]> {
    const rows = await this.db
      .select()
      .from(videos)
      .where(inArray(videos.projectId, this.projectsOf(userId)))
      .orderBy(desc(videos.createdAt));
    const latest = await this.queue.currentRecords();
    const queued = await this.queue.queuedIds();
    const out: VideoSummary[] = [];
    for (const row of rows) {
      if (!fs.existsSync(this.dir(row.id))) continue;
      out.push(await this.summaryOf(row, latest.get(row.id) ?? null, queued));
    }
    return out;
  }

  async summary(id: string, userId: string): Promise<VideoSummary> {
    const row = await this.require(id, userId);
    return this.summaryOf(row, await this.queue.currentRecord(id));
  }

  async summaryOf(row: VideoRow, job: JobRecord | null, queued?: readonly string[]): Promise<VideoSummary> {
    const dir = this.dir(row.id);
    const input = (readIf<VideoInput>(path.join(dir, "input.json")) ?? row.inputJson) as Partial<VideoInput>;
    const meta = readIf<Meta>(path.join(dir, "meta.json"));
    const jobState = job ? await this.queue.state(job, queued) : null;
    const video = versioned(`/files/${row.id}/final.mp4`, path.join(dir, "final.mp4"));
    const scriptText = input.script ?? readIf<Script>(path.join(dir, "script.json"))?.fullText;
    const style = StyleSchema.safeParse(row.style);
    const format = FormatSchema.safeParse(row.format);
    return {
      id: row.id,
      title:
        meta?.titles?.[0] ??
        input.topic ??
        (input.productUrl ? productTitle(dir, input.productUrl) : null) ??
        (scriptText ? firstWords(scriptText) : row.id),
      topic: input.topic ?? null,
      status: videoStatus(row.status, jobState, Boolean(video)),
      style: style.success ? style.data : "kinetic-explainer",
      format: format.success ? format.data : "short",
      durationSec: row.durationSec ?? null,
      createdAt: row.createdAt,
      thumbnailUrl: versioned(`/files/${row.id}/thumbnail.png`, path.join(dir, "thumbnail.png")),
      videoUrl: video,
      job: jobState,
      caption: captionOf(meta?.description),
      hashtags: meta?.hashtags ?? [],
      publishedAt: row.publishedAt ?? null,
      youtubeVideoId: row.youtubeVideoId ?? null,
    };
  }

  async detail(id: string, userId: string): Promise<VideoDetail> {
    const row = await this.require(id, userId);
    const dir = this.dir(id);
    const summary = await this.summaryOf(row, await this.queue.currentRecord(id));
    const input = readIf<VideoInput>(path.join(dir, "input.json")) ?? (row.inputJson as VideoInput);
    const stepLog = readIf<StepLogEntry[]>(path.join(dir, "steps-log.json")) ?? [];
    return {
      summary,
      input,
      script: readIf<Script>(path.join(dir, "script.json")),
      scenes: await this.scenes(id, summary.style),
      meta: readIf<Meta>(path.join(dir, "meta.json")),
      qa: readIf<QAReport>(path.join(dir, "qa-report.json")),
      files: {
        video: summary.videoUrl,
        thumbnail: summary.thumbnailUrl,
        srt: versioned(`/files/${id}/captions.srt`, path.join(dir, "captions.srt")),
      },
      steps: stepLog.map((s) => ({
        step: s.step,
        status: s.status,
        durationMs: s.durationMs,
        tokensIn: s.tokensIn,
        tokensOut: s.tokensOut,
        costUsd: s.costUsd,
      })),
    };
  }

  /** The scene list: narration, timings, the visual and its editable text, staging, thumbnail. */
  async scenes(id: string, style: Style): Promise<SceneDetail[]> {
    const dir = this.dir(id);
    const n = sceneCount(dir);
    if (!n) return [];
    const compose = readIf<{
      props: { fps: number; scenes: Array<{ startFrame: number; durationInFrames: number }> };
    }>(path.join(dir, "compose.json"));
    const align = compose
      ? null
      : readIf<{ scenes: Array<{ startMs: number; endMs: number }> }>(path.join(dir, "align.json"));
    const counts = new Map(
      (
        await this.db
          .select({ idx: scenesTable.idx, n: scenesTable.regeneratedCount })
          .from(scenesTable)
          .where(and(eq(scenesTable.videoId, id)))
      ).map((r) => [r.idx, r.n]),
    );
    const video = path.join(dir, "final.mp4");
    const out: SceneDetail[] = [];
    for (let i = 0; i < n; i++) {
      const src = loadSceneSources(dir, style, i);
      const vis = effectiveVisual(src);
      const t = compose?.props.scenes[i];
      const startSec = t ? t.startFrame / compose!.props.fps : (align?.scenes[i]?.startMs ?? 0) / 1000;
      const endSec = t
        ? (t.startFrame + t.durationInFrames) / compose!.props.fps
        : (align?.scenes[i]?.endMs ?? 0) / 1000;
      const names = new Map(src.cast.map((m) => [m.id, m.name]));
      const story = STYLE_INFO[style].family === "story";
      out.push({
        index: i,
        id: src.plan.id,
        narration: src.plan.narration,
        startSec: Math.round(startSec * 1000) / 1000,
        endSec: Math.round(endSec * 1000) / 1000,
        visualType: story && !drawsCard(src) ? "Stage" : vis.visual.component,
        visualPrompt: vis.visualPrompt,
        onScreenText: sceneTextFields(src),
        stage: src.stage
          ? {
              set: src.stage.set,
              time: src.stage.time ?? null,
              actors: src.stage.actors.map((a) => ({
                name: names.get(a.cast) ?? a.cast,
                action: a.action,
                holding: a.holding ?? null,
              })),
            }
          : null,
        thumbUrl:
          fs.existsSync(video) && t
            ? versioned(`/files/${id}/thumbs/scene-${String(i + 1).padStart(2, "0")}.jpg`, video)
            : null,
        regeneratedCount: counts.get(i) ?? 0,
      });
    }
    return out;
  }
}

/** A product video before its titles exist: the product's name once the page is read, else the site. */
function productTitle(dir: string, url: string): string {
  const name = readIf<{ name?: string }>(path.join(dir, "product.json"))?.name;
  if (name) return name;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** The reel caption: the description's first paragraph, without links, at most 300 characters. */
function captionOf(description: string | undefined): string | null {
  const first = description
    ?.split(/\n\s*\n/)[0]
    ?.replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!first) return null;
  return first.length > 300 ? `${first.slice(0, 297).replace(/\s+\S*$/, "")}…` : first;
}
