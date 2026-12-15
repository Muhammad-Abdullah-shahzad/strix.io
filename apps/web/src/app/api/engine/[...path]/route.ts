/**
 * The engine forwarder (docs/decisions/phase-5.md §1). The browser calls /api/engine/<engine path>; this
 * checks the session and forwards to the engine with the user's id (x-strix-user) and the internal key
 * (x-strix-internal). Bodies stream through untouched: server-sent events flow as they come (a closed
 * tab aborts the engine's stream), video files keep HTTP Range (206, Content-Range) so seeking works, and
 * redirects (the YouTube connect flow) reach the browser as they are, Location included.
 */
import { withBase } from "@/lib/base-path";
import type { NextRequest } from "next/server";
import { sessionUser } from "@/lib/server/auth";
import { engineBase, internalKey } from "@/lib/server/engine";
import { errorResponse, unauthorized } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const PREFIX = "/api/engine";

/** What the browser may tell the engine. Everything else (cookies, any x-strix-* header) stays here. */
const REQUEST_HEADERS = [
  "accept",
  "content-type",
  "range",
  "if-range",
  "if-none-match",
  "if-modified-since",
  "last-event-id",
];
/** What the engine may tell the browser. Location: redirects (YouTube connect) pass through unchanged. */
const RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "content-disposition",
  "cache-control",
  "last-modified",
  "etag",
  "location",
];

async function forward(req: NextRequest): Promise<Response> {
  // The raw path (still percent-encoded) after the prefix, so ids pass through exactly as the browser sent them.
  const rest = req.nextUrl.pathname.slice(PREFIX.length) || "/";
  const user = await sessionUser(req.headers).catch(() => null);
  if (!user) {
    // Signed out on the way to or back from Google's consent page: log in, then carry on (the state lasts 10 minutes).
    if (req.method === "GET" && /^\/api\/youtube\/(connect|callback)$/.test(rest)) {
      const login = new URL(withBase("/login"), req.nextUrl.origin);
      login.searchParams.set("next", `${req.nextUrl.pathname}${req.nextUrl.search}`);
      return Response.redirect(login, 302);
    }
    return unauthorized();
  }

  const target = `${engineBase()}${rest}${req.nextUrl.search}`;
  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const v = req.headers.get(name);
    if (v) headers.set(name, v);
  }
  headers.set("x-strix-user", user.id);
  headers.set("x-strix-internal", internalKey());

  // The browser leaving (a closed EventSource, a seek that drops a range request) ends the engine's side
  // at once: the request's signal and a cancelled body both abort the upstream request.
  const upstreamAbort = new AbortController();
  const stop = () => upstreamAbort.abort();
  if (req.signal.aborted) return new Response(null, { status: 499 });
  req.signal.addEventListener("abort", stop, { once: true });

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
      signal: upstreamAbort.signal,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    req.signal.removeEventListener("abort", stop);
    if (req.signal.aborted) return new Response(null, { status: 499 });
    const res = errorResponse(
      503,
      "Can't reach the Strix engine. Is it running? Start everything with `pnpm dev`.",
    );
    res.headers.set("x-strix-offline", "1");
    return res;
  }

  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  if (upstream.headers.get("content-type")?.startsWith("text/event-stream")) {
    // No buffering anywhere: no-transform also keeps the server's compression off the stream.
    out.set("cache-control", "no-cache, no-transform");
    out.set("x-accel-buffering", "no");
    out.delete("content-length");
  }
  return new Response(
    passThrough(upstream.body, stop, () => req.signal.removeEventListener("abort", stop)),
    {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: out,
    },
  );
}

/** The engine's body, chunk by chunk as it arrives; cancelling it (the browser left) aborts the upstream request. */
function passThrough(
  body: ReadableStream<Uint8Array> | null,
  abort: () => void,
  done: () => void,
): ReadableStream<Uint8Array> | null {
  if (!body) {
    done();
    return null;
  }
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done: ended } = await reader.read();
        if (ended) {
          done();
          controller.close();
        } else controller.enqueue(value);
      } catch (e) {
        done();
        controller.error(e);
      }
    },
    cancel(reason) {
      abort();
      done();
      return reader.cancel(reason).catch(() => undefined);
    },
  });
}

export {
  forward as GET,
  forward as HEAD,
  forward as POST,
  forward as PUT,
  forward as PATCH,
  forward as DELETE,
};
