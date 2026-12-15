/** Account routes: the signed-in user and the database, or a 401. Server code only. */
import type { DB } from "@strix/db";
import { sessionUser, type SessionUser } from "./auth";
import { getDb } from "./db";
import { handle, unauthorized } from "./http";

export function withUser(
  req: Request,
  fn: (user: SessionUser, db: DB) => Promise<Response>,
): Promise<Response> {
  return handle(async () => {
    const user = await sessionUser(req.headers);
    if (!user) return unauthorized();
    return fn(user, await getDb());
  });
}
