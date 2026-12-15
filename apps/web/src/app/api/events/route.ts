/** POST /api/events { name, props? }: a product event from the browser (EVENT_NAMES), written to the events table. */
import { z } from "zod";
import { recordEvent } from "@strix/db";
import { EventNameSchema } from "@strix/shared";
import { readBody, RouteError } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

const BodySchema = z.object({ name: EventNameSchema, props: z.record(z.string(), z.unknown()).default({}) });

export function POST(req: Request) {
  return withUser(req, async (user, db) => {
    const { name, props } = await readBody(req, BodySchema);
    if (JSON.stringify(props).length > 4000)
      throw new RouteError(400, "The event's props are too large (4 KB at most)");
    await recordEvent(db, user.id, name, props);
    return new Response(null, { status: 204 });
  });
}
