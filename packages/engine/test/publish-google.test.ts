/**
 * GoogleYouTubeProvider against a scripted fetch: the consent URL, the code exchange, an expired grant,
 * and resumable uploads (a 308 resume after a dropped connection, a 404 restart, Google's quota errors).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHUNK_UNIT, GoogleYouTubeProvider, videoResource } from "../src/publish/google";
import { YouTubeError, type UploadJob, type UploadMetadata } from "../src/publish/provider";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "strix-google-"));
const file = path.join(tmp, "final.mp4");
const bytes = crypto.randomBytes(CHUNK_UNIT * 2 + 90_000);
fs.writeFileSync(file, bytes);
const thumb = path.join(tmp, "thumbnail.png");
fs.writeFileSync(thumb, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Buffer | string | null;
}

type Reply = Response | Error | ((call: Call) => Response | Error);

/** A fetch that records each call and answers from a script, in order. */
function scripted(replies: Reply[]) {
  const calls: Call[] = [];
  const fetchMock = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const headers = Object.fromEntries(
      Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]),
    );
    let body: Buffer | string | null = null;
    if (init.body instanceof URLSearchParams) body = init.body.toString();
    else if (typeof init.body === "string") body = init.body;
    else if (init.body) body = Buffer.from(await new Response(init.body as BodyInit).arrayBuffer());
    const call: Call = { url: String(input), method: init.method ?? "GET", headers, body };
    calls.push(call);
    const next = replies.shift();
    if (!next) throw new Error(`Unexpected call: ${call.method} ${call.url}`);
    const r = typeof next === "function" ? next(call) : next;
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
  return { fetch: fetchMock, calls, left: () => replies.length };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const resume = (lastByte: number | null) =>
  new Response(null, { status: 308, headers: lastByte === null ? {} : { range: `bytes=0-${lastByte}` } });
const sessionStarted = (uri: string) => new Response(null, { status: 200, headers: { location: uri } });

function provider(fetchMock: typeof fetch) {
  return new GoogleYouTubeProvider({
    clientId: "client-id",
    clientSecret: "client-secret",
    fetch: fetchMock,
    sleep: async () => undefined,
    chunkSize: CHUNK_UNIT,
  });
}

const metadata: UploadMetadata = {
  title: "How bees talk",
  description: "The waggle dance, explained.",
  tags: ["bees", "science"],
  categoryId: "28",
  language: "en",
  privacy: "public",
  publishAt: null,
  madeForKids: false,
  syntheticMedia: true,
};

function job(extra: Partial<UploadJob> = {}) {
  const sessions: (string | null)[] = [];
  const progress: number[] = [];
  let forced = 0;
  let current = "access-1";
  const j: UploadJob = {
    token: async (force) => {
      if (force) {
        forced++;
        current = `access-${forced + 1}`;
      }
      return current;
    },
    file,
    bytesTotal: bytes.length,
    bytesConfirmed: 0,
    metadata,
    session: null,
    onSession: (s) => void sessions.push(s),
    onProgress: (n, confirmed) => void (confirmed && progress.push(n)),
    signal: new AbortController().signal,
    ...extra,
  };
  return { j, sessions, progress, forced: () => forced };
}

const N = bytes.length;
const C = CHUNK_UNIT;

describe("Google OAuth", () => {
  it("builds the consent URL: offline, consent, incremental scopes, PKCE S256, state", () => {
    const url = new URL(
      provider(scripted([]).fetch).authUrl({
        state: "st4te",
        codeChallenge: "ch4llenge",
        redirectUri: "http://localhost:3200/api/engine/api/youtube/callback",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    const q = Object.fromEntries(url.searchParams);
    expect(q).toEqual({
      client_id: "client-id",
      redirect_uri: "http://localhost:3200/api/engine/api/youtube/callback",
      response_type: "code",
      scope:
        "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state: "st4te",
      code_challenge: "ch4llenge",
      code_challenge_method: "S256",
    });
    expect(url.toString()).not.toContain("client-secret");
  });

  it("exchanges the code with the PKCE verifier", async () => {
    const s = scripted([
      json(200, {
        access_token: "at",
        refresh_token: "rt",
        expires_in: 3599,
        scope: "a b",
        token_type: "Bearer",
      }),
    ]);
    const t = await provider(s.fetch).exchangeCode({
      code: "the-code",
      codeVerifier: "the-verifier",
      redirectUri: "http://localhost:3200/cb",
    });
    expect(t).toEqual({ accessToken: "at", refreshToken: "rt", expiresIn: 3599, scope: "a b" });
    expect(s.calls[0]!.url).toBe("https://oauth2.googleapis.com/token");
    expect(s.calls[0]!.method).toBe("POST");
    expect(Object.fromEntries(new URLSearchParams(s.calls[0]!.body as string))).toEqual({
      client_id: "client-id",
      client_secret: "client-secret",
      grant_type: "authorization_code",
      code: "the-code",
      code_verifier: "the-verifier",
      redirect_uri: "http://localhost:3200/cb",
    });
  });

  it("turns invalid_grant into reconnect, without the token in the message", async () => {
    const s = scripted([
      json(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." }),
    ]);
    const err = await provider(s.fetch)
      .refresh("1//secret-refresh")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(YouTubeError);
    expect((err as YouTubeError).code).toBe("reconnect");
    expect((err as Error).message).not.toContain("secret-refresh");
    expect(Object.fromEntries(new URLSearchParams(s.calls[0]!.body as string))).toMatchObject({
      grant_type: "refresh_token",
      refresh_token: "1//secret-refresh",
    });
  });

  it("reads the channel and revokes", async () => {
    const s = scripted([
      json(200, {
        items: [
          {
            id: "UC123",
            snippet: {
              title: "Bee Facts",
              thumbnails: { default: { url: "https://yt3/d.jpg" }, medium: { url: "https://yt3/m.jpg" } },
            },
          },
        ],
      }),
      json(200, { items: [] }),
      new Response(null, { status: 200 }),
      new Error("offline"),
    ]);
    const p = provider(s.fetch);
    expect(await p.channel("at")).toEqual({
      id: "UC123",
      title: "Bee Facts",
      thumbnailUrl: "https://yt3/m.jpg",
    });
    expect(s.calls[0]!.url).toBe("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true");
    expect(s.calls[0]!.headers.authorization).toBe("Bearer at");
    expect(await p.channel("at")).toBeNull();
    await p.revoke("rt");
    expect(s.calls[2]!.url).toBe("https://oauth2.googleapis.com/revoke");
    expect(s.calls[2]!.body).toBe("token=rt");
    await expect(p.revoke("rt")).resolves.toBeUndefined();
  });
});

describe("resumable upload", () => {
  it("sends 256 KiB-aligned chunks and resumes from the session's Range after a dropped connection", async () => {
    const s = scripted([
      sessionStarted("https://upload.example/session-1"),
      resume(C - 1),
      new TypeError("fetch failed"),
      resume(2 * C - 1), // the query: Google had the second chunk after all
      json(201, { id: "vid123" }),
    ]);
    const { j, sessions, progress } = job();
    expect(await provider(s.fetch).upload(j)).toBe("vid123");

    const [init, put1, put2, query, put3] = s.calls;
    expect(init!.url).toBe(
      "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    );
    expect(init!.headers["x-upload-content-length"]).toBe(String(N));
    expect(init!.headers["x-upload-content-type"]).toBe("video/mp4");
    expect(JSON.parse(init!.body as string)).toEqual(videoResource(metadata));

    expect(put1!.url).toBe("https://upload.example/session-1");
    expect(put1!.headers["content-range"]).toBe(`bytes 0-${C - 1}/${N}`);
    expect(Buffer.compare(put1!.body as Buffer, bytes.subarray(0, C))).toBe(0);
    expect(put2!.headers["content-range"]).toBe(`bytes ${C}-${2 * C - 1}/${N}`);
    expect(query!.headers["content-range"]).toBe(`bytes */${N}`);
    expect(query!.headers["content-length"]).toBe("0");
    expect(put3!.headers["content-range"]).toBe(`bytes ${2 * C}-${N - 1}/${N}`);
    expect(Buffer.compare(put3!.body as Buffer, bytes.subarray(2 * C))).toBe(0);

    expect(sessions).toEqual(["https://upload.example/session-1"]);
    expect(progress).toEqual([C, 2 * C, N]);
  });

  it("retries a 5xx by asking the session first", async () => {
    const s = scripted([
      sessionStarted("https://upload.example/s"),
      new Response("busy", { status: 503 }),
      resume(null),
      resume(C - 1),
      resume(2 * C - 1),
      json(200, { id: "v" }),
    ]);
    expect(await provider(s.fetch).upload(job().j)).toBe("v");
    expect(s.calls[2]!.headers["content-range"]).toBe(`bytes */${N}`);
    expect(s.calls[3]!.headers["content-range"]).toBe(`bytes 0-${C - 1}/${N}`);
  });

  it("starts again when the session is gone (404)", async () => {
    const s = scripted([
      sessionStarted("https://upload.example/old"),
      resume(C - 1),
      new Response("Not Found", { status: 404 }),
      sessionStarted("https://upload.example/new"),
      resume(C - 1),
      resume(2 * C - 1),
      json(201, { id: "again" }),
    ]);
    const { j, sessions } = job();
    expect(await provider(s.fetch).upload(j)).toBe("again");
    expect(sessions).toEqual(["https://upload.example/old", null, "https://upload.example/new"]);
    expect(s.calls[4]!.url).toBe("https://upload.example/new");
    expect(s.calls[4]!.headers["content-range"]).toBe(`bytes 0-${C - 1}/${N}`);
  });

  it("resumes a stored session after a restart by asking it first", async () => {
    const s = scripted([resume(2 * C - 1), json(201, { id: "resumed" })]);
    const { j, sessions } = job({ session: "https://upload.example/stored", bytesConfirmed: C });
    expect(await provider(s.fetch).upload(j)).toBe("resumed");
    expect(s.calls[0]!.headers["content-range"]).toBe(`bytes */${N}`);
    expect(s.calls[1]!.headers["content-range"]).toBe(`bytes ${2 * C}-${N - 1}/${N}`);
    expect(sessions).toEqual([]);
  });

  it("gets a fresh access token after a 401, then carries on", async () => {
    const s = scripted([
      sessionStarted("https://upload.example/s"),
      json(401, { error: { code: 401, message: "Invalid Credentials", errors: [{ reason: "authError" }] } }),
      resume(null),
      resume(C - 1),
      resume(2 * C - 1),
      json(201, { id: "ok" }),
    ]);
    const { j, forced } = job();
    expect(await provider(s.fetch).upload(j)).toBe("ok");
    expect(forced()).toBe(1);
    expect(s.calls[1]!.headers.authorization).toBe("Bearer access-1");
    expect(s.calls[2]!.headers.authorization).toBe("Bearer access-2");
  });

  it("maps quotaExceeded to quota and uploadLimitExceeded to channel-limit", async () => {
    const quota = scripted([
      json(403, {
        error: {
          code: 403,
          message: "The request cannot be completed because you have exceeded your quota.",
          errors: [{ reason: "quotaExceeded", domain: "youtube.quota" }],
        },
      }),
    ]);
    const e1 = (await provider(quota.fetch)
      .upload(job().j)
      .catch((e: unknown) => e)) as YouTubeError;
    expect(e1).toBeInstanceOf(YouTubeError);
    expect(e1.code).toBe("quota");

    const limit = scripted([
      json(400, {
        error: {
          code: 400,
          message: "The user has exceeded the number of videos they may upload.",
          errors: [{ reason: "uploadLimitExceeded" }],
        },
      }),
    ]);
    const e2 = (await provider(limit.fetch)
      .upload(job().j)
      .catch((e: unknown) => e)) as YouTubeError;
    expect(e2.code).toBe("channel-limit");

    const midway = scripted([
      sessionStarted("https://upload.example/s"),
      json(403, { error: { code: 403, message: "quota", errors: [{ reason: "quotaExceeded" }] } }),
    ]);
    expect(
      (
        (await provider(midway.fetch)
          .upload(job().j)
          .catch((e: unknown) => e)) as YouTubeError
      ).code,
    ).toBe("quota");

    const other = scripted([
      json(400, {
        error: { code: 400, message: "Invalid category.", errors: [{ reason: "invalidCategoryId" }] },
      }),
    ]);
    const e3 = (await provider(other.fetch)
      .upload(job().j)
      .catch((e: unknown) => e)) as YouTubeError;
    expect(e3.code).toBe("rejected");
    expect(e3.message).toContain("Invalid category.");
  });

  it("gives up after too many dropped connections, and a missing file is a file error", async () => {
    const p = new GoogleYouTubeProvider({
      clientId: "c",
      clientSecret: "s",
      fetch: scripted([new TypeError("x"), new TypeError("x"), new TypeError("x")]).fetch,
      sleep: async () => undefined,
      chunkSize: C,
      maxRetries: 2,
    });
    expect(((await p.upload(job().j).catch((e: unknown) => e)) as YouTubeError).code).toBe("rejected");
    const gone = scripted([sessionStarted("https://upload.example/s")]);
    const e = (await provider(gone.fetch)
      .upload(job({ file: path.join(tmp, "nope.mp4") }).j)
      .catch((x: unknown) => x)) as YouTubeError;
    expect(e.code).toBe("file");
  });

  it("stops when aborted", async () => {
    const ac = new AbortController();
    const s = scripted([
      sessionStarted("https://upload.example/s"),
      () => (ac.abort(new Error("cancelled")), resume(C - 1)),
    ]);
    await expect(provider(s.fetch).upload(job({ signal: ac.signal }).j)).rejects.toThrow("cancelled");
  });
});

describe("video resource, processing and thumbnail", () => {
  it("uploads a scheduled post as private with publishAt, and declares kids and synthetic content", () => {
    expect(videoResource({ ...metadata, publishAt: "2027-01-01T10:00:00+01:00", madeForKids: true })).toEqual(
      {
        snippet: {
          title: "How bees talk",
          description: "The waggle dance, explained.",
          tags: ["bees", "science"],
          categoryId: "28",
          defaultLanguage: "en",
          defaultAudioLanguage: "en",
        },
        status: {
          privacyStatus: "private",
          publishAt: "2027-01-01T09:00:00.000Z",
          selfDeclaredMadeForKids: true,
          containsSyntheticMedia: true,
        },
      },
    );
    expect(
      (videoResource({ ...metadata, privacy: "unlisted" }).status as Record<string, unknown>).privacyStatus,
    ).toBe("unlisted");
  });

  it("reads processing status and sets the thumbnail", async () => {
    const s = scripted([
      json(200, {
        items: [
          { processingDetails: { processingStatus: "processing" }, status: { uploadStatus: "uploaded" } },
        ],
      }),
      json(200, {
        items: [
          { processingDetails: { processingStatus: "succeeded" }, status: { uploadStatus: "processed" } },
        ],
      }),
      json(200, { items: [{ status: { uploadStatus: "rejected", rejectionReason: "duplicate" } }] }),
      json(200, { kind: "youtube#thumbnailSetResponse" }),
      json(403, {
        error: {
          code: 403,
          message:
            "The authenticated user doesn't have permissions to upload and set custom video thumbnails.",
          errors: [{ reason: "forbidden" }],
        },
      }),
    ]);
    const p = provider(s.fetch);
    expect(await p.processing("at", "v1")).toEqual({ state: "processing" });
    expect(await p.processing("at", "v1")).toEqual({ state: "succeeded" });
    expect((await p.processing("at", "v1")).state).toBe("failed");
    await p.setThumbnail("at", "v1", thumb);
    expect(s.calls[3]!.url).toBe(
      "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=v1&uploadType=media",
    );
    expect(s.calls[3]!.headers["content-type"]).toBe("image/png");
    const e = (await p.setThumbnail("at", "v1", thumb).catch((x: unknown) => x)) as YouTubeError;
    expect(e.code).toBe("rejected");
    expect(e.message).toContain("custom video thumbnails");
  });
});
