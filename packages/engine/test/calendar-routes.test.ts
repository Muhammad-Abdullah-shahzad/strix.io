/**
 * The calendar routes (packages/shared/src/calendar.ts): validation, the schedule paywall for Free, Plan 30
 * days with the fixture AI, editing days (move, swap, skip), Make now and its plan limits, other users' days,
 * deleting a made video and deleting the calendar.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, calendarEntries, countVideos, eq, events, videos as videoRows } from "@strix/db";
import type { CalendarEntry, CalendarSettings, CalendarView, ClearCalendarResult } from "@strix/shared";
import { addDays, publishAtFor, todayIn } from "../src/calendar/dates";
import { autoStyles, rotateStyles, usableDays } from "../src/calendar/plan";
import { makeBench } from "./calendar-harness";

let b: Awaited<ReturnType<typeof makeBench>>;
const ZONE = "America/New_York";
let today: string;

beforeAll(async () => {
  b = await makeBench("calendar-routes");
  await b.addUser("u_free");
  await b.addUser("u_prem", "premium");
  await b.addUser("u_other");
  today = todayIn(ZONE);
});
afterAll(async () => {
  await b.close();
});

const json = async <T>(res: Response) => (await res.json()) as T;
const settingsBody = (extra: Record<string, unknown> = {}) => ({
  timezone: ZONE,
  postTime: "18:00",
  style: "kinetic-explainer",
  madeForKids: false,
  ...extra,
});

describe("settings", () => {
  it("must be set before planning, and are checked", async () => {
    const plan = await b.call("u_free", "/api/calendar/plan", {
      body: { startDate: today, theme: "Odd history" },
    });
    expect(plan.status).toBe(409);

    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    expect(view).toEqual({ settings: null, entries: [], canAutomate: false, paused: null });

    const bad = await b.call("u_free", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ timezone: "Mars/Olympus", postTime: "25:00" }),
    });
    expect(bad.status).toBe(400);
    const issues = (await json<{ issues: { path: string }[] }>(bad)).issues.map((i) => i.path);
    expect(issues).toContain("postTime");

    const zone = await b.call("u_free", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ timezone: "Mars/Olympus" }),
    });
    expect(zone.status).toBe(400);
    const noKids = await b.call("u_free", "/api/calendar/settings", {
      method: "PUT",
      body: { timezone: ZONE, style: "kinetic-explainer" },
    });
    expect(noKids.status).toBe(400);
  });

  it("automatic making and posting need Premium (402 schedule) on Free", async () => {
    for (const sw of [{ autoMake: true }, { autoPost: true }]) {
      const res = await b.call("u_free", "/api/calendar/settings", { method: "PUT", body: settingsBody(sw) });
      expect(res.status).toBe(402);
      expect(await res.json()).toMatchObject({ paywall: { reason: "schedule", plan: "free" } });
    }
    const locked = await b.call("u_free", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ style: "toon-3d" }),
    });
    expect(locked.status).toBe(402);
    expect(await locked.json()).toMatchObject({ paywall: { reason: "locked-style" } });

    const ok = await b.call("u_free", "/api/calendar/settings", { method: "PUT", body: settingsBody() });
    expect(ok.status).toBe(200);
    expect(await json<CalendarSettings>(ok)).toMatchObject({
      timezone: ZONE,
      postTime: "18:00",
      format: "short",
      autoMake: false,
      autoPost: false,
      makeAheadDays: 2,
      madeForKids: false,
    });
  });

  it("Premium can switch automation on; posting waits for a connected channel", async () => {
    const noChannel = await b.call("u_prem", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ autoMake: true, autoPost: true }),
    });
    expect(noChannel.status).toBe(200);
    expect(await json<CalendarView>(await b.call("u_prem", "/api/calendar"))).toMatchObject({
      canAutomate: true,
      paused: "no-connection",
    });
    const someoneElses = await b.call("u_prem", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ autoPost: true, connectionId: "ytc_nope" }),
    });
    expect(someoneElses.status).toBe(400);

    const conn = await b.connect("u_prem");
    const res = await b.call("u_prem", "/api/calendar/settings", {
      method: "PUT",
      body: settingsBody({ autoMake: true, autoPost: true, connectionId: conn, makeAheadDays: 3 }),
    });
    expect(res.status).toBe(200);
    const view = await json<CalendarView>(await b.call("u_prem", "/api/calendar"));
    expect(view).toMatchObject({
      canAutomate: true,
      paused: null,
      settings: { autoMake: true, autoPost: true, connectionId: conn },
    });

    // Back to manual for the rest of the file (nothing should be made by itself here).
    await b.call("u_prem", "/api/calendar/settings", { method: "PUT", body: settingsBody() });
  });
});

describe("Plan 30 days", () => {
  it("validates the request", async () => {
    for (const body of [
      {},
      { startDate: "2026-1-1" },
      { startDate: today, days: 3 },
      { startDate: today, days: 31 },
      { startDate: today, productUrl: "ftp://x.example" },
    ]) {
      const res = await b.call("u_free", "/api/calendar/plan", { body });
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    const past = await b.call("u_free", "/api/calendar/plan", {
      body: { startDate: addDays(today, -2), theme: "Odd history" },
    });
    expect(past.status).toBe(400);
    const noTheme = await b.call("u_free", "/api/calendar/plan", { body: { startDate: today } });
    expect(noTheme.status).toBe(400);
  });

  it("plans 30 distinct days at the post time in the user's zone, with product days for a product link", async () => {
    const res = await b.call("u_free", "/api/calendar/plan", {
      body: { startDate: today, theme: "Odd history", productUrl: "https://shop.example/planner" },
    });
    expect(res.status).toBe(200);
    const days = await json<CalendarEntry[]>(res);
    expect(days).toHaveLength(30);
    expect(new Set(days.map((d) => d.topic.toLowerCase())).size).toBe(30);
    expect(days.map((d) => d.date)).toEqual(Array.from({ length: 30 }, (_, i) => addDays(today, i)));
    for (const d of days) {
      expect(d).toMatchObject({
        status: "planned",
        postTime: null,
        style: null,
        format: null,
        videoId: null,
      });
      expect(d.publishAt).toBe(publishAtFor(d.date, "18:00", ZONE));
    }
    const product = days.filter((d) => d.productUrl);
    expect(product.length).toBeGreaterThanOrEqual(5);
    expect(product.every((d) => d.productUrl === "https://shop.example/planner")).toBe(true);
    const ev = await b.db
      .select()
      .from(events)
      .where(and(eq(events.userId, "u_free"), eq(events.name, "calendar_planned")));
    expect(ev[0]?.propsJson).toMatchObject({ days: 30, productDays: product.length });
  });

  it("fills only empty days, or replaces the planned ones when asked", async () => {
    const again = await b.call("u_free", "/api/calendar/plan", {
      body: { startDate: today, theme: "Odd history" },
    });
    expect(await json<CalendarEntry[]>(again)).toEqual([]);

    const replaced = await json<CalendarEntry[]>(
      await b.call("u_free", "/api/calendar/plan", {
        body: { startDate: today, theme: "Odd history", replace: true },
      }),
    );
    expect(replaced).toHaveLength(30);
    expect(replaced.every((d) => d.productUrl === null)).toBe(true);
    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    expect(view.entries.filter((e) => e.date >= today)).toHaveLength(30);
  });

  it("a product campaign needs a readable product page; asked-for styles rotate through the days", async () => {
    const noLink = await b.call("u_prem", "/api/calendar/plan", {
      body: { startDate: today, days: 7, productDays: "all" },
    });
    expect(noLink.status).toBe(400);
    const locked = await b.call("u_free", "/api/calendar/plan", {
      body: {
        startDate: today,
        days: 7,
        replace: true,
        productUrl: "https://shop.example/planner",
        styles: ["pixel-story"],
      },
    });
    expect(locked.status).toBe(402);
    expect(await locked.json()).toMatchObject({ paywall: { reason: "locked-style", style: "pixel-story" } });
    // The bench can't reach shop.example: a campaign about a page Strix can't read is refused, plainly.
    const unread = await b.call("u_prem", "/api/calendar/plan", {
      body: { startDate: today, days: 7, productUrl: "https://shop.example/planner", productDays: "all" },
    });
    expect(unread.status).toBe(422);
    expect(await unread.json()).toMatchObject({ reason: "no-product" });

    const start = addDays(today, 1);
    const body = {
      startDate: start,
      days: 7,
      theme: "Odd history",
      styles: ["cartoon-story", "blocky-3d", "toon-3d"],
    };
    const days = await json<CalendarEntry[]>(await b.call("u_prem", "/api/calendar/plan", { body }));
    expect(days, JSON.stringify(days)).toHaveLength(7);
    expect(days.map((d) => d.style)).toEqual([
      "cartoon-story",
      "blocky-3d",
      "toon-3d",
      "cartoon-story",
      "blocky-3d",
      "toon-3d",
      "cartoon-story",
    ]);

    // "auto" gives every day a style the plan can make, never the same two days running.
    const auto = await json<CalendarEntry[]>(
      await b.call("u_prem", "/api/calendar/plan", { body: { ...body, styles: "auto", replace: true } }),
    );
    expect(auto).toHaveLength(7);
    expect(auto.every((d, i) => d.style && d.style !== auto[i - 1]?.style)).toBe(true);
    for (const d of auto) await b.call("u_prem", `/api/calendar/entries/${d.id}`, { method: "DELETE" });
  });

  it("in a campaign every usable day is a product day; styles rotate evenly from an offset", () => {
    const out = {
      days: [
        { topic: "How the planner saves an hour a day", product: false },
        { topic: "Who the planner is for", product: true },
      ],
    };
    const ctx = { pastTopics: [], bannedTopics: [], productUrl: "https://shop.example/planner" };
    expect(usableDays(out, { ...ctx, allProduct: true }, 2).kept.map((d) => d.product)).toEqual([true, true]);
    expect(usableDays(out, ctx, 2).kept.map((d) => d.product)).toEqual([false, true]);
    expect(rotateStyles(["cartoon-story", "toon-3d"], 3, 1)).toEqual(["toon-3d", "cartoon-story", "toon-3d"]);
    expect(autoStyles("free", "short")).toEqual(["kinetic-explainer", "cartoon-story"]);
    expect(autoStyles("premium", "short")).not.toContain("stick-story");
  });
});

describe("days", () => {
  let first: CalendarEntry;
  let second: CalendarEntry;

  beforeAll(async () => {
    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    [first, second] = view.entries.filter((e) => e.date >= today).slice(0, 2) as [
      CalendarEntry,
      CalendarEntry,
    ];
  });

  it("edits a day's topic, time and style; the time moves its publishAt", async () => {
    const res = await b.call("u_free", `/api/calendar/entries/${first.id}`, {
      method: "PATCH",
      body: { topic: "Why Venice was built on ten million tree trunks", postTime: "09:30", format: "long" },
    });
    expect(res.status).toBe(200);
    const e = await json<CalendarEntry>(res);
    expect(e).toMatchObject({
      topic: "Why Venice was built on ten million tree trunks",
      postTime: "09:30",
      format: "long",
      status: "planned",
    });
    expect(e.publishAt).toBe(publishAtFor(e.date, "09:30", ZONE));
    const bad = await b.call("u_free", `/api/calendar/entries/${first.id}`, {
      method: "PATCH",
      body: { topic: "x", productUrl: "notaurl" },
    });
    expect(bad.status).toBe(400);
  });

  it("moving a day onto another planned day swaps them; the past is refused", async () => {
    const res = await b.call("u_free", `/api/calendar/entries/${first.id}`, {
      method: "PATCH",
      body: { date: second.date },
    });
    expect(res.status).toBe(200);
    const moved = await json<CalendarEntry>(res);
    expect(moved.date).toBe(second.date);
    const other = (await b.db.select().from(calendarEntries).where(eq(calendarEntries.id, second.id)))[0]!;
    expect(other.date).toBe(first.date);
    expect(other.publishAt).toBe(publishAtFor(first.date, "18:00", ZONE));

    const past = await b.call("u_free", `/api/calendar/entries/${first.id}`, {
      method: "PATCH",
      body: { date: addDays(today, -1) },
    });
    expect(past.status).toBe(400);
  });

  it("skips and brings back a day; removes a day; adds one by hand", async () => {
    const skipped = await json<CalendarEntry>(
      await b.call("u_free", `/api/calendar/entries/${second.id}`, {
        method: "PATCH",
        body: { skipped: true },
      }),
    );
    expect(skipped.status).toBe("skipped");
    const edited = await json<CalendarEntry>(
      await b.call("u_free", `/api/calendar/entries/${second.id}`, {
        method: "PATCH",
        body: { topic: "Still skipped, new words" },
      }),
    );
    expect(edited.status).toBe("skipped");
    const back = await json<CalendarEntry>(
      await b.call("u_free", `/api/calendar/entries/${second.id}`, {
        method: "PATCH",
        body: { skipped: false },
      }),
    );
    expect(back.status).toBe("planned");

    expect((await b.call("u_free", `/api/calendar/entries/${second.id}`, { method: "DELETE" })).status).toBe(
      204,
    );
    // After the swap, the first day sits on the second's date and the removed day's date is free.
    const taken = await b.call("u_free", "/api/calendar/entries", {
      body: { date: second.date, topic: "A second video that day" },
    });
    expect(taken.status).toBe(409);
    const added = await b.call("u_free", "/api/calendar/entries", {
      body: { date: first.date, topic: "How tardigrades survive space" },
    });
    expect(added.status).toBe(201);
    expect(await json<CalendarEntry>(added)).toMatchObject({
      status: "planned",
      topic: "How tardigrades survive space",
      productUrl: null,
    });
  });

  it("another user's day is not found", async () => {
    expect(
      (
        await b.call("u_other", `/api/calendar/entries/${first.id}`, {
          method: "PATCH",
          body: { topic: "Mine now" },
        })
      ).status,
    ).toBe(404);
    expect((await b.call("u_other", `/api/calendar/entries/${first.id}/make-now`, { body: {} })).status).toBe(
      404,
    );
    expect((await b.call("u_other", `/api/calendar/entries/${first.id}`, { method: "DELETE" })).status).toBe(
      404,
    );
    const view = await json<CalendarView>(await b.call("u_other", "/api/calendar"));
    expect(view.entries).toEqual([]);
  });
});

describe("Make now", () => {
  it("makes the day's video on Free (it counts), then refuses changes while it's on its way", async () => {
    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    const day = view.entries.find((e) => e.status === "planned")!;
    const res = await b.call("u_free", `/api/calendar/entries/${day.id}/make-now`, { body: {} });
    expect(res.status).toBe(200);
    const making = await json<CalendarEntry>(res);
    expect(making.status).toBe("making");
    expect(making.videoId).toBeTruthy();
    const video = (await b.db.select().from(videoRows).where(eq(videoRows.id, making.videoId!)))[0]!;
    expect(video.watermark).toBe(true);

    expect(
      (
        await b.call("u_free", `/api/calendar/entries/${day.id}`, {
          method: "PATCH",
          body: { topic: "Too late to change" },
        })
      ).status,
    ).toBe(409);
    expect((await b.call("u_free", `/api/calendar/entries/${day.id}`, { method: "DELETE" })).status).toBe(
      409,
    );
    expect((await b.call("u_free", `/api/calendar/entries/${day.id}/make-now`, { body: {} })).status).toBe(
      409,
    );

    await b.jobs.idle();
    await b.planner.tick();
    const after = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    expect(after.entries.find((e) => e.id === day.id)!.status).toBe("ready");
  });

  it("at the Free limit: 402 video-limit, and the day stays as it was", async () => {
    const project = "default-u_free";
    await b.db.insert(videoRows).values(
      [1, 2].map((i) => ({
        id: `free-extra-${i}`,
        projectId: project,
        inputJson: {},
        status: "ready",
        format: "short",
        style: "kinetic-explainer",
      })),
    );
    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    const day = view.entries.find((e) => e.status === "planned")!;
    const res = await b.call("u_free", `/api/calendar/entries/${day.id}/make-now`, { body: {} });
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ paywall: { reason: "video-limit", plan: "free" } });
    const row = (await b.db.select().from(calendarEntries).where(eq(calendarEntries.id, day.id)))[0]!;
    expect(row).toMatchObject({ status: "planned", videoId: null, errorCode: null });
  });
});

describe("Deleting", () => {
  it("deletes a made video: gone from the Library, still counted, and its day can be made again", async () => {
    const view = await json<CalendarView>(await b.call("u_free", "/api/calendar"));
    const day = view.entries.find((e) => e.status === "ready" && e.videoId)!;
    const id = day.videoId!;
    expect((await b.call("u_other", `/api/videos/${id}`, { method: "DELETE" })).status).toBe(404);

    const counted = await countVideos(b.db, "u_free", null);
    expect((await b.call("u_free", `/api/videos/${id}`, { method: "DELETE" })).status).toBe(204);
    expect((await b.call("u_free", `/api/videos/${id}`)).status).toBe(404);
    const library = await json<{ id: string }[]>(await b.call("u_free", "/api/videos"));
    expect(library.map((v) => v.id)).not.toContain(id);
    // Making and deleting doesn't give a video back.
    expect(await countVideos(b.db, "u_free", null)).toBe(counted);

    const after = (await b.db.select().from(calendarEntries).where(eq(calendarEntries.id, day.id)))[0]!;
    expect(after).toMatchObject({
      status: "failed",
      videoId: null,
      errorCode: "make-failed",
      error: "The video was deleted from the Library.",
    });
    expect((await b.call("u_free", `/api/videos/${id}`, { method: "DELETE" })).status).toBe(404);
  });

  it("deletes the calendar: one product's days, then the rest; days on their way stay; other users' days stay", async () => {
    const product = "https://example.com/only-these";
    const taken = new Set(
      (await json<CalendarView>(await b.call("u_free", "/api/calendar"))).entries.map((e) => e.date),
    );
    const open = Array.from({ length: 50 }, (_, i) => addDays(today, i + 1)).filter((d) => !taken.has(d));
    for (const date of open.slice(0, 2)) {
      const res = await b.call("u_free", "/api/calendar/entries", {
        body: { date, topic: "A product day to delete", productUrl: product },
      });
      expect(res.status).toBe(201);
    }
    const onItsWay = (await json<CalendarView>(await b.call("u_free", "/api/calendar"))).entries.find(
      (e) => e.status === "planned" && e.productUrl !== product,
    )!;
    await b.db
      .update(calendarEntries)
      .set({ status: "scheduled" })
      .where(eq(calendarEntries.id, onItsWay.id));
    const othersBefore = (
      await b.db.select().from(calendarEntries).where(eq(calendarEntries.userId, "u_prem"))
    ).length;

    expect((await b.call("u_free", "/api/calendar/clear", { body: { productUrl: "notaurl" } })).status).toBe(
      400,
    );

    const one = await json<ClearCalendarResult>(
      await b.call("u_free", "/api/calendar/clear", { body: { productUrl: product } }),
    );
    expect(one).toEqual({ removed: 2, kept: 0 });

    const all = await json<ClearCalendarResult>(await b.call("u_free", "/api/calendar/clear", { body: {} }));
    expect(all.removed).toBeGreaterThan(0);
    expect(all.kept).toBe(1);
    const range = `/api/calendar?from=${addDays(today, -30)}&to=${addDays(today, 90)}`;
    const left = (await json<CalendarView>(await b.call("u_free", range))).entries;
    expect(left.map((e) => e.id)).toEqual([onItsWay.id]);
    expect(
      (await b.db.select().from(calendarEntries).where(eq(calendarEntries.userId, "u_prem"))).length,
    ).toBe(othersBefore);

    const logged = await b.db
      .select()
      .from(events)
      .where(and(eq(events.userId, "u_free"), eq(events.name, "calendar_cleared")));
    expect(logged).toHaveLength(2);
  });
});
