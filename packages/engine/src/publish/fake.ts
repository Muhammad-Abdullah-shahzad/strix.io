/**
 * STRIX_YOUTUBE=fake (docs/decisions/phase-5.md §7): a stand-in for Google behind the same interface, for
 * building the Publish panel and for tests. "Connect" goes straight to Strix's own callback (no external
 * page) and connects a pretend "Test channel". "Uploading" really reads the file, with byte progress over
 * about 8 seconds, then "processing" takes about 2 seconds. Nothing leaves this computer.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import {
  YOUTUBE_SCOPES,
  YouTubeError,
  sleep,
  type AccessToken,
  type ChannelInfo,
  type ProcessingState,
  type TokenSet,
  type UploadJob,
  type YouTubeProvider,
} from "./provider";

const rand = (bytes: number) => crypto.randomBytes(bytes).toString("base64url");
const CHANNEL_PREFIX = "UCstrixFakeChannel";

export interface FakeOptions {
  /** How long an upload takes, whatever the file's size. */
  uploadMs?: number;
  /** How long "processing" takes. */
  processingMs?: number;
}

export class FakeYouTubeProvider implements YouTubeProvider {
  readonly id = "fake" as const;
  readonly pollIntervalMs: number;
  readonly processingTimeoutMs: number;
  private readonly uploadMs: number;
  private readonly processingMs: number;
  private readonly firstAsked = new Map<string, number>();

  constructor(opts: FakeOptions = {}) {
    this.uploadMs = opts.uploadMs ?? 8000;
    this.processingMs = opts.processingMs ?? 2000;
    this.pollIntervalMs = Math.max(20, Math.round(this.processingMs / 2));
    this.processingTimeoutMs = Math.max(this.processingMs * 10, 1000);
  }

  /** Straight back to Strix's callback (same site, so a relative URL), with a pretend code. */
  authUrl(p: { state: string; codeChallenge: string; redirectUri: string }): string {
    const q = new URLSearchParams({ code: `fake_${rand(18)}`, state: p.state });
    return `${new URL(p.redirectUri).pathname}?${q}`;
  }

  async exchangeCode(p: { code: string }): Promise<TokenSet> {
    if (!p.code.startsWith("fake_"))
      throw new YouTubeError("rejected", "That sign-in code isn't from the test YouTube.");
    return {
      accessToken: `fake-access-${rand(12)}`,
      refreshToken: `fake-refresh-${rand(24)}`,
      expiresIn: 3600,
      scope: YOUTUBE_SCOPES.join(" "),
    };
  }

  async refresh(refreshToken: string): Promise<AccessToken> {
    if (!refreshToken.startsWith("fake-refresh-"))
      throw new YouTubeError("reconnect", "The YouTube connection expired. Reconnect YouTube.");
    return { accessToken: `fake-access-${rand(12)}`, expiresIn: 3600 };
  }

  /** Reconnecting an expired pretend channel gives it back; otherwise the next one ("Test channel", "Test channel 2", …). */
  async channel(
    _accessToken: string,
    existing: { channelId: string; status: string }[],
  ): Promise<ChannelInfo> {
    const stale = existing.find((c) => c.channelId.startsWith(CHANNEL_PREFIX) && c.status !== "active");
    const taken = new Set(existing.map((c) => c.channelId));
    let n = 1;
    if (stale) n = Number(stale.channelId.slice(CHANNEL_PREFIX.length)) || 1;
    else while (taken.has(channelId(n))) n++;
    return { id: channelId(n), title: n === 1 ? "Test channel" : `Test channel ${n}`, thumbnailUrl: null };
  }

  async revoke(): Promise<void> {}

  async upload(job: UploadJob): Promise<string> {
    let session = job.session;
    if (!session) {
      session = `fake-session-${rand(18)}`;
      await job.onSession(session);
    }
    const total = job.bytesTotal;
    let sent = Math.min(job.bytesConfirmed, total);
    const steps = 32;
    const chunk = Math.max(1, Math.ceil(total / steps));
    const fd = await fs.promises.open(job.file, "r").catch(() => {
      throw new YouTubeError("file", "The video file is missing. Make the video again, then post it.");
    });
    try {
      const buf = Buffer.alloc(Math.min(chunk, 8 * 1024 * 1024));
      while (sent < total) {
        await sleep(this.uploadMs / steps, job.signal);
        const want = Math.min(chunk, total - sent);
        let got = 0;
        while (got < want) {
          const { bytesRead } = await fd.read(buf, 0, Math.min(buf.length, want - got), sent + got);
          if (!bytesRead)
            throw new YouTubeError("file", "The video file changed while it was uploading. Post it again.");
          got += bytesRead;
        }
        sent += got;
        job.onProgress(sent, true);
      }
    } finally {
      await fd.close();
    }
    return `FAKE${rand(6)}`;
  }

  async processing(_accessToken: string, videoId: string): Promise<ProcessingState> {
    const first = this.firstAsked.get(videoId) ?? Date.now();
    this.firstAsked.set(videoId, first);
    if (Date.now() - first < this.processingMs) return { state: "processing" };
    this.firstAsked.delete(videoId);
    return { state: "succeeded" };
  }

  async setThumbnail(_accessToken: string, _videoId: string, file: string): Promise<void> {
    if (!fs.existsSync(file)) throw new YouTubeError("file", "The thumbnail file is missing.");
  }
}

function channelId(n: number): string {
  return `${CHANNEL_PREFIX}${String(n).padStart(6, "0")}`;
}
