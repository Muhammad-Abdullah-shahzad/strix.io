import { describe, expect, it } from "vitest";
import { introKey, shouldShowIntro } from "./intro-model";

describe("the intro popup", () => {
  it("is remembered per account", () => {
    expect(introKey("u_1")).toBe("strix.intro.seen.u_1");
  });

  it("shows once onboarding is done, on a dashboard page", () => {
    expect(shouldShowIntro({ onboardingStep: "done", pathname: "/new", seen: false })).toBe(true);
    expect(shouldShowIntro({ onboardingStep: "done", pathname: "/calendar", seen: false })).toBe(true);
  });

  it("waits for onboarding and stays off onboarding and the paywall", () => {
    expect(shouldShowIntro({ onboardingStep: "style", pathname: "/new", seen: false })).toBe(false);
    expect(shouldShowIntro({ onboardingStep: undefined, pathname: "/new", seen: false })).toBe(false);
    expect(shouldShowIntro({ onboardingStep: "done", pathname: "/onboarding", seen: false })).toBe(false);
    expect(shouldShowIntro({ onboardingStep: "done", pathname: "/paywall", seen: false })).toBe(false);
  });

  it("never shows twice", () => {
    expect(shouldShowIntro({ onboardingStep: "done", pathname: "/new", seen: true })).toBe(false);
  });
});
