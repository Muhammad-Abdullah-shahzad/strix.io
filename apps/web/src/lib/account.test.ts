import { describe, expect, it } from "vitest";
import type { MeResponse, UsageSummary } from "@strix/shared";
import { atVideoLimit, channelsFull, firstName, planWord, videosLeft } from "./account";

const usage = (over: Partial<UsageSummary> = {}): UsageSummary =>
  ({
    plan: "free",
    videosUsed: 1,
    videosLimit: 3,
    period: "lifetime",
    periodEnd: null,
    channelsUsed: 0,
    channelsLimit: 1,
    ...over,
  }) as UsageSummary;

const me = (u: Partial<UsageSummary> = {}, user: { name?: string; email?: string } = {}) =>
  ({
    user: { name: "Sam Carter", email: "sam@example.com", ...user },
    usage: usage(u),
  }) as unknown as MeResponse;

describe("plan readings", () => {
  it("counts the videos left, never below zero", () => {
    expect(videosLeft(usage())).toBe(2);
    expect(videosLeft(usage({ videosUsed: 9 }))).toBe(0);
    expect(videosLeft(usage({ videosLimit: null }))).toBeNull();
    expect(videosLeft(null)).toBeNull();
  });

  it("knows when the limit is reached", () => {
    expect(atVideoLimit(usage({ videosUsed: 3 }))).toBe(true);
    expect(atVideoLimit(usage())).toBe(false);
    expect(channelsFull(usage({ channelsUsed: 1 }))).toBe(true);
    expect(channelsFull(usage({ channelsLimit: null, channelsUsed: 40 }))).toBe(false);
  });

  it("words the plan for the sidebar", () => {
    expect(planWord(me())).toBe("Free, 2 left");
    expect(planWord(me({ videosUsed: 3 }))).toBe("Free, none left");
    expect(planWord(me({ plan: "premium", videosLimit: null }))).toBe("Premium");
  });

  it("finds a first name, or falls back to the email", () => {
    expect(firstName(me())).toBe("Sam");
    expect(firstName(me({}, { name: "  ", email: "board@strix.test" }))).toBe("Board");
    expect(firstName(undefined)).toBeNull();
  });
});
