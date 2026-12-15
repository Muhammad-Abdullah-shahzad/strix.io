/**
 * Content calendar contract (docs/decisions/phase-5.md §9). Strix plans a video for each day, makes
 * each one a few days ahead while the engine runs, and uploads it to YouTube with its publish time
 * set, so YouTube itself posts it on the day even if this computer is off then.
 *
 * Engine routes (scoped to the user in x-strix-user; the browser calls them as /api/engine/<route>):
 *   GET    /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD → CalendarView      (default: 7 days back to 60 ahead)
 *   PUT    /api/calendar/settings                      → CalendarSettings  (body: CalendarSettingsInput;
 *                                                                           402 schedule: autoMake/autoPost need Premium)
 *   POST   /api/calendar/plan                          → CalendarEntry[]   (body: PlanRequest; the AI writes the topics.
 *                                                                           With productDays "all" it is a product campaign:
 *                                                                           every day is a video about the page at productUrl,
 *                                                                           422 { error, reason: "no-product" } when Strix
 *                                                                           can't read that page. `styles` gives the days
 *                                                                           their own styles, rotated.)
 *   POST   /api/calendar/entries                       → CalendarEntry     (body: EntryInput; one day by hand)
 *   PATCH  /api/calendar/entries/:id                   → CalendarEntry     (body: EntryPatch; only planned, failed or skipped)
 *   DELETE /api/calendar/entries/:id                   → 204               (only planned, failed, skipped or missed)
 *   POST   /api/calendar/entries/:id/make-now          → CalendarEntry     (start making it now; counts as a video)
 *
 * The planner (engine, every 5 minutes, on start and after any change):
 *   1. planned + autoMake + (publishAt − makeAheadDays) has come → make the video (status "making").
 *   2. its video is ready → "ready"; with autoPost and an active YouTube connection → queue the upload
 *      with publishAt (status "scheduled" once YouTube has it, "published" after the time passes).
 *   3. a day that passes with no video uploaded → "missed". A failed make or upload → "failed" with a
 *      code; the planner retries a failed make once by itself.
 */
import { z } from "zod";
import { FormatSchema, StyleSchema } from "./input";

const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const CalendarSettingsInputSchema = z.object({
  /** IANA time zone from the browser, e.g. "Asia/Karachi". Dates and postTime are in this zone. */
  timezone: z.string().min(1).max(64),
  /** When each day's video goes live. */
  postTime: TimeSchema.default("18:00"),
  /** The channel preset whose audience, tone, voice and colour the videos use (optional). */
  channelProfileId: z.string().nullable().default(null),
  style: StyleSchema,
  format: FormatSchema.default("short"),
  /** The YouTube channel the videos go to; required for autoPost. */
  connectionId: z.string().nullable().default(null),
  /** YouTube requires this answer for every upload; asked once here. */
  madeForKids: z.boolean(),
  /** Make each day's video automatically, makeAheadDays before it goes live. Premium. */
  autoMake: z.boolean().default(false),
  /** Upload each finished video with its publish time set. Premium; needs connectionId. */
  autoPost: z.boolean().default(false),
  makeAheadDays: z.number().int().min(1).max(7).default(2),
});
export type CalendarSettingsInput = z.input<typeof CalendarSettingsInputSchema>;
export const CalendarSettingsSchema = CalendarSettingsInputSchema.extend({ updatedAt: z.string() });
export type CalendarSettings = z.infer<typeof CalendarSettingsSchema>;

/**
 * planned: has a topic, no video yet; making: its video is being made; ready: made, not uploaded
 * (autoPost off, or waiting to be uploaded); scheduled: on YouTube, goes live at publishAt;
 * published: live; failed: see errorCode; skipped: the user skipped the day; missed: the day passed.
 */
export const CalendarEntryStatusSchema = z.enum([
  "planned",
  "making",
  "ready",
  "scheduled",
  "published",
  "failed",
  "skipped",
  "missed",
]);
export type CalendarEntryStatus = z.infer<typeof CalendarEntryStatusSchema>;

export const CalendarErrorCodeSchema = z.enum([
  "video-limit", // the plan's video allowance ran out
  "locked-style", // the style needs Premium
  "make-failed", // the video failed to make (twice)
  "youtube-reconnect", // the YouTube grant expired or was revoked
  "youtube-quota", // YouTube's daily upload quota
  "upload-failed", // the upload failed
  "too-late", // the video wasn't ready before its time
]);
export type CalendarErrorCode = z.infer<typeof CalendarErrorCodeSchema>;

export const CalendarEntrySchema = z.object({
  id: z.string(),
  date: DateSchema,
  /** The exact moment it goes live (UTC ISO), from date + the entry's or settings' time in the zone. */
  publishAt: z.string(),
  /** "HH:mm" when this day overrides settings.postTime, else null. */
  postTime: TimeSchema.nullable(),
  topic: z.string().min(3).max(200),
  /** A product day: the video is made from this product page instead of the topic alone. */
  productUrl: z.string().nullable(),
  /** null = use the settings' style / format. */
  style: StyleSchema.nullable(),
  format: FormatSchema.nullable(),
  status: CalendarEntryStatusSchema,
  videoId: z.string().nullable(),
  publishId: z.string().nullable(),
  errorCode: CalendarErrorCodeSchema.nullable(),
  error: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CalendarEntry = z.infer<typeof CalendarEntrySchema>;

export const CalendarViewSchema = z.object({
  settings: CalendarSettingsSchema.nullable(),
  entries: z.array(CalendarEntrySchema),
  /** The plan allows autoMake/autoPost (Premium). */
  canAutomate: z.boolean(),
  /** Why automation is paused right now, or null when it's running. */
  paused: z.enum(["engine-only", "youtube-off", "youtube-reconnect", "no-connection", "plan"]).nullable(),
});
export type CalendarView = z.infer<typeof CalendarViewSchema>;

/**
 * The styles a plan's days get: "auto" lets Strix rotate the styles the account's plan can make that suit
 * the format; a list rotates exactly those (each must be one the plan allows: 402 locked-style otherwise).
 */
export const PlanStylesSchema = z.union([z.literal("auto"), z.array(StyleSchema).min(1).max(12)]);
export type PlanStyles = z.infer<typeof PlanStylesSchema>;

export const PlanRequestSchema = z.object({
  startDate: DateSchema,
  days: z.number().int().min(7).max(30).default(30),
  /** What the month is about, in the user's words; the channel preset's niche is used when empty. */
  theme: z.string().trim().max(200).optional(),
  /** Make some days product videos for this page (the AI picks angles from the product's features). */
  productUrl: z.url({ protocol: /^https?$/ }).optional(),
  /**
   * "some": about one day in five is about the product. "all": a product campaign, every day is a video
   * about it from a different angle (needs productUrl; the theme defaults to the product itself).
   */
  productDays: z.enum(["some", "all"]).default("some"),
  /** Each day's style. Omitted: every day uses the settings' style (entry.style stays null). */
  styles: PlanStylesSchema.optional(),
  /** Replace planned (not yet made) days in the range; otherwise only fill empty days. */
  replace: z.boolean().default(false),
});
export type PlanRequest = z.input<typeof PlanRequestSchema>;

export const EntryInputSchema = z.object({
  date: DateSchema,
  topic: z.string().trim().min(3).max(200),
  productUrl: z
    .url({ protocol: /^https?$/ })
    .nullable()
    .default(null),
  postTime: TimeSchema.nullable().default(null),
  style: StyleSchema.nullable().default(null),
  format: FormatSchema.nullable().default(null),
});
export type EntryInput = z.input<typeof EntryInputSchema>;

/**
 * Deleting the calendar (owner, 2026-12-15): every day whose video isn't on its way to YouTube goes, or only
 * one product's days. Days being made, uploading, scheduled or posted stay; videos already made stay in
 * the Library. Settings stay.
 */
export const ClearCalendarRequestSchema = z.object({
  /** Only the days about this product page (as the days store it); omitted clears every day. */
  productUrl: z.url({ protocol: /^https?$/ }).optional(),
});
export type ClearCalendarRequest = z.input<typeof ClearCalendarRequestSchema>;

export const ClearCalendarResultSchema = z.object({
  removed: z.number().int().min(0),
  /** Days left in that scope (on their way to YouTube, or already there). */
  kept: z.number().int().min(0),
});
export type ClearCalendarResult = z.infer<typeof ClearCalendarResultSchema>;

export const EntryPatchSchema = z
  .object({
    date: DateSchema,
    topic: z.string().trim().min(3).max(200),
    productUrl: z.url({ protocol: /^https?$/ }).nullable(),
    postTime: TimeSchema.nullable(),
    style: StyleSchema.nullable(),
    format: FormatSchema.nullable(),
    /** true skips the day; false brings a skipped day back to planned. */
    skipped: z.boolean(),
  })
  .partial();
export type EntryPatch = z.input<typeof EntryPatchSchema>;
