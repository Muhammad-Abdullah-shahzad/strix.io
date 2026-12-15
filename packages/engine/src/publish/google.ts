/**
 * The real YouTube Data API v3, with plain fetch (docs/decisions/phase-5.md §7):
 * - OAuth 2.0 for a web server app with PKCE (S256): offline access, a consent prompt every time (so Google
 *   always sends a refresh token), incremental scopes.
 * - Resumable uploads in 8 MiB chunks. A network error or 5xx asks the session where it got to
 *   (`Content-Range: bytes * /N`) and carries on after a backoff; a 404 means the session expired, so the
 *   upload starts again.
 * - Processing status, then the custom thumbnail.
 * Never logs or returns a token, an auth code or a session URI.
 */
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import {
  YOUTUBE_SCOPES,
  YouTubeError,
  sleep as defaultSleep,
  type AccessToken,
  type ChannelInfo,
  type ProcessingState,
  type TokenSet,
  type UploadJob,
  type UploadMetadata,
  type YouTubeProvider,
} from "./provider";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/youtube/v3";

/** Chunks must be multiples of 256 KiB (all but the last). */
export const CHUNK_UNIT = 256 * 1024;
const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;

export interface GoogleOptions {
  clientId: string;
  clientSecret: string;
  fetch?: typeof fetch;
  /** Waits between retries (tests pass an instant one). */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** Bytes per PUT; a multiple of 256 KiB. Default 8 MiB. */
  chunkSize?: number;
  /** Network errors or 5xx in a row before the upload gives up. */
  maxRetries?: number;
  /** Session restarts (404) before the upload gives up. */
  maxRestarts?: number;
  pollIntervalMs?: number;
  processingTimeoutMs?: number;
}

/** A network error or 5xx: ask the session and try again. */
class Retryable extends Error {}

type Step = { done: true; videoId: string } | { done: false; received: number } | { expired: true };

interface GoogleErrorBody {
  error?: string | { code?: number; message?: string; errors?: { reason?: string; message?: string }[] };
  error_description?: string;
}

async function readError(res: Response): Promise<{ reason: string; message: string }> {
  const text = await res.text().catch(() => "");
  let body: GoogleErrorBody = {};
  try {
    body = JSON.parse(text) as GoogleErrorBody;
  } catch {
    /* not JSON */
  }
  if (typeof body.error === "string")
    return { reason: body.error, message: body.error_description || body.error };
  const reason = body.error?.errors?.[0]?.reason ?? "";
  const message =
    body.error?.message || body.error?.errors?.[0]?.message || `${res.status} ${res.statusText}`.trim();
  return { reason, message };
}

/** Google's refusal as a YouTubeError with the panel's next step. */
export function googleError(status: number, reason: string, message: string): YouTubeError {
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
    return new YouTubeError(
      "quota",
      "Strix's daily upload allowance at YouTube is used up. Try again tomorrow.",
      status,
    );
  }
  if (reason === "uploadLimitExceeded")
    return new YouTubeError(
      "channel-limit",
      "This channel reached YouTube's daily upload limit. Try again tomorrow.",
      status,
    );
  if (
    status === 401 ||
    reason === "invalid_grant" ||
    reason === "authError" ||
    reason === "unauthorized_client"
  ) {
    return new YouTubeError(
      "reconnect",
      "The YouTube connection stopped working. Reconnect YouTube.",
      status,
    );
  }
  return new YouTubeError(
    "rejected",
    `YouTube refused it: ${message.replace(/\s+/g, " ").slice(0, 300)}`,
    status,
  );
}

const isAbort = (e: unknown) => (e as Error)?.name === "AbortError" || (e as Error)?.name === "TimeoutError";

export class GoogleYouTubeProvider implements YouTubeProvider {
  readonly id = "google" as const;
  readonly pollIntervalMs: number;
  readonly processingTimeoutMs: number;
  private readonly fetch: typeof fetch;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  private readonly chunkSize: number;
  private readonly maxRetries: number;
  private readonly maxRestarts: number;

  constructor(private readonly opts: GoogleOptions) {
    this.fetch = opts.fetch ?? ((...a) => fetch(...a));
    this.sleep = opts.sleep ?? defaultSleep;
    this.chunkSize = opts.chunkSize ?? 8 * 1024 * 1024;
    if (this.chunkSize % CHUNK_UNIT !== 0 || this.chunkSize <= 0)
      throw new Error("chunkSize must be a multiple of 256 KiB");
    this.maxRetries = opts.maxRetries ?? 10;
    this.maxRestarts = opts.maxRestarts ?? 3;
    this.pollIntervalMs = opts.pollIntervalMs ?? 10_000;
    this.processingTimeoutMs = opts.processingTimeoutMs ?? 15 * 60_000;
  }

  /* ---------- OAuth ---------- */

  authUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string {
    const q = new URLSearchParams({
      client_id: this.opts.clientId,
      redirect_uri: p.redirectUri,
      response_type: "code",
      scope: YOUTUBE_SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state: p.state,
      code_challenge: p.codeChallenge,
      code_challenge_method: "S256",
    });
    return `${AUTH_URL}?${q}`;
  }

  private async token(form: Record<string, string>): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await this.fetch(TOKEN_URL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: this.opts.clientId,
          client_secret: this.opts.clientSecret,
          ...form,
        }),
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new YouTubeError("rejected", "Can't reach Google. Check the internet connection and try again.");
    }
    if (!res.ok) {
      const { reason, message } = await readError(res);
      if (reason === "invalid_grant")
        throw new YouTubeError("reconnect", "The YouTube connection expired. Reconnect YouTube.", res.status);
      throw googleError(res.status, reason, message);
    }
    return (await res.json()) as Record<string, unknown>;
  }

  async exchangeCode(p: { code: string; codeVerifier: string; redirectUri: string }): Promise<TokenSet> {
    const t = await this.token({
      grant_type: "authorization_code",
      code: p.code,
      code_verifier: p.codeVerifier,
      redirect_uri: p.redirectUri,
    });
    if (typeof t.access_token !== "string")
      throw new YouTubeError("rejected", "Google didn't send an access token.");
    return {
      accessToken: t.access_token,
      refreshToken: typeof t.refresh_token === "string" ? t.refresh_token : null,
      expiresIn: typeof t.expires_in === "number" ? t.expires_in : 3600,
      scope: typeof t.scope === "string" ? t.scope : "",
    };
  }

  async refresh(refreshToken: string): Promise<AccessToken> {
    const t = await this.token({ grant_type: "refresh_token", refresh_token: refreshToken });
    if (typeof t.access_token !== "string")
      throw new YouTubeError("rejected", "Google didn't send an access token.");
    return { accessToken: t.access_token, expiresIn: typeof t.expires_in === "number" ? t.expires_in : 3600 };
  }

  async revoke(refreshToken: string): Promise<void> {
    try {
      await this.fetch(REVOKE_URL, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      /* best effort: the row goes anyway, and the grant can be removed at myaccount.google.com */
    }
  }

  /* ---------- Data API ---------- */

  private async api<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
    let res: Response;
    try {
      res = await this.fetch(url, {
        ...init,
        headers: { ...(init.headers as Record<string, string>), authorization: `Bearer ${accessToken}` },
        signal: init.signal ?? AbortSignal.timeout(60_000),
      });
    } catch (e) {
      if (isAbort(e) && init.signal?.aborted) throw e;
      throw new YouTubeError("rejected", "Can't reach YouTube. Check the internet connection and try again.");
    }
    if (!res.ok) {
      const { reason, message } = await readError(res);
      throw googleError(res.status, reason, message);
    }
    return (await res.json()) as T;
  }

  async channel(accessToken: string): Promise<ChannelInfo | null> {
    type Thumbs = Partial<Record<"default" | "medium" | "high", { url?: string }>>;
    const body = await this.api<{
      items?: { id: string; snippet?: { title?: string; thumbnails?: Thumbs } }[];
    }>(`${API}/channels?part=snippet&mine=true`, accessToken);
    const item = body.items?.[0];
    if (!item) return null;
    const t = item.snippet?.thumbnails;
    return {
      id: item.id,
      title: item.snippet?.title || "YouTube channel",
      thumbnailUrl: t?.medium?.url ?? t?.default?.url ?? t?.high?.url ?? null,
    };
  }

  async processing(accessToken: string, videoId: string): Promise<ProcessingState> {
    type Item = {
      processingDetails?: { processingStatus?: string; processingFailureReason?: string };
      status?: { uploadStatus?: string; rejectionReason?: string; failureReason?: string };
    };
    const body = await this.api<{ items?: Item[] }>(
      `${API}/videos?part=processingDetails,status&id=${encodeURIComponent(videoId)}`,
      accessToken,
    );
    const item = body.items?.[0];
    if (!item) return { state: "processing" };
    const upload = item.status?.uploadStatus;
    if (upload === "rejected")
      return {
        state: "failed",
        reason: `YouTube rejected the video (${item.status?.rejectionReason ?? "no reason given"}).`,
      };
    if (upload === "failed" || upload === "deleted")
      return {
        state: "failed",
        reason: `YouTube couldn't process the video (${item.status?.failureReason ?? upload}).`,
      };
    const p = item.processingDetails?.processingStatus;
    if (p === "succeeded" || upload === "processed") return { state: "succeeded" };
    if (p === "failed" || p === "terminated")
      return {
        state: "failed",
        reason: `YouTube couldn't process the video (${item.processingDetails?.processingFailureReason ?? p}).`,
      };
    return { state: "processing" };
  }

  async setThumbnail(accessToken: string, videoId: string, file: string): Promise<void> {
    let bytes: Buffer;
    try {
      bytes = await fs.promises.readFile(file);
    } catch {
      throw new YouTubeError("file", "The thumbnail file is missing.");
    }
    if (bytes.length > MAX_THUMBNAIL_BYTES)
      throw new YouTubeError("rejected", "The thumbnail is over YouTube's 2 MB limit.");
    const type = path.extname(file).toLowerCase() === ".png" ? "image/png" : "image/jpeg";
    await this.api(
      `${UPLOAD_API}/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
      accessToken,
      {
        method: "POST",
        headers: { "content-type": type, "content-length": String(bytes.length) },
        body: new Uint8Array(bytes),
      },
    );
  }

  /* ---------- Resumable upload ---------- */

  async upload(job: UploadJob): Promise<string> {
    let session = job.session;
    let offset = 0;
    let needQuery = session !== null;
    let failures = 0;
    let restarts = 0;
    let authRetried = false;

    for (;;) {
      job.signal.throwIfAborted();
      try {
        let step: Step;
        if (!session) {
          session = await this.startSession(job);
          await job.onSession(session);
          offset = 0;
          needQuery = false;
          continue;
        } else if (needQuery) {
          step = await this.put(job, session, null);
        } else {
          step = await this.put(job, session, offset);
        }
        failures = 0;
        authRetried = false;
        if ("expired" in step) {
          if (++restarts > this.maxRestarts)
            throw new YouTubeError("rejected", "YouTube kept dropping the upload. Try again later.");
          session = null;
          await job.onSession(null);
          job.onProgress(0, true);
          continue;
        }
        if (step.done) {
          job.onProgress(job.bytesTotal, true);
          return step.videoId;
        }
        offset = step.received;
        needQuery = false;
        job.onProgress(offset, true);
      } catch (e) {
        if (e instanceof YouTubeError && e.status === 401 && !authRetried) {
          // The access token ran out mid-upload: a fresh one, then ask where the session got to.
          authRetried = true;
          await job.token(true);
          needQuery = session !== null;
          continue;
        }
        if (!(e instanceof Retryable)) throw e;
        if (++failures > this.maxRetries)
          throw new YouTubeError(
            "rejected",
            "The connection to YouTube kept dropping. Try again when it's steady.",
          );
        const wait = Math.min(60_000, 1000 * 2 ** (failures - 1)) * (0.75 + Math.random() * 0.5);
        await this.sleep(wait, job.signal);
        needQuery = session !== null;
      }
    }
  }

  /** POST the metadata; Google answers with the session URI in Location. */
  private async startSession(job: UploadJob): Promise<string> {
    const token = await job.token();
    let res: Response;
    try {
      res = await this.fetch(`${UPLOAD_API}/videos?uploadType=resumable&part=snippet,status`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json; charset=UTF-8",
          "x-upload-content-length": String(job.bytesTotal),
          "x-upload-content-type": "video/mp4",
        },
        body: JSON.stringify(videoResource(job.metadata)),
        signal: job.signal,
      });
    } catch (e) {
      if (job.signal.aborted) throw e;
      throw new Retryable("network");
    }
    if (res.status >= 500) throw new Retryable(String(res.status));
    if (!res.ok) {
      const { reason, message } = await readError(res);
      throw googleError(res.status, reason, message);
    }
    const location = res.headers.get("location");
    if (!location) throw new YouTubeError("rejected", "YouTube didn't start the upload (no session).");
    return location;
  }

  /** PUT the next chunk from `offset`, or (offset null) ask the session how much it has. */
  private async put(job: UploadJob, session: string, offset: number | null): Promise<Step> {
    const token = await job.token();
    const total = job.bytesTotal;
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    let body: ReadableStream<Uint8Array> | undefined;
    if (offset === null) {
      headers["content-length"] = "0";
      headers["content-range"] = `bytes */${total}`;
    } else {
      const end = Math.min(offset + this.chunkSize, total) - 1;
      headers["content-length"] = String(end - offset + 1);
      headers["content-range"] = `bytes ${offset}-${end}/${total}`;
      headers["content-type"] = "video/mp4";
      body = this.chunk(job, offset, end);
    }
    let res: Response;
    try {
      res = await this.fetch(session, {
        method: "PUT",
        headers,
        body,
        signal: job.signal,
        ...(body ? { duplex: "half" } : {}),
      } as RequestInit);
    } catch (e) {
      if (job.signal.aborted) throw e;
      if (e instanceof YouTubeError) throw e;
      throw new Retryable("network");
    }
    if (res.status === 200 || res.status === 201) {
      const v = (await res.json().catch(() => ({}))) as { id?: string };
      if (!v.id) throw new YouTubeError("rejected", "YouTube finished the upload without a video id.");
      return { done: true, videoId: v.id };
    }
    if (res.status === 308) {
      await res.body?.cancel().catch(() => undefined);
      const m = /bytes=(\d+)-(\d+)/.exec(res.headers.get("range") ?? "");
      return { done: false, received: m ? Number(m[2]) + 1 : 0 };
    }
    if (res.status === 404 || res.status === 410) {
      await res.body?.cancel().catch(() => undefined);
      return { expired: true };
    }
    if (res.status >= 500) {
      await res.body?.cancel().catch(() => undefined);
      throw new Retryable(String(res.status));
    }
    const { reason, message } = await readError(res);
    throw googleError(res.status, reason, message);
  }

  /** Bytes offset..end (inclusive) of the file as a stream, reporting progress as they go out. */
  private chunk(job: UploadJob, offset: number, end: number): ReadableStream<Uint8Array> {
    if (!fs.existsSync(job.file))
      throw new YouTubeError("file", "The video file is missing. Make the video again, then post it.");
    let sent = offset;
    let last = 0;
    const source = Readable.toWeb(
      fs.createReadStream(job.file, { start: offset, end }),
    ) as ReadableStream<Uint8Array>;
    return source.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(c, ctl) {
          sent += c.byteLength;
          const now = Date.now();
          if (now - last > 200) {
            last = now;
            job.onProgress(sent, false);
          }
          ctl.enqueue(c);
        },
      }),
    );
  }
}

/** The video resource sent with the upload: snippet and status. */
export function videoResource(m: UploadMetadata): Record<string, unknown> {
  return {
    snippet: {
      title: m.title,
      description: m.description,
      tags: m.tags,
      categoryId: m.categoryId,
      defaultLanguage: m.language,
      defaultAudioLanguage: m.language,
    },
    status: {
      privacyStatus: m.publishAt ? "private" : m.privacy,
      ...(m.publishAt ? { publishAt: new Date(m.publishAt).toISOString() } : {}),
      selfDeclaredMadeForKids: m.madeForKids,
      containsSyntheticMedia: m.syntheticMedia,
    },
  };
}
