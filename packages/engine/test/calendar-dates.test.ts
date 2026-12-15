/** Calendar dates with Intl only (docs/decisions/phase-5.md §9): publishAt across daylight saving. */
import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  isRealDate,
  isValidTimeZone,
  nextPacificMidnight,
  publishAtFor,
  todayIn,
  weekdayOf,
} from "../src/calendar/dates";

describe("publishAt in the user's zone", () => {
  it("Asia/Karachi has no daylight saving: always UTC+5", () => {
    expect(publishAtFor("2026-12-14", "18:00", "Asia/Karachi")).toBe("2026-12-14T13:00:00.000Z");
    expect(publishAtFor("2026-06-14", "18:00", "Asia/Karachi")).toBe("2026-06-14T13:00:00.000Z");
    expect(publishAtFor("2026-12-31", "23:30", "Asia/Karachi")).toBe("2026-12-31T18:30:00.000Z");
    expect(publishAtFor("2027-01-01", "00:15", "Asia/Karachi")).toBe("2026-12-31T19:15:00.000Z");
  });

  it("America/New_York in March: EST before the change, EDT after, the gap moves forward", () => {
    // 2026: clocks go forward at 02:00 on Sunday March 8.
    expect(publishAtFor("2026-03-07", "18:00", "America/New_York")).toBe("2026-03-07T23:00:00.000Z");
    expect(publishAtFor("2026-03-08", "18:00", "America/New_York")).toBe("2026-03-08T22:00:00.000Z");
    expect(publishAtFor("2026-03-08", "01:30", "America/New_York")).toBe("2026-03-08T06:30:00.000Z");
    // 02:30 doesn't exist that night: it becomes 03:30 EDT.
    expect(publishAtFor("2026-03-08", "02:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
    expect(publishAtFor("2026-03-08", "03:00", "America/New_York")).toBe("2026-03-08T07:00:00.000Z");
  });

  it("America/New_York in November: EDT before, EST after, the repeated hour is the first", () => {
    // 2026: clocks go back at 02:00 on Sunday November 1.
    expect(publishAtFor("2026-10-31", "18:00", "America/New_York")).toBe("2026-10-31T22:00:00.000Z");
    expect(publishAtFor("2026-11-01", "18:00", "America/New_York")).toBe("2026-11-01T23:00:00.000Z");
    // 01:30 happens twice: the first (EDT).
    expect(publishAtFor("2026-11-01", "01:30", "America/New_York")).toBe("2026-11-01T05:30:00.000Z");
    expect(publishAtFor("2026-11-01", "00:30", "America/New_York")).toBe("2026-11-01T04:30:00.000Z");
    expect(publishAtFor("2026-11-01", "02:30", "America/New_York")).toBe("2026-11-01T07:30:00.000Z");
  });

  it("a month of days at the same wall time keeps the wall time across the change", () => {
    const zone = "America/New_York";
    for (let i = 0; i < 30; i++) {
      const date = addDays("2026-10-20", i);
      const at = new Date(publishAtFor(date, "18:00", zone));
      const wall = new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(at);
      expect(wall).toBe("18:00");
    }
  });

  it("other zones: half hours and the southern hemisphere", () => {
    expect(publishAtFor("2026-12-14", "09:00", "Asia/Kolkata")).toBe("2026-12-14T03:30:00.000Z");
    // Sydney is on daylight time (UTC+11) in December, standard (UTC+10) in June.
    expect(publishAtFor("2026-12-14", "09:00", "Australia/Sydney")).toBe("2026-12-13T22:00:00.000Z");
    expect(publishAtFor("2026-06-14", "09:00", "Australia/Sydney")).toBe("2026-06-13T23:00:00.000Z");
    expect(publishAtFor("2026-12-14", "18:00", "UTC")).toBe("2026-12-14T18:00:00.000Z");
  });
});

describe("days", () => {
  it("today follows the zone, not UTC", () => {
    const t = Date.parse("2026-12-13T20:30:00Z");
    expect(todayIn("UTC", t)).toBe("2026-12-13");
    expect(todayIn("Asia/Karachi", t)).toBe("2026-12-14");
    expect(todayIn("America/Los_Angeles", t)).toBe("2026-12-13");
  });

  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-13", "2027-01-12")).toBe(30);
    expect(weekdayOf("2026-12-14")).toBe("Monday");
  });

  it("knows real dates and zones", () => {
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2026-13-01")).toBe(false);
    expect(isValidTimeZone("Asia/Karachi")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  it("YouTube's quota day starts at midnight Pacific", () => {
    // 10:00 UTC on Dec 14 is 02:00 PST: the next midnight is Dec 15 08:00 UTC.
    expect(nextPacificMidnight(Date.parse("2026-12-14T10:00:00Z")).toISOString()).toBe(
      "2026-12-15T08:00:00.000Z",
    );
    // In July (PDT) midnight is 07:00 UTC.
    expect(nextPacificMidnight(Date.parse("2026-07-01T12:00:00Z")).toISOString()).toBe(
      "2026-07-02T07:00:00.000Z",
    );
  });
});
