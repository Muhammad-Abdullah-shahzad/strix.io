/**
 * When the "Introducing Strix" popup shows (dashboard drop, 2026-12-15): once per account, on the first
 * visit to the app after onboarding is done, never on onboarding or the paywall that follows it.
 */

/** The browser remembers that this account has seen the popup. */
export const introKey = (userId: string) => `strix.intro.seen.${userId}`;

/** Pages the popup never covers: onboarding and the paywall after it. */
const NOT_HERE = ["/onboarding", "/paywall"];

export function shouldShowIntro({
  onboardingStep,
  pathname,
  seen,
}: {
  onboardingStep: string | undefined;
  pathname: string;
  seen: boolean;
}): boolean {
  if (seen || onboardingStep !== "done") return false;
  return !NOT_HERE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
