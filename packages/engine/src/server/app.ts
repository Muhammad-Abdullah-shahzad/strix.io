/**
 * The engine server's routes (docs/decisions/phase-3.md §2; types in packages/shared/src/api.ts).
 * Every error answers with ApiError `{ error, issues? }`; a plan limit answers 402 with PaywallError.
 *
 * Only the web server calls it (docs/decisions/phase-5.md §1): every request but GET /api/health and the
 * style previews carries the internal key (x-strix-internal) and the signed-in user (x-strix-user). Videos,
 * channels, files and streams are that user's only; another user's answer 404. Settings are per computer.
 */
import fs from "node:fs";
import path from "node:path";
import { Hono, type Context } from "hono";
import { eq, ensureUserProject, recordEvent, secretsMatch, usageSummary, users, videos as videosTable, type DB } from "@strix/db";
import {
  CreateVideoRequestSchema,
  DuplicateRequestSchema,
  EditSceneRequestSchema,
  InputValidationError,
  PLANS,
  SwapVoiceRequestSchema,
  parseVideoInput,
  planAllowsStyle,
  type AppSettings,
  type HarnessId,
  type HarnessStatus,
  type JobState,
  type Style,
  type StyleCard,
  type SystemStatus,
  type Voice,
} from "@strix/shared";
import { Cache } from "../cache";
import type { EngineConfig } from "../config";
import { loadSceneSources, planSceneEdit, sceneCount, SceneEditError } from "../edit";
import { inputProblems, prepareRun } from "../orchestrator";
import type { AudioServiceClient } from "../providers/audio-service";
import { KokoroTTSProvider } from "../providers/tts";
import { FFMPEG } from "../util/ffmpeg";
import { moveFile, readJson } from "../util/fs";
import { hashOf } from "../util/hash";
import { run } from "../util/proc";
import { parseVoices, sampleLine, styleCards, voiceLang, voiceSpeaks, type HarnessCache } from "./catalog";
import type { ChannelService } from "./channels";
import { ensureSceneThumb, fileResponse, resolvePreview, resolveRunFile } from "./files";
import { errorBody, HttpError, inputError, isSafeId, issuesFromZod, paywallError, readBody, readJsonObject } from "./http";
import type { JobQueue } from "./queue";
import type { SettingsStore } from "./settings";
import { globalStream, videoStream } from "./sse";
import type { VideoService } from "./videos";

export interface ServerDeps {
  cfg: EngineConfig;
  db: DB;
  queue: JobQueue;
  videos: VideoService;
  channels: ChannelService;
  settings: SettingsStore;
  harnesses: HarnessCache;
  audio: AudioServiceClient;
  /** Browser origins allowed to send requests (the web app's); a request from any other origin is refused. */
  origins: string[];
  /** The key the web server sends in x-strix-internal (packages/db/src/secrets.ts). */
  internalKey: string;
  port: number;
  version: string;
  previewsDir: string;
  /** Called when Settings switch to another harness. */
  onHarnessChange?: (harness: HarnessId) => void;
}

const ACTIVE = new Set(["queued", "running"]);

/** The signed-in user the web server named, set by the guard for every keyed route. */
type AppEnv = { Variables: { userId: string } };

/** Routes that need neither the key nor a user: a bare health check and the style preview clips. */
const isPublic = (p: string) => p === "/api/health" || /^\/previews\/[^/]+$/.test(p);

/** Job ids are `<videoId>#<n>`. */
const videoOfJob = (jobId: string) => jobId.slice(0, jobId.lastIndexOf("#"));

export function createApp(deps: ServerDeps): Hono<AppEnv> {
  const { cfg, db, queue, videos, channels, settings, harnesses, audio } = deps;
  const app = new Hono<AppEnv>();
  const cache = new Cache(cfg.cacheDir);
  const hosts = new Set([`127.0.0.1:${deps.port}`, `localhost:${deps.port}`, `[::1]:${deps.port}`]);

  /* ---------- Guards and errors ---------- */

  app.use("*", async (c, next) => {
    // DNS rebinding: only our own host names. Browsers no longer call the engine (the web server forwards
    // to it), so a request from another site is refused outright.
    const host = c.req.header("host")?.toLowerCase();
    if (host && !hosts.has(host)) return c.json({ error: `Host "${host}" is not allowed` }, 403);
    const origin = c.req.header("origin");
    if (origin && !deps.origins.includes(origin)) return c.json({ error: `Origin ${origin} is not allowed` }, 403);
    if (isPublic(c.req.path)) return next();
    if (!secretsMatch(c.req.header("x-strix-internal"), deps.internalKey)) {
      return c.json({ error: "The engine answers only the Strix web app: open Strix in the browser and sign in." }, 401);
    }
    const userId = c.req.header("x-strix-user")?.trim() ?? "";
    const known = userId ? (await db.select({ id: users.id }).from(users).where(eq(users.id, userId)))[0] : undefined;
    if (!known) return c.json({ error: "Sign in to continue." }, 401);
    c.set("userId", userId);
    await next();
  });
  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json(errorBody(err), err.status);
    if (err instanceof InputValidationError) return c.json(errorBody(inputError(err)), 400);
    if (err instanceof SceneEditError) return c.json(errorBody(new HttpError(400, err.message, err.issues)), 400);
    console.error(err);
    return c.json({ error: (err as Error).message?.split("\n")[0] || "Internal error" }, 500);
  });
  app.notFound((c) => c.json({ error: `No route for ${c.req.method} ${c.req.path}` }, 404));

  /* ---------- Helpers ---------- */

  const uid = (c: Context<AppEnv>) => c.get("userId");

  // One plan check and creation at a time per user, so two quick requests can't both take the last video.
  const userLocks = new Map<string, Promise<unknown>>();
  const withUserLock = async <T>(userId: string, fn: () => Promise<T>): Promise<T> => {
    const run = (userLocks.get(userId) ?? Promise.resolve()).then(fn, fn);
    const tail = run.catch(() => undefined);
    userLocks.set(userId, tail);
    try {
      return await run;
    } finally {
      if (userLocks.get(userId) === tail) userLocks.delete(userId);
    }
  };

  /**
   * The plan rules for a new video or a duplicate (docs/decisions/phase-5.md §3), in the order the upgrade
   * popup names them: the video count, the style, then the watermark. Returns whether to burn the
   * watermark in: always on Free (asking for none is a 402), off on Premium unless asked for.
   */
  const checkNewVideo = async (userId: string, style: Style, askedWatermark: boolean | null): Promise<boolean> => {
    const usage = await usageSummary(db, userId);
    const limits = PLANS[usage.plan].limits;
    if (limits.videos !== null && usage.videosUsed >= limits.videos) throw paywallError("video-limit", usage.plan, { resetsAt: usage.periodEnd });
    if (!planAllowsStyle(usage.plan, style)) throw paywallError("locked-style", usage.plan, { style });
    if (limits.watermark && askedWatermark === false) throw paywallError("watermark", usage.plan);
    return limits.watermark || askedWatermark === true;
  };

  /** The input's style, after the same checks prepareRun makes (a bad input is a 400 before any plan rule). */
  const styleOfInput = (input: unknown, prefix = ""): Style => {
    try {
      const parsed = parseVideoInput(input);
      const problems = inputProblems(cfg, parsed);
      if (problems.length) throw new InputValidationError(problems);
      return parsed.style;
    } catch (e) {
      if (e instanceof InputValidationError) throw inputError(e, prefix);
      throw e;
    }
  };

  const llmParams = () => {
    const s = settings.get();
    return { harness: s.harness, ...(s.model ? { model: s.model } : {}) };
  };

  let audioStarting: Promise<void> | null = null;
  const audioDown = (): never => {
    audioStarting ??= audio
      .ensureRunning((m) => console.log(m))
      .catch((e: Error) => console.warn(`Audio service: ${e.message.split("\n")[0]}`))
      .finally(() => (audioStarting = null));
    throw new HttpError(503, `The audio service isn't running at ${cfg.env.AUDIO_SERVICE_URL}. Starting it now: try again in a minute (or run \`pnpm audio\`).`);
  };

  let voiceList: Voice[] | null = null;
  const loadVoices = async (): Promise<Voice[]> => {
    if (voiceList) return voiceList;
    let body: unknown;
    try {
      const res = await fetch(`${cfg.env.AUDIO_SERVICE_URL}/voices`, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(String(res.status));
      body = await res.json();
    } catch {
      return audioDown();
    }
    const list = parseVoices(body);
    if (list.length) voiceList = list;
    return list;
  };

  let ffmpegInfo: { at: number; value: SystemStatus["ffmpeg"] } | null = null;
  const ffmpegStatus = async (): Promise<SystemStatus["ffmpeg"]> => {
    if (ffmpegInfo && Date.now() - ffmpegInfo.at < 5 * 60_000) return ffmpegInfo.value;
    let value: SystemStatus["ffmpeg"];
    try {
      const r = await run(FFMPEG, ["-version"], { timeoutMs: 10_000 });
      value = { ok: true, version: (r.stdout || r.stderr).split("\n")[0]!.trim() };
    } catch {
      value = { ok: false, version: null };
    }
    ffmpegInfo = { at: Date.now(), value };
    return value;
  };

  const harnessStatus = (list: HarnessStatus[], id: HarnessId): HarnessStatus =>
    list.find((h) => h.id === id) ?? { id, label: id, blurb: "", installed: false, version: null, loggedIn: null, setupHint: null, available: false };

  const sceneIndex = (c: Context<AppEnv>, dir: string): number => {
    const raw = c.req.param("idx") ?? "";
    const n = sceneCount(dir);
    if (!n) throw new HttpError(409, "This video has no scenes yet: wait for its first run to finish");
    if (!/^\d+$/.test(raw)) throw new HttpError(400, `Scene "${raw}" is not a scene index (0–${n - 1})`);
    const idx = Number(raw);
    if (idx >= n) throw new HttpError(404, `Scene ${idx} not found (this video has scenes 0–${n - 1})`);
    return idx;
  };

  const videoId = (c: Context<AppEnv>): string => {
    const id = c.req.param("id") ?? "";
    if (!isSafeId(id)) throw new HttpError(404, `Video "${id}" not found`);
    return id;
  };

  /* ---------- System ---------- */

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.get("/api/status", async (c) => {
    const [ffmpeg, health, list, queued] = await Promise.all([ffmpegStatus(), audio.health(2000), harnesses.get(false), queue.queuedIds()]);
    const s = settings.get();
    // The queue is the computer's, but each user sees only their own videos in it.
    const running = queue.running();
    const mine = await videos.ownedIds([...new Set([...(running ? [running.videoId] : []), ...queued.map(videoOfJob)])], uid(c));
    const body: SystemStatus = {
      version: deps.version,
      ffmpeg,
      audio: {
        ok: Boolean(health),
        url: cfg.env.AUDIO_SERVICE_URL,
        detail: health
          ? `Voices ${health.kokoro.loaded ? "ready" : "loading"}, captions ${health.whisper.loaded.length ? "ready" : "load on first use"}`
          : "Not running. It starts with the first video (or run `pnpm audio`).",
      },
      harness: harnessStatus(list, s.harness),
      queue: { running: running && mine.has(running.videoId) ? running.videoId : null, queued: queued.filter((j) => mine.has(videoOfJob(j))).length },
    };
    return c.json(body);
  });

  app.get("/api/styles", (c) => c.json(styleCards(deps.previewsDir) satisfies StyleCard[]));

  app.get("/api/voices", async (c) => c.json(await loadVoices()));

  const samples = new Map<string, Promise<void>>();
  app.get("/api/voices/:id/sample", async (c) => {
    const id = c.req.param("id");
    if (!/^[a-z]{2}_[a-z0-9]+$/.test(id)) throw new HttpError(400, `"${id}" is not a voice id (e.g. af_heart)`);
    const speed = Number(c.req.query("speed") ?? 1);
    if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) throw new HttpError(400, "speed must be between 0.5 and 2");
    const sp = Math.round(speed * 100) / 100;
    if (cfg.env.TTS_PROVIDER !== "kokoro") throw new HttpError(501, "Voice samples need TTS_PROVIDER=kokoro");
    const known = voiceList?.find((v) => v.id === id);
    if (voiceList && !known) throw new HttpError(404, `Voice "${id}" not found`);
    const lang = known?.lang ?? voiceLang(id) ?? "en-us";
    const tts = new KokoroTTSProvider(audio);
    const text = sampleLine(lang);
    const hash = hashOf("voice-sample", tts.cacheId, id, sp, lang, text);
    const file = cache.filePath(hash, "wav");
    if (!cache.hasFile(hash, "wav")) {
      let p = samples.get(hash);
      if (!p) {
        if (!(await audio.health(2000))) audioDown();
        p = (async () => {
          const tmp = `${file}.${process.pid}.tmp.wav`;
          await tts.synthesize({ text, voice: { provider: "kokoro", voiceId: id, speed: sp }, language: lang, outPath: tmp });
          moveFile(tmp, file);
        })().finally(() => samples.delete(hash));
        samples.set(hash, p);
      }
      try {
        await p;
      } catch (e) {
        throw new HttpError(502, `Could not make the sample: ${(e as Error).message.split("\n")[0]}`);
      }
    }
    return fileResponse(file, { type: "audio/wav", range: c.req.header("range"), method: c.req.method, cache: "public, max-age=86400" });
  });

  app.get("/api/settings", (c) => c.json(settings.get() satisfies AppSettings));

  app.put("/api/settings", async (c) => {
    const body = await readJsonObject(c);
    const before = settings.get();
    if (typeof body.harness === "string" && body.harness !== before.harness) {
      const h = (await harnesses.get(false)).find((x) => x.id === body.harness);
      if (h && !h.available) throw new HttpError(400, "The settings have problems", [{ path: "harness", message: `${h.label} is not available yet` }]);
    }
    const next = settings.update(body);
    if (next.harness !== before.harness) deps.onHarnessChange?.(next.harness);
    return c.json(next satisfies AppSettings);
  });

  app.get("/api/harnesses", async (c) => {
    const check = ["1", "true", "yes"].includes((c.req.query("check") ?? "").toLowerCase());
    return c.json(await harnesses.get(check));
  });

  /* ---------- Videos ---------- */

  app.get("/api/videos", async (c) => c.json(await videos.list(uid(c))));

  app.post("/api/videos", async (c) => {
    const userId = uid(c);
    const sent = await readJsonObject(c);
    const parsed = CreateVideoRequestSchema.safeParse(sent);
    if (!parsed.success) throw new HttpError(400, "The request has problems", issuesFromZod(parsed.error));
    const s = settings.get();
    let raw = parsed.data.input;
    // The Settings voice when the input names none.
    if (raw && typeof raw === "object" && !Array.isArray(raw) && !("voice" in raw)) raw = { ...raw, voice: s.defaultVoice };
    const style = styleOfInput(raw);
    // Only a watermark the request names explicitly is "asked for"; the schema's default is not.
    const asked = typeof sent.watermark === "boolean" ? sent.watermark : null;
    return withUserLock(userId, async () => {
      const watermark = await checkNewVideo(userId, style, asked);
      const projectId = await ensureUserProject(db, userId);
      let runId: string;
      let format: string;
      try {
        const run = await prepareRun({ input: raw, watermark, projectId }, db);
        [runId, format] = [run.runId, run.input.format];
      } catch (e) {
        if (e instanceof InputValidationError) throw inputError(e);
        throw e;
      }
      const job = await queue.enqueue(runId, "generate", llmParams());
      await recordEvent(db, userId, "video_generated", { videoId: runId, style, format, watermark });
      return c.json({ id: runId, job }, 201);
    });
  });

  app.get("/api/videos/:id", async (c) => c.json(await videos.detail(videoId(c), uid(c))));

  app.get("/api/videos/:id/events", async (c) => {
    const id = videoId(c);
    await videos.require(id, uid(c));
    return videoStream(c, id, uid(c), queue, videos);
  });

  app.get("/api/events", (c) => globalStream(c, uid(c), queue, videos));

  app.post("/api/videos/:id/duplicate", async (c) => {
    const userId = uid(c);
    const id = videoId(c);
    await videos.require(id, userId);
    const body = await readBody(c, DuplicateRequestSchema);
    const source = readJson<Record<string, unknown>>(path.join(videos.dir(id), "input.json"));
    const input = { ...source, ...body.patch };
    const style = styleOfInput(input, "patch");
    return withUserLock(userId, async () => {
      // A duplicate is a new video: it counts, and follows the plan now (not the source's watermark).
      const watermark = await checkNewVideo(userId, style, null);
      const projectId = await ensureUserProject(db, userId);
      let runId: string;
      let format: string;
      try {
        const run = await prepareRun({ input, watermark, projectId }, db);
        [runId, format] = [run.runId, run.input.format];
      } catch (e) {
        if (e instanceof InputValidationError) throw inputError(e, "patch");
        throw e;
      }
      const job = await queue.enqueue(runId, "duplicate", { fresh: body.fresh, from: id, ...llmParams() });
      await recordEvent(db, userId, "video_generated", { videoId: runId, style, format, watermark, duplicateOf: id });
      return c.json({ id: runId, job }, 201);
    });
  });

  app.post("/api/videos/:id/scenes/:idx/regenerate", async (c) => {
    const id = videoId(c);
    await videos.require(id, uid(c));
    const idx = sceneIndex(c, videos.dir(id));
    return c.json({ job: await queue.enqueue(id, "regen-scene", { scene: idx, ...llmParams() }) }, 202);
  });

  app.patch("/api/videos/:id/scenes/:idx", async (c) => {
    const id = videoId(c);
    const row = await videos.require(id, uid(c));
    const idx = sceneIndex(c, videos.dir(id));
    const body = await readBody(c, EditSceneRequestSchema);
    const plan = planSceneEdit(loadSceneSources(videos.dir(id), await videos.styleOf(row.id), idx), body);
    const job = await queue.enqueue(id, "edit-scene", {
      scene: idx,
      ...(plan.narration !== null ? { narration: plan.narration } : {}),
      ...(Object.keys(plan.text).length ? { onScreenText: plan.text } : {}),
      ...llmParams(),
    });
    return c.json({ job }, 202);
  });

  app.post("/api/videos/:id/voice", async (c) => {
    const id = videoId(c);
    await videos.require(id, uid(c));
    const { voice } = await readBody(c, SwapVoiceRequestSchema);
    const dir = videos.dir(id);
    if (!sceneCount(dir)) throw new HttpError(409, "This video has no scenes yet: wait for its first run to finish");
    const input = parseVideoInput(readJson(path.join(dir, "input.json")));
    // Compare with the voice the video will have once its queued voice changes are done.
    const pending = (await queue.activeRecords(id)).filter((j) => j.kind === "swap-voice" && j.params.voice).at(-1)?.params.voice;
    const current = pending ?? input.voice;
    const same = current.voiceId === voice.voiceId && current.speed === voice.speed && current.provider === voice.provider;
    if (same) throw new HttpError(400, pending ? "This voice change is already queued" : "That is already this video's voice");
    if (!voiceSpeaks(voice.voiceId, input.language)) {
      throw new HttpError(400, "The voice doesn't fit this video", [{ path: "voice.voiceId", message: `${voice.voiceId} doesn't speak this video's language (${input.language})` }]);
    }
    if (voiceList && !voiceList.some((v) => v.id === voice.voiceId)) {
      throw new HttpError(400, "The voice doesn't fit this video", [{ path: "voice.voiceId", message: `Unknown voice "${voice.voiceId}"` }]);
    }
    return c.json({ job: await queue.enqueue(id, "swap-voice", { voice, ...llmParams() }) }, 202);
  });

  app.post("/api/videos/:id/cancel", async (c) => {
    const id = videoId(c);
    await videos.require(id, uid(c));
    const { cancelled, stopping } = await queue.cancelVideo(id);
    if (!cancelled.length && !stopping) throw new HttpError(409, "Nothing to cancel: this video has no queued or running job");
    // A video whose first run never started stays "cancelled" (retry resumes it).
    if (!stopping && !fs.existsSync(path.join(videos.dir(id), "final.mp4"))) {
      await db.update(videosTable).set({ status: "cancelled" }).where(eq(videosTable.id, id));
    }
    const job: JobState = await queue.stateOf((stopping ?? cancelled[0]!).id);
    return c.json({ job });
  });

  app.post("/api/videos/:id/retry", async (c) => {
    const id = videoId(c);
    await videos.require(id, uid(c));
    const last = await queue.currentRecord(id);
    if (last && ACTIVE.has(last.status)) throw new HttpError(409, "This video already has a job queued or running");
    if (!last || last.status === "succeeded") throw new HttpError(409, "Nothing to retry: the last job finished");
    // The same kind and params, resumed from the first unfinished step (like `pnpm gen --job`): an edit is
    // applied only if it isn't already, a regenerated scene keeps the variant it already made. The AI
    // harness is the one in Settings now (the failure may have been a missing login).
    const { retryOf: _previous, harness: _harness, model: _model, ...params } = last.params;
    return c.json({ job: await queue.enqueue(id, last.kind, { ...params, retryOf: last.id, ...llmParams() }) }, 202);
  });

  /* ---------- Channels ---------- */

  app.get("/api/channels", async (c) => c.json(await channels.list(uid(c))));
  app.get("/api/channels/:id", async (c) => c.json(await channels.get(c.req.param("id"), uid(c))));
  app.post("/api/channels", async (c) => {
    const userId = uid(c);
    const body = await readJsonObject(c);
    channels.validate(body);
    return withUserLock(userId, async () => {
      const usage = await usageSummary(db, userId);
      if (usage.channelsLimit !== null && usage.channelsUsed >= usage.channelsLimit) throw paywallError("channel-limit", usage.plan);
      return c.json(await channels.create(body, userId), 201);
    });
  });
  app.put("/api/channels/:id", async (c) => c.json(await channels.update(c.req.param("id"), await readJsonObject(c), uid(c))));
  app.delete("/api/channels/:id", async (c) => {
    await channels.remove(c.req.param("id"), uid(c));
    return c.body(null, 204);
  });

  /* ---------- Files ---------- */

  const serveRunFile = async (c: Context<AppEnv>, name: string) => {
    const id = c.req.param("id") ?? "";
    if (!(await videos.ownedRow(id, uid(c)))) throw new HttpError(404, "File not found");
    const f = resolveRunFile(cfg.runsDir, id, name);
    if (!f) throw new HttpError(404, "File not found");
    if (f.kind === "thumb" && !(await ensureSceneThumb(path.join(cfg.runsDir, id), f.index, f.path))) throw new HttpError(404, "File not found");
    if (!fs.existsSync(f.path)) throw new HttpError(404, "File not found");
    const download = c.req.query("download") ? `${id}-${path.basename(f.path)}` : null;
    return fileResponse(f.path, { type: f.type, range: c.req.header("range"), method: c.req.method, download });
  };
  app.get("/files/:id/thumbs/:name", (c) => serveRunFile(c, `thumbs/${c.req.param("name")}`));
  app.get("/files/:id/:name", (c) => serveRunFile(c, c.req.param("name")));

  app.get("/previews/:file", (c) => {
    const file = resolvePreview(deps.previewsDir, c.req.param("file"));
    if (!file) throw new HttpError(404, "Preview not found");
    return fileResponse(file.path, { type: file.type, range: c.req.header("range"), method: c.req.method, cache: "public, max-age=3600" });
  });

  return app;
}
