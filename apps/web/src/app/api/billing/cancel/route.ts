/**
 * POST /api/billing/cancel { reason? }: stop renewing. Premium stays until the period ends (status
 * "cancelling"), then the plan reads as Free. Records subscription_cancelled with the reason (churn
 * tracking, SPEC §10). Answers with the updated MeResponse.
 */
import { recordEvent } from "@strix/db";
import { CancelRequestSchema } from "@strix/shared";
import { buildMe } from "@/lib/server/account";
import { liveSubscription, paymentProvider, setSubscriptionStatus } from "@/lib/server/billing";
import { json, readBody, RouteError } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

export function POST(req: Request) {
  return withUser(req, async (user, db) => {
    const { reason } = await readBody(req, CancelRequestSchema);
    const sub = await liveSubscription(db, user.id);
    if (sub.status === "cancelling")
      throw new RouteError(409, "This plan is already cancelled. It stays Premium until the period ends.");
    await paymentProvider().cancel(sub);
    await setSubscriptionStatus(db, sub.id, user.id, "cancelling", reason?.trim() || null);
    await recordEvent(db, user.id, "subscription_cancelled", {
      reason: reason?.trim() || null,
      interval: sub.interval,
      periodEnd: sub.periodEnd,
    });
    return json(await buildMe(db, user.id));
  });
}
