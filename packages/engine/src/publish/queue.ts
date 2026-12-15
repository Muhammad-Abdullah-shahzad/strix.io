/**
 * The publish queue (docs/decisions/phase-5.md §7): uploads to YouTube one at a time, apart from the render
 * queue. Each publish is a `publishes` row (queued → uploading → processing → scheduled | published, or
 * failed | cancelled) holding the encrypted session URI and the bytes YouTube confirmed, so start() after a
 * restart resumes uploads where they stopped. Waiting for YouTube's processing (and then setting the
 * thumbnail) runs beside the queue, so the next upload doesn't wait for it.
 *
 * Emits "publish" (Publish) on every change, for the SSE stream.
 */
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import {
  and,
  asc,
  eq,
  inArray,
  notInArray,
  publishes,
  recordEvent,
  videos,
  youtubeConnections,
  type DB,
} from "@strix/db";
import type { Publish, PublishErrorCode, PublishStatus, YouTubePrivacy } from "@strix/shared";
import type { TokenCipher } from "./crypto";
import { YouTubeError, sleep, youtubeUrls, type UploadMetadata, type YouTubeProvider } from "./provider";

export type PublishRow = typeof publishes.$inferSelect;

/** What publishes.request_json holds: the PublishRequest fields that go to YouTube, and the video's shape. */
export interface StoredRequest {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  madeForKids: boolean;
  syntheticMedia: boolean;
  thumbnail: boolean;
  language: string;
  /** A vertical video up to 3 minutes: a Shorts link. */
  short: boolean;
}

export const ACTIVE_PUBLISH: PublishStatus[] = ["queued", "uploading", "processing"];
const FINAL: PublishStatus[] = ["scheduled", "published", "failed", "cancelled"];
export const isFinalPublish = (s: string) => (FINAL as string[]).includes(s);

const now = () => new Date().toISOString();
const sessionContext = (id: string) => `yt-session:${id}`;
export const refreshContext = (userId: string, channelId: string) => `yt-refresh:${userId}:${channelId}`;

class Stopped extends Error {
  constructor(readonly why: "cancel" | "shutdown") {
    super(why);
    this.name = "AbortError";
  }
}

export interface PublishQueueDeps {
  db: DB;
  /** null: YouTube posting is off (nothing runs; rows wait). */
  provider: YouTubeProvider | null;
  cipher: TokenCipher;
  runsDir: string;
}

export class PublishQueue extends EventEmitter {
  private running = false;
  private stopped = false;
  private current: { id: string; abort: AbortController } | null = null;
  private loop: Promise<void> | null = null;
  private readonly finishing = new Map<string, AbortController>();
  private readonly tasks = new Set<Promise<void>>();
  private readonly tokens = new Map<string, { token: string; until: number }>();

  constructor(private readonly deps: PublishQueueDeps) {
    super();
    this.setMaxListeners(0);
  }

  get provider(): YouTubeProvider | null {
    return this.deps.provider;
  }

  /* ---------- Rows ---------- */

  async row(id: string): Promise<PublishRow | null> {
    return (await this.deps.db.select().from(publishes).where(eq(publishes.id, id)))[0] ?? null;
  }

  toPublish(row: PublishRow): Publish {
    const req = row.requestJson as unknown as StoredRequest;
    const fake = row.provider === "fake";
    const links = row.youtubeVideoId && !fake ? youtubeUrls(row.youtubeVideoId, Boolean(req.short)) : null;
    return {
      id: row.id,
      videoId: row.videoId,
      connectionId: row.connectionId,
      channelTitle: row.channelTitle,
      status: row.status as PublishStatus,
      privacy: row.privacy as YouTubePrivacy,
      publishAt: row.publishAt,
      title: req.title,
      bytesSent: row.bytesSent,
      bytesTotal: row.bytesTotal,
      youtubeVideoId: row.youtubeVideoId,
      url: links?.url ?? null,
      studioUrl: links?.studioUrl ?? null,
      error: row.error,
      errorCode: (row.errorCode as PublishErrorCode | null) ?? null,
      thumbnailError: row.thumbnailError,
      fake,
      createdAt: row.createdAt,
      finishedAt: row.finishedAt,
    };
  }

  private async emitRow(id: string): Promise<void> {
    const row = await this.row(id);
    if (row) this.emit("publish", this.toPublish(row));
  }

  /** Update a row unless it was cancelled meanwhile; tells listeners. */
  private async update(
    id: string,
    set: Partial<typeof publishes.$inferInsert>,
    opts: { emit?: boolean } = {},
  ): Promise<void> {
    await this.deps.db
      .update(publishes)
      .set({ ...set, updatedAt: now() })
      .where(and(eq(publishes.id, id), notInArray(publishes.status, ["cancelled"])));
    if (opts.emit !== false) await this.emitRow(id);
  }

  /* ---------- Lifecycle ---------- */

  /** Resume what the last server left: queued and uploading rows go through the queue, processing ones are watched again. */
  async start(): Promise<number> {
    if (!this.deps.provider) return 0;
    const rows = await this.deps.db
      .select()
      .from(publishes)
      .where(and(inArray(publishes.status, ACTIVE_PUBLISH), eq(publishes.provider, this.deps.provider.id)));
    for (const r of rows) if (r.status === "processing") this.watch(r.id);
    this.kick();
    return rows.length;
  }

  /** A new row was written: run it when its turn comes. */
  enqueue(): void {
    this.kick();
  }

  /** Stop a queued or uploading publish. Returns false when it's past that. */
  async cancel(id: string): Promise<boolean> {
    const done = await this.deps.db
      .update(publishes)
      .set({
        status: "cancelled",
        sessionUriEnc: null,
        finishedAt: now(),
        updatedAt: now(),
        error: null,
        errorCode: null,
      })
      .where(and(eq(publishes.id, id), inArray(publishes.status, ["queued", "uploading"])))
      .returning({ id: publishes.id });
    if (!done.length) return false;
    if (this.current?.id === id) this.current.abort.abort(new Stopped("cancel"));
    await this.emitRow(id);
    return true;
  }

  /** Cancel what's waiting or uploading on a connection that is going away. */
  async cancelForConnection(connectionId: string): Promise<void> {
    const rows = await this.deps.db
      .select({ id: publishes.id })
      .from(publishes)
      .where(
        and(eq(publishes.connectionId, connectionId), inArray(publishes.status, ["queued", "uploading"])),
      );
    for (const r of rows) await this.cancel(r.id);
    this.tokens.delete(connectionId);
  }

  /** Stop at once; an upload in flight stays "uploading" and resumes on the next start. */
  async shutdown(timeoutMs = 5000): Promise<void> {
    this.stopped = true;
    this.current?.abort.abort(new Stopped("shutdown"));
    for (const c of this.finishing.values()) c.abort(new Stopped("shutdown"));
    const all = Promise.allSettled([this.loop, ...this.tasks].filter(Boolean));
    await Promise.race([all, sleep(timeoutMs)]);
  }

  private kick(): void {
    if (this.running || this.stopped || !this.deps.provider) return;
    this.running = true;
    this.loop = this.drain()
      .catch((e: Error) => console.error(`Publish queue: ${e.message}`))
      .finally(() => {
        this.running = false;
        this.loop = null;
      });
  }

  private async drain(): Promise<void> {
    const provider = this.deps.provider!;
    while (!this.stopped) {
      const next = (
        await this.deps.db
          .select()
          .from(publishes)
          .where(and(inArray(publishes.status, ["queued", "uploading"]), eq(publishes.provider, provider.id)))
          .orderBy(asc(publishes.createdAt))
          .limit(1)
      )[0];
      if (!next) return;
      await this.upload(next);
    }
  }

  /* ---------- Tokens ---------- */

  /** An access token for the connection (cached in memory only). A grant that stopped working marks the connection expired. */
  private async accessToken(connectionId: string | null, force = false): Promise<string> {
    const provider = this.deps.provider!;
    if (!connectionId)
      throw new YouTubeError("reconnect", "The YouTube channel was disconnected. Reconnect YouTube.");
    const cached = this.tokens.get(connectionId);
    if (!force && cached && cached.until > Date.now() + 60_000) return cached.token;
    const conn = (
      await this.deps.db.select().from(youtubeConnections).where(eq(youtubeConnections.id, connectionId))
    )[0];
    if (!conn)
      throw new YouTubeError("reconnect", "The YouTube channel was disconnected. Reconnect YouTube.");
    if (conn.status !== "active")
      throw new YouTubeError("reconnect", "The YouTube connection expired. Reconnect YouTube.");
    let refresh: string;
    try {
      refresh = this.deps.cipher.decrypt(conn.refreshTokenEnc, refreshContext(conn.userId, conn.channelId));
    } catch {
      await this.expire(connectionId);
      throw new YouTubeError(
        "reconnect",
        "The YouTube connection can't be read any more (the token key changed). Reconnect YouTube.",
      );
    }
    try {
      const t = await provider.refresh(refresh);
      this.tokens.set(connectionId, { token: t.accessToken, until: Date.now() + t.expiresIn * 1000 });
      await this.deps.db
        .update(youtubeConnections)
        .set({ lastUsedAt: now() })
        .where(eq(youtubeConnections.id, connectionId));
      return t.accessToken;
    } catch (e) {
      if (e instanceof YouTubeError && e.code === "reconnect") await this.expire(connectionId);
      throw e;
    }
  }

  private async expire(connectionId: string): Promise<void> {
    this.tokens.delete(connectionId);
    await this.deps.db
      .update(youtubeConnections)
      .set({ status: "expired" })
      .where(eq(youtubeConnections.id, connectionId));
  }

  /** Forget a connection's cached access token (it was reconnected or removed). */
  forgetToken(connectionId: string): void {
    this.tokens.delete(connectionId);
  }

  /* ---------- One upload ---------- */

  private async fail(id: string, code: PublishErrorCode, message: string): Promise<void> {
    await this.update(id, {
      status: "failed",
      error: message,
      errorCode: code,
      sessionUriEnc: null,
      finishedAt: now(),
    });
  }

  private async upload(row: PublishRow): Promise<void> {
    const provider = this.deps.provider!;
    const req = row.requestJson as unknown as StoredRequest;
    const file = path.join(this.deps.runsDir, row.videoId, "final.mp4");
    let size: number;
    try {
      size = (await fs.promises.stat(file)).size;
    } catch {
      return this.fail(row.id, "file", "The video file is missing. Make the video again, then post it.");
    }

    // A resumed upload of a file that changed since (the video was edited) starts over.
    let session: string | null = null;
    let confirmed = row.bytesSent;
    if (row.sessionUriEnc && row.bytesTotal === size) {
      try {
        session = this.deps.cipher.decrypt(row.sessionUriEnc, sessionContext(row.id));
      } catch {
        session = null;
      }
    }
    if (!session) confirmed = 0;

    const abort = new AbortController();
    this.current = { id: row.id, abort };
    await this.update(row.id, { status: "uploading", bytesTotal: size, bytesSent: confirmed });

    let lastEmit = 0;
    let lastSave = 0;
    const metadata: UploadMetadata = {
      title: req.title,
      description: req.description,
      tags: req.tags,
      categoryId: req.categoryId,
      language: req.language,
      privacy: row.privacy as YouTubePrivacy,
      publishAt: row.publishAt,
      madeForKids: req.madeForKids,
      syntheticMedia: req.syntheticMedia,
    };
    try {
      const videoId = await provider.upload({
        token: (force) => this.accessToken(row.connectionId, force),
        file,
        bytesTotal: size,
        bytesConfirmed: confirmed,
        metadata,
        session,
        signal: abort.signal,
        onSession: async (s) => {
          await this.update(
            row.id,
            {
              sessionUriEnc: s ? this.deps.cipher.encrypt(s, sessionContext(row.id)) : null,
              ...(s ? {} : { bytesSent: 0 }),
            },
            { emit: false },
          );
        },
        onProgress: (sent, isConfirmed) => {
          const t = Date.now();
          if (isConfirmed && t - lastSave > 1000) {
            lastSave = t;
            // Progress is saved best-effort: a failed write only means a resumed upload re-sends a little.
            this.update(row.id, { bytesSent: sent }, { emit: false }).catch((e: Error) =>
              console.error(`Publish ${row.id}: couldn't save progress: ${e.message.split("\n")[0]}`),
            );
          }
          if (t - lastEmit > 250 || sent >= size) {
            lastEmit = t;
            const live = { ...row, status: "uploading", bytesSent: sent, bytesTotal: size } as PublishRow;
            this.emit("publish", this.toPublish(live));
          }
        },
      });
      await this.update(row.id, {
        status: "processing",
        youtubeVideoId: videoId,
        bytesSent: size,
        sessionUriEnc: null,
      });
      // The fake's ids aren't YouTube videos: only a real upload is recorded on the video.
      if (provider.id === "google")
        await this.deps.db.update(videos).set({ youtubeVideoId: videoId }).where(eq(videos.id, row.videoId));
      this.watch(row.id);
    } catch (e) {
      if (abort.signal.aborted) {
        // Cancelled (the row already says so) or the server is stopping (it stays "uploading" and resumes).
        if (!(abort.signal.reason instanceof Stopped && abort.signal.reason.why === "shutdown"))
          await this.emitRow(row.id);
        return;
      }
      if (e instanceof YouTubeError) return this.fail(row.id, e.code, e.message);
      console.error(`Publish ${row.id} failed: ${(e as Error).message.split("\n")[0]}`);
      await this.fail(row.id, "rejected", "The upload failed. Try again.");
    } finally {
      this.current = null;
    }
  }

  /* ---------- After the upload ---------- */

  /** Wait for YouTube's processing, set the thumbnail, then mark it scheduled or published. */
  private watch(id: string): void {
    if (this.finishing.has(id) || this.stopped) return;
    const abort = new AbortController();
    this.finishing.set(id, abort);
    const task = this.finish(id, abort.signal)
      .catch((e: Error) => {
        if (!abort.signal.aborted) console.error(`Publish ${id}: ${e.message.split("\n")[0]}`);
      })
      .finally(() => {
        this.finishing.delete(id);
        this.tasks.delete(task);
      });
    this.tasks.add(task);
  }

  private async finish(id: string, signal: AbortSignal): Promise<void> {
    const provider = this.deps.provider!;
    const row = await this.row(id);
    if (!row || row.status !== "processing" || !row.youtubeVideoId) return;
    const req = row.requestJson as unknown as StoredRequest;
    let note: string | null = null;
    let processed = false;

    const until = Date.now() + provider.processingTimeoutMs;
    try {
      for (;;) {
        const state = await provider.processing(await this.accessToken(row.connectionId), row.youtubeVideoId);
        if (state.state === "succeeded") {
          processed = true;
          break;
        }
        if (state.state === "failed") return this.fail(id, "rejected", state.reason);
        if (Date.now() > until) {
          note =
            "YouTube was still processing the video, so Strix didn't set the thumbnail. Set it in YouTube Studio.";
          break;
        }
        await sleep(provider.pollIntervalMs, signal);
      }
    } catch (e) {
      if (signal.aborted) return;
      // The upload is done; only the follow-up failed (the connection went away, or YouTube didn't answer).
      note = `Strix couldn't set the thumbnail: ${e instanceof YouTubeError ? e.message : "YouTube didn't answer."}`;
    }

    let thumbnailError: string | null = null;
    if (req.thumbnail) {
      if (!processed) thumbnailError = note;
      else {
        const thumb = path.join(this.deps.runsDir, row.videoId, "thumbnail.png");
        try {
          await provider.setThumbnail(await this.accessToken(row.connectionId), row.youtubeVideoId, thumb);
        } catch (e) {
          if (signal.aborted) return;
          thumbnailError =
            e instanceof YouTubeError
              ? `The thumbnail wasn't set. ${e.message}`
              : "The thumbnail wasn't set. Set it in YouTube Studio.";
        }
      }
    }

    const status: PublishStatus = row.publishAt ? "scheduled" : "published";
    await this.update(id, { status, thumbnailError, finishedAt: now() });
    await this.deps.db
      .update(videos)
      .set({ publishedAt: row.publishAt ?? now() })
      .where(eq(videos.id, row.videoId));
    await recordEvent(
      this.deps.db,
      row.userId,
      status === "scheduled" ? "video_scheduled" : "video_published",
      {
        videoId: row.videoId,
        publishId: id,
        privacy: row.privacy,
        ...(row.publishAt ? { publishAt: row.publishAt } : {}),
        provider: row.provider,
        thumbnail: req.thumbnail && !thumbnailError,
      },
    );
  }
}
