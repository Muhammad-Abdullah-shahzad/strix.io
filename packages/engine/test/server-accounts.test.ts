/**
 * The engine behind the web app (docs/decisions/phase-5.md §1, §3): the internal key, per-user scoping
 * (another person's video or channel is a 404) and the plan rules (402 with a paywall reason). Runs the
 * real Hono app on a temp database and runs folder; the job executor does nothing.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  and,
  eq,
  events,
  openDb,
  subscriptions,
  usageSummary,
  users,
  videos as videoRows,
  type DB,
} from "@strix/db";
import { getConfig, setConfigForTests } from "../src/config";
import { createApp } from "../src/server/app";
import { HarnessCache } from "../src/server/catalog";
import { ChannelService } from "../src/server/channels";
import { JobQueue } from "../src/server/queue";
import { SettingsStore } from "../src/server/settings";
import { VideoService } from "../src/server/videos";
import { AudioServiceClient } from "../src/providers/audio-service";

const KEY = "test-internal-key-0123456789abcdefghijklmnop";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "strix-accounts-"));
const runsDir = path.join(tmp, "runs");
fs.mkdirSync(path.join(runsDir, ".cache"), { recursive: true });
const input = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "..", "..", "examples", "short-cartoon.json"), "utf8"),
) as Record<string, unknown>;
const hourAgo = new Date(Date.now() - 3_600_000).toISOString();

let db: DB;
let queue: JobQueue;
let app: ReturnType<typeof createApp>;

/** A request as the web app's forwarder sends it. */
function call(
  user: string | null,
  p: string,
  init: { method?: string; body?: unknown; key?: string | null; headers?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { ...init.headers };
  const key = init.key === undefined ? KEY : init.key;
  if (key !== null) headers["x-strix-internal"] = key;
  if (user) headers["x-strix-user"] = user;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  return app.request(p, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
const make = (user: string, extra: Record<string, unknown> = {}, watermark?: boolean) =>
  call(user, "/api/videos", {
    body: { input: { ...input, ...extra }, ...(watermark === undefined ? {} : { watermark }) },
  });
const paywall = async (res: Response) =>
  ((await res.json()) as { paywall?: { reason: string; style?: string } }).paywall;

beforeAll(async () => {
  setConfigForTests({ runsDir, cacheDir: path.join(runsDir, ".cache") });
  const cfg = getConfig();
  db = await openDb(`file:${path.join(tmp, "test.db")}`);
  for (const id of ["u_a", "u_b", "u_c", "u_p"]) {
    await db.insert(users).values({ id, email: `${id}@strix.test`, createdAt: hourAgo });
  }
  await db.insert(subscriptions).values({
    id: "sub_p",
    userId: "u_p",
    provider: "test",
    providerSubId: "test_p",
    plan: "premium",
    interval: "month",
    status: "active",
    periodEnd: new Date(Date.now() + 20 * 86_400_000).toISOString(),
  });
  await db.update(users).set({ plan: "premium" }).where(eq(users.id, "u_p"));

  let videos: VideoService | null = null;
  queue = new JobQueue(
    db,
    async () => undefined,
    (id) => videos!.styleOf(id),
  );
  videos = new VideoService(cfg, db, queue);
  app = createApp({
    cfg,
    db,
    queue,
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
    onHarnessChange: () => undefined,
  });
});

afterAll(async () => {
  await queue.shutdown(1000);
  db.$client.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("internal key and user", () => {
  it("answers only the web app's server, for a known user", async () => {
    expect((await call(null, "/api/health", { key: null })).status).toBe(200);
    expect((await call("u_a", "/api/status", { key: null })).status).toBe(401);
    expect((await call("u_a", "/api/status", { key: "wrong" })).status).toBe(401);
    expect((await call("u_a", "/api/status", { key: KEY.slice(0, -1) })).status).toBe(401);
    expect((await call("u_a", "/api/videos", { key: null })).status).toBe(401);
    expect((await call("u_a", "/files/x/final.mp4", { key: null })).status).toBe(401);
    expect((await call(null, "/api/videos")).status).toBe(401);
    expect((await call("u_nobody", "/api/videos")).status).toBe(401);
    expect((await call("u_a", "/api/videos")).status).toBe(200);
  });

  it("keeps the style previews public and refuses other sites", async () => {
    expect((await call(null, "/previews/toon-3d.jpg", { key: null })).status).toBe(404);
    expect((await call("u_a", "/api/videos", { headers: { origin: "https://evil.example" } })).status).toBe(
      403,
    );
    expect((await call("u_a", "/api/videos", { headers: { host: "evil.example" } })).status).toBe(403);
  });
});

describe("plan rules", () => {
  it("free: locked style, then watermark, then the lifetime video count", async () => {
    const locked = await make("u_a", { style: "toon-3d" }, false);
    expect(locked.status).toBe(402);
    expect(await paywall(locked)).toEqual({ plan: "free", reason: "locked-style", style: "toon-3d" });

    const noMark = await make("u_a", {}, false);
    expect(noMark.status).toBe(402);
    expect((await paywall(noMark))?.reason).toBe("watermark");

    // Bad input is a 400 before any plan rule.
    expect((await make("u_a", { format: "nope", style: "toon-3d" })).status).toBe(400);

    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const res = await make("u_a", {}, i === 0 ? true : undefined);
      expect(res.status).toBe(201);
      ids.push(((await res.json()) as { id: string }).id);
    }
    const over = await make("u_a");
    expect(over.status).toBe(402);
    expect((await paywall(over))?.reason).toBe("video-limit");

    // Free videos always carry the watermark, and each one is recorded.
    const made = await db
      .select()
      .from(events)
      .where(and(eq(events.userId, "u_a"), eq(events.name, "video_generated")));
    expect(made).toHaveLength(3);
    expect(made.every((e) => (e.propsJson as { watermark?: boolean }).watermark === true)).toBe(true);
    const rows = await db
      .select({ watermark: videoRows.watermark })
      .from(videoRows)
      .where(eq(videoRows.id, ids[0]!));
    expect(rows[0]?.watermark).toBe(true);

    // A failed or cancelled video doesn't count.
    await db.update(videoRows).set({ status: "failed" }).where(eq(videoRows.id, ids[0]!));
    expect((await usageSummary(db, "u_a")).videosUsed).toBe(2);
    expect((await make("u_a")).status).toBe(201);
    expect((await make("u_a")).status).toBe(402);
  });

  it("free: a duplicate is a new video and counts", async () => {
    const first = (await (await make("u_c")).json()) as { id: string };
    expect((await call("u_c", `/api/videos/${first.id}/duplicate`, { body: {} })).status).toBe(201);
    expect((await call("u_c", `/api/videos/${first.id}/duplicate`, { body: {} })).status).toBe(201);
    const over = await call("u_c", `/api/videos/${first.id}/duplicate`, { body: {} });
    expect(over.status).toBe(402);
    expect((await paywall(over))?.reason).toBe("video-limit");
    const locked = await call("u_b", `/api/videos/${first.id}/duplicate`, {
      body: { patch: { style: "toon-3d" } },
    });
    expect(locked.status).toBe(404); // someone else's video, before any plan rule
  });

  it("free: one channel", async () => {
    expect((await call("u_b", "/api/channels", { body: { name: "Bees" } })).status).toBe(201);
    const second = await call("u_b", "/api/channels", { body: { name: "Wasps" } });
    expect(second.status).toBe(402);
    expect(await paywall(second)).toEqual({ plan: "free", reason: "channel-limit" });
    expect((await call("u_b", "/api/channels", { body: { name: "" } })).status).toBe(400);
  });

  it("premium: every style, no watermark when asked, more channels", async () => {
    const res = await make("u_p", { style: "toon-3d" }, false);
    expect(res.status).toBe(201);
    const ev = await db
      .select()
      .from(events)
      .where(and(eq(events.userId, "u_p"), eq(events.name, "video_generated")));
    expect((ev[0]?.propsJson as { watermark?: boolean }).watermark).toBe(false);
    // Premium without a word about the watermark: none.
    const plain = (await (await make("u_p")).json()) as { id: string };
    expect(
      (await db.select({ w: videoRows.watermark }).from(videoRows).where(eq(videoRows.id, plain.id)))[0]?.w,
    ).toBe(false);
    expect((await call("u_p", "/api/channels", { body: { name: "One" } })).status).toBe(201);
    expect((await call("u_p", "/api/channels", { body: { name: "Two" } })).status).toBe(201);
    const usage = await usageSummary(db, "u_p");
    expect(usage).toMatchObject({
      plan: "premium",
      period: "month",
      videosUsed: 2,
      videosLimit: 60,
      channelsUsed: 2,
      channelsLimit: null,
    });
  });
});

describe("scoping", () => {
  it("shows each person only their own videos, files and channels (404 otherwise)", async () => {
    const mine = (await (await call("u_a", "/api/videos")).json()) as { id: string }[];
    const theirs = (await (await call("u_b", "/api/videos")).json()) as { id: string }[];
    expect(mine.length).toBeGreaterThan(0);
    expect(theirs).toEqual([]);
    const id = mine[0]!.id;
    fs.writeFileSync(path.join(runsDir, id, "final.mp4"), Buffer.alloc(300, 1));

    expect((await call("u_a", `/api/videos/${id}`)).status).toBe(200);
    expect((await call("u_a", `/files/${id}/final.mp4`, { headers: { range: "bytes=0-9" } })).status).toBe(
      206,
    );
    for (const [method, p, body] of [
      ["GET", `/api/videos/${id}`],
      ["GET", `/api/videos/${id}/events`],
      ["GET", `/files/${id}/final.mp4`],
      ["POST", `/api/videos/${id}/cancel`, {}],
      ["POST", `/api/videos/${id}/retry`, {}],
      ["POST", `/api/videos/${id}/duplicate`, {}],
      ["PATCH", `/api/videos/${id}/scenes/0`, { narration: "Hi" }],
    ] as const) {
      const res = await call("u_b", p, { method, body });
      expect(res.status, `${method} ${p}`).toBe(404);
    }

    const channel = (await (await call("u_p", "/api/channels")).json()) as { id: string }[];
    const chId = channel[0]!.id;
    expect((await call("u_b", `/api/channels/${chId}`)).status).toBe(404);
    expect(
      (await call("u_b", `/api/channels/${chId}`, { method: "PUT", body: { name: "Mine now" } })).status,
    ).toBe(404);
    expect((await call("u_b", `/api/channels/${chId}`, { method: "DELETE" })).status).toBe(404);
    const bList = (await (await call("u_b", "/api/channels")).json()) as { id: string }[];
    expect(bList.map((c) => c.id)).not.toContain(chId);
    expect((await call("u_p", `/api/channels/${chId}`)).status).toBe(200);
  });
});
