/**
 * Calendar rows (calendar_settings, calendar_entries) and the shapes the contract answers with
 * (packages/shared/src/calendar.ts), plus what a day's video is made from.
 */
import crypto from "node:crypto";
import {
  and,
  asc,
  calendarEntries,
  calendarSettings,
  channelProfiles,
  eq,
  gte,
  inArray,
  lte,
  sql,
  type DB,
} from "@strix/db";
import {
  CalendarEntryStatusSchema,
  CalendarErrorCodeSchema,
  FormatSchema,
  StyleSchema,
  type AppSettings,
  type CalendarEntry,
  type CalendarEntryStatus,
  type CalendarErrorCode,
  type CalendarSettings,
} from "@strix/shared";
import { publishAtFor } from "./dates";

export type EntryRow = typeof calendarEntries.$inferSelect;
export type SettingsRow = typeof calendarSettings.$inferSelect;
type ChannelRow = typeof channelProfiles.$inferSelect;

export const DAY_MS = 86_400_000;
/** A day whose time passed this long ago with nothing posted is missed (a late video still posts before then). */
export const LATE_GRACE_MS = 6 * 3_600_000;

/** Days the user may still change (PATCH) or remove (DELETE, plus missed). */
export const EDITABLE: CalendarEntryStatus[] = ["planned", "failed", "skipped"];
export const REMOVABLE: CalendarEntryStatus[] = ["planned", "failed", "skipped", "missed"];
/** "Make now" works on a day without a video on its way. */
export const MAKEABLE: CalendarEntryStatus[] = ["planned", "failed", "skipped", "missed"];
/** Days the planner still looks after. */
export const ACTIVE: CalendarEntryStatus[] = ["planned", "making", "ready", "scheduled"];

export const newEntryId = () => `cal_${crypto.randomUUID().replace(/-/g, "")}`;
export const isoNow = (now: number) => new Date(now).toISOString();

export function toEntry(r: EntryRow): CalendarEntry {
  const style = StyleSchema.safeParse(r.style);
  const format = FormatSchema.safeParse(r.format);
  const status = CalendarEntryStatusSchema.safeParse(r.status);
  const code = CalendarErrorCodeSchema.safeParse(r.errorCode);
  return {
    id: r.id,
    date: r.date,
    publishAt: r.publishAt,
    postTime: r.postTime,
    topic: r.topic,
    productUrl: r.productUrl,
    style: r.style && style.success ? style.data : null,
    format: r.format && format.success ? format.data : null,
    status: status.success ? status.data : "failed",
    videoId: r.videoId,
    publishId: r.publishId,
    errorCode: r.errorCode && code.success ? code.data : null,
    error: r.error,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function toSettings(r: SettingsRow): CalendarSettings {
  const style = StyleSchema.safeParse(r.style);
  const format = FormatSchema.safeParse(r.format);
  return {
    timezone: r.timezone,
    postTime: r.postTime,
    channelProfileId: r.channelProfileId,
    style: style.success ? style.data : "kinetic-explainer",
    format: format.success ? format.data : "short",
    connectionId: r.connectionId,
    madeForKids: r.madeForKids,
    autoMake: r.autoMake,
    autoPost: r.autoPost,
    makeAheadDays: r.makeAheadDays,
    updatedAt: r.updatedAt,
  };
}

export async function settingsOf(db: DB, userId: string): Promise<SettingsRow | null> {
  return (await db.select().from(calendarSettings).where(eq(calendarSettings.userId, userId)))[0] ?? null;
}

export async function entryOf(db: DB, id: string, userId: string): Promise<EntryRow | null> {
  return (
    (
      await db
        .select()
        .from(calendarEntries)
        .where(and(eq(calendarEntries.id, id), eq(calendarEntries.userId, userId)))
    )[0] ?? null
  );
}

export async function entriesBetween(db: DB, userId: string, from: string, to: string): Promise<EntryRow[]> {
  return db
    .select()
    .from(calendarEntries)
    .where(
      and(eq(calendarEntries.userId, userId), gte(calendarEntries.date, from), lte(calendarEntries.date, to)),
    )
    .orderBy(asc(calendarEntries.date), asc(calendarEntries.createdAt));
}

/** The day's own time, else the settings' post time. */
export const timeOf = (entry: Pick<EntryRow, "postTime">, settings: Pick<SettingsRow, "postTime">) =>
  entry.postTime ?? settings.postTime;

/** The entry's publishAt in the settings' zone. */
export function entryPublishAt(
  entry: Pick<EntryRow, "date" | "postTime">,
  settings: Pick<SettingsRow, "postTime" | "timezone">,
): string {
  return publishAtFor(entry.date, timeOf(entry, settings), settings.timezone);
}

/**
 * Move a day on: set its fields, but only if it's still in one of `from` (so the planner, a "Make now" and
 * an edit can never both act on it). Returns whether this caller won.
 */
export async function moveEntry(
  db: DB,
  id: string,
  from: CalendarEntryStatus[],
  set: Partial<typeof calendarEntries.$inferInsert>,
  now: number,
): Promise<boolean> {
  const rows = await db
    .update(calendarEntries)
    .set({ ...set, updatedAt: isoNow(now) })
    .where(and(eq(calendarEntries.id, id), inArray(calendarEntries.status, from)))
    .returning({ id: calendarEntries.id });
  return rows.length > 0;
}

/** A failed day, with its code and the reason in plain words. */
export const failed = (errorCode: CalendarErrorCode, error: string) => ({
  status: "failed" as const,
  errorCode,
  error,
});

/** Re-time the days not yet on YouTube after the zone or post time changed. */
export async function retimeEntries(db: DB, settings: SettingsRow, now: number): Promise<void> {
  const rows = await db
    .select()
    .from(calendarEntries)
    .where(
      and(
        eq(calendarEntries.userId, settings.userId),
        inArray(calendarEntries.status, ["planned", "making", "ready", "failed", "skipped", "missed"]),
        sql`${calendarEntries.publishId} is null`,
      ),
    );
  for (const r of rows) {
    const at = entryPublishAt(r, settings);
    if (at !== r.publishAt)
      await db
        .update(calendarEntries)
        .set({ publishAt: at, updatedAt: isoNow(now) })
        .where(eq(calendarEntries.id, r.id));
  }
}

export async function channelOf(db: DB, id: string | null, userId: string): Promise<ChannelRow | null> {
  if (!id) return null;
  return (
    (
      await db
        .select()
        .from(channelProfiles)
        .where(and(eq(channelProfiles.id, id), eq(channelProfiles.userId, userId)))
    )[0] ?? null
  );
}

/**
 * The VideoInput a day's video is made from: its topic (or its product page), the day's or the settings'
 * style and format, and the channel preset's audience, tone, language, voice, brand and banned topics
 * (the same fields the New Video form fills from a preset). No voice: createVideoForUser adds Settings'.
 */
export function entryVideoInput(
  entry: EntryRow,
  settings: SettingsRow,
  channel: ChannelRow | null,
  app: AppSettings,
): Record<string, unknown> {
  const style = StyleSchema.safeParse(entry.style ?? settings.style);
  const format = FormatSchema.safeParse(entry.format ?? settings.format);
  const voice = channel?.voiceJson ?? null;
  const brandKit = channel?.brandKitJson ?? null;
  const language = (channel?.language || app.defaultLanguage || "en").trim();
  return {
    ...(entry.productUrl
      ? { scriptMode: "ai-product", productUrl: entry.productUrl }
      : { scriptMode: "ai-full" }),
    topic: entry.topic,
    format: format.success ? format.data : "short",
    style: style.success ? style.data : app.defaultStyle,
    language,
    ...(channel ? { channelProfileId: channel.id } : {}),
    ...(channel?.audience ? { audience: channel.audience } : {}),
    ...(channel?.tone ? { tone: channel.tone } : {}),
    ...(voice ? { voice } : {}),
    ...(brandKit && typeof brandKit === "object" && Object.keys(brandKit).length ? { brandKit } : {}),
    avoid: (channel?.bannedTopics ?? []).filter((t) => t.trim()).slice(0, 20),
  };
}
