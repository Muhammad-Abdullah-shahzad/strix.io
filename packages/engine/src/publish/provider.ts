/**
 * The seam between Strix and YouTube (docs/decisions/phase-5.md §7). GoogleYouTubeProvider (google.ts)
 * calls the YouTube Data API with plain fetch; FakeYouTubeProvider (fake.ts) stands in for it when
 * STRIX_YOUTUBE=fake. The publish queue (queue.ts) and the routes (routes.ts) only see this interface.
 */
import type { Env } from "@strix/shared/node";
import type { PublishErrorCode, YouTubeMode, YouTubePrivacy } from "@strix/shared";

export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
] as const;

/** A failure with the next step the Publish panel offers (PublishErrorCode). The message is plain words, never a token. */
export class YouTubeError extends Error {
  constructor(
    readonly code: PublishErrorCode,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "YouTubeError";
  }
}

export interface TokenSet {
  accessToken: string;
  /** Google sends one with prompt=consent; null if it didn't. */
  refreshToken: string | null;
  /** Seconds. */
  expiresIn: number;
  /** Granted scopes, space-separated. */
  scope: string;
}

export interface AccessToken {
  accessToken: string;
  expiresIn: number;
}

export interface ChannelInfo {
  id: string;
  title: string;
  thumbnailUrl: string | null;
}

/** What goes to YouTube with the video (snippet and status). */
export interface UploadMetadata {
  title: string;
  description: string;
  tags: string[];
  categoryId: string;
  /** The video's language (BCP-47, e.g. "en"). */
  language: string;
  /** The visibility once live. With publishAt the upload is private and YouTube makes it public then. */
  privacy: YouTubePrivacy;
  publishAt: string | null;
  madeForKids: boolean;
  syntheticMedia: boolean;
}

export interface UploadJob {
  /** An access token; `force` gets a fresh one (after a 401). */
  token: (force?: boolean) => Promise<string>;
  file: string;
  bytesTotal: number;
  /** Bytes YouTube already confirmed (from the row), for providers that can't ask the session. */
  bytesConfirmed: number;
  metadata: UploadMetadata;
  /** The session to resume, or null to start one. */
  session: string | null;
  /** A new session started (store it), or null: the old one is gone. */
  onSession: (session: string | null) => Promise<void> | void;
  /** Bytes sent so far; `confirmed` when YouTube acknowledged them (worth saving). */
  onProgress: (bytesSent: number, confirmed: boolean) => void;
  signal: AbortSignal;
}

export type ProcessingState =
  { state: "processing" } | { state: "succeeded" } | { state: "failed"; reason: string };

export interface YouTubeProvider {
  readonly id: Exclude<YouTubeMode, "off">;
  /** How often to ask about processing after the upload. */
  readonly pollIntervalMs: number;
  /** Give up waiting for processing after this long (the post still counts; the thumbnail may be skipped). */
  readonly processingTimeoutMs: number;

  /** Where "Connect YouTube" sends the browser. */
  authUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(p: { code: string; codeVerifier: string; redirectUri: string }): Promise<TokenSet>;
  /** A fresh access token. A grant that no longer works throws YouTubeError("reconnect"). */
  refresh(refreshToken: string): Promise<AccessToken>;
  /**
   * The channel the grant is for (`mine=true`), or null if the Google account has none. `existing` is what
   * the user already connected (the fake picks the next pretend channel from it; Google ignores it).
   */
  channel(
    accessToken: string,
    existing: { channelId: string; status: string }[],
  ): Promise<ChannelInfo | null>;
  /** Revoke the grant at Google. Best effort: never throws. */
  revoke(refreshToken: string): Promise<void>;
  /** Upload (or resume) the file; resolves with YouTube's video id. */
  upload(job: UploadJob): Promise<string>;
  processing(accessToken: string, videoId: string): Promise<ProcessingState>;
  setThumbnail(accessToken: string, videoId: string, file: string): Promise<void>;
}

/** "google" with both YOUTUBE_CLIENT_* set, else "fake" with STRIX_YOUTUBE=fake, else "off". */
export function youtubeMode(
  env: Pick<Env, "YOUTUBE_CLIENT_ID" | "YOUTUBE_CLIENT_SECRET" | "STRIX_YOUTUBE">,
): YouTubeMode {
  if (env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET) return "google";
  if (env.STRIX_YOUTUBE?.trim().toLowerCase() === "fake") return "fake";
  return "off";
}

/** Google's redirect URI: the web app's forwarder in front of the engine's callback route. */
export function redirectUriFor(publicUrl: string): string {
  return `${publicUrl.replace(/\/+$/, "")}/api/engine/api/youtube/callback`;
}

/** A Shorts link for a vertical video up to 3 minutes, else a watch link. */
export function youtubeUrls(videoId: string, short: boolean): { url: string; studioUrl: string } {
  const id = encodeURIComponent(videoId);
  return {
    url: short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
    studioUrl: `https://studio.youtube.com/video/${id}/edit`,
  };
}

/** Wait `ms`, or reject at once with the signal's reason when it aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason as Error);
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(signal!.reason as Error);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
