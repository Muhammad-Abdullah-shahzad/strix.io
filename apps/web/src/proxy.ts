/**
 * Page guard (docs/decisions/phase-5.md §2). Signed-out visitors to an app page go to /login?next=<page>;
 * signed-in visitors to /login go to its `next` (or /new, where the app opens), and to /signup go to Make with
 * their topic, /account for `?plan=premium`, or /new. The old /home goes to /analytics. The session is checked for
 * real (Better Auth's get-session over loopback, so this file stays free of the database), and a
 * refreshed session cookie is passed on. Onboarding redirects are the pages' own job (GET /api/me).
 */
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/next-path";
import { withBase } from "@/lib/base-path";

const AUTH_PAGES = new Set(["/login", "/signup"]);
const SESSION_COOKIE = /^(__Secure-)?strix\.session_token$/;

async function session(req: NextRequest): Promise<{ signedIn: boolean; setCookies: string[] }> {
  if (!req.cookies.getAll().some((c) => SESSION_COOKIE.test(c.name)))
    return { signedIn: false, setCookies: [] };
  try {
    const res = await fetch(new URL(withBase("/api/auth/get-session"), req.nextUrl.origin), {
      headers: { cookie: req.headers.get("cookie") ?? "", accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = res.ok ? ((await res.json()) as { user?: { id?: string } } | null) : null;
    return { signedIn: Boolean(body?.user?.id), setCookies: res.headers.getSetCookie() };
  } catch {
    // Can't tell (the server is busy compiling): let the page load; its API calls still check the session.
    return { signedIn: true, setCookies: [] };
  }
}

/** Where a signed-in visitor to /signup belongs: a topic from the landing hero goes straight to Make. */
function signedInSignupTarget(params: URLSearchParams): string {
  const topic = params.get("topic")?.trim();
  if (topic) return `/new?topic=${encodeURIComponent(topic.slice(0, 300))}`;
  if (params.get("plan") === "premium") return "/account";
  return "/new";
}

function withCookies(res: NextResponse, cookies: string[]): NextResponse {
  for (const c of cookies) res.headers.append("set-cookie", c);
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname, search, searchParams } = req.nextUrl;
  // Home was renamed Analytics (owner, 2026-12-15); old links and bookmarks still arrive.
  if (pathname === "/home" || pathname.startsWith("/home/")) {
    const url = req.nextUrl.clone();
    url.pathname = "/analytics";
    return NextResponse.redirect(url);
  }
  const { signedIn, setCookies } = await session(req);
  if (AUTH_PAGES.has(pathname)) {
    if (!signedIn) return withCookies(NextResponse.next(), setCookies);
    const to =
      pathname === "/login" ? safeNext(searchParams.get("next")) : signedInSignupTarget(searchParams);
    return withCookies(NextResponse.redirect(new URL(withBase(to), req.url)), setCookies);
  }
  if (!signedIn) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return withCookies(NextResponse.redirect(url), setCookies);
  }
  return withCookies(NextResponse.next(), setCookies);
}

export const config = {
  matcher: [
    "/login",
    "/signup",
    "/home/:path*",
    "/analytics/:path*",
    "/onboarding/:path*",
    "/new/:path*",
    "/calendar/:path*",
    "/library/:path*",
    "/videos/:path*",
    "/channels/:path*",
    "/settings/:path*",
    "/account/:path*",
  ],
};
