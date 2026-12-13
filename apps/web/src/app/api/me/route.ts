/** GET /api/me: the signed-in account, its plan and usage, and its subscription (MeResponse). */
import { buildMe } from "@/lib/server/account";
import { json } from "@/lib/server/http";
import { withUser } from "@/lib/server/route";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return withUser(req, async (user, db) => json(await buildMe(db, user.id)));
}
