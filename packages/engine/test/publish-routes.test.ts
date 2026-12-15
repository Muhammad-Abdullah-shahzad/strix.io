/**
 * The YouTube routes in fake mode on a temp database (docs/decisions/phase-5.md §7): connect → callback →
 * status, publish → SSE → published, the plan rules (schedule, second channel), cancel, other users' ids,
 * and the `return` path that must stay on this site.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  and,
  ensureUserProject,
  eq,
  events,
  openDb,
  publishes,
  subscriptions,
  users,
  videos as videoRows,
  youtubeConnections,
  youtubeOauthStates,
  type DB,
} from "@strix/db";
import type { Publish, YouTubeStatus } from "@strix/shared";
import { getConfig, setConfigForTests } from "../src/config";
import { TokenCipher } from "../src/publish/crypto";
import { FakeYouTubeProvider } from "../src/publish/fake";
import { PublishQueue } from "../src/publish/queue";
import { safeReturn, withParams } from "../src/publish/routes";
import { createApp } from "../src/server/app";
import { HarnessCache } from "../src/server/catalog";
import { ChannelService } from "../src/server/channels";
import { JobQueue } from "../src/server/queue";
import { SettingsStore } from "../src/server/settings";
import { VideoService } from "../src/server/videos";
import { AudioServiceClient } from "../src/providers/audio-service";

const KEY = "test-internal-key-for-publishing-0123456789";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "strix-publish-"));
const runsDir = path.join(tmp, "runs");
fs.mkdirSync(path.join(runsDir, ".cache"), { recursive: true });

let db: DB;
let jobs: JobQueue;
let posts: PublishQueue;
let app: ReturnType<typeof createApp>;

function call(user: string, p: string, init: { method?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { "x-strix-internal": KEY, "x-strix-user": user };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  return app.request(p, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

/** The engine path of a Location the browser would follow (the fake's consent page is our own callback). */
const enginePath = (location: string) => location.replace(/^\/api\/engine/, "");

/** "Connect YouTube" up to the redirect to the consent page. */
async function startConnect(user: string, ret = "/home") {
  const res = await call(user, `/api/youtube/connect?return=${encodeURIComponent(ret)}`);
  expect(res.status).toBe(302);
  return res.headers.get("location")!;
}
/** Follow Google's (the fake's) redirect back to the callback; returns where it sends the browser. */
async function finishConnect(user: string, location: string) {
  expect(location.startsWith("/api/engine/api/youtube/callback?")).toBe(true);
  const res = await call(user, enginePath(location));
  expect(res.status).toBe(302);
  return res.headers.get("location")!;
}
const connect = async (user: string, ret = "/home") => finishConnect(user, await startConnect(user, ret));
const status = async (user: string) => (await (await call(user, "/api/youtube")).json()) as YouTubeStatus;

/** A finished video of the user's, with its files. */
async function readyVideo(user: string, id: string) {
  const projectId = await ensureUserProject(db, user);
  await db.insert(videoRows).values({
    id,
    projectId,
    inputJson: { topic: "Bees", language: "de", format: "short" },
    status: "ready",
    format: "short",
    style: "cartoon-story",
    durationSec: 48,
  });
  fs.mkdirSync(path.join(runsDir, id), { recursive: true });
  fs.writeFileSync(path.join(runsDir, id, "final.mp4"), Buffer.alloc(300_000, 3));
  fs.writeFileSync(path.join(runsDir, id, "thumbnail.png"), Buffer.alloc(100, 1));
  fs.writeFileSync(path.join(runsDir, id, "input.json"), "{}");
  return id;
}

const request = (connectionId: string, extra: Record<string, unknown> = {}) => ({
  connectionId,
  title: "How bees talk",
  description: "The waggle dance, explained. #bees",
  tags: ["bees", "science"],
  categoryId: "28",
  privacy: "public",
  publishAt: null,
  madeForKids: false,
  syntheticMedia: true,
  ...extra,
});

/** Read the publish stream until "done". */
async function streamUntilDone(user: string, publishId: string) {
  const res = await call(user, `/api/publishes/${publishId}/events`);
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/event-stream");
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  const seen: { type: string; publish: Publish }[] = [];
  let buf = "";
  const deadline = Date.now() + 10_000;
  for (;;) {
    if (Date.now() > deadline) throw new Error("stream timed out");
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = block
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .join("");
      if (data) seen.push(JSON.parse(data) as { type: string; publish: Publish });
    }
  }
  return seen;
}

async function until(cond: () => Promise<boolean>, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await cond())) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
}

beforeAll(async () => {
  setConfigForTests({ runsDir, cacheDir: path.join(runsDir, ".cache") });
  const cfg = getConfig();
  db = await openDb(`file:${path.join(tmp, "test.db")}`);
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  for (const id of ["u_free", "u_other", "u_two", "u_prem"])
    await db.insert(users).values({ id, email: `${id}@strix.test`, createdAt: hourAgo });
  await db.insert(subscriptions).values({
    id: "sub",
    userId: "u_prem",
    provider: "test",
    providerSubId: "t",
    plan: "premium",
    interval: "month",
    status: "active",
    periodEnd: new Date(Date.now() + 20 * 86_400_000).toISOString(),
  });
  await db.update(users).set({ plan: "premium" }).where(eq(users.id, "u_prem"));

  let videos: VideoService | null = null;
  jobs = new JobQueue(
    db,
    async () => undefined,
    (id) => videos!.styleOf(id),
  );
  videos = new VideoService(cfg, db, jobs);
  const cipher = new TokenCipher("token key for tests");
  posts = new PublishQueue({
    db,
    provider: new FakeYouTubeProvider({ uploadMs: 300, processingMs: 100 }),
    cipher,
    runsDir,
  });
  app = createApp({
    cfg,
    db,
    queue: jobs,
    videos,
    channels: new ChannelService(db),
    settings: new SettingsStore(path.join(tmp, "settings.json"), SettingsStore.defaultsFor("fixture")),
    harnesses: new HarnessCache(cfg),
    audio: new AudioServiceClient("http://127.0.0.1:1", tmp),
    origins: ["http://localhost:3200"],
    internalKey: KEY,
    port: 8787,
    version: "test",
    previewsDir: path.join(tmp, "previews"),
    youtube: { mode: "fake", cipher, queue: posts, publicUrl: "http://localhost:3200" },
  });
  await posts.start();
});

afterAll(async () => {
  await posts.shutdown(1000);
  await jobs.shutdown(1000);
  db.$client.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("return paths", () => {
  it("keeps only same-site paths", () => {
    expect(safeReturn("/videos/abc?panel=publish#x")).toBe("/videos/abc?panel=publish#x");
    for (const bad of [
      "//evil.example/x",
      "https://evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "javascript:alert(1)",
      "evil",
      "",
      null,
      undefined,
      "/%0d%0aSet-Cookie:x",
    ]) {
      const out = safeReturn(bad as string);
      expect(out === "/home" || out.startsWith("/%0"), String(bad)).toBe(true);
    }
    expect(withParams("/videos/a?panel=publish#top", { youtube: "connected" })).toBe(
      "/videos/a?panel=publish&youtube=connected#top",
    );
  });

  it("never sends the browser to another site after connecting", async () => {
    const back = await connect("u_other", "//evil.example/steal");
    expect(back).toBe("/home?youtube=connected");
    for (const ret of ["https://evil.example", "/\\evil.example"]) {
      const res = await call("u_other", `/api/youtube/connect?return=${encodeURIComponent(ret)}`);
      // Already at the Free limit: straight back, still to a path on this site.
      expect(res.headers.get("location")).toBe("/home?youtube=limit");
    }
  });
});

describe("connect", () => {
  it("connects the test channel, stores the token encrypted, and reports it", async () => {
    expect(await status("u_free")).toEqual({
      mode: "fake",
      connections: [],
      connectionsLimit: 1,
      canSchedule: false,
    });
    const consent = await startConnect("u_free", "/videos/v-free?panel=publish");
    expect(consent).not.toContain("evil");
    expect(await finishConnect("u_free", consent)).toBe("/videos/v-free?panel=publish&youtube=connected");

    const s = await status("u_free");
    expect(s.connections).toHaveLength(1);
    expect(s.connections[0]).toMatchObject({ title: "Test channel", status: "active", thumbnailUrl: null });
    expect(JSON.stringify(s)).not.toMatch(/refresh|fake-access/);

    const row = (
      await db.select().from(youtubeConnections).where(eq(youtubeConnections.userId, "u_free"))
    )[0]!;
    expect(row.refreshTokenEnc.startsWith("v1.")).toBe(true);
    expect(row.refreshTokenEnc).not.toContain("fake-refresh");
    expect(
      await db.select().from(youtubeOauthStates).where(eq(youtubeOauthStates.userId, "u_free")),
    ).toHaveLength(0);
    expect(
      await db
        .select()
        .from(events)
        .where(and(eq(events.userId, "u_free"), eq(events.name, "youtube_connected"))),
    ).toHaveLength(1);
  });

  it("refuses a used, foreign or made-up state", async () => {
    const consent = await startConnect("u_two");
    // Someone else's browser can't finish it, and the attempt uses it up.
    expect(await finishConnect("u_free", consent)).toBe("/home?youtube=error&reason=state");
    expect(await finishConnect("u_two", consent)).toBe("/home?youtube=error&reason=state");
    expect(
      (await call("u_two", "/api/youtube/callback?code=fake_x&state=made-up")).headers.get("location"),
    ).toBe("/home?youtube=error&reason=state");
    const denied = await startConnect("u_two", "/library");
    const state = new URL(denied, "http://x").searchParams.get("state")!;
    expect(
      (await call("u_two", `/api/youtube/callback?error=access_denied&state=${state}`)).headers.get(
        "location",
      ),
    ).toBe("/library?youtube=error&reason=denied");
  });

  it("stops Free at one channel, before Google and again at the callback", async () => {
    // Already connected: the connect route doesn't go to Google at all.
    const res = await call("u_free", "/api/youtube/connect?return=/home");
    expect(res.headers.get("location")).toBe("/home?youtube=limit");

    // Two consent pages opened before either finished: the second is refused at the callback.
    const a = await startConnect("u_two");
    const b = await startConnect("u_two");
    expect(await finishConnect("u_two", a)).toBe("/home?youtube=connected");
    expect(await finishConnect("u_two", b)).toBe("/home?youtube=limit");
    expect((await status("u_two")).connections).toHaveLength(1);
  });

  it("reconnects an expired channel in place", async () => {
    const before = (await status("u_two")).connections[0]!;
    await db
      .update(youtubeConnections)
      .set({ status: "expired" })
      .where(eq(youtubeConnections.id, before.id));
    expect(await connect("u_two")).toBe("/home?youtube=connected");
    const after = (await status("u_two")).connections;
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: before.id, channelId: before.channelId, status: "active" });
  });

  it("lets Premium connect more channels and schedule", async () => {
    await connect("u_prem");
    await connect("u_prem");
    const s = await status("u_prem");
    expect(s.connections.map((c) => c.title)).toEqual(["Test channel", "Test channel 2"]);
    expect(s).toMatchObject({ connectionsLimit: null, canSchedule: true });
  });
});

describe("publish", () => {
  it("uploads with live progress, then publishes", async () => {
    const video = await readyVideo("u_free", "v-free");
    const conn = (await status("u_free")).connections[0]!;
    const res = await call("u_free", `/api/videos/${video}/publish`, { body: request(conn.id) });
    expect(res.status).toBe(201);
    const created = (await res.json()) as Publish;
    expect(created).toMatchObject({
      videoId: video,
      connectionId: conn.id,
      channelTitle: "Test channel",
      status: "queued",
      privacy: "public",
      title: "How bees talk",
      fake: true,
      bytesTotal: 300_000,
    });

    const seen = await streamUntilDone("u_free", created.id);
    const statuses = seen.map((e) => e.publish.status);
    expect(statuses).toContain("uploading");
    expect(statuses).toContain("processing");
    expect(seen.at(-1)).toMatchObject({
      type: "done",
      publish: {
        status: "published",
        url: null,
        studioUrl: null,
        fake: true,
        bytesSent: 300_000,
        error: null,
        thumbnailError: null,
      },
    });
    const sent = seen.filter((e) => e.publish.status === "uploading").map((e) => e.publish.bytesSent);
    expect(sent.length).toBeGreaterThan(2);
    expect([...sent].sort((x, y) => x - y)).toEqual(sent);

    const row = (await db.select().from(videoRows).where(eq(videoRows.id, video)))[0]!;
    expect(row.approvedAt).toBeTruthy();
    expect(row.publishedAt).toBeTruthy();
    expect(row.youtubeVideoId).toBeNull(); // the fake's id isn't a YouTube video
    const p = (await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!;
    expect(p.sessionUriEnc).toBeNull();
    expect((p.requestJson as { language: string; short: boolean }).language).toBe("de");
    expect(
      await db
        .select()
        .from(events)
        .where(and(eq(events.userId, "u_free"), eq(events.name, "video_published"))),
    ).toHaveLength(1);

    const list = (await (await call("u_free", `/api/videos/${video}/publishes`)).json()) as Publish[];
    expect(list.map((x) => x.id)).toEqual([created.id]);
    // A finished stream answers at once.
    expect((await streamUntilDone("u_free", created.id)).map((e) => e.type)).toEqual(["publish", "done"]);
  });

  it("schedules on Premium only, at least 15 minutes ahead", async () => {
    const free = (await status("u_free")).connections[0]!;
    const later = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const res = await call("u_free", "/api/videos/v-free/publish", {
      body: request(free.id, { publishAt: later }),
    });
    expect(res.status).toBe(402);
    expect(((await res.json()) as { paywall: unknown }).paywall).toEqual({
      plan: "free",
      reason: "schedule",
    });

    const video = await readyVideo("u_prem", "v-prem");
    const conn = (await status("u_prem")).connections[0]!;
    const soon = await call("u_prem", `/api/videos/${video}/publish`, {
      body: request(conn.id, { publishAt: new Date(Date.now() + 5 * 60_000).toISOString() }),
    });
    expect(soon.status).toBe(400);
    const notPublic = await call("u_prem", `/api/videos/${video}/publish`, {
      body: request(conn.id, { publishAt: later, privacy: "private" }),
    });
    expect(notPublic.status).toBe(400);

    const ok = await call("u_prem", `/api/videos/${video}/publish`, {
      body: request(conn.id, { publishAt: later }),
    });
    expect(ok.status).toBe(201);
    const created = (await ok.json()) as Publish;
    const seen = await streamUntilDone("u_prem", created.id);
    expect(seen.at(-1)!.publish).toMatchObject({ status: "scheduled", publishAt: later });
    expect(
      await db
        .select()
        .from(events)
        .where(and(eq(events.userId, "u_prem"), eq(events.name, "video_scheduled"))),
    ).toHaveLength(1);
  });

  it("cancels while queued or uploading, not after", async () => {
    const conn = (await status("u_prem")).connections[1]!;
    const video = await readyVideo("u_prem", "v-cancel");
    const created = (await (
      await call("u_prem", `/api/videos/${video}/publish`, { body: request(conn.id) })
    ).json()) as Publish;
    await until(
      async () =>
        (await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!.status === "uploading",
    );
    const res = await call("u_prem", `/api/publishes/${created.id}/cancel`, { method: "POST" });
    expect(res.status).toBe(200);
    expect(((await res.json()) as Publish).status).toBe("cancelled");
    await new Promise((r) => setTimeout(r, 400));
    expect((await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!.status).toBe(
      "cancelled",
    );
    expect((await call("u_prem", `/api/publishes/${created.id}/cancel`, { method: "POST" })).status).toBe(
      409,
    );

    const done = (await (await call("u_free", "/api/videos/v-free/publishes")).json()) as Publish[];
    expect((await call("u_free", `/api/publishes/${done[0]!.id}/cancel`, { method: "POST" })).status).toBe(
      409,
    );
  });

  it("refuses unfinished videos, expired connections and duplicates in flight", async () => {
    const projectId = await ensureUserProject(db, "u_two");
    await db.insert(videoRows).values({
      id: "v-draft",
      projectId,
      inputJson: {},
      status: "failed",
      format: "short",
      style: "cartoon-story",
    });
    fs.mkdirSync(path.join(runsDir, "v-draft"), { recursive: true });
    const conn = (await status("u_two")).connections[0]!;
    expect((await call("u_two", "/api/videos/v-draft/publish", { body: request(conn.id) })).status).toBe(409);

    await readyVideo("u_two", "v-two");
    expect(
      (
        await call("u_two", "/api/videos/v-two/publish", {
          body: { ...request(conn.id), madeForKids: undefined },
        })
      ).status,
    ).toBe(400);
    expect(
      (await call("u_two", "/api/videos/v-two/publish", { body: request(conn.id, { title: "<b>" }) })).status,
    ).toBe(400);
    await db.update(youtubeConnections).set({ status: "expired" }).where(eq(youtubeConnections.id, conn.id));
    expect((await call("u_two", "/api/videos/v-two/publish", { body: request(conn.id) })).status).toBe(409);
    await db.update(youtubeConnections).set({ status: "active" }).where(eq(youtubeConnections.id, conn.id));

    expect((await call("u_two", "/api/videos/v-two/publish", { body: request(conn.id) })).status).toBe(201);
    expect((await call("u_two", "/api/videos/v-two/publish", { body: request(conn.id) })).status).toBe(409);
  });

  it("keeps everything to its owner: other users' ids are 404", async () => {
    const mine = (await (await call("u_free", "/api/videos/v-free/publishes")).json()) as Publish[];
    const pub = mine[0]!.id;
    const theirConn = (await status("u_prem")).connections[0]!;
    const ownConn = (await status("u_other")).connections[0]!;
    await readyVideo("u_other", "v-other");

    expect((await call("u_other", `/api/publishes/${pub}/events`)).status).toBe(404);
    expect((await call("u_other", `/api/publishes/${pub}/cancel`, { method: "POST" })).status).toBe(404);
    expect((await call("u_other", "/api/videos/v-free/publishes")).status).toBe(404);
    expect((await call("u_other", "/api/videos/v-free/publish", { body: request(ownConn.id) })).status).toBe(
      404,
    );
    expect(
      (await call("u_other", "/api/videos/v-other/publish", { body: request(theirConn.id) })).status,
    ).toBe(404);
    expect(
      (await call("u_other", `/api/youtube/connections/${theirConn.id}`, { method: "DELETE" })).status,
    ).toBe(404);
    expect((await status("u_other")).connections.map((c) => c.id)).toEqual([ownConn.id]);
  });

  it("disconnects: the row goes, posts keep the channel's name", async () => {
    const conn = (await status("u_free")).connections[0]!;
    expect((await call("u_free", `/api/youtube/connections/${conn.id}`, { method: "DELETE" })).status).toBe(
      204,
    );
    expect((await status("u_free")).connections).toEqual([]);
    const list = (await (await call("u_free", "/api/videos/v-free/publishes")).json()) as Publish[];
    expect(list[0]).toMatchObject({ connectionId: null, channelTitle: "Test channel", status: "published" });
    expect(
      await db
        .select()
        .from(events)
        .where(and(eq(events.userId, "u_free"), eq(events.name, "youtube_disconnected"))),
    ).toHaveLength(1);
  });
});

describe("restart", () => {
  it("resumes an upload the last server left halfway", async () => {
    const conn = (await status("u_prem")).connections[1]!;
    const video = await readyVideo("u_prem", "v-resume");
    const created = (await (
      await call("u_prem", `/api/videos/${video}/publish`, { body: request(conn.id) })
    ).json()) as Publish;
    await until(
      async () => (await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!.bytesSent > 0,
    );
    await posts.shutdown(1000);
    const halfway = (await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!;
    expect(halfway.status).toBe("uploading");
    expect(halfway.sessionUriEnc?.startsWith("v1.")).toBe(true);

    // A new server on the same database picks it up.
    const next = new PublishQueue({
      db,
      provider: new FakeYouTubeProvider({ uploadMs: 200, processingMs: 50 }),
      cipher: new TokenCipher("token key for tests"),
      runsDir,
    });
    expect(await next.start()).toBeGreaterThanOrEqual(1);
    await until(
      async () =>
        (await db.select().from(publishes).where(eq(publishes.id, created.id)))[0]!.status === "published",
    );
    await next.shutdown(1000);
  });
});
