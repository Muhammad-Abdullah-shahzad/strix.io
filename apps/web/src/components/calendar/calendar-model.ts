/**
 * The calendar screen's model (docs/decisions/phase-5.md §9; contract: packages/shared/src/calendar.ts):
 * dates in the calendar's zone with Intl only, the 30-day grid, and the words for statuses and problems.
 */
import {
  IMPLEMENTED_STYLES,
  STYLE_INFO,
  type CalendarEntry,
  type CalendarEntryStatus,
  type CalendarErrorCode,
  type CalendarSettings,
  type CalendarView,
  type Style,
} from "@strix/shared";

export const DAYS_SHOWN = 30;

/** Where a month is planned: Make's product-link half (owner, 2026-12-15: the link box lives on /new). */
export const PLAN_HREF = "/new?mode=product";
/** The calendar itself: only the month. */
export const CALENDAR_HREF = "/calendar";

/* ---------- Dates ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

/** The browser's own zone ("Asia/Karachi"), or UTC if it can't say. */
export function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/** Every zone Intl knows, with the browser's first. */
export function allZones(first: string): string[] {
  let list: string[];
  try {
    list =
      (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ??
      [];
  } catch {
    list = [];
  }
  if (!list.includes("UTC")) list = [...list, "UTC"];
  return [first, ...list.filter((z) => z !== first)];
}

/** Today's date on the zone's clocks. */
export function todayIn(zone: string, now = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "01";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y!, m!, d!];
}

/** The time now on the zone's clocks, "HH:mm". */
export function timeNowIn(zone: string, now = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = parts(date);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

const asUtc = (date: string) => {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d));
};

/** "Mon", "Monday", "Dec", "December 14", "Monday, December 14". */
export function dayWords(date: string) {
  const d = asUtc(date);
  const f = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(undefined, { ...o, timeZone: "UTC" }).format(d);
  return {
    short: f({ weekday: "short" }),
    long: f({ weekday: "long" }),
    month: f({ month: "short" }),
    monthLong: f({ month: "long" }),
    dayMonth: f({ month: "long", day: "numeric" }),
    full: f({ weekday: "long", month: "long", day: "numeric" }),
    number: parts(date)[2],
  };
}

/** The first day of the week where the browser lives (Monday unless its locale says Sunday or Saturday). */
export function firstWeekday(): number {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const first = loc.getWeekInfo?.().firstDay ?? loc.weekInfo?.firstDay;
    // Intl: 1 = Monday … 7 = Sunday.
    if (first) return (first + 6) % 7;
  } catch {
    /* Monday */
  }
  return 0;
}

export interface GridDay {
  date: string;
  /** Before today: shown faded, nothing can be planned there. */
  past: boolean;
  /** After the 30 days. */
  beyond: boolean;
  today: boolean;
}

/** The weeks that hold today and the next 29 days, from the start of today's week. */
export function gridWeeks(today: string, weekStart: number): GridDay[][] {
  const last = addDays(today, DAYS_SHOWN - 1);
  const offset = (weekdayIndex(today) - weekStart + 7) % 7;
  let day = addDays(today, -offset);
  const weeks: GridDay[][] = [];
  while (day <= last) {
    const week: GridDay[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({ date: day, past: day < today, beyond: day > last, today: day === today });
      day = addDays(day, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

/** "December – January", or "December" when the 30 days stay in one month. */
export function rangeLabel(today: string): string {
  const a = dayWords(today).monthLong;
  const b = dayWords(addDays(today, DAYS_SHOWN - 1)).monthLong;
  return a === b ? a : `${a} – ${b}`;
}

/** "18:00" as the viewer reads times ("6:00 PM" in the US). */
export function timeWords(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, 0, 1, h, m)),
  );
}

/** A zone as people say it: "Asia/Karachi" → "Karachi". */
export const zoneWords = (zone: string) => zone.split("/").at(-1)!.replace(/_/g, " ");

/** The same instant on this browser's clocks, when the calendar's zone is another one ("8:00 AM here"). */
export function localEcho(iso: string, calendarZone: string): string | null {
  const here = browserZone();
  if (here === calendarZone) return null;
  const at = new Date(iso);
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const sameDay = todayIn(here, at.getTime()) === todayIn(calendarZone, at.getTime());
  return sameDay ? `${time} here` : `${at.toLocaleDateString(undefined, { weekday: "short" })} ${time} here`;
}

/* ---------- Days ---------- */

export const timeOf = (e: Pick<CalendarEntry, "postTime">, s: Pick<CalendarSettings, "postTime"> | null) =>
  e.postTime ?? s?.postTime ?? "18:00";
export const styleOf = (e: Pick<CalendarEntry, "style">, s: Pick<CalendarSettings, "style"> | null): Style =>
  e.style ?? s?.style ?? "kinetic-explainer";
export const formatOf = (e: Pick<CalendarEntry, "format">, s: Pick<CalendarSettings, "format"> | null) =>
  e.format ?? s?.format ?? "short";

/** Days the user can still change, move or skip. */
export const isEditable = (s: CalendarEntryStatus) => s === "planned" || s === "failed" || s === "skipped";
export const isRemovable = (s: CalendarEntryStatus) => isEditable(s) || s === "missed";
export const canMakeNow = (s: CalendarEntryStatus) => isEditable(s) || s === "missed";

export const STYLE_CHOICES: readonly Style[] = IMPLEMENTED_STYLES;
export const styleLabel = (s: Style) => STYLE_INFO[s].label;

export function byDate(view: CalendarView | undefined): Map<string, CalendarEntry> {
  const map = new Map<string, CalendarEntry>();
  for (const e of view?.entries ?? []) if (!map.has(e.date)) map.set(e.date, e);
  return map;
}

/** Move a day to `date` in a copy of the view (and swap with what was there), for the drag's instant feedback. */
export function moveInView(view: CalendarView, id: string, date: string): CalendarView {
  const moving = view.entries.find((e) => e.id === id);
  if (!moving) return view;
  const from = moving.date;
  return {
    ...view,
    entries: view.entries.map((e) =>
      e.id === id ? { ...e, date } : e.date === date && isEditable(e.status) ? { ...e, date: from } : e,
    ),
  };
}

/* ---------- The month at a glance ---------- */

export interface MonthSummary {
  /** Days with a video planned, today and on. */
  planned: number;
  /** Videos already made (waiting, scheduled or live) on the sheet. */
  made: number;
  /** On YouTube: scheduled there or live. */
  posted: number;
  /** The next day that still goes out, by its time. */
  next: CalendarEntry | null;
}

const MADE: ReadonlySet<CalendarEntryStatus> = new Set(["ready", "scheduled", "published"]);
const GOES_OUT: ReadonlySet<CalendarEntryStatus> = new Set(["planned", "making", "ready", "scheduled"]);

/** The counts over the sheet (from `first` to `last`) and the next post after `now`. */
export function monthSummary(
  entries: readonly CalendarEntry[],
  { today, first, last, now }: { today: string; first: string; last: string; now: number },
): MonthSummary {
  const sheet = entries.filter((e) => e.date >= first && e.date <= last);
  const next =
    sheet
      .filter((e) => GOES_OUT.has(e.status) && e.date >= today && Date.parse(e.publishAt) > now)
      .sort((a, b) => Date.parse(a.publishAt) - Date.parse(b.publishAt))[0] ?? null;
  return {
    planned: sheet.filter((e) => e.date >= today).length,
    made: sheet.filter((e) => MADE.has(e.status)).length,
    posted: sheet.filter((e) => e.status === "scheduled" || e.status === "published").length,
    next,
  };
}

/** "Today", "Tomorrow", or "Thu, Dec 17". */
export function whenWords(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  const d = asUtc(date);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/* ---------- Words ---------- */

export interface StatusLook {
  word: string;
  /** The mark's colour, from the globals.css tokens. */
  color: string;
  /** The word's colour: the same hue, dark enough for small text on white (4.5:1). */
  text: string;
  /** Filled dot (true) or ring (false). */
  solid: boolean;
}

const darker = (token: string) => `color-mix(in srgb, var(${token}) 72%, var(--ink))`;

export const STATUS: Record<CalendarEntryStatus, StatusLook> = {
  planned: {
    word: "Planned",
    color: "var(--muted-foreground)",
    text: "var(--muted-foreground)",
    solid: false,
  },
  making: { word: "Making", color: "var(--orange)", text: "var(--orange-ink)", solid: true },
  ready: { word: "Ready", color: "var(--info)", text: "var(--info)", solid: true },
  scheduled: { word: "Scheduled", color: "var(--success)", text: "var(--success)", solid: false },
  published: { word: "Live", color: "var(--success)", text: "var(--success)", solid: true },
  failed: { word: "Failed", color: "var(--destructive)", text: "var(--destructive)", solid: true },
  skipped: {
    word: "Skipped",
    color: "var(--muted-foreground)",
    text: "var(--muted-foreground)",
    solid: false,
  },
  missed: { word: "Missed", color: "var(--warning)", text: darker("--warning"), solid: true },
};

/** What went wrong with a day, and the next step, in plain words. */
export function problemWords(code: CalendarErrorCode | null, error: string | null): string | null {
  switch (code) {
    case "video-limit":
      return "Your plan's videos ran out, so this day's video wasn't made.";
    case "locked-style":
      return "This day's style is a Premium style.";
    case "make-failed":
      return error ?? "The video failed twice. Make it again when you're ready.";
    case "youtube-reconnect":
      return "YouTube needs you to sign in again. The video posts once you reconnect.";
    case "youtube-quota":
      return "YouTube's daily upload limit was reached. Strix tries again tomorrow.";
    case "upload-failed":
      return error ?? "The upload failed.";
    case "too-late":
      return error ?? "The video was ready too late to post on its day.";
    default:
      return error;
  }
}

/** One line on what happens next to a day. */
export function nextWords(e: CalendarEntry, view: CalendarView): string {
  const s = view.settings;
  switch (e.status) {
    case "planned":
      if (s?.autoMake && view.canAutomate)
        return `Strix makes it ${s.makeAheadDays === 1 ? "a day" : `${s.makeAheadDays} days`} before it goes live.`;
      return "Make it now, or turn on automatic making in the settings.";
    case "making":
      return "The video is being made.";
    case "ready":
      if (e.publishId) return "Uploading to YouTube.";
      if (s?.autoPost && view.canAutomate) {
        return view.paused
          ? "The video is made. It uploads by itself once the problem above is fixed, or post it from its page."
          : "It uploads to YouTube next.";
      }
      return "The video is made. Post it from its page.";
    case "scheduled":
      return "On YouTube as private. YouTube makes it public at its time.";
    case "published":
      return "Live on YouTube.";
    case "skipped":
      return "Skipped: nothing is made or posted for this day.";
    case "missed":
      return "The day passed without a video.";
    case "failed":
      return "Edit the day or make it now to try again.";
  }
}
