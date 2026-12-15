/** Better Auth's endpoints: sign-up, sign-in, sign-out, sessions, OAuth callbacks (lib/server/auth.ts). */
import { BASE_PATH } from "@/lib/base-path";
import { getAuth } from "@/lib/server/auth";

/**
 * Hosted under a path (/strix), Next hands route handlers the URL without it, while Better Auth matches its
 * routes under the full path (its basePath, for the cookies and links it makes): put the mount path back.
 */
function mounted(req: Request): Request {
  if (!BASE_PATH) return req;
  const url = new URL(req.url);
  if (url.pathname === BASE_PATH || url.pathname.startsWith(`${BASE_PATH}/`)) return req;
  url.pathname = `${BASE_PATH}${url.pathname}`;
  return new Request(url, req);
}

const handler = async (req: Request) => (await getAuth()).handler(mounted(req));

export { handler as GET, handler as POST };
