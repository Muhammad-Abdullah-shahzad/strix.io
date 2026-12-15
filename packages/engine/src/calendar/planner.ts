/**
 * The calendar's planner (docs/decisions/phase-5.md §9; the steps are in packages/shared/src/calendar.ts).
 * It runs every 5 minutes, on start, after any calendar change and whenever a video job or a YouTube post
 * finishes. Every step is a conditional update of the day's row, so a restart, a "Make now" and a planner
 * pass can never act on a day twice; all its state is in the database.
 *
 *   planned  → making     autoMake (Premium), when publishAt − makeAheadDays has come
 *   making   → ready      the video finished (a failed make is retried once by itself)
 *   ready    → (post)     autoPost (Premium) with an active connection: private with publishAt, or, when
 *                         the time is under 15 minutes away but less than 6 hours past, public now
 *   ready    → scheduled  YouTube has it; → published once the time has passed
 *   planned  → missed     6 hours after its time with no video
 */
import fs from "node:fs";
import path from "node:path";
import {
  accountPlan,
  and,
  asc,
  calendarEntries,
  desc,
  eq,
  inArray,
  isNull,
  lte,
  publishes,
  recordEvent,
  youtubeConnections,
  type DB,
} from "@strix/db";
import {
  MetaSchema,
  PLANS,
  PublishRequestSchema,
  type CalendarView,
  type JobState,
  type Publish,
  type PublishRequest,
  type YouTubeMode,
} from "@strix/shared";
import { createPublish, MIN_SCHEDULE_LEAD_MS, PublishRefusedError } from "../publish/service";
import { isFinalPublish, type PublishQueue } from "../publish/queue";
import { createVideoForUser, llmParamsOf, type CreateVideoDeps } from "../server/create-video";
import { HttpError, PaywallHttpError } from "../server/http";
import type { VideoService } from "../server/videos";
import { readJson } from "../util/fs";
import { nextPacificMidnight } from "./dates";
import {
  ACTIVE,
  DAY_MS,
  LATE_GRACE_MS,
  MAKEABLE,
  channelOf,
  entryOf,
  entryVideoInput,
  failed,
  isoNow,
  moveEntry,
  settingsOf,
  type EntryRow,
  type SettingsRow,
} from "./store";

type PublishRow = typeof publishes.$inferSelect;

export const PLANNER_INTERVAL_MS = 5 * 60_000;
/** A "making" day whose video never got linked (the engine stopped in between) goes back to planned after this. */
const UNLINKED_MS = 2 * 60_000;
/** Posts already on their way or done: a day with one of these never gets another. */
const LIVE_POSTS = ["queued", "uploading", "processing", "scheduled", "published"];
/** YouTube's category for calendar posts (Education), like the Publish panel's default. */
const CATEGORY = "27";

export interface PlannerDeps {
  db: DB;
  /** What createVideoForUser needs (the render queue and Settings among it). */
  creating: CreateVideoDeps;
  videos: VideoService;
  /** YouTube posting; null or mode "off": no automatic posts. */
  youtube: { queue: PublishQueue; mode: YouTubeMode } | null;
  /** The clock (tests move it). */
  now?: () => number;
  intervalMs?: number;
}

export interface Automation {
  /** The plan allows automatic making and posting (Premium). */
  canAutomate: boolean;
  paused: CalendarView["paused"];
  make: boolean;
  /** Posting can happen now: autoPost, Premium, YouTube on and an active connection. */
  post: boolean;
  connectionId: string | null;
}

/** Whether automation runs for this user now, and why not. */
export async function automationState(
  db: DB,
  userId: string,
  settings: SettingsRow | null,
  mode: YouTubeMode,
  now: number = Date.now(),
): Promise<Automation> {
  const { plan } = await accountPlan(db, userId, new Date(now));
  const canAutomate = PLANS[plan].limits.schedule;
  const none = { canAutomate, make: false, post: false, connectionId: null };
  if (!settings || (!settings.autoMake && !settings.autoPost)) return { ...none, paused: null };
  if (!canAutomate) return { ...none, paused: "plan" };
  let paused: CalendarView["paused"] = null;
  if (settings.autoPost) {
    if (mode === "off") paused = "youtube-off";
    else {
      const conn = settings.connectionId
        ? (
            await db
              .select({ status: youtubeConnections.status })
              .from(youtubeConnections)
              .where(
                and(
                  eq(youtubeConnections.id, settings.connectionId),
                  eq(youtubeConnections.userId, userId),
                  eq(youtubeConnections.provider, mode),
                ),
              )
          )[0]
        : undefined;
      if (!conn) paused = "no-connection";
      else if (conn.status !== "active") paused = "youtube-reconnect";
    }
  }
  return {
    canAutomate,
    paused,
    make: settings.autoMake,
    post: settings.autoPost && paused === null,
    connectionId: settings.connectionId,
  };
}

const strip = (s: string) => s.replace(/[<>]/g, "");
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** The post for a day's video, from its package (meta.json): the first title, the description with its hashtags, the tags. */
export function publishRequestFor(
  dir: string,
  fallbackTitle: string,
  opts: { connectionId: string; publishAt: string | null; madeForKids: boolean },
): PublishRequest {
  let meta;
  try {
    const parsed = MetaSchema.safeParse(readJson(path.join(dir, "meta.json")));
    meta = parsed.success ? parsed.data : null;
  } catch {
    meta = null;
  }
  const title =
    strip(meta?.titles[0] ?? fallbackTitle)
      .trim()
      .slice(0, 100) || "New video";
  let description = strip(meta?.description ?? "");
  const missing = (meta?.hashtags ?? []).map(strip).filter((h) => h && !description.includes(h));
  if (missing.length) description = `${description.trimEnd()}\n\n${missing.join(" ")}`.trim();
  while (bytes(description) > 5000) description = description.slice(0, -50);
  const tags: string[] = [];
  for (const t of (meta?.tags ?? []).map((x) => strip(x).trim().slice(0, 100)).filter(Boolean)) {
    if (tags.length >= 60 || [...tags, t].join(",").length > 500) break;
    tags.push(t);
  }
  return PublishRequestSchema.parse({
    connectionId: opts.connectionId,
    title,
    description,
    tags,
    categoryId: CATEGORY,
    // With publishAt the upload is private and YouTube makes it public at that time.
    privacy: "public",
    publishAt: opts.publishAt,
    madeForKids: opts.madeForKids,
    syntheticMedia: false,
    thumbnail: fs.existsSync(path.join(dir, "thumbnail.png")),
  });
}

export class CalendarPlanner {
  private timer: NodeJS.Timeout | null = null;
  private loop: Promise<void> | null = null;
  private again = false;
  private stopped = false;
  private readonly detach: Array<() => void> = [];
  private readonly now: () => number;

  constructor(private readonly deps: PlannerDeps) {
    this.now = deps.now ?? Date.now;
  }

  get mode(): YouTubeMode {
    return this.deps.youtube?.mode ?? "off";
  }

  /** Run now, every interval, and whenever a video job or a post finishes. */
  start(): void {
    const jobs = this.deps.creating.queue;
    const onJob = (_videoId: string, job: JobState) => {
      if (job.status === "succeeded" || job.status === "failed" || job.status === "cancelled") this.kick();
    };
    jobs.on("job", onJob);
    this.detach.push(() => jobs.off("job", onJob));
    const posts = this.deps.youtube?.queue;
    if (posts) {
      const onPublish = (p: Publish) => {
        if (isFinalPublish(p.status)) this.kick();
      };
      posts.on("publish", onPublish);
      this.detach.push(() => posts.off("publish", onPublish));
    }
    this.timer = setInterval(() => this.kick(), this.deps.intervalMs ?? PLANNER_INTERVAL_MS);
    this.timer.unref();
    this.kick();
  }

  /** Run a pass soon (after a change). Passes never overlap; kicks during one run one more after it. */
  kick(): void {
    if (this.stopped) return;
    if (this.loop) {
      this.again = true;
      return;
    }
    this.loop = (async () => {
      try {
        do {
          this.again = false;
          await this.pass();
        } while (this.again && !this.stopped);
      } catch (e) {
        console.error(`Calendar planner: ${(e as Error).message.split("\n")[0]}`);
      } finally {
        this.loop = null;
      }
    })();
  }

  /** Resolves when no pass is running. */
  async idle(): Promise<void> {
    while (this.loop) await this.loop;
  }

  /** One full pass, waited for (tests, and callers that need its result). */
  async tick(): Promise<void> {
    await this.idle();
    this.kick();
    await this.idle();
  }

  async shutdown(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    for (const off of this.detach.splice(0)) off();
    await this.idle();
  }

  /* ---------- One pass ---------- */

  private async pass(): Promise<void> {
    const now = this.now();
    // Days far ahead need nothing yet (make-ahead is at most 7 days).
    const horizon = isoNow(now + 8 * DAY_MS);
    const users = await this.deps.db
      .selectDistinct({ userId: calendarEntries.userId })
      .from(calendarEntries)
      .where(and(inArray(calendarEntries.status, ACTIVE), lte(calendarEntries.publishAt, horizon)));
    for (const { userId } of users) {
      if (this.stopped) return;
      try {
        await this.forUser(userId, now, horizon);
      } catch (e) {
        console.error(`Calendar planner (${userId}): ${(e as Error).message.split("\n")[0]}`);
      }
    }
  }

  private async forUser(userId: string, now: number, horizon: string): Promise<void> {
    const { db } = this.deps;
    const settings = await settingsOf(db, userId);
    const auto = await automationState(db, userId, settings, this.mode, now);
    const rows = await db
      .select()
      .from(calendarEntries)
      .where(
        and(
          eq(calendarEntries.userId, userId),
          inArray(calendarEntries.status, ACTIVE),
          lte(calendarEntries.publishAt, horizon),
        ),
      )
      .orderBy(asc(calendarEntries.publishAt));
    for (const row of rows) {
      if (this.stopped) return;
      try {
        if (row.status === "planned") await this.planned(row, settings, auto, now);
        else if (row.status === "making") await this.making(row, settings, auto, now);
        else if (row.status === "ready") await this.ready(row, settings, auto, now);
        else if (row.status === "scheduled") await this.scheduled(row, now);
      } catch (e) {
        console.error(`Calendar planner (${row.id}): ${(e as Error).message.split("\n")[0]}`);
      }
    }
  }

  /* ---------- planned ---------- */

  private async planned(
    row: EntryRow,
    settings: SettingsRow | null,
    auto: Automation,
    now: number,
  ): Promise<void> {
    const at = Date.parse(row.publishAt);
    if (now > at + LATE_GRACE_MS) {
      await moveEntry(
        this.deps.db,
        row.id,
        ["planned"],
        { status: "missed", errorCode: null, error: null },
        now,
      );
      return;
    }
    if (settings && auto.make && now >= at - settings.makeAheadDays * DAY_MS)
      await this.make(row, settings, now, "auto");
  }

  /**
   * Start making a day's video. "auto": the planner (a refusal marks the day failed with its code);
   * "now": the user's "Make now" (a refusal leaves the day as it was and is thrown, so a 402 reaches the
   * upgrade popup). Returns the day afterwards.
   */
  async make(row: EntryRow, settings: SettingsRow, now: number, mode: "auto" | "now"): Promise<EntryRow> {
    const { db } = this.deps;
    const from = mode === "auto" ? (["planned"] as const) : MAKEABLE;
    const claimed = await moveEntry(
      db,
      row.id,
      [...from],
      { status: "making", videoId: null, publishId: null, errorCode: null, error: null, makeAttempts: 1 },
      now,
    );
    if (!claimed) {
      if (mode === "now") throw new HttpError(409, "This day's video is already on its way.");
      return row;
    }
    const channel = await channelOf(db, settings.channelProfileId, row.userId);
    const input = entryVideoInput(row, settings, channel, this.deps.creating.settings.get());
    try {
      await createVideoForUser(this.deps.creating, row.userId, input, {
        event: { calendarEntryId: row.id, auto: mode === "auto" },
        onCreated: async (videoId) => {
          await db
            .update(calendarEntries)
            .set({ videoId, updatedAt: isoNow(now) })
            .where(eq(calendarEntries.id, row.id));
        },
      });
    } catch (e) {
      if (mode === "now") {
        await db
          .update(calendarEntries)
          .set({
            status: row.status,
            videoId: row.videoId,
            publishId: row.publishId,
            errorCode: row.errorCode,
            error: row.error,
            makeAttempts: row.makeAttempts,
            updatedAt: row.updatedAt,
          })
          .where(
            and(
              eq(calendarEntries.id, row.id),
              eq(calendarEntries.status, "making"),
              isNull(calendarEntries.videoId),
            ),
          );
        throw e;
      }
      const message = (e as Error).message.split("\n")[0] || "The video couldn't be started.";
      const code =
        e instanceof PaywallHttpError
          ? e.paywall.reason === "locked-style"
            ? "locked-style"
            : "video-limit"
          : "make-failed";
      await db
        .update(calendarEntries)
        .set({ ...failed(code, message), updatedAt: isoNow(now) })
        .where(eq(calendarEntries.id, row.id));
    }
    if (mode === "now") this.kick();
    return (await entryOf(db, row.id, row.userId)) ?? row;
  }

  /* ---------- making ---------- */

  private async making(
    row: EntryRow,
    settings: SettingsRow | null,
    auto: Automation,
    now: number,
  ): Promise<void> {
    const { db, videos } = this.deps;
    if (!row.videoId) {
      // The engine stopped between claiming the day and making its video: try again.
      if (now - Date.parse(row.updatedAt) > UNLINKED_MS) {
        await moveEntry(
          db,
          row.id,
          ["making"],
          { status: "planned", makeAttempts: Math.max(0, row.makeAttempts - 1) },
          now,
        );
      }
      return;
    }
    const summary = await videos.summary(row.videoId, row.userId).catch(() => null);
    if (!summary) {
      await moveEntry(db, row.id, ["making"], failed("make-failed", "The video was deleted."), now);
      return;
    }
    if (summary.status === "queued" || summary.status === "generating") return;
    if (summary.status === "ready" || summary.status === "needs-review") {
      if (await moveEntry(db, row.id, ["making"], { status: "ready", errorCode: null, error: null }, now)) {
        await recordEvent(db, row.userId, "calendar_video_made", {
          entryId: row.id,
          videoId: row.videoId,
          date: row.date,
        });
        const fresh = await entryOf(db, row.id, row.userId);
        if (fresh) await this.ready(fresh, settings, auto, now);
      }
      return;
    }
    if (summary.status === "cancelled") {
      await moveEntry(db, row.id, ["making"], failed("make-failed", "The video was cancelled."), now);
      return;
    }
    // Failed: one retry of its own, resumed from the first unfinished step (like the Retry button).
    const jobs = this.deps.creating.queue;
    const last = await jobs.currentRecord(row.videoId);
    if (last && (last.status === "queued" || last.status === "running")) return;
    if (row.makeAttempts < 2 && last) {
      const won = await db
        .update(calendarEntries)
        .set({ makeAttempts: row.makeAttempts + 1, updatedAt: isoNow(now) })
        .where(
          and(
            eq(calendarEntries.id, row.id),
            eq(calendarEntries.status, "making"),
            eq(calendarEntries.makeAttempts, row.makeAttempts),
          ),
        )
        .returning({ id: calendarEntries.id });
      if (!won.length) return;
      const { retryOf: _previous, harness: _harness, model: _model, ...params } = last.params;
      await jobs.enqueue(row.videoId, last.kind, {
        ...params,
        retryOf: last.id,
        ...llmParamsOf(this.deps.creating.settings),
      });
      return;
    }
    const why = summary.job?.error?.split("\n")[0];
    await moveEntry(
      db,
      row.id,
      ["making"],
      failed("make-failed", why ? `The video failed twice: ${why}` : "The video failed twice."),
      now,
    );
  }

  /* ---------- ready: posting ---------- */

  private async ready(
    row: EntryRow,
    settings: SettingsRow | null,
    auto: Automation,
    now: number,
  ): Promise<void> {
    const { db } = this.deps;
    if (row.publishId) {
      const pub = (await db.select().from(publishes).where(eq(publishes.id, row.publishId)))[0];
      if (pub) return this.follow(row, pub, now);
      await db
        .update(calendarEntries)
        .set({ publishId: null, updatedAt: isoNow(now) })
        .where(eq(calendarEntries.id, row.id));
    }
    if (!row.videoId) return;
    // A post already on its way or done for this video (posted by hand, or written just before a restart): follow it, never post again.
    const existing = (
      await db
        .select()
        .from(publishes)
        .where(
          and(
            eq(publishes.videoId, row.videoId),
            eq(publishes.userId, row.userId),
            inArray(publishes.status, LIVE_POSTS),
          ),
        )
        .orderBy(desc(publishes.createdAt))
        .limit(1)
    )[0];
    if (existing) {
      await db
        .update(calendarEntries)
        .set({ publishId: existing.id, updatedAt: isoNow(now) })
        .where(and(eq(calendarEntries.id, row.id), isNull(calendarEntries.publishId)));
      return this.follow({ ...row, publishId: existing.id }, existing, now);
    }
    const yt = this.deps.youtube;
    if (!settings || !auto.post || !auto.connectionId || !yt) return;
    // YouTube's daily quota: try again once it starts again (midnight Pacific).
    if (row.errorCode === "youtube-quota" && now < nextPacificMidnight(Date.parse(row.updatedAt)).getTime())
      return;

    const at = Date.parse(row.publishAt);
    let publishAt: string | null;
    if (at - now >= MIN_SCHEDULE_LEAD_MS) publishAt = row.publishAt;
    else if (now - at < LATE_GRACE_MS)
      publishAt = null; // late: public now
    else {
      const hours = Math.round((now - at) / 3_600_000);
      await moveEntry(
        db,
        row.id,
        ["ready"],
        failed("too-late", `The video was ready ${hours} hours after its time, too late to post.`),
        now,
      );
      return;
    }

    const summary = await this.deps.videos.summary(row.videoId, row.userId).catch(() => null);
    if (!summary) return;
    const body = publishRequestFor(this.deps.videos.dir(row.videoId), summary.title || row.topic, {
      connectionId: auto.connectionId,
      publishAt,
      madeForKids: settings.madeForKids,
    });
    try {
      const pub = await createPublish(
        { db, videos: this.deps.videos, queue: yt.queue, mode: yt.mode },
        row.userId,
        row.videoId,
        body,
        now,
      );
      await db
        .update(calendarEntries)
        .set({ publishId: pub.id, errorCode: null, error: null, updatedAt: isoNow(now) })
        .where(and(eq(calendarEntries.id, row.id), eq(calendarEntries.status, "ready")));
    } catch (e) {
      if (e instanceof PublishRefusedError) {
        if (e.reason === "reconnect")
          await moveEntry(db, row.id, ["ready"], { errorCode: "youtube-reconnect", error: e.message }, now);
        // Not set up, no channel, busy, a race on the time or an upload already on its way: the next pass sorts it out.
        return;
      }
      if (e instanceof PaywallHttpError) return; // the plan changed: paused ("plan")
      await moveEntry(
        db,
        row.id,
        ["ready"],
        failed("upload-failed", (e as Error).message.split("\n")[0] || "The upload couldn't start."),
        now,
      );
    }
  }

  /** Follow a day's post: scheduled, published, or failed with the next step. */
  private async follow(row: EntryRow, pub: PublishRow, now: number): Promise<void> {
    const { db } = this.deps;
    const event = (postedNow: boolean) =>
      recordEvent(db, row.userId, "calendar_video_scheduled", {
        entryId: row.id,
        videoId: row.videoId,
        publishId: pub.id,
        publishAt: pub.publishAt,
        postedNow,
        provider: pub.provider,
      });
    switch (pub.status) {
      case "queued":
      case "uploading":
      case "processing":
        return;
      case "scheduled": {
        const live = now >= Date.parse(pub.publishAt ?? row.publishAt);
        if (
          await moveEntry(
            db,
            row.id,
            ["ready"],
            { status: live ? "published" : "scheduled", errorCode: null, error: null },
            now,
          )
        )
          await event(false);
        return;
      }
      case "published":
        if (
          await moveEntry(
            db,
            row.id,
            ["ready", "scheduled"],
            { status: "published", errorCode: null, error: null },
            now,
          )
        ) {
          if (row.status === "ready") await event(true);
        }
        return;
      case "failed": {
        const msg = pub.error ?? "The upload failed.";
        // Nothing reached YouTube: the day waits (reconnect, or the next day's quota) and posts again then.
        if (pub.errorCode === "reconnect")
          await moveEntry(
            db,
            row.id,
            ["ready"],
            { publishId: null, errorCode: "youtube-reconnect", error: msg },
            now,
          );
        else if (pub.errorCode === "quota" || pub.errorCode === "channel-limit")
          await moveEntry(
            db,
            row.id,
            ["ready"],
            { publishId: null, errorCode: "youtube-quota", error: msg },
            now,
          );
        else await moveEntry(db, row.id, ["ready"], failed("upload-failed", msg), now);
        return;
      }
      case "cancelled":
        await moveEntry(db, row.id, ["ready"], failed("upload-failed", "The upload was cancelled."), now);
        return;
    }
  }

  /* ---------- scheduled ---------- */

  private async scheduled(row: EntryRow, now: number): Promise<void> {
    if (now >= Date.parse(row.publishAt))
      await moveEntry(this.deps.db, row.id, ["scheduled"], { status: "published" }, now);
  }
}
