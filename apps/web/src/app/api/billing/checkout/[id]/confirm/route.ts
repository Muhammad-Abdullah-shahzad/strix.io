/**
 * POST /api/billing/checkout/:id/confirm: the test checkout's "Confirm test upgrade". Writes a subscription
 * (provider "test", Premium, active, one month or year from now), records subscription_started and
 * answers with the updated MeResponse. Confirming the same checkout again changes nothing.
 */
import { recordEvent } from "@strix/db";
import { buildMe } from "@/lib/server/account";
import { paymentProvider, startSubscription } from "@/lib/server/billing";
import { json } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return withUser(req, async (user, db) => {
    const { id } = await ctx.params;
    const provider = paymentProvider();
    const confirmed = await provider.confirmCheckout({ userId: user.id, checkoutId: id });
    if (await startSubscription(db, user.id, provider.id, confirmed)) {
      await recordEvent(db, user.id, "subscription_started", {
        plan: "premium",
        interval: confirmed.interval,
        provider: provider.id,
      });
    }
    return json(await buildMe(db, user.id));
  });
}
