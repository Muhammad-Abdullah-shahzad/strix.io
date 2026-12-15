/** POST /api/billing/checkout { plan: "premium", interval }: start a checkout (CheckoutResponse; mode "test" for now). */
import { recordEvent } from "@strix/db";
import { CheckoutRequestSchema } from "@strix/shared";
import { paymentProvider } from "@/lib/server/billing";
import { json, readBody } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

export function POST(req: Request) {
  return withUser(req, async (user, db) => {
    const body = await readBody(req, CheckoutRequestSchema);
    const provider = paymentProvider();
    const checkout = await provider.createCheckout({
      userId: user.id,
      email: user.email,
      interval: body.interval,
    });
    await recordEvent(db, user.id, "checkout_started", {
      plan: body.plan,
      interval: body.interval,
      provider: provider.id,
    });
    return json(checkout);
  });
}
