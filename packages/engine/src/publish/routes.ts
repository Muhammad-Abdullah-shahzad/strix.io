/**
 * YouTube routes (packages/shared/src/youtube.ts; docs/decisions/phase-5.md §7). Everything is the signed-in
 * user's own: another user's connection, video or publish is a 404. Tokens, auth codes and upload sessions
 * never appear in a response or a log.
 */
import crypto from "node:crypto";
import type { Context, Hono } from "hono";
import { streamSSE } from "hono/streaming";
import {
  accountPlan,
  and,
  desc,
  eq,
  lt,
  publishes,
  recordEvent,
  youtubeConnections,
  youtubeOauthStates,
  type DB,
} from "@strix/db";
import {
  PLANS,
  PublishRequestSchema,
  type Publish,
  type YouTubeConnection,
  type YouTubeConnectionStatus,
  type YouTubeMode,
  type YouTubeStatus,
} from "@strix/shared";
import { HttpError, isSafeId, issuesFromZod, notFound } from "../server/http";
import type { VideoService } from "../server/videos";
import type { TokenCipher } from "./crypto";
import { YOUTUBE_SCOPES, YouTubeError, redirectUriFor } from "./provider";
import { isFinalPublish, refreshContext, type PublishQueue } from "./queue";
import { createPublish } from "./service";

type AppEnv = { Variables: { userId: string } };

export interface YouTubeRouteDeps {
  db: DB;
  videos: VideoService;
  queue: PublishQueue;
  cipher: TokenCipher;
  mode: YouTubeMode;
  /** STRIX_PUBLIC_URL: Google's redirect URI is built from it. */
  publicUrl: string;
}

const STATE_TTL_MS = 10 * 60_000;
export { MIN_SCHEDULE_LEAD_MS } from "./service";
const HEARTBEAT_MS = 15_000;

const b64url = (b: Buffer) => b.toString("base64url");
const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest();
const verifierContext = (stateHash: string) => `yt-pkce:${stateHash}`;

/**
 * A same-site path to send the browser back to (the same rule as the web app's safeNext, a little stricter):
 * starts with one "/", no backslash, whitespace or control characters. Anything else is /home.
 */
export function safeReturn(value: string | null | undefined, fallback = "/home"): string {
  if (!value || value.length > 2000) return fallback;
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\s]/.test(value) ||
    [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f)
  )
    return fallback;
  try {
    const base = "http://strix.invalid";
    const u = new URL(value, base);
    if (u.origin !== base) return fallback;
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    return fallback;
  }
}

/** `path` with `params` set in its query (keeping its own query and #hash). */
export function withParams(target: string, params: Record<string, string>): string {
  const base = "http://strix.invalid";
  const u = new URL(target, base);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return `${u.pathname}${u.search}${u.hash}`;
}

function toConnection(row: typeof youtubeConnections.$inferSelect): YouTubeConnection {
  return {
    id: row.id,
    channelId: row.channelId,
    title: row.title,
    thumbnailUrl: row.thumbnailUrl,
    status: row.status as YouTubeConnectionStatus,
    connectedAt: row.connectedAt,
  };
}

export function registerYouTubeRoutes(app: Hono<AppEnv>, deps: YouTubeRouteDeps): void {
  const { db, videos, queue, cipher, mode } = deps;
  const provider = queue.provider;
  const redirectUri = redirectUriFor(deps.publicUrl);
  const uid = (c: Context<AppEnv>) => c.get("userId");

  const connectionsOf = (userId: string) =>
    mode === "off"
      ? Promise.resolve([])
      : db
          .select()
          .from(youtubeConnections)
          .where(and(eq(youtubeConnections.userId, userId), eq(youtubeConnections.provider, mode)))
          .orderBy(youtubeConnections.connectedAt);

  /** Whether one more channel would go past the plan's limit (an expired one being reconnected doesn't count as more). */
  const atLimit = async (userId: string, rows: { status: string }[]) => {
    const { plan } = await accountPlan(db, userId);
    const limit = PLANS[plan].limits.youtubeChannels;
    return limit !== null && rows.length >= limit;
  };

  const redirect = (c: Context, location: string) => {
    c.header("cache-control", "no-store");
    return c.redirect(location, 302);
  };

  const ownedPublish = async (id: string, userId: string) => {
    const row = id
      ? (
          await db
            .select()
            .from(publishes)
            .where(and(eq(publishes.id, id), eq(publishes.userId, userId)))
        )[0]
      : undefined;
    if (!row) throw notFound(`Post "${id}"`);
    return row;
  };

  /* ---------- Status and connections ---------- */

  app.get("/api/youtube", async (c) => {
    const userId = uid(c);
    const { plan } = await accountPlan(db, userId);
    const rows = await connectionsOf(userId);
    return c.json({
      mode,
      connections: rows.map(toConnection),
      connectionsLimit: PLANS[plan].limits.youtubeChannels,
      canSchedule: PLANS[plan].limits.schedule,
    } satisfies YouTubeStatus);
  });

  app.get("/api/youtube/connect", async (c) => {
    const userId = uid(c);
    const back = safeReturn(c.req.query("return"));
    if (mode === "off" || !provider)
      return redirect(c, withParams(back, { youtube: "error", reason: "off" }));
    const rows = await connectionsOf(userId);
    // Over the limit, unless one of them stopped working (that's a reconnect; the callback checks again).
    if ((await atLimit(userId, rows)) && rows.every((r) => r.status === "active"))
      return redirect(c, withParams(back, { youtube: "limit" }));

    const state = b64url(crypto.randomBytes(32));
    const verifier = b64url(crypto.randomBytes(48));
    const stateHash = sha256(state).toString("hex");
    await db.delete(youtubeOauthStates).where(lt(youtubeOauthStates.expiresAt, new Date().toISOString()));
    await db.insert(youtubeOauthStates).values({
      id: stateHash,
      userId,
      provider: mode,
      codeVerifierEnc: cipher.encrypt(verifier, verifierContext(stateHash)),
      returnTo: back,
      expiresAt: new Date(Date.now() + STATE_TTL_MS).toISOString(),
    });
    return redirect(c, provider.authUrl({ state, codeChallenge: b64url(sha256(verifier)), redirectUri }));
  });

  app.get("/api/youtube/callback", async (c) => {
    const userId = uid(c);
    const state = c.req.query("state") ?? "";
    const fail = (back: string, reason: string) =>
      redirect(c, withParams(back, { youtube: "error", reason }));
    if (!state || state.length > 200) return fail("/home", "state");

    // Single use: the row is gone whatever happens next.
    const stateHash = sha256(state).toString("hex");
    const saved = (
      await db.delete(youtubeOauthStates).where(eq(youtubeOauthStates.id, stateHash)).returning()
    )[0];
    if (
      !saved ||
      saved.userId !== userId ||
      saved.provider !== mode ||
      saved.expiresAt < new Date().toISOString()
    )
      return fail("/home", "state");
    const back = safeReturn(saved.returnTo);
    if (mode === "off" || !provider) return fail(back, "off");
    const googleError = c.req.query("error");
    if (googleError) return fail(back, googleError === "access_denied" ? "denied" : "google");
    const code = c.req.query("code");
    if (!code) return fail(back, "google");

    let verifier: string;
    try {
      verifier = cipher.decrypt(saved.codeVerifierEnc, verifierContext(stateHash));
    } catch {
      return fail(back, "state");
    }

    let tokens;
    try {
      tokens = await provider.exchangeCode({ code, codeVerifier: verifier, redirectUri });
    } catch (e) {
      console.warn(
        `YouTube connect: the code exchange failed (${e instanceof YouTubeError ? e.code : "network"}).`,
      );
      return fail(back, "google");
    }
    const refreshToken = tokens.refreshToken;
    const granted = new Set(tokens.scope.split(/\s+/).filter(Boolean));
    if (!refreshToken) return fail(back, "google");
    if (!granted.has(YOUTUBE_SCOPES[0])) {
      await provider.revoke(refreshToken);
      return fail(back, "scope");
    }

    const rows = await connectionsOf(userId);
    let channel;
    try {
      channel = await provider.channel(
        tokens.accessToken,
        rows.map((r) => ({ channelId: r.channelId, status: r.status })),
      );
    } catch {
      await provider.revoke(refreshToken);
      return fail(back, "google");
    }
    if (!channel) {
      await provider.revoke(refreshToken);
      return fail(back, "no-channel");
    }

    const existing = rows.find((r) => r.channelId === channel.id);
    const sealed = cipher.encrypt(refreshToken, refreshContext(userId, channel.id));
    if (existing) {
      // The same channel again: new tokens, same connection.
      await db
        .update(youtubeConnections)
        .set({
          refreshTokenEnc: sealed,
          title: channel.title,
          thumbnailUrl: channel.thumbnailUrl,
          scopes: [...granted].join(" "),
          status: "active",
          connectedAt: new Date().toISOString(),
        })
        .where(eq(youtubeConnections.id, existing.id));
      queue.forgetToken(existing.id);
    } else {
      if (await atLimit(userId, rows)) {
        await provider.revoke(refreshToken);
        return redirect(c, withParams(back, { youtube: "limit" }));
      }
      await db.insert(youtubeConnections).values({
        id: `ytc_${crypto.randomUUID().replace(/-/g, "")}`,
        userId,
        provider: mode,
        channelId: channel.id,
        title: channel.title,
        thumbnailUrl: channel.thumbnailUrl,
        refreshTokenEnc: sealed,
        scopes: [...granted].join(" "),
        status: "active",
      });
    }
    await recordEvent(db, userId, "youtube_connected", { provider: mode, reconnect: Boolean(existing) });
    return redirect(c, withParams(back, { youtube: "connected" }));
  });

  app.delete("/api/youtube/connections/:id", async (c) => {
    const userId = uid(c);
    const id = c.req.param("id");
    const row = (
      await db
        .select()
        .from(youtubeConnections)
        .where(and(eq(youtubeConnections.id, id), eq(youtubeConnections.userId, userId)))
    )[0];
    if (!row) throw notFound("YouTube connection");
    await queue.cancelForConnection(row.id);
    const p = queue.provider;
    if (p && p.id === row.provider) {
      try {
        await p.revoke(cipher.decrypt(row.refreshTokenEnc, refreshContext(row.userId, row.channelId)));
      } catch {
        /* unreadable token: nothing to revoke from here */
      }
    }
    await db.delete(youtubeConnections).where(eq(youtubeConnections.id, row.id));
    await recordEvent(db, userId, "youtube_disconnected", { provider: row.provider });
    return c.body(null, 204);
  });

  /* ---------- Publishing ---------- */

  app.post("/api/videos/:id/publish", async (c) => {
    const userId = uid(c);
    const id = c.req.param("id");
    if (!isSafeId(id)) throw notFound(`Video "${id}"`);
    await videos.require(id, userId);

    let raw: unknown;
    try {
      raw = JSON.parse((await c.req.text()) || "{}");
    } catch {
      throw new HttpError(400, "The request body is not valid JSON");
    }
    const parsed = PublishRequestSchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(400, "The post has problems", issuesFromZod(parsed.error));
    return c.json(
      (await createPublish({ db, videos, queue, mode }, userId, id, parsed.data)) satisfies Publish,
      201,
    );
  });

  app.get("/api/videos/:id/publishes", async (c) => {
    const userId = uid(c);
    const id = c.req.param("id");
    await videos.require(id, userId);
    const rows = await db
      .select()
      .from(publishes)
      .where(and(eq(publishes.videoId, id), eq(publishes.userId, userId)))
      .orderBy(desc(publishes.createdAt));
    return c.json(rows.map((r) => queue.toPublish(r)) satisfies Publish[]);
  });

  app.post("/api/publishes/:id/cancel", async (c) => {
    const userId = uid(c);
    const row = await ownedPublish(c.req.param("id"), userId);
    if (!(await queue.cancel(row.id))) {
      throw new HttpError(
        409,
        row.status === "processing" || row.status === "scheduled" || row.status === "published"
          ? "It's already on YouTube. Remove it in YouTube Studio if you need to."
          : "This post has already finished.",
      );
    }
    return c.json(queue.toPublish((await queue.row(row.id))!) satisfies Publish);
  });

  /**
   * SSE: `{ type: "publish", publish }` now and on every change, then `{ type: "done", publish }` once it
   * reaches scheduled, published, failed or cancelled (and the stream ends). Unnamed messages, like the
   * other streams.
   */
  app.get("/api/publishes/:id/events", async (c) => {
    const userId = uid(c);
    const row = await ownedPublish(c.req.param("id"), userId);
    return streamSSE(c, async (stream) => {
      let chain: Promise<unknown> = Promise.resolve();
      let closed = false;
      let release!: () => void;
      const over = new Promise<void>((r) => (release = r));
      const send = (ev: unknown) => {
        chain = chain
          .then(() => (closed ? undefined : stream.writeSSE({ data: JSON.stringify(ev) })))
          .catch(() => {
            closed = true;
            release();
          });
        return chain;
      };
      let ended = false;
      const onPublish = (p: Publish) => {
        if (p.id !== row.id || ended) return;
        void send({ type: "publish", publish: p });
        if (isFinalPublish(p.status)) {
          ended = true;
          void send({ type: "done", publish: p }).then(() => release());
        }
      };
      queue.on("publish", onPublish);
      const heartbeat = setInterval(() => {
        chain = chain
          .then(() => (closed ? undefined : stream.write(": heartbeat\n\n")))
          .catch(() => {
            closed = true;
            release();
          });
      }, HEARTBEAT_MS);
      stream.onAbort(() => release());
      try {
        const now = await queue.row(row.id);
        if (now) {
          const p = queue.toPublish(now);
          await send({ type: "publish", publish: p });
          if (isFinalPublish(p.status)) {
            ended = true;
            await send({ type: "done", publish: p });
            release();
          }
        }
        await over;
        await chain;
      } finally {
        clearInterval(heartbeat);
        queue.off("publish", onPublish);
      }
    });
  });
}
