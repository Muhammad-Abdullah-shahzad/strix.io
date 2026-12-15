import fs from "node:fs";
import path from "node:path";
import { makeCancelSignal, renderMedia, selectComposition } from "@remotion/renderer";
import { COMPOSITION_IDS, type VideoProps } from "@strix/shared";
import { runStep, throwIfCancelled, type JobContext } from "../job";
import {
  chromiumOptionsFor,
  getBundle,
  openRenderBrowser,
  REMOTION_TIMEOUT_MS,
  renderParallelism,
} from "../remotion";
import { hashOf } from "../util/hash";
import { linkOrCopy, moveFile, toPosix } from "../util/fs";
import { ffmpeg, probe } from "../util/ffmpeg";
import { fmtMs } from "../util/log";
import type { ComposeOutput } from "./compose";
import { serveUrlFor } from "../product/render";

export interface RenderOutput {
  final: string;
  bundleHash: string;
  concurrency: number;
  /** Browsers rendering scenes in parallel. */
  workers: number;
  segments: Array<{
    index: number;
    file: string;
    hash: string;
    cached: boolean;
    frames: number;
    renderMs: number;
  }>;
  renderedFrames: number;
  renderMs: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
}

export const RENDER_SETTINGS = {
  codec: "h264",
  crf: 18,
  x264Preset: "veryfast",
  imageFormat: "jpeg",
  jpegQuality: 92,
  pixelFormat: "yuv420p",
} as const;

/** Cache key for one scene's segment: everything visible during its frames, and nothing else. */
export function segmentHash(props: VideoProps, index: number, bundleHash: string): string {
  const scene = props.scenes[index]!;
  const prevStage = props.scenes[index - 1]?.stage;
  return hashOf("segment", "v1", bundleHash, RENDER_SETTINGS, {
    scene,
    words: props.words.filter((w) => w.sceneIndex === index),
    theme: props.theme,
    captions: props.captions,
    watermark: props.watermark,
    handle: props.handle,
    seed: props.seed,
    size: [props.width, props.height, props.fps],
    // Only with a host, so videos without one keep their cached segments.
    ...(props.host
      ? {
          host: props.host,
          voice:
            props.voiceLevels?.slice(
              Math.max(0, scene.startFrame - 1),
              scene.startFrame + scene.durationInFrames + 1,
            ) ?? null,
          last: index === props.scenes.length - 1,
        }
      : {}),
    // Story styles: the stage is part of `scene`; add what it draws from outside the scene: the cast, the
    // art look, the lip-sync levels, and the previous scene's set and time (same place → no transition).
    // Only with a stage, so kinetic and host segments keep their cache keys.
    ...(scene.stage
      ? {
          cast: props.cast ?? null,
          storyLook: props.storyLook ?? null,
          voice:
            props.voiceLevels?.slice(
              Math.max(0, scene.startFrame - 1),
              scene.startFrame + scene.durationInFrames + 1,
            ) ?? null,
          prevPlace: prevStage ? [prevStage.set, prevStage.time] : null,
        }
      : {}),
    // Product videos: the product's name, price and pictures (by content hash). Only then, so other videos keep their keys.
    ...(props.product ? { product: props.product } : {}),
  });
}

/**
 * Step 8: render each scene's frame range to its own H.264 segment (cached per scene),
 * join the segments without re-encoding, and mux the soundtrack (AAC).
 * `pnpm gen --job <id> --regen-scene N` re-renders only the segment whose hash changed.
 */
export async function renderStep(ctx: JobContext, compose: ComposeOutput): Promise<RenderOutput> {
  return runStep(ctx, "render", {
    inputs: { mix: compose.mixHash, scenes: compose.props.scenes.length },
    version: "1",
    cache: "none",
    summary: (r) => {
      const fresh = r.segments.filter((s) => !s.cached).length;
      const fps = r.renderedFrames && r.renderMs ? ((r.renderedFrames / r.renderMs) * 1000).toFixed(1) : "–";
      if (!fresh) return `all ${r.segments.length} scenes from cache`;
      return `${fresh}/${r.segments.length} scenes rendered (${r.renderedFrames} frames, ${fps} fps, ${r.workers} browsers × ${r.concurrency} tabs)`;
    },
    compute: async (rec) => {
      const props = compose.props;
      const started = Date.now();
      rec.log("Bundling video templates…");
      const bundleInfo = await getBundle(ctx.cfg.root, ctx.cache, (p) => rec.progress(p * 0.1, "bundling"));
      // Product videos render from a folder that also holds the run's pictures (src/product/render.ts).
      const serveUrl = serveUrlFor(bundleInfo, ctx.dir, props.product);
      const par = renderParallelism(ctx.cfg.env.RENDER_CONCURRENCY);
      const segDir = path.join(ctx.dir, "segments");
      fs.mkdirSync(segDir, { recursive: true });

      const plan = props.scenes.map((s, i) => {
        const hash = segmentHash(props, i, bundleInfo.hash);
        return { index: i, scene: s, hash, cached: ctx.cache.hasFile(hash, "mp4") };
      });
      const todo = plan.filter((p) => !p.cached);
      const totalTodoFrames = todo.reduce((s, p) => s + p.scene.durationInFrames, 0);
      const renderMsByScene = new Map<number, number>();
      const workers = Math.min(par.workers, Math.max(1, todo.length));
      // Fewer scenes than browsers (e.g. --regen-scene): give the browsers in use all the tabs.
      const concurrency = Math.ceil(par.total / workers);
      let renderWallMs = 0;

      if (todo.length) {
        const t0 = Date.now();
        const browsers: Array<Awaited<ReturnType<typeof openRenderBrowser>>> = [];
        // A cancelled job (engine server) stops the scenes being rendered and starts no new ones.
        const cancel = makeCancelSignal();
        const onAbort = () => cancel.cancel();
        ctx.signal?.addEventListener("abort", onAbort, { once: true });
        try {
          const gl = chromiumOptionsFor(props.storyLook);
          browsers.push(await openRenderBrowser((m) => rec.log(m, "warn"), gl));
          browsers.push(
            ...(await Promise.all(
              Array.from({ length: workers - 1 }, () => openRenderBrowser(undefined, gl)),
            )),
          );
          const composition = await selectComposition({
            timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
            serveUrl,
            id: COMPOSITION_IDS.video,
            inputProps: props,
            puppeteerInstance: browsers[0],
            logLevel: "error",
          });
          // Longest scenes first, so no browser is left with a long scene at the end.
          const queue = [...todo].sort((a, b) => b.scene.durationInFrames - a.scene.durationInFrames);
          const progress = new Map<number, number>();
          const report = (label: string) => {
            const done = [...progress.values()].reduce((a, b) => a + b, 0);
            rec.progress(10 + (done / Math.max(1, totalTodoFrames)) * 85, label);
          };
          await Promise.all(
            browsers.map(async (browser) => {
              for (let p = queue.shift(); p && !ctx.signal?.aborted; p = queue.shift()) {
                const job = p;
                const sceneStart = Date.now();
                const target = ctx.cache.filePath(job.hash, "mp4");
                const tmp = `${target}.${process.pid}.tmp.mp4`;
                await renderMedia({
                  timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
                  composition,
                  serveUrl,
                  inputProps: props,
                  codec: RENDER_SETTINGS.codec,
                  crf: RENDER_SETTINGS.crf,
                  x264Preset: RENDER_SETTINGS.x264Preset,
                  imageFormat: RENDER_SETTINGS.imageFormat,
                  jpegQuality: RENDER_SETTINGS.jpegQuality,
                  pixelFormat: RENDER_SETTINGS.pixelFormat,
                  frameRange: [job.scene.startFrame, job.scene.startFrame + job.scene.durationInFrames - 1],
                  muted: true,
                  outputLocation: tmp,
                  concurrency,
                  puppeteerInstance: browser,
                  logLevel: "error",
                  licenseKey: process.env.REMOTION_LICENSE_KEY || null,
                  cancelSignal: cancel.cancelSignal,
                  onProgress: ({ renderedFrames }) => {
                    progress.set(job.index, renderedFrames);
                    report(`scene ${job.index + 1}/${plan.length}`);
                  },
                });
                moveFile(tmp, target);
                progress.set(job.index, job.scene.durationInFrames);
                renderMsByScene.set(job.index, Date.now() - sceneStart);
              }
            }),
          );
        } finally {
          ctx.signal?.removeEventListener("abort", onAbort);
          await Promise.all(browsers.map((b) => b.close({ silent: true }).catch(() => undefined)));
        }
        throwIfCancelled(ctx);
        renderWallMs = Date.now() - t0;
      }

      const segments: RenderOutput["segments"] = plan.map((p) => {
        const rel = path.join("segments", `scene-${String(p.index + 1).padStart(2, "0")}.mp4`);
        linkOrCopy(ctx.cache.filePath(p.hash, "mp4"), path.join(ctx.dir, rel));
        return {
          index: p.index,
          file: toPosix(rel),
          hash: p.hash,
          cached: p.cached,
          frames: p.scene.durationInFrames,
          renderMs: renderMsByScene.get(p.index) ?? 0,
        };
      });
      const renderMs = Date.now() - started;
      if (todo.length) rec.log(`Rendered ${todo.length} scene(s) in ${fmtMs(renderMs)}`);

      // Join segments (stream copy) and mux the soundtrack.
      const listFile = path.join(segDir, "concat.txt");
      fs.writeFileSync(
        listFile,
        segments
          .map((s) => `file '${toPosix(path.join(ctx.dir, s.file)).replace(/'/g, "'\\''")}'`)
          .join("\n") + "\n",
      );
      const videoOnly = path.join(segDir, "video.mp4");
      await ffmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", videoOnly]);
      const finalPath = path.join(ctx.dir, "final.mp4");
      const tmpFinal = path.join(ctx.dir, "final.tmp.mp4");
      await ffmpeg([
        "-i",
        videoOnly,
        "-i",
        path.join(ctx.dir, compose.mixFile),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-shortest",
        "-movflags",
        "+faststart",
        tmpFinal,
      ]);
      if (fs.existsSync(finalPath)) fs.renameSync(finalPath, path.join(ctx.dir, "final.prev.mp4"));
      fs.renameSync(tmpFinal, finalPath);
      const info = await probe(finalPath);
      rec.progress(100);
      return {
        final: "final.mp4",
        bundleHash: bundleInfo.hash,
        concurrency,
        workers,
        segments,
        renderedFrames: totalTodoFrames,
        renderMs: renderWallMs,
        durationSec: info.durationSec,
        width: info.width ?? 0,
        height: info.height ?? 0,
        fps: info.fps ?? 0,
      };
    },
  });
}
