/**
 * Creating a YouTube post (docs/decisions/phase-5.md §7): the one path behind POST /api/videos/:id/publish
 * and the content calendar's automatic posts (§9), so both check the same rules: posting is set up, the
 * plan allows a schedule, the channel is the user's and still connected, the video is finished and not
 * being changed, a schedule is at least 15 minutes ahead, and the video isn't already on its way there.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  accountPlan,
  and,
  eq,
  inArray,
  publishes,
  videos as videosTable,
  youtubeConnections,
  type DB,
} from "@strix/db";
import { PLANS, type Publish, type PublishRequest, type YouTubeMode } from "@strix/shared";
import { withUserLock } from "../server/create-video";
import { HttpError, notFound, paywallError } from "../server/http";
import type { VideoService } from "../server/videos";
import { ACTIVE_PUBLISH, type PublishQueue, type StoredRequest } from "./queue";

/** A scheduled post must be at least this far ahead (YouTube needs time to process it first). */
export const MIN_SCHEDULE_LEAD_MS = 15 * 60_000;

/** Why a post was refused (besides the schedule paywall, a PaywallHttpError), for callers that react to it. */
export type PublishRefusal =
  "off" | "no-connection" | "reconnect" | "video-busy" | "not-ready" | "too-soon" | "already-posting";

export class PublishRefusedError extends HttpError {
  constructor(
    readonly reason: PublishRefusal,
    status: 400 | 404 | 409,
    message: string,
    issues?: HttpError["issues"],
  ) {
    super(status, message, issues);
    this.name = "PublishRefusedError";
  }
}

export interface PublishServiceDeps {
  db: DB;
  videos: VideoService;
  queue: PublishQueue;
  mode: YouTubeMode;
}

/**
 * Check and queue one post of the user's video. `body` is a parsed PublishRequest. Throws
 * PublishRefusedError, PaywallHttpError ("schedule") or a 404 for a video that isn't the user's.
 * "Post to YouTube" (or turning on the calendar's automatic posting) is the approval (SPEC §8.4).
 */
export async function createPublish(
  deps: PublishServiceDeps,
  userId: string,
  videoId: string,
  body: PublishRequest,
  now: number = Date.now(),
): Promise<Publish> {
  const { db, videos, queue, mode } = deps;
  const video = await videos.require(videoId, userId);

  if (mode === "off" || !queue.provider)
    throw new PublishRefusedError("off", 409, "Posting to YouTube isn't set up on this computer.");
  const { plan } = await accountPlan(db, userId);
  if (body.publishAt && !PLANS[plan].limits.schedule) throw paywallError("schedule", plan);

  const conn = (
    await db
      .select()
      .from(youtubeConnections)
      .where(
        and(
          eq(youtubeConnections.id, body.connectionId),
          eq(youtubeConnections.userId, userId),
          eq(youtubeConnections.provider, mode),
        ),
      )
  )[0];
  if (!conn) throw new PublishRefusedError("no-connection", 404, notFound("YouTube channel").message);
  if (conn.status !== "active")
    throw new PublishRefusedError(
      "reconnect",
      409,
      `The connection to ${conn.title} expired. Reconnect YouTube, then post.`,
    );

  const summary = await videos.summary(videoId, userId);
  if (summary.job && (summary.job.status === "queued" || summary.job.status === "running")) {
    throw new PublishRefusedError(
      "video-busy",
      409,
      "This video is being changed. Post it when that finishes.",
    );
  }
  const file = path.join(videos.dir(videoId), "final.mp4");
  if ((summary.status !== "ready" && summary.status !== "needs-review") || !fs.existsSync(file)) {
    throw new PublishRefusedError(
      "not-ready",
      409,
      "This video isn't finished yet. Post it once it's ready.",
    );
  }
  if (body.publishAt && new Date(body.publishAt).getTime() < now + MIN_SCHEDULE_LEAD_MS) {
    throw new PublishRefusedError("too-soon", 400, "Schedule the post at least 15 minutes from now.", [
      { path: "publishAt", message: "At least 15 minutes from now." },
    ]);
  }
  // The check and the insert under the user's lock: a "Post to YouTube" click and the calendar can't both post it.
  return withUserLock(userId, async () => {
    const busy = await db
      .select({ id: publishes.id })
      .from(publishes)
      .where(
        and(
          eq(publishes.videoId, videoId),
          eq(publishes.connectionId, conn.id),
          inArray(publishes.status, ACTIVE_PUBLISH),
        ),
      );
    if (busy.length)
      throw new PublishRefusedError(
        "already-posting",
        409,
        `This video is already on its way to ${conn.title}.`,
      );

    const input = video.inputJson as { language?: unknown };
    const request: StoredRequest = {
      title: body.title,
      description: body.description,
      tags: body.tags,
      categoryId: body.categoryId,
      madeForKids: body.madeForKids,
      syntheticMedia: body.syntheticMedia,
      thumbnail: body.thumbnail,
      language: typeof input?.language === "string" && input.language ? input.language : "en",
      short: summary.format === "short" && (summary.durationSec ?? 0) <= 180,
    };
    const publishId = `pub_${crypto.randomUUID().replace(/-/g, "")}`;
    const at = new Date(now).toISOString();
    await db.insert(publishes).values({
      id: publishId,
      videoId,
      userId,
      connectionId: conn.id,
      channelTitle: conn.title,
      provider: mode,
      status: "queued",
      privacy: body.privacy,
      publishAt: body.publishAt ? new Date(body.publishAt).toISOString() : null,
      requestJson: request as unknown as Record<string, unknown>,
      bytesTotal: fs.statSync(file).size,
      createdAt: at,
      updatedAt: at,
    });
    // "Post to YouTube" is the approval (SPEC §8.4).
    await db.update(videosTable).set({ approvedAt: at }).where(eq(videosTable.id, videoId));
    queue.enqueue();
    return queue.toPublish((await queue.row(publishId))!);
  });
}
