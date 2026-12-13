/** POST /api/billing/resume: undo a cancel before the period ends. Records subscription_resumed; answers with MeResponse. */
import { recordEvent } from "@strix/db";
import { buildMe } from "@/lib/server/account";
import { liveSubscription, paymentProvider, setSubscriptionStatus } from "@/lib/server/billing";
import { json, RouteError } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

export function POST(req: Request) {
  return withUser(req, async (user, db) => {
    const sub = await liveSubscription(db, user.id);
    if (sub.status !== "cancelling") throw new RouteError(409, "This plan isn't cancelled.");
    await paymentProvider().resume(sub);
    await setSubscriptionStatus(db, sub.id, user.id, "active", null);
    await recordEvent(db, user.id, "subscription_resumed", { interval: sub.interval });
    return json(await buildMe(db, user.id));
  });
}
