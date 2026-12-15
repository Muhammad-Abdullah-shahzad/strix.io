/**
 * Calendar dates in the user's IANA zone, with Intl only (no date library). A day is "YYYY-MM-DD" and a
 * time "HH:mm", both in the zone; publishAt is the UTC instant they name.
 *
 * Daylight saving: a wall time that doesn't exist (the spring-forward gap, e.g. 02:30 on the second
 * Sunday of March in New York) moves forward by the gap (03:30); a wall time that happens twice (the
 * autumn fall-back) is the first of the two.
 */

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Whether Intl knows the zone ("Asia/Karachi" yes, "Mars/Base" no). */
export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    formatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** The wall clock in `timeZone` at the instant `ms`. */
export function wallClock(ms: number, timeZone: string): WallParts {
  const parts = formatter(timeZone).formatToParts(new Date(ms));
  const get = (t: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
    second: get("second"),
  };
}

/** The zone's offset from UTC at the instant `ms`, in ms (Karachi: +5 h; New York in winter: −5 h). */
export function zoneOffsetMs(ms: number, timeZone: string): number {
  const w = wallClock(ms, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

function parseDate(date: string): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`"${date}" is not a YYYY-MM-DD date`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function parseTime(time: string): [number, number] {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) throw new Error(`"${time}" is not an HH:mm time`);
  return [Number(m[1]), Number(m[2])];
}

/** Whether a YYYY-MM-DD string is a real day (not 2026-02-30). */
export function isRealDate(date: string): boolean {
  try {
    const [y, m, d] = parseDate(date);
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  } catch {
    return false;
  }
}

/**
 * The UTC instant of `date` at `time` on the wall clocks of `timeZone`. Times in a spring-forward gap
 * move forward by the gap; times that happen twice in the autumn are the first.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, mo, d] = parseDate(date);
  const [h, mi] = parseTime(time);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  // The offsets a day either side: they differ only around a change of clocks.
  const before = zoneOffsetMs(wall - DAY_MS, timeZone);
  const after = zoneOffsetMs(wall + DAY_MS, timeZone);
  const candidates = [...new Set([wall - before, wall - after])].sort((a, b) => a - b);
  const valid = candidates.filter((t) => wall - zoneOffsetMs(t, timeZone) === t);
  if (valid.length) return new Date(valid[0]!);
  // A gap: read the wall time with the offset from before the change, which lands just after it.
  return new Date(wall - before);
}

/** The ISO publishAt of a day. */
export function publishAtFor(date: string, time: string, timeZone: string): string {
  return zonedTimeToUtc(date, time, timeZone).toISOString();
}

/** Today's date on the zone's wall clocks. */
export function todayIn(timeZone: string, now: Date | number = Date.now()): string {
  const w = wallClock(typeof now === "number" ? now : now.getTime(), timeZone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** `date` plus `n` calendar days (n may be negative). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parseDate(date);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Days from `a` to `b` (b − a). */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parseDate(a);
  const [y2, m2, d2] = parseDate(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/** Every date from `from` to `to`, both included. */
export function dateRange(from: string, to: string): string[] {
  const n = daysBetween(from, to);
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDays(from, i));
}

/** "Monday" for a date (the planning prompt names weekdays). */
export function weekdayOf(date: string): string {
  const [y, m, d] = parseDate(date);
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

/**
 * The next midnight in America/Los_Angeles after `ms`: when YouTube's daily quota starts again
 * (Google resets API quotas at midnight Pacific time).
 */
export function nextPacificMidnight(ms: number): Date {
  const zone = "America/Los_Angeles";
  return zonedTimeToUtc(addDays(todayIn(zone, ms), 1), "00:00", zone);
}
