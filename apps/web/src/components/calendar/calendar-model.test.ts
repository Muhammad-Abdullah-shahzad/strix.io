import { describe, expect, it } from "vitest";
import type { CalendarEntry } from "@strix/shared";
import {
  addDays,
  isEditable,
  isRemovable,
  monthSummary,
  todayIn,
  weekdayIndex,
  whenWords,
  zoneWords,
} from "./calendar-model";
import { filterDays } from "./calendar-filter";

describe("calendar dates", () => {
  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("numbers weekdays from Monday", () => {
    expect(weekdayIndex("2026-12-14")).toBe(0); // a Monday
    expect(weekdayIndex("2026-12-20")).toBe(6); // a Sunday
  });

  it("reads today in the calendar's own zone", () => {
    const now = Date.UTC(2026, 11, 15, 22, 30); // 22:30 UTC
    expect(todayIn("UTC", now)).toBe("2026-12-15");
    expect(todayIn("Asia/Karachi", now)).toBe("2026-12-16"); // UTC+5
  });

  it("says zones the way people do", () => {
    expect(zoneWords("America/New_York")).toBe("New York");
  });

  it("only lets unfinished days change", () => {
    expect(isEditable("planned")).toBe(true);
    expect(isEditable("published")).toBe(false);
    expect(isRemovable("missed")).toBe(true);
    expect(isRemovable("making")).toBe(false);
  });
});

describe("filterDays", () => {
  const entry = (date: string, status: CalendarEntry["status"]) =>
    ({ id: date, date, status }) as CalendarEntry;
  const today = "2026-12-15";
  const entries = new Map<string, CalendarEntry>([
    [today, entry(today, "ready")],
    ["2026-12-16", entry("2026-12-16", "planned")],
    ["2026-12-17", entry("2026-12-17", "failed")],
    ["2026-12-18", entry("2026-12-18", "published")],
  ]);

  it("sorts the next 30 days into each filter", () => {
    const days = filterDays(entries, today, false);
    expect([...days.ready]).toEqual([today]);
    expect([...days.planned]).toEqual(["2026-12-16"]);
    expect([...days.problem]).toEqual(["2026-12-17"]);
    expect([...days.live]).toEqual(["2026-12-18"]);
    expect(days.open.size).toBe(26);
  });

  it("doesn't offer today once its post time has gone", () => {
    const empty = new Map<string, CalendarEntry>();
    expect(filterDays(empty, today, false).open.has(today)).toBe(true);
    expect(filterDays(empty, today, true).open.has(today)).toBe(false);
  });
});

describe("monthSummary", () => {
  const day = (date: string, status: CalendarEntry["status"], time = "18:00") =>
    ({ id: date, date, status, publishAt: `${date}T${time}:00Z` }) as CalendarEntry;
  const today = "2026-12-15";
  const now = Date.parse("2026-12-15T19:00:00Z");
  const entries = [
    day("2026-12-14", "published"),
    day(today, "ready"), // its time (18:00) has gone
    day("2026-12-16", "skipped"),
    day("2026-12-17", "planned"),
    day("2026-12-18", "scheduled"),
    day("2027-02-01", "planned"), // off the sheet
  ];

  it("counts the sheet and finds the next post still to go out", () => {
    const s = monthSummary(entries, { today, first: "2026-12-14", last: "2027-01-13", now });
    expect(s.planned).toBe(4);
    expect(s.made).toBe(3);
    expect(s.posted).toBe(2);
    expect(s.next?.date).toBe("2026-12-17");
  });

  it("has no next post on an empty sheet", () => {
    expect(monthSummary([], { today, first: today, last: today, now }).next).toBeNull();
  });

  it("says near days in words", () => {
    expect(whenWords(today, today)).toBe("Today");
    expect(whenWords("2026-12-16", today)).toBe("Tomorrow");
    expect(whenWords("2026-12-20", today)).not.toBe("Tomorrow");
  });
});
