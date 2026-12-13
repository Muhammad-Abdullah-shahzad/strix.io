import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  accountPlan,
  ActiveTestJobsError,
  addMonths,
  adoptLocalLibrary,
  billingMonth,
  channelProfiles,
  ensureUserProject,
  eq,
  events,
  isTestEmail,
  jobs,
  LOCAL_PROJECT_ID,
  LOCAL_USER,
  openDb,
  projects,
  purgeTestAccounts,
  readOrCreateSecret,
  recordEvent,
  scenes,
  sessions,
  subscriptions,
  usageSummary,
  userProjectId,
  users,
  videos,
  type DB,
} from "../src";

let dir: string;
let db: DB;

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-accounts-"));
  db = await openDb(`file:${path.join(dir, "test.db")}`);
});
afterEach(() => {
  db.$client.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const iso = (s: string) => new Date(s).toISOString();

async function addUser(id: string, email: string, createdAt = "2026-12-01T00:00:00.000Z") {
  await db.insert(users).values({ id, email, name: id, createdAt, updatedAt: createdAt });
  return ensureUserProject(db, id);
}

let n = 0;
async function addVideo(projectId: string, opts: { status?: string; createdAt?: string; style?: string } = {}) {
  const id = `v${++n}`;
  await db.insert(videos).values({
    id,
    projectId,
    inputJson: {},
    status: opts.status ?? "ready",
    format: "short",
    style: opts.style ?? "kinetic-explainer",
    createdAt: opts.createdAt ?? "2026-12-05T00:00:00.000Z",
  });
  return id;
}

async function ownerOf(table: typeof projects | typeof channelProfiles, id: string) {
  return (await db.select({ userId: table.userId }).from(table).where(eq(table.id, id)))[0]?.userId;
}

describe("adoption", () => {
  it("the first real account adopts local-dev's projects (and their videos), channels and events, and becomes the owner", async () => {
    const legacy = await addVideo(LOCAL_PROJECT_ID);
    await db.insert(channelProfiles).values({ id: "ch1", userId: LOCAL_USER.id, name: "History" });
    await recordEvent(db, LOCAL_USER.id, "video_generated", { videoId: legacy });

    await addUser("tester", "builder@strix.test");
    expect(await adoptLocalLibrary(db, { id: "tester", email: "builder@strix.test" })).toBe(false);
    expect(await ownerOf(projects, LOCAL_PROJECT_ID)).toBe(LOCAL_USER.id);

    await addUser("alice", "alice@example.com");
    expect(await adoptLocalLibrary(db, { id: "alice", email: "alice@example.com" })).toBe(true);
    expect(await ownerOf(projects, LOCAL_PROJECT_ID)).toBe("alice");
    expect(await ownerOf(channelProfiles, "ch1")).toBe("alice");
    expect((await db.select().from(events))[0]?.userId).toBe("alice");
    expect((await db.select().from(users).where(eq(users.id, "alice")))[0]?.owner).toBe(true);

    // A second account adopts nothing.
    await addUser("bob", "bob@example.com");
    expect(await adoptLocalLibrary(db, { id: "bob", email: "bob@example.com" })).toBe(false);
    expect(await ownerOf(projects, LOCAL_PROJECT_ID)).toBe("alice");
  });

  it("two sign-ups at once: only one becomes the owner", async () => {
    await addUser("a", "a@example.com");
    await addUser("b", "b@example.com");
    const results = await Promise.all([adoptLocalLibrary(db, { id: "a", email: "a@example.com" }), adoptLocalLibrary(db, { id: "b", email: "b@example.com" })]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await db.select().from(users).where(eq(users.owner, true))).length).toBe(1);
  });

  it("knows test emails", () => {
    expect(isTestEmail("Builder@STRIX.test ")).toBe(true);
    expect(isTestEmail("me@strix.testing.com")).toBe(false);
    expect(isTestEmail("me@example.com")).toBe(false);
  });
});

describe("purge of test accounts", () => {
  it("deletes @strix.test accounts with their sessions, videos, jobs, channels, subscriptions and events, and nothing else", async () => {
    const mine = await addUser("alice", "alice@example.com");
    const keep = await addVideo(mine);
    const p = await addUser("t1", "one@strix.test");
    const doomed = await addVideo(p);
    await db.insert(jobs).values({ id: `${doomed}#1`, videoId: doomed, status: "succeeded" });
    await db.insert(scenes).values({ id: `${doomed}-s0`, videoId: doomed, idx: 0, narration: "x" });
    await db.insert(channelProfiles).values({ id: "ch-t", userId: "t1", name: "Test" });
    await db.insert(subscriptions).values({ id: "sub-t", userId: "t1", provider: "test", providerSubId: "x", plan: "premium", status: "active" });
    await db.insert(sessions).values({ id: "s-t", userId: "t1", token: "tok", expiresAt: iso("2030-01-01") });
    await recordEvent(db, "t1", "signup");
    await recordEvent(db, "alice", "signup");

    const res = await purgeTestAccounts(db);
    expect(res).toMatchObject({ emails: ["one@strix.test"], videoIds: [doomed], channels: 1, subscriptions: 1, events: 1, sessions: 1, handedBack: false });
    expect((await db.select().from(users)).map((u) => u.id).sort()).toEqual(["alice", "local-dev"]);
    expect((await db.select().from(videos)).map((v) => v.id)).toEqual([keep]);
    expect(await db.select().from(jobs)).toEqual([]);
    expect(await db.select().from(scenes)).toEqual([]);
    expect((await db.select().from(events)).map((e) => e.userId)).toEqual(["alice"]);
    expect(await purgeTestAccounts(db)).toMatchObject({ emails: [], videoIds: [] });
  });

  it("refuses while a test video is being made (unless forced)", async () => {
    const p = await addUser("t1", "one@strix.test");
    const v = await addVideo(p, { status: "generating" });
    await db.insert(jobs).values({ id: `${v}#1`, videoId: v, status: "running" });
    await expect(purgeTestAccounts(db)).rejects.toBeInstanceOf(ActiveTestJobsError);
    expect((await purgeTestAccounts(db, { force: true })).videoIds).toEqual([v]);
  });

  it("a test account that had adopted the library hands it back to local-dev, so the owner's first account adopts it", async () => {
    const legacy = await addVideo(LOCAL_PROJECT_ID);
    await addUser("t1", "one@strix.test");
    // Before @strix.test was never-owner: simulate an adoption by a test account.
    await db.update(users).set({ owner: true }).where(eq(users.id, "t1"));
    await db.update(projects).set({ userId: "t1" }).where(eq(projects.id, LOCAL_PROJECT_ID));
    const own = await addVideo(userProjectId("t1"));

    const res = await purgeTestAccounts(db);
    expect(res.handedBack).toBe(true);
    expect(await ownerOf(projects, LOCAL_PROJECT_ID)).toBe(LOCAL_USER.id);
    const left = (await db.select().from(videos)).map((v) => v.id);
    expect(left).toContain(legacy);
    expect(left).toContain(own); // its own project went back too: kept, not deleted

    await addUser("owner", "owner@example.com");
    expect(await adoptLocalLibrary(db, { id: "owner", email: "owner@example.com" })).toBe(true);
    expect(await ownerOf(projects, LOCAL_PROJECT_ID)).toBe("owner");
  });
});

describe("plans and usage", () => {
  it("free: counts the account's videos for its whole life, not failed or cancelled ones, nor the adopted library", async () => {
    const p = await addUser("alice", "alice@example.com", "2026-12-01T00:00:00.000Z");
    await addVideo(LOCAL_PROJECT_ID, { createdAt: "2026-11-01T00:00:00.000Z" });
    await db.update(projects).set({ userId: "alice" }).where(eq(projects.id, LOCAL_PROJECT_ID)); // adopted, made before the account
    await addVideo(p, { status: "ready" });
    await addVideo(p, { status: "generating" });
    await addVideo(p, { status: "queued" });
    await addVideo(p, { status: "failed" });
    await addVideo(p, { status: "cancelled" });
    await db.insert(channelProfiles).values({ id: "c1", userId: "alice", name: "One" });
    const u = await usageSummary(db, "alice", new Date("2026-12-10T00:00:00Z"));
    expect(u).toMatchObject({ plan: "free", videosUsed: 3, videosLimit: 3, period: "lifetime", periodEnd: null, channelsUsed: 1, channelsLimit: 1 });
  });

  it("premium: counts the current billing month; a cancelling plan stays Premium until its period ends, then reads as free", async () => {
    const p = await addUser("alice", "alice@example.com", "2026-01-01T00:00:00.000Z");
    await db.insert(subscriptions).values({
      id: "s1",
      userId: "alice",
      provider: "test",
      providerSubId: "t",
      plan: "premium",
      interval: "year",
      status: "active",
      periodEnd: "2027-03-15T10:00:00.000Z",
    });
    await addVideo(p, { createdAt: "2026-11-20T00:00:00.000Z" }); // previous billing month
    await addVideo(p, { createdAt: "2026-11-16T00:00:00.000Z" });
    await addVideo(p, { createdAt: "2026-11-14T00:00:00.000Z" }); // the month before
    const now = new Date("2026-12-10T00:00:00Z");
    const u = await usageSummary(db, "alice", now);
    expect(u).toMatchObject({ plan: "premium", videosUsed: 2, videosLimit: 60, period: "month", periodEnd: "2026-12-15T10:00:00.000Z", channelsLimit: null });
    expect(u.periodStart).toBe("2026-11-15T10:00:00.000Z");

    await db.update(subscriptions).set({ status: "cancelling" }).where(eq(subscriptions.id, "s1"));
    expect((await accountPlan(db, "alice", now)).plan).toBe("premium");
    const after = await accountPlan(db, "alice", new Date("2027-03-16T00:00:00Z"));
    expect(after.plan).toBe("free");
    expect(after.subscription?.status).toBe("cancelled");
    await db.update(subscriptions).set({ status: "paused" }).where(eq(subscriptions.id, "s1"));
    expect((await accountPlan(db, "alice", now)).plan).toBe("free");
  });

  it("month arithmetic clamps to the end of short months", () => {
    expect(addMonths(new Date("2026-01-31T12:00:00Z"), 1).toISOString()).toBe("2026-02-28T12:00:00.000Z");
    expect(addMonths(new Date("2026-03-31T12:00:00Z"), -1).toISOString()).toBe("2026-02-28T12:00:00.000Z");
    expect(addMonths(new Date("2026-12-15T00:00:00Z"), 12).toISOString()).toBe("2027-12-15T00:00:00.000Z");
    expect(billingMonth(new Date("2027-01-31T00:00:00Z"), new Date("2026-12-31T12:00:00Z"))).toEqual({
      start: new Date("2026-12-31T00:00:00Z"),
      end: new Date("2027-01-31T00:00:00Z"),
    });
    expect(billingMonth(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-02T00:00:00Z"))).toBeNull();
  });
});

describe("local secrets", () => {
  it("prefers the environment, else creates the file once and reads it back", () => {
    expect(readOrCreateSecret(dir, "k", "  from-env ")).toBe("from-env");
    const a = readOrCreateSecret(dir, "k");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(readOrCreateSecret(dir, "k")).toBe(a);
    expect(fs.readFileSync(path.join(dir, ".strix", "k"), "utf8").trim()).toBe(a);
  });
});
