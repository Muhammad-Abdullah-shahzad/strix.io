/**
 * The calendar's planner (docs/decisions/phase-5.md §9) with a fake clock, a fake job runner and the fake
 * YouTube: make-ahead timing, ready → scheduled → published, the late-post rule, too-late and missed,
 * the one retry, never posting twice (also across a restart), plan limits and the paused reasons.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  and,
  calendarEntries,
  eq,
  events,
  publishes,
  videos as videoRows,
  youtubeConnections,
} from "@strix/db";
import { automationState } from "../src/calendar/planner";
import { nextPacificMidnight } from "../src/calendar/dates";
import { YouTubeError } from "../src/publish/provider";
import { DAY, HOUR, makeBench } from "./calendar-harness";

let b: Awaited<ReturnType<typeof makeBench>>;

beforeAll(async () => {
  b = await makeBench("planner");
});
afterAll(async () => {
  await b.close();
});

/** One planner pass after the render queue has finished what it had. */
async function settle() {
  await b.jobs.idle();
  await b.planner.tick();
}

const eventsOf = async (userId: string, name: string) =>
  (
    await b.db
      .select()
      .from(events)
      .where(and(eq(events.userId, userId), eq(events.name, name)))
  ).map((e) => e.propsJson as Record<string, unknown>);
const postsOf = async (videoId: string) =>
  b.db.select().from(publishes).where(eq(publishes.videoId, videoId));

describe("making ahead", () => {
  it("makes a day's video makeAheadDays before its time, and not earlier", async () => {
    const u = await b.addUser("p_ahead", "premium");
    await b.setSettings(u, { autoMake: true, makeAheadDays: 2 });
    const id = await b.addDay(u, b.clock.t + 3 * DAY);

    await b.planner.tick();
    expect((await b.day(id)).status).toBe("planned");

    b.clock.t += 1.5 * DAY; // now 1.5 days before
    await b.planner.tick();
    const making = await b.day(id);
    expect(making).toMatchObject({ status: "making", makeAttempts: 1 });
    expect(making.videoId).toBeTruthy();
    const generated = await eventsOf(u, "video_generated");
    expect(generated.at(-1)).toMatchObject({ videoId: making.videoId, calendarEntryId: id, auto: true });

    await settle();
    expect((await b.day(id)).status).toBe("ready");
    expect(await eventsOf(u, "calendar_video_made")).toHaveLength(1);
    // autoPost is off: nothing goes to YouTube.
    expect(await postsOf(making.videoId!)).toHaveLength(0);
  });

  it("uses the day's topic, the settings' style and format, and the channel preset", async () => {
    const u = await b.addUser("p_input", "premium");
    await b.setSettings(u, { autoMake: true, style: "cartoon-story", format: "long" });
    const id = await b.addDay(u, b.clock.t + HOUR, { topic: "Why octopuses taste with their arms" });
    await b.planner.tick();
    const row = await b.day(id);
    const video = (await b.db.select().from(videoRows).where(eq(videoRows.id, row.videoId!)))[0]!;
    expect(video.inputJson).toMatchObject({
      topic: "Why octopuses taste with their arms",
      style: "cartoon-story",
      format: "long",
      scriptMode: "ai-full",
    });
    await settle();
  });
});

describe("posting", () => {
  it("uploads a ready video as private with its publish time, then follows it to scheduled and published", async () => {
    const u = await b.addUser("p_post", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn, madeForKids: false });
    const at = b.clock.t + DAY;
    const id = await b.addDay(u, at);

    await b.planner.tick(); // making
    await settle(); // ready → the post is queued
    const ready = await b.day(id);
    expect(ready.status).toBe("ready");
    expect(ready.publishId).toBeTruthy();
    const pub = await b.postDone(ready.publishId!);
    expect(pub.status).toBe("scheduled");
    // Private until its time: the upload carries publishAt and YouTube makes it public then.
    const upload = b.provider.uploads.at(-1)!;
    expect(upload).toMatchObject({
      privacy: "public",
      publishAt: new Date(at).toISOString(),
      madeForKids: false,
      title: "Why Venice floats on trees",
    });
    await b.planner.tick();
    expect((await b.day(id)).status).toBe("scheduled");
    expect(await eventsOf(u, "calendar_video_scheduled")).toHaveLength(1);

    await b.planner.tick();
    expect(await postsOf(ready.videoId!)).toHaveLength(1);

    b.clock.t = at + 60_000;
    await b.planner.tick();
    expect((await b.day(id)).status).toBe("published");
    b.clock.t = Date.now();
  });

  it("posts right away (public) when the video is ready under 15 minutes before its time or up to 6 hours after", async () => {
    const u = await b.addUser("p_late", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn });
    const soon = await b.addDay(u, b.clock.t + 5 * 60_000);
    const late = await b.addDay(u, b.clock.t - 2 * HOUR);

    await b.planner.tick();
    expect((await b.day(soon)).status).toBe("making");
    expect((await b.day(late)).status).toBe("making");
    await settle();
    for (const id of [soon, late]) {
      const row = await b.day(id);
      expect(row.status).toBe("ready");
      const pub = await b.postDone(row.publishId!);
      expect(pub).toMatchObject({ status: "published", publishAt: null, privacy: "public" });
    }
    await b.planner.tick();
    expect((await b.day(soon)).status).toBe("published");
    expect((await b.day(late)).status).toBe("published");
    const scheduled = await eventsOf(u, "calendar_video_scheduled");
    expect(scheduled.every((e) => e.postedNow === true)).toBe(true);
  });

  it("fails a video ready more than 6 hours after its time (too-late), and marks a day with no video missed", async () => {
    const u = await b.addUser("p_too_late", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: false, connectionId: conn });
    const at = b.clock.t + HOUR;
    const id = await b.addDay(u, at);
    await b.planner.tick();
    await settle();
    expect((await b.day(id)).status).toBe("ready");

    b.clock.t = at + 7 * HOUR;
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn });
    const missed = await b.addDay(u, b.clock.t - 7 * HOUR, { date: "2026-01-01" });
    await b.planner.tick();
    expect(await b.day(id)).toMatchObject({ status: "failed", errorCode: "too-late" });
    expect(await b.day(missed)).toMatchObject({ status: "missed", videoId: null });
    expect(await postsOf((await b.day(id)).videoId!)).toHaveLength(0);
    b.clock.t = Date.now();
  });
});

describe("failures", () => {
  it("retries a failed make once by itself", async () => {
    const u = await b.addUser("p_retry", "premium");
    await b.setSettings(u, { autoMake: true });
    const id = await b.addDay(u, b.clock.t + HOUR);
    b.failures = 1;
    await b.planner.tick();
    const first = await b.day(id);
    await settle(); // the job failed: the planner queues a retry of the same video
    expect(await b.day(id)).toMatchObject({ status: "making", makeAttempts: 2, videoId: first.videoId });
    await settle();
    expect((await b.day(id)).status).toBe("ready");
  });

  it("fails the day after the second failure", async () => {
    const u = await b.addUser("p_fail", "premium");
    await b.setSettings(u, { autoMake: true });
    const id = await b.addDay(u, b.clock.t + HOUR);
    b.failures = 2;
    await b.planner.tick();
    await settle();
    await settle();
    const row = await b.day(id);
    expect(row).toMatchObject({ status: "failed", errorCode: "make-failed" });
    expect(row.error).toContain("failed twice");
  });

  it("a used-up allowance fails the day with video-limit once, without trying again", async () => {
    const u = await b.addUser("p_full", "premium");
    await b.setSettings(u, { autoMake: true });
    const project = `default-${u}`;
    await b.db.insert(videoRows).values(
      Array.from({ length: 60 }, (_, i) => ({
        id: `full-${i}`,
        projectId: project,
        inputJson: {},
        status: "ready",
        format: "short",
        style: "kinetic-explainer",
      })),
    );
    const id = await b.addDay(u, b.clock.t + HOUR);
    await b.planner.tick();
    const row = await b.day(id);
    expect(row).toMatchObject({ status: "failed", errorCode: "video-limit", videoId: null });
    expect(row.error).toContain("60 videos this month");
    await b.planner.tick();
    expect((await b.day(id)).updatedAt).toBe(row.updatedAt);
    expect(await eventsOf(u, "video_generated")).toHaveLength(0);
  });

  it("waits for the next day's quota, and for a reconnect, then posts again", async () => {
    const u = await b.addUser("p_quota", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn, makeAheadDays: 4 });
    const id = await b.addDay(u, b.clock.t + 3 * DAY);
    b.provider.failNext = new YouTubeError(
      "quota",
      "Strix's daily YouTube upload limit is used up. Try again tomorrow.",
    );
    await b.planner.tick();
    await settle();
    const first = await b.day(id);
    await b.postDone(first.publishId!);
    await b.planner.tick();
    const waiting = await b.day(id);
    expect(waiting).toMatchObject({ status: "ready", errorCode: "youtube-quota", publishId: null });

    await b.planner.tick();
    expect((await b.db.select().from(publishes).where(eq(publishes.userId, u))).length).toBe(1);

    b.clock.t = nextPacificMidnight(Date.parse(waiting.updatedAt)).getTime() + 60_000;
    b.provider.failNext = new YouTubeError("reconnect", "The YouTube connection expired. Reconnect YouTube.");
    await b.planner.tick();
    const second = await b.day(id);
    expect(second.publishId).toBeTruthy();
    await b.postDone(second.publishId!);
    await b.planner.tick();
    expect(await b.day(id)).toMatchObject({
      status: "ready",
      errorCode: "youtube-reconnect",
      publishId: null,
    });

    await b.planner.tick();
    const third = await b.day(id);
    await b.postDone(third.publishId!);
    await b.planner.tick();
    expect(await b.day(id)).toMatchObject({ status: "scheduled", errorCode: null });
    expect(
      (await b.db.select().from(publishes).where(eq(publishes.userId, u))).map((p) => p.status).sort(),
    ).toEqual(["failed", "failed", "scheduled"]);
    b.clock.t = Date.now();
  });
});

describe("never twice", () => {
  it("follows the post it already made after a restart instead of posting again", async () => {
    const u = await b.addUser("p_restart", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn });
    const id = await b.addDay(u, b.clock.t + DAY);
    await b.planner.tick();
    await settle();
    const ready = await b.day(id);
    expect(ready.publishId).toBeTruthy();
    // The engine stopped right after writing the post, before the day noted it.
    await b.db.update(calendarEntries).set({ publishId: null }).where(eq(calendarEntries.id, id));

    const restarted = b.newPlanner();
    await restarted.tick();
    expect((await b.day(id)).publishId).toBe(ready.publishId);
    expect(await postsOf(ready.videoId!)).toHaveLength(1);
    await b.postDone(ready.publishId!);
    await restarted.tick();
    expect((await b.day(id)).status).toBe("scheduled");
    await restarted.shutdown();
  });

  it("two planners at once still post a day once", async () => {
    const u = await b.addUser("p_twice", "premium");
    const conn = await b.connect(u);
    await b.setSettings(u, { autoMake: true, autoPost: false, connectionId: conn });
    const id = await b.addDay(u, b.clock.t + DAY);
    await b.planner.tick();
    await settle();
    expect((await b.day(id)).status).toBe("ready");

    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn });
    const other = b.newPlanner();
    await Promise.all([b.planner.tick(), other.tick()]);
    await other.tick();
    const row = await b.day(id);
    expect(await postsOf(row.videoId!)).toHaveLength(1);
    expect(row.publishId).toBe((await postsOf(row.videoId!))[0]!.id);
    await other.shutdown();
  });

  it("a day being made is claimed once: Make now on a day the planner just started is refused", async () => {
    const u = await b.addUser("p_claim", "premium");
    await b.setSettings(u, { autoMake: true });
    const id = await b.addDay(u, b.clock.t + HOUR);
    await b.planner.tick();
    const row = await b.day(id);
    expect(row.status).toBe("making");
    const settings = (await import("../src/calendar/store")).settingsOf;
    await expect(b.planner.make(row, (await settings(b.db, u))!, b.clock.t, "now")).rejects.toThrow(
      /already on its way/,
    );
    await settle();
    expect(
      (
        await b.db
          .select()
          .from(videoRows)
          .where(eq(videoRows.projectId, `default-${u}`))
      ).length,
    ).toBe(1);
  });
});

describe("pauses", () => {
  it("names why automation is paused", async () => {
    const free = await b.addUser("f_pause");
    const prem = await b.addUser("p_pause", "premium");
    const row = (values: Record<string, unknown>) =>
      ({
        userId: "x",
        timezone: "UTC",
        postTime: "18:00",
        channelProfileId: null,
        style: "kinetic-explainer",
        format: "short",
        connectionId: null,
        madeForKids: false,
        autoMake: false,
        autoPost: false,
        makeAheadDays: 2,
        updatedAt: "",
        ...values,
      }) as Parameters<typeof automationState>[2];

    expect((await automationState(b.db, prem, null, "fake")).paused).toBe(null);
    expect((await automationState(b.db, prem, row({ autoMake: true }), "fake")).paused).toBe(null);
    expect(await automationState(b.db, free, row({ autoMake: true }), "fake")).toMatchObject({
      paused: "plan",
      canAutomate: false,
      make: false,
    });
    expect((await automationState(b.db, prem, row({ autoPost: true }), "off")).paused).toBe("youtube-off");
    expect((await automationState(b.db, prem, row({ autoPost: true }), "fake")).paused).toBe("no-connection");
    const conn = await b.connect(prem, "expired");
    expect(
      await automationState(b.db, prem, row({ autoMake: true, autoPost: true, connectionId: conn }), "fake"),
    ).toMatchObject({ paused: "youtube-reconnect", make: true, post: false });
    await b.db.update(youtubeConnections).set({ status: "active" }).where(eq(youtubeConnections.id, conn));
    expect(
      await automationState(b.db, prem, row({ autoPost: true, connectionId: conn }), "fake"),
    ).toMatchObject({ paused: null, post: true });
  });

  it("holds posts while the YouTube grant has expired, and posts once it's reconnected", async () => {
    const u = await b.addUser("p_expired", "premium");
    const conn = await b.connect(u, "expired");
    await b.setSettings(u, { autoMake: true, autoPost: true, connectionId: conn });
    const id = await b.addDay(u, b.clock.t + DAY);
    await b.planner.tick();
    await settle();
    expect(await b.day(id)).toMatchObject({ status: "ready", publishId: null });

    await b.db.update(youtubeConnections).set({ status: "active" }).where(eq(youtubeConnections.id, conn));
    await b.planner.tick();
    const row = await b.day(id);
    expect(row.publishId).toBeTruthy();
    await b.postDone(row.publishId!);
  });

  it("does nothing automatic on Free, even with the switches stored on", async () => {
    const u = await b.addUser("f_auto");
    await b.setSettings(u, { autoMake: true });
    const id = await b.addDay(u, b.clock.t + HOUR);
    await b.planner.tick();
    expect((await b.day(id)).status).toBe("planned");
    b.clock.t += 8 * HOUR;
    await b.planner.tick();
    expect((await b.day(id)).status).toBe("missed");
    b.clock.t = Date.now();
  });
});
