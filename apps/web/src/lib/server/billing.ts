/**
 * Payments behind one interface (docs/decisions/phase-5.md §3). Today: TestPaymentProvider, a clearly
 * labelled test checkout that takes no payment. A real provider (Lemon Squeezy or Paddle, SPEC §6)
 * implements the same interface: createCheckout returns its overlay URL, and its webhook confirms.
 * Server code only.
 */
import crypto from "node:crypto";
import {
  and,
  AUTH_SECRET_FILE,
  eq,
  latestSubscription,
  periodEndFrom,
  readOrCreateSecret,
  subscriptions,
  users,
  isoNow,
  type DB,
} from "@strix/db";
import { BillingIntervalSchema, type BillingInterval, type CheckoutResponse } from "@strix/shared";
import { repoRoot } from "./db";
import { RouteError } from "./http";

export interface ConfirmedCheckout {
  interval: BillingInterval;
  /** The provider's id for the subscription. */
  providerSubId: string;
}

export interface PaymentProvider {
  /** Stored in subscriptions.provider. */
  readonly id: string;
  /** Start a checkout for Premium. */
  createCheckout(input: {
    userId: string;
    email: string;
    interval: BillingInterval;
  }): Promise<CheckoutResponse>;
  /** The test checkout's "Confirm test upgrade". A real provider confirms through its webhook instead. */
  confirmCheckout(input: { userId: string; checkoutId: string }): Promise<ConfirmedCheckout>;
  /** Stop renewing at the end of the period (Premium stays until then). */
  cancel(sub: { providerSubId: string }): Promise<void>;
  /** Undo a cancel before the period ends. */
  resume(sub: { providerSubId: string }): Promise<void>;
}

const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

/**
 * No payment is taken. The checkout id is a signed, short-lived token naming the user and interval, so a
 * checkout can only be confirmed by the account that started it, and nothing is stored until it is.
 */
export class TestPaymentProvider implements PaymentProvider {
  readonly id = "test";
  constructor(private readonly secret: string) {}

  private sign(payload: string): string {
    return crypto.createHmac("sha256", `${this.secret}:test-checkout`).update(payload).digest("base64url");
  }

  async createCheckout(input: { userId: string; interval: BillingInterval }): Promise<CheckoutResponse> {
    const payload = b64(
      JSON.stringify({
        u: input.userId,
        i: input.interval,
        x: Date.now() + 60 * 60_000,
        n: crypto.randomBytes(6).toString("hex"),
      }),
    );
    return { checkoutId: `test_${payload}.${this.sign(payload)}`, mode: "test", url: null };
  }

  async confirmCheckout(input: { userId: string; checkoutId: string }): Promise<ConfirmedCheckout> {
    const m = /^test_([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(input.checkoutId);
    const bad = () => new RouteError(404, "This checkout isn't open any more. Start the upgrade again.");
    if (!m) throw bad();
    const [, payload, sig] = m as unknown as [string, string, string];
    const expected = this.sign(payload);
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)))
      throw bad();
    let data: { u?: unknown; i?: unknown; x?: unknown; n?: unknown };
    try {
      data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as typeof data;
    } catch {
      throw bad();
    }
    const interval = BillingIntervalSchema.safeParse(data.i);
    if (data.u !== input.userId || !interval.success || typeof data.x !== "number" || data.x < Date.now())
      throw bad();
    return { interval: interval.data, providerSubId: `test_${String(data.n ?? crypto.randomUUID())}` };
  }

  async cancel(): Promise<void> {}
  async resume(): Promise<void> {}
}

let provider: PaymentProvider | null = null;

/** The payment provider in use (the test checkout until a real one is configured). */
export function paymentProvider(): PaymentProvider {
  provider ??= new TestPaymentProvider(
    readOrCreateSecret(repoRoot(), AUTH_SECRET_FILE, process.env.BETTER_AUTH_SECRET),
  );
  return provider;
}

const LIVE = new Set(["active", "cancelling"]);
const isLive = (row: { status: string; periodEnd: string | null }, now: Date) =>
  LIVE.has(row.status) && !!row.periodEnd && new Date(row.periodEnd) > now;

/**
 * Premium from now for one interval. A user who already has Premium switches interval and starts a new
 * period (no proration in the test checkout); otherwise a new subscription row is written. Confirming the
 * same checkout twice changes nothing and returns false.
 */
export async function startSubscription(
  db: DB,
  userId: string,
  providerId: string,
  confirmed: ConfirmedCheckout,
  now: Date = new Date(),
): Promise<boolean> {
  const periodEnd = periodEndFrom(now, confirmed.interval).toISOString();
  const current = await latestSubscription(db, userId);
  if (current?.providerSubId === confirmed.providerSubId) return false;
  if (current && isLive(current, now)) {
    await db
      .update(subscriptions)
      .set({
        interval: confirmed.interval,
        status: "active",
        periodEnd,
        cancelReason: null,
        provider: providerId,
        providerSubId: confirmed.providerSubId,
        plan: "premium",
        updatedAt: isoNow(),
      })
      .where(eq(subscriptions.id, current.id));
  } else {
    await db.insert(subscriptions).values({
      id: `sub_${crypto.randomUUID().replace(/-/g, "")}`,
      userId,
      provider: providerId,
      providerSubId: confirmed.providerSubId,
      plan: "premium",
      interval: confirmed.interval,
      status: "active",
      periodEnd,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
  }
  await db.update(users).set({ plan: "premium", updatedAt: isoNow() }).where(eq(users.id, userId));
  return true;
}

/** The user's live subscription (Premium, period not over), or a 409 in plain words. */
export async function liveSubscription(db: DB, userId: string, now: Date = new Date()) {
  const row = await latestSubscription(db, userId);
  if (!row || row.plan !== "premium" || !isLive(row, now))
    throw new RouteError(409, "There's no Premium plan on this account.");
  return row;
}

export async function setSubscriptionStatus(
  db: DB,
  id: string,
  userId: string,
  status: "active" | "cancelling",
  cancelReason: string | null,
): Promise<void> {
  await db
    .update(subscriptions)
    .set({ status, cancelReason, updatedAt: isoNow() })
    .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)));
}
