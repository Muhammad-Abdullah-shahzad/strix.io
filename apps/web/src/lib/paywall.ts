/**
 * When the engine refuses an action for plan reasons it answers 402 with `{ error, paywall }`
 * (docs/decisions/phase-5.md §3), and ApiRequestError carries that `paywall`. Any failed mutation
 * with one is announced here; the app shell's UpgradeProvider listens and opens the upgrade popup.
 */
import { PaywallErrorSchema, type PaywallError } from "@strix/shared";

export type Paywall = PaywallError["paywall"];

const PaywallShape = PaywallErrorSchema.shape.paywall;

/** The paywall an error carries, if it is a plan refusal (402). */
export function paywallOf(err: unknown): Paywall | null {
  if (!err || typeof err !== "object" || !("paywall" in err)) return null;
  const parsed = PaywallShape.safeParse((err as { paywall: unknown }).paywall);
  return parsed.success ? parsed.data : null;
}

type Listener = (paywall: Paywall) => void;
const listeners = new Set<Listener>();

export function onPaywall(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Announce a plan refusal (the global mutation error hook does this for every 402). */
export function announcePaywall(err: unknown): boolean {
  const paywall = paywallOf(err);
  if (!paywall) return false;
  for (const l of listeners) l(paywall);
  return true;
}
