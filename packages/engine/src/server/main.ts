#!/usr/bin/env node
/**
 * Strix engine server: `pnpm engine`. Listens on 127.0.0.1 only (STRIX_SERVER_PORT, default 8787) for the
 * web server, which forwards the signed-in user's requests with the internal key (STRIX_INTERNAL_KEY, else
 * <repo>/.strix/internal.key). Requests from browser origins other than the web app's are refused
 * (STRIX_WEB_ORIGIN, default http://localhost:3200 and http://127.0.0.1:3200).
 */
import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import pc from "picocolors";
import { INTERNAL_KEY_FILE, openDb, readOrCreateSecret } from "@strix/db";
import { API_PORT, WEB_PORT, type HarnessId } from "@strix/shared";
import { getConfig } from "../config";
import { AudioServiceClient } from "../providers/audio-service";
import { harnessFromEnv } from "../providers/llm";
import { CLAUDE_CODE_WARNING } from "../providers/llm/claude-code";
import { createApp } from "./app";
import { HarnessCache } from "./catalog";
import { ChannelService } from "./channels";
import { ensureStyleStills } from "./files";
import { createExecutor } from "./executor";
import { CalendarPlanner } from "../calendar";
import { createYouTube } from "../publish";
import { JobQueue } from "./queue";
import { SettingsStore } from "./settings";
import { VideoService } from "./videos";

/** The account-owner warning each CLI harness prints (the Claude Code provider's, and its siblings'). */
async function harnessWarning(h: HarnessId): Promise<string | null> {
  if (h === "claude-code") return CLAUDE_CODE_WARNING;
  if (h === "codex" || h === "gemini") {
    const mod = (await import(`../providers/llm/${h}`).catch(() => ({}))) as Record<string, unknown>;
    const text = mod[h === "codex" ? "CODEX_WARNING" : "GEMINI_WARNING"];
    return typeof text === "string"
      ? text
      : `${h === "codex" ? "Codex CLI" : "Gemini CLI"} provider is for local use by the account owner only.`;
  }
  return null;
}

function readVersion(root: string): string {
  for (const file of [
    path.join(root, "package.json"),
    path.join(root, "packages", "engine", "package.json"),
  ]) {
    try {
      const v = (JSON.parse(fs.readFileSync(file, "utf8")) as { version?: string }).version;
      if (v) return v;
    } catch {
      /* next */
    }
  }
  return "0.0.0";
}

async function main(): Promise<void> {
  const cfg = getConfig();
  const port = Number(process.env.STRIX_SERVER_PORT || API_PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535)
    throw new Error(`STRIX_SERVER_PORT "${process.env.STRIX_SERVER_PORT}" is not a port`);
  const origins = (
    process.env.STRIX_WEB_ORIGIN || `http://localhost:${WEB_PORT},http://127.0.0.1:${WEB_PORT}`
  )
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const db = await openDb(cfg.env.DATABASE_URL, cfg.root);
  const settings = new SettingsStore(
    path.join(cfg.root, ".strix", "settings.json"),
    SettingsStore.defaultsFor(harnessFromEnv(cfg)),
  );
  const audio = new AudioServiceClient(cfg.env.AUDIO_SERVICE_URL, cfg.audioServiceDir);
  let videos: VideoService | null = null;
  const queue = new JobQueue(db, createExecutor(cfg, db), (id) => videos!.styleOf(id));
  videos = new VideoService(cfg, db, queue);

  const warned = new Set<HarnessId>();
  const warn = async (h: HarnessId) => {
    const text = await harnessWarning(h);
    if (text && !warned.has(h)) {
      warned.add(h);
      console.warn(pc.yellow(`⚠ ${text}`));
    }
  };

  const youtube = createYouTube(cfg, db);
  // The content calendar's planner (docs/decisions/phase-5.md §9): starts once the queues have resumed.
  const calendar = new CalendarPlanner({
    db,
    creating: { cfg, db, queue, settings },
    videos,
    youtube: youtube.mode === "off" ? null : { queue: youtube.queue, mode: youtube.mode },
  });
  const app = createApp({
    cfg,
    db,
    queue,
    videos,
    channels: new ChannelService(db),
    settings,
    harnesses: new HarnessCache(cfg),
    audio,
    origins,
    internalKey: readOrCreateSecret(cfg.root, INTERNAL_KEY_FILE, process.env.STRIX_INTERNAL_KEY),
    port,
    version: readVersion(cfg.root),
    previewsDir: path.join(cfg.assetsDir, "style-previews"),
    onHarnessChange: (h) => void warn(h),
    youtube,
    calendar,
  });

  const server = serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, (info) => {
    console.log(
      `Strix engine server on http://127.0.0.1:${info.port}  (for the web app's server; open Strix at ${origins[0]})`,
    );
    void warn(settings.get().harness);
  });
  server.on("error", (err: NodeJS.ErrnoException) => {
    console.error(
      pc.red(
        err.code === "EADDRINUSE"
          ? `Port ${port} is in use: is the engine server already running? (set STRIX_SERVER_PORT)`
          : err.message,
      ),
    );
    process.exit(1);
  });

  // A still per style preview clip (style cards show it until the clip plays).
  void ensureStyleStills(path.join(cfg.assetsDir, "style-previews"))
    .then((n) => n && console.log(`Made ${n} style preview still(s).`))
    .catch((err: Error) =>
      console.warn(pc.yellow(`Couldn't make the style preview stills: ${err.message.split("\n")[0]}`)),
    );

  const requeued = await queue.start();
  if (requeued) console.log(`Re-queued ${requeued} job(s) left running by the last server.`);
  const posts = await youtube.queue.start();
  if (youtube.mode !== "off")
    console.log(
      `YouTube posting: ${youtube.mode === "fake" ? "fake (STRIX_YOUTUBE=fake: nothing goes to YouTube)" : "Google"}`,
    );
  if (posts) console.log(`Resuming ${posts} YouTube post(s).`);
  calendar.start();

  let stopping = false;
  const stop = async () => {
    if (stopping) process.exit(1);
    stopping = true;
    console.log("Stopping (a running job goes back to the queue)…");
    await calendar.shutdown();
    await Promise.all([queue.shutdown(), youtube.queue.shutdown()]);
    server.close();
    audio.stop();
    db.$client.close();
    process.exit(0);
  };
  process.on("SIGINT", () => void stop());
  process.on("SIGTERM", () => void stop());
  // A stray rejection is logged rather than ending the engine (and every job with it).
  process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason));
}

main().catch((err: unknown) => {
  console.error(pc.red((err as Error).stack ?? String(err)));
  process.exit(1);
});
