/**
 * A calendar test bench: a temp database and runs folder, a fake job runner (it "renders" by writing the
 * files a finished video has, or fails when told to), the fake YouTube provider (recording what it was
 * asked to upload, and failing when told to), a movable clock, the planner and the app.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  calendarEntries,
  calendarSettings,
  ensureUserProject,
  eq,
  openDb,
  subscriptions,
  users,
  videos as videoRows,
  youtubeConnections,
  type DB,
} from "@strix/db";
import { getConfig, setConfigForTests } from "../src/config";
import { CalendarPlanner } from "../src/calendar/planner";
import { TokenCipher } from "../src/publish/crypto";
import { FakeYouTubeProvider } from "../src/publish/fake";
import type { UploadJob, UploadMetadata, YouTubeError } from "../src/publish/provider";
import { isFinalPublish, PublishQueue, refreshContext } from "../src/publish/queue";
import { createApp } from "../src/server/app";
import { HarnessCache } from "../src/server/catalog";
import { ChannelService } from "../src/server/channels";
import { JobQueue, type JobExecutor } from "../src/server/queue";
import { SettingsStore } from "../src/server/settings";
import { VideoService } from "../src/server/videos";
import { AudioServiceClient } from "../src/providers/audio-service";

export const KEY = "test-internal-key-for-the-calendar-0123456789";
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** The fake YouTube, recording each upload's metadata, failing the next upload when told to. */
export class RecordingYouTube extends FakeYouTubeProvider {
  readonly uploads: UploadMetadata[] = [];
  failNext: YouTubeError | null = null;
  override async upload(job: UploadJob): Promise<string> {
    this.uploads.push(job.metadata);
    if (this.failNext) {
      const e = this.failNext;
      this.failNext = null;
      throw e;
    }
    return super.upload(job);
  }
}

const META = {
  titles: ["Why Venice floats on trees", "The forest under Venice", "Venice is built on wood"],
  description: "A city on ten million tree trunks.",
  tags: ["venice", "history", "engineering", "italy", "wood"],
  hashtags: ["#shorts", "#venice"],
  thumbnailText: "A city on trees",
  sources: [],
  narrativeTemplateId: "cause-chain",
  disclosure: "Made with AI.",
  sensitiveWarning: null,
};

export async function makeBench(name: string) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `strix-${name}-`));
  const runsDir = path.join(tmp, "runs");
  fs.mkdirSync(path.join(runsDir, ".cache"), { recursive: true });
  setConfigForTests({ runsDir, cacheDir: path.join(runsDir, ".cache") });
  const cfg = getConfig();
  const db: DB = await openDb(`file:${path.join(tmp, "test.db")}`);

  const bench = {
    tmp,
    runsDir,
    cfg,
    db,
    /** Jobs fail while this is above 0 (each failure takes one). */
    failures: 0,
    clock: { t: Date.now() },
  };

  const executor: JobExecutor = async (job) => {
    if (bench.failures > 0) {
      bench.failures--;
      throw new Error("The render crashed");
    }
    const dir = path.join(runsDir, job.videoId);
    fs.writeFileSync(path.join(dir, "final.mp4"), Buffer.alloc(20_000, 7));
    fs.writeFileSync(path.join(dir, "thumbnail.png"), Buffer.alloc(100, 1));
    fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(META));
    await db.update(videoRows).set({ status: "ready", durationSec: 40 }).where(eq(videoRows.id, job.videoId));
  };

  let videos: VideoService | null = null;
  const jobs = new JobQueue(db, executor, (id) => videos!.styleOf(id));
  videos = new VideoService(cfg, db, jobs);
  const settings = new SettingsStore(path.join(tmp, "settings.json"), SettingsStore.defaultsFor("fixture"));
  const provider = new RecordingYouTube({ uploadMs: 40, processingMs: 20 });
  const cipher = new TokenCipher("token key for calendar tests");
  const posts = new PublishQueue({ db, provider, cipher, runsDir });
  await posts.start();

  const newPlanner = () =>
    new CalendarPlanner({
      db,
      creating: { cfg, db, queue: jobs, settings },
      videos: videos!,
      youtube: { queue: posts, mode: "fake" },
      now: () => bench.clock.t,
    });
  const planner = newPlanner();
  const app = createApp({
    cfg,
    db,
    queue: jobs,
    videos,
    channels: new ChannelService(db),
    settings,
    harnesses: new HarnessCache(cfg),
    audio: new AudioServiceClient("http://127.0.0.1:1", tmp),
    origins: ["http://localhost:3200"],
    internalKey: KEY,
    port: 8787,
    version: "test",
    previewsDir: path.join(tmp, "previews"),
    youtube: { mode: "fake", cipher, queue: posts, publicUrl: "http://localhost:3200" },
    calendar: planner,
  });

  const call = (user: string, p: string, init: { method?: string; body?: unknown } = {}) => {
    const headers: Record<string, string> = { "x-strix-internal": KEY, "x-strix-user": user };
    if (init.body !== undefined) headers["content-type"] = "application/json";
    return app.request(p, {
      method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  };

  const addUser = async (id: string, plan: "free" | "premium" = "free") => {
    const created = new Date(Date.now() - 3 * DAY).toISOString();
    await db
      .insert(users)
      .values({ id, email: `${id}@strix.test`, name: id, createdAt: created, updatedAt: created });
    if (plan === "premium") {
      await db.insert(subscriptions).values({
        id: `sub-${id}`,
        userId: id,
        provider: "test",
        providerSubId: `t-${id}`,
        plan: "premium",
        interval: "month",
        status: "active",
        periodEnd: new Date(Date.now() + 25 * DAY).toISOString(),
      });
    }
    await ensureUserProject(db, id);
    return id;
  };

  /** A connected pretend channel (the fake accepts its refresh token). */
  const connect = async (userId: string, status: "active" | "expired" = "active") => {
    const channelId = "UCstrixFakeChannel1";
    const id = `ytc_${userId}`;
    await db.insert(youtubeConnections).values({
      id,
      userId,
      provider: "fake",
      channelId,
      title: "Test channel",
      refreshTokenEnc: cipher.encrypt("fake-refresh-calendar-tests", refreshContext(userId, channelId)),
      status,
    });
    return id;
  };

  const setSettings = async (userId: string, values: Partial<typeof calendarSettings.$inferInsert> = {}) => {
    const row = {
      timezone: "UTC",
      postTime: "18:00",
      style: "kinetic-explainer",
      format: "short",
      madeForKids: false,
      makeAheadDays: 2,
      ...values,
    };
    await db
      .insert(calendarSettings)
      .values({ userId, ...row })
      .onConflictDoUpdate({ target: calendarSettings.userId, set: row });
  };

  let n = 0;
  /** A planned day going live at `at` (ms). */
  const addDay = async (
    userId: string,
    at: number,
    values: Partial<typeof calendarEntries.$inferInsert> = {},
  ) => {
    const iso = new Date(at).toISOString();
    const id = `cal_t${++n}`;
    await db.insert(calendarEntries).values({
      id,
      userId,
      date: iso.slice(0, 10),
      publishAt: iso,
      postTime: iso.slice(11, 16),
      topic: `How day ${n} works`,
      status: "planned",
      ...values,
    });
    return id;
  };

  const day = async (id: string) =>
    (await db.select().from(calendarEntries).where(eq(calendarEntries.id, id)))[0]!;

  /** Wait until a post is scheduled, published, failed or cancelled. */
  const postDone = async (publishId: string) => {
    await until(async () => isFinalPublish((await posts.row(publishId))?.status ?? "queued"));
    return (await posts.row(publishId))!;
  };

  const close = async () => {
    await planner.shutdown();
    await posts.shutdown(1000);
    await jobs.shutdown(1000);
    db.$client.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  };

  return Object.assign(bench, {
    jobs,
    videos,
    settings,
    provider,
    cipher,
    posts,
    planner,
    newPlanner,
    app,
    call,
    addUser,
    connect,
    setSettings,
    addDay,
    day,
    postDone,
    close,
  });
}

export async function until(cond: () => Promise<boolean>, ms = 8000) {
  const end = Date.now() + ms;
  while (!(await cond())) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 15));
  }
}
