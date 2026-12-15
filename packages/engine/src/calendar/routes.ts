/**
 * Calendar routes (contract: packages/shared/src/calendar.ts; docs/decisions/phase-5.md §9). Everything is
 * the signed-in user's own: another user's day is a 404. Bodies are checked with the shared zod schemas.
 */
import type { Context, Hono } from "hono";
import {
  accountPlan,
  and,
  calendarEntries,
  calendarSettings,
  eq,
  inArray,
  isNull,
  or,
  recordEvent,
  youtubeConnections,
  type DB,
} from "@strix/db";
import {
  CalendarSettingsInputSchema,
  ClearCalendarRequestSchema,
  EntryInputSchema,
  EntryPatchSchema,
  IMPLEMENTED_STYLES,
  PLANS,
  PlanRequestSchema,
  planAllowsStyle,
  type Style,
  type CalendarEntry,
  type CalendarSettings,
  type CalendarView,
  type ClearCalendarResult,
  type ProductBrief,
} from "@strix/shared";
import type { EngineConfig } from "../config";
import { createLLMProvider, LLMError } from "../providers/llm";
import { llmParamsOf } from "../server/create-video";
import { HttpError, paywallError, readBody } from "../server/http";
import type { SettingsStore } from "../server/settings";
import type { VideoService } from "../server/videos";
import { addDays, daysBetween, isRealDate, isValidTimeZone, todayIn } from "./dates";
import { autoStyles, pastTopicsOf, planTopics, rotateStyles } from "./plan";
import { automationState, type CalendarPlanner } from "./planner";
import {
  EDITABLE,
  MAKEABLE,
  REMOVABLE,
  channelOf,
  entriesBetween,
  entryOf,
  entryPublishAt,
  isoNow,
  newEntryId,
  retimeEntries,
  settingsOf,
  toEntry,
  toSettings,
  type EntryRow,
  type SettingsRow,
} from "./store";

type AppEnv = { Variables: { userId: string } };

export interface CalendarRouteDeps {
  cfg: EngineConfig;
  db: DB;
  videos: VideoService;
  settings: SettingsStore;
  planner: CalendarPlanner;
  /** What the product reader finds on a page (the product builder's preview), or null when it can't (or doesn't exist yet). */
  readProduct?: (userId: string, url: string) => Promise<ProductBrief | null>;
}

const issue = (path: string, message: string) => [{ path, message }];

export function registerCalendarRoutes(app: Hono<AppEnv>, deps: CalendarRouteDeps): void {
  const { db, planner } = deps;
  const uid = (c: Context<AppEnv>) => c.get("userId");
  const now = () => Date.now();
  /** Users whose month is being planned right now (one plan at a time each). */
  const planning = new Set<string>();

  const requireSettings = async (userId: string): Promise<SettingsRow> => {
    const s = await settingsOf(db, userId);
    if (!s) throw new HttpError(409, "Set up the calendar first: Strix needs your time zone and post time.");
    return s;
  };

  const requireEntry = async (c: Context<AppEnv>): Promise<EntryRow> => {
    const id = c.req.param("id") ?? "";
    const row = id ? await entryOf(db, id, uid(c)) : null;
    if (!row) throw new HttpError(404, "Calendar day not found");
    return row;
  };

  /** A day the user may plan: a real date, today or later in their zone. */
  const checkDate = (date: string, settings: SettingsRow, field = "date") => {
    if (!isRealDate(date))
      throw new HttpError(400, "The day has problems", issue(field, `"${date}" isn't a real date.`));
    if (date < todayIn(settings.timezone, now()))
      throw new HttpError(400, "The day has problems", issue(field, "Pick today or a later day."));
  };

  /* ---------- View ---------- */

  app.get("/api/calendar", async (c) => {
    const userId = uid(c);
    const settings = await settingsOf(db, userId);
    const today = todayIn(settings?.timezone ?? "UTC", now());
    const from = c.req.query("from") ?? addDays(today, -7);
    const to = c.req.query("to") ?? addDays(today, 60);
    for (const [k, v] of [
      ["from", from],
      ["to", to],
    ] as const) {
      if (!isRealDate(v)) throw new HttpError(400, "The range has problems", issue(k, "Use YYYY-MM-DD"));
    }
    const span = daysBetween(from, to);
    if (span < 0) throw new HttpError(400, "The range has problems", issue("to", "Must be on or after from"));
    if (span > 400)
      throw new HttpError(400, "The range has problems", issue("to", "At most 400 days at once"));
    const auto = await automationState(db, userId, settings, planner.mode, now());
    const body: CalendarView = {
      settings: settings ? toSettings(settings) : null,
      entries: (await entriesBetween(db, userId, from, to)).map(toEntry),
      canAutomate: auto.canAutomate,
      paused: auto.paused,
    };
    return c.json(body);
  });

  /* ---------- Settings ---------- */

  app.put("/api/calendar/settings", async (c) => {
    const userId = uid(c);
    const body = await readBody(c, CalendarSettingsInputSchema);
    if (!isValidTimeZone(body.timezone))
      throw new HttpError(
        400,
        "The settings have problems",
        issue("timezone", `"${body.timezone}" isn't a time zone Strix knows.`),
      );
    if (!IMPLEMENTED_STYLES.includes(body.style))
      throw new HttpError(400, "The settings have problems", issue("style", "That style can't be made yet."));
    const { plan } = await accountPlan(db, userId);
    if ((body.autoMake || body.autoPost) && !PLANS[plan].limits.schedule)
      throw paywallError("schedule", plan);
    if (!planAllowsStyle(plan, body.style)) throw paywallError("locked-style", plan, { style: body.style });
    if (body.channelProfileId && !(await channelOf(db, body.channelProfileId, userId))) {
      throw new HttpError(
        400,
        "The settings have problems",
        issue("channelProfileId", "That channel preset isn't yours or was deleted."),
      );
    }
    if (body.connectionId) {
      const conn = (
        await db
          .select({ id: youtubeConnections.id })
          .from(youtubeConnections)
          .where(and(eq(youtubeConnections.id, body.connectionId), eq(youtubeConnections.userId, userId)))
      )[0];
      if (!conn)
        throw new HttpError(
          400,
          "The settings have problems",
          issue("connectionId", "That YouTube channel isn't connected."),
        );
    }
    // Posting may be switched on before a channel is connected: the calendar then pauses with "no-connection".

    const before = await settingsOf(db, userId);
    const values = {
      timezone: body.timezone,
      postTime: body.postTime,
      channelProfileId: body.channelProfileId,
      style: body.style,
      format: body.format,
      connectionId: body.connectionId,
      madeForKids: body.madeForKids,
      autoMake: body.autoMake,
      autoPost: body.autoPost,
      makeAheadDays: body.makeAheadDays,
      updatedAt: isoNow(now()),
    };
    await db
      .insert(calendarSettings)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: calendarSettings.userId, set: values });
    const saved = (await settingsOf(db, userId))!;
    if (!before || before.timezone !== saved.timezone || before.postTime !== saved.postTime)
      await retimeEntries(db, saved, now());
    planner.kick();
    return c.json(toSettings(saved) satisfies CalendarSettings);
  });

  /* ---------- Plan 30 days ---------- */

  app.post("/api/calendar/plan", async (c) => {
    const userId = uid(c);
    const body = await readBody(c, PlanRequestSchema);
    const settings = await requireSettings(userId);
    checkDate(body.startDate, settings, "startDate");
    const channel = await channelOf(db, settings.channelProfileId, userId);
    const campaign = body.productDays === "all";
    if (campaign && !body.productUrl) {
      throw new HttpError(
        400,
        "A product campaign needs the product's page",
        issue("productUrl", "Paste the link to the product's page."),
      );
    }
    const format = settings.format === "long" ? "long" : "short";
    // The days' own styles: a list the plan must allow, or "auto" (the plan's styles that suit the format).
    let styles: Style[] | null = null;
    if (body.styles) {
      const { plan } = await accountPlan(db, userId);
      if (body.styles === "auto") styles = autoStyles(plan, format);
      else {
        for (const st of body.styles) {
          if (!IMPLEMENTED_STYLES.includes(st))
            throw new HttpError(
              400,
              "The styles have problems",
              issue("styles", "One of those styles can't be made yet."),
            );
          if (!planAllowsStyle(plan, st)) throw paywallError("locked-style", plan, { style: st });
        }
        styles = [...new Set(body.styles)];
      }
    }
    // The product is read before the theme is checked: a campaign's theme is the product itself.
    let product: ProductBrief | null = null;
    if (body.productUrl && deps.readProduct)
      product = await deps.readProduct(userId, body.productUrl).catch(() => null);
    if (campaign && !product && deps.readProduct) {
      return c.json(
        {
          error: "Strix couldn't read that product page, so it can't plan videos about it.",
          reason: "no-product",
        },
        422,
      );
    }
    const productTheme = campaign
      ? product
        ? [product.name, product.tagline].filter(Boolean).join(": ")
        : new URL(body.productUrl!).hostname
      : "";
    const theme = (body.theme?.trim() || productTheme || channel?.niche?.trim() || "").slice(0, 200);
    if (!theme)
      throw new HttpError(
        400,
        "Tell Strix what the month is about",
        issue("theme", "Write a theme, or pick a channel preset with a niche in the settings."),
      );
    if (planning.has(userId))
      throw new HttpError(409, "Strix is already planning your month. It takes about a minute.");
    planning.add(userId);
    try {
      const dates = Array.from({ length: body.days }, (_, i) => addDays(body.startDate, i));
      const last = dates.at(-1)!;
      const free = async () => {
        const existing = await entriesBetween(db, userId, body.startDate, last);
        const replacing = body.replace ? existing.filter((e) => e.status === "planned") : [];
        const kept = new Set(existing.filter((e) => !replacing.includes(e)).map((e) => e.date));
        // Today only while its post time is still ahead.
        const ahead = (d: string) =>
          Date.parse(entryPublishAt({ date: d, postTime: null }, settings)) > now();
        return { replacing, open: dates.filter((d) => !kept.has(d) && ahead(d)) };
      };
      const { replacing, open } = await free();
      if (!open.length) return c.json([] satisfies CalendarEntry[]);

      const appSettings = deps.settings.get();
      const llm = createLLMProvider(deps.cfg, { topic: theme }, llmParamsOf(deps.settings));
      let days;
      try {
        days = await planTopics(llm, {
          dates: open,
          format,
          theme,
          audience: channel?.audience || "general, 18–35",
          tone: channel?.tone || "curious, energetic",
          language: channel?.language || appSettings.defaultLanguage || "en",
          pastTopics: await pastTopicsOf(db, userId, new Set(replacing.map((e) => e.id))),
          bannedTopics: channel?.bannedTopics ?? [],
          productUrl: body.productUrl ?? null,
          product,
          allProduct: campaign,
        });
      } catch (e) {
        if (e instanceof LLMError)
          throw new HttpError(502, `The AI couldn't plan the month: ${e.message.split("\n")[0]}`);
        throw e;
      }

      // The month may have changed while the AI wrote (a day moved, a video started): only fill what's still open.
      const after = await free();
      const stillOpen = new Set(after.open);
      if (after.replacing.length) {
        await db.delete(calendarEntries).where(
          and(
            inArray(
              calendarEntries.id,
              after.replacing.map((e) => e.id),
            ),
            eq(calendarEntries.status, "planned"),
          ),
        );
      }
      const at = isoNow(now());
      const filling = days.filter((d) => stillOpen.has(d.date));
      // Continue the rotation from the day before the first one, so a second plan doesn't repeat its style.
      let offset = 0;
      if (styles && styles.length > 1 && filling.length) {
        const before = (
          await entriesBetween(db, userId, addDays(filling[0]!.date, -1), addDays(filling[0]!.date, -1))
        )[0];
        const prev = before ? styles.indexOf((before.style ?? settings.style) as Style) : -1;
        offset = prev >= 0 ? prev + 1 : 0;
      }
      const looks = styles ? rotateStyles(styles, filling.length, offset) : [];
      const rows = filling.map((d, i) => ({
        id: newEntryId(),
        userId,
        date: d.date,
        publishAt: entryPublishAt({ date: d.date, postTime: null }, settings),
        postTime: null,
        topic: d.topic,
        productUrl: d.product && body.productUrl ? body.productUrl : null,
        style: looks[i] ?? null,
        format: null,
        status: "planned",
        source: "ai",
        createdAt: at,
        updatedAt: at,
      }));
      if (rows.length) await db.insert(calendarEntries).values(rows);
      await recordEvent(db, userId, "calendar_planned", {
        days: rows.length,
        replaced: after.replacing.length,
        productDays: rows.filter((r) => r.productUrl).length,
        theme: Boolean(body.theme?.trim()),
        productRead: Boolean(product),
        campaign,
        styles: body.styles === "auto" ? "auto" : (styles?.length ?? 0),
      });
      planner.kick();
      const created = new Set(rows.map((r) => r.id));
      const list = (await entriesBetween(db, userId, body.startDate, last)).filter((e) => created.has(e.id));
      return c.json(list.map(toEntry) satisfies CalendarEntry[]);
    } finally {
      planning.delete(userId);
    }
  });

  /* ---------- Days ---------- */

  app.post("/api/calendar/entries", async (c) => {
    const userId = uid(c);
    const body = await readBody(c, EntryInputSchema);
    const settings = await requireSettings(userId);
    checkDate(body.date, settings);
    if ((await entriesBetween(db, userId, body.date, body.date)).length)
      throw new HttpError(409, "That day already has a video planned. Edit it, or pick another day.");
    const at = isoNow(now());
    const id = newEntryId();
    await db.insert(calendarEntries).values({
      id,
      userId,
      date: body.date,
      publishAt: entryPublishAt({ date: body.date, postTime: body.postTime }, settings),
      postTime: body.postTime,
      topic: body.topic,
      productUrl: body.productUrl,
      style: body.style,
      format: body.format,
      status: "planned",
      source: "manual",
      createdAt: at,
      updatedAt: at,
    });
    planner.kick();
    return c.json(toEntry((await entryOf(db, id, userId))!) satisfies CalendarEntry, 201);
  });

  app.patch("/api/calendar/entries/:id", async (c) => {
    const userId = uid(c);
    const row = await requireEntry(c);
    const patch = await readBody(c, EntryPatchSchema);
    if (!EDITABLE.includes(row.status as (typeof EDITABLE)[number])) {
      throw new HttpError(409, "This day's video is already on its way, so the day can't be changed now.");
    }
    const settings = await requireSettings(userId);
    const t = now();

    const next: EntryRow = { ...row };
    if (patch.topic !== undefined) next.topic = patch.topic;
    if (patch.productUrl !== undefined) next.productUrl = patch.productUrl;
    if (patch.style !== undefined) next.style = patch.style;
    if (patch.format !== undefined) next.format = patch.format;
    if (patch.postTime !== undefined) next.postTime = patch.postTime;

    let swapWith: EntryRow | null = null;
    if (patch.date !== undefined && patch.date !== row.date) {
      checkDate(patch.date, settings);
      const there = (await entriesBetween(db, userId, patch.date, patch.date)).filter((e) => e.id !== row.id);
      // Dropping a day onto another one that can still change swaps them; a day already on its way can't move.
      if (there.some((e) => !EDITABLE.includes(e.status as (typeof EDITABLE)[number]))) {
        throw new HttpError(409, "That day's video is already on its way. Pick another day.");
      }
      swapWith = there[0] ?? null;
      next.date = patch.date;
    }

    // A new topic, page, style or format means a new video: the old one (if any) stays in the library.
    const content =
      next.topic !== row.topic ||
      next.productUrl !== row.productUrl ||
      next.style !== row.style ||
      next.format !== row.format;
    if (content) {
      next.videoId = null;
      next.publishId = null;
    }
    let usable = false;
    if (next.videoId) {
      const s = await deps.videos.summary(next.videoId, userId).catch(() => null);
      usable = Boolean(s && (s.status === "ready" || s.status === "needs-review") && !next.publishId);
      if (!usable) next.videoId = null;
    }
    if (patch.skipped === true) next.status = "skipped";
    else if (row.status === "skipped" && patch.skipped !== false) next.status = "skipped";
    else {
      next.status = usable ? "ready" : "planned";
      next.errorCode = null;
      next.error = null;
      if (!usable) next.makeAttempts = 0;
    }
    next.publishAt = entryPublishAt(next, settings);

    const set = {
      date: next.date,
      publishAt: next.publishAt,
      postTime: next.postTime,
      topic: next.topic,
      productUrl: next.productUrl,
      style: next.style,
      format: next.format,
      status: next.status,
      videoId: next.videoId,
      publishId: next.publishId,
      errorCode: next.errorCode,
      error: next.error,
      makeAttempts: next.makeAttempts,
      updatedAt: isoNow(t),
    };
    const done = await db
      .update(calendarEntries)
      .set(set)
      .where(and(eq(calendarEntries.id, row.id), inArray(calendarEntries.status, EDITABLE)))
      .returning({ id: calendarEntries.id });
    if (!done.length) throw new HttpError(409, "This day just changed (its video started). Look again.");
    if (swapWith) {
      const moved = {
        date: row.date,
        publishAt: entryPublishAt({ date: row.date, postTime: swapWith.postTime }, settings),
        updatedAt: isoNow(t),
      };
      await db
        .update(calendarEntries)
        .set(moved)
        .where(and(eq(calendarEntries.id, swapWith.id), inArray(calendarEntries.status, EDITABLE)));
    }
    planner.kick();
    return c.json(toEntry((await entryOf(db, row.id, userId))!) satisfies CalendarEntry);
  });

  app.delete("/api/calendar/entries/:id", async (c) => {
    const row = await requireEntry(c);
    if (!REMOVABLE.includes(row.status as (typeof REMOVABLE)[number])) {
      throw new HttpError(409, "This day's video is already on its way, so the day can't be removed now.");
    }
    const gone = await db
      .delete(calendarEntries)
      .where(and(eq(calendarEntries.id, row.id), inArray(calendarEntries.status, REMOVABLE)))
      .returning({ id: calendarEntries.id });
    if (!gone.length) throw new HttpError(409, "This day just changed (its video started). Look again.");
    return c.body(null, 204);
  });

  // Delete the calendar: every day not on its way to YouTube (a made video waiting for its day is let go;
  // the video stays in the Library), or only one product's days.
  app.post("/api/calendar/clear", async (c) => {
    const userId = uid(c);
    const body = await readBody(c, ClearCalendarRequestSchema);
    if (planning.has(userId))
      throw new HttpError(409, "Strix is writing a plan right now. Delete the calendar once it's done.");
    const scope = and(
      eq(calendarEntries.userId, userId),
      body.productUrl ? eq(calendarEntries.productUrl, body.productUrl) : undefined,
    );
    const gone = await db
      .delete(calendarEntries)
      .where(
        and(
          scope,
          or(
            inArray(calendarEntries.status, REMOVABLE),
            and(eq(calendarEntries.status, "ready"), isNull(calendarEntries.publishId)),
          ),
        ),
      )
      .returning({ id: calendarEntries.id });
    const left = await db.select({ id: calendarEntries.id }).from(calendarEntries).where(scope);
    if (gone.length)
      await recordEvent(db, userId, "calendar_cleared", {
        removed: gone.length,
        kept: left.length,
        product: !!body.productUrl,
      });
    return c.json({ removed: gone.length, kept: left.length } satisfies ClearCalendarResult);
  });

  app.post("/api/calendar/entries/:id/make-now", async (c) => {
    const userId = uid(c);
    const row = await requireEntry(c);
    if (!MAKEABLE.includes(row.status as (typeof MAKEABLE)[number]))
      throw new HttpError(409, "This day's video is already on its way.");
    const settings = await requireSettings(userId);
    const after = await planner.make(row, settings, now(), "now");
    return c.json(toEntry(after) satisfies CalendarEntry);
  });
}
