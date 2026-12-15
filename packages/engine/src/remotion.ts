import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, openBrowser, type ChromiumOptions } from "@remotion/renderer";
import type { Cache } from "./cache";
import { hashTree } from "./util/hash";

const require = createRequire(import.meta.url);

export function videoPackageDir(): string {
  return path.dirname(require.resolve("@strix/video/package.json"));
}

function sharedPackageDir(root: string): string {
  return path.join(root, "packages", "shared");
}

export interface BundleInfo {
  serveUrl: string;
  hash: string;
}

/**
 * Webpack-bundle packages/video once per code version and keep it in runs/.cache/bundles/<hash>.
 * The hash covers the video and shared sources, so any template change invalidates every segment.
 */
const inFlight = new Map<string, Promise<BundleInfo>>();

export function getBundle(
  root: string,
  cache: Cache,
  onProgress?: (pct: number) => void,
): Promise<BundleInfo> {
  const videoDir = videoPackageDir();
  const remotionVersion = (require("remotion/package.json") as { version: string }).version;
  const hash =
    hashTree([path.join(videoDir, "src"), path.join(sharedPackageDir(root), "src")]).slice(0, 24) +
    `-r${remotionVersion}`;
  // One bundle per code version per process: the orchestrator starts it early, the render step awaits it.
  let p = inFlight.get(hash);
  if (!p) {
    p = buildBundle(videoDir, hash, cache, onProgress);
    inFlight.set(hash, p);
    p.catch(() => inFlight.delete(hash));
  }
  return p;
}

async function buildBundle(
  videoDir: string,
  hash: string,
  cache: Cache,
  onProgress?: (pct: number) => void,
): Promise<BundleInfo> {
  const outDir = path.join(cache.dir, "bundles", hash);
  if (fs.existsSync(path.join(outDir, "index.html"))) return { serveUrl: outDir, hash };
  const tmp = `${outDir}.tmp-${process.pid}`;
  fs.rmSync(tmp, { recursive: true, force: true });
  await bundle({
    entryPoint: path.join(videoDir, "src", "index.ts"),
    outDir: tmp,
    onProgress: (p) => onProgress?.(p),
    enableCaching: true,
  });
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.renameSync(tmp, outDir);
  return { serveUrl: outDir, hash };
}

/**
 * Chromium GL for a render. The 3D story looks (three/) need a GPU-backed GL: headless Chrome's default
 * falls back to software and draws a 9:16 3D scene at under 1 fps. ANGLE uses the GPU on macOS and Windows
 * (~10× faster). On Linux there is often no GPU, so the default stays unless RENDER_GL says otherwise
 * (e.g. RENDER_GL=angle-egl on a GPU box, or swangle). The 2D styles keep Chrome's default.
 */
export function chromiumOptionsFor(storyLook: string | null | undefined): ChromiumOptions {
  const override = process.env.RENDER_GL as ChromiumOptions["gl"] | undefined;
  if (override) return { gl: override };
  const is3D = storyLook === "blocky" || storyLook === "lowpoly" || storyLook === "toon";
  if (!is3D || process.platform === "linux") return {};
  return { gl: "angle" };
}

export async function openRenderBrowser(
  onDownload?: (msg: string) => void,
  chromiumOptions: ChromiumOptions = {},
) {
  await ensureBrowser({
    // Remotion calls this before checking for a local copy; announce only when bytes actually arrive.
    onBrowserDownload: () => {
      let announced = false;
      return {
        version: null,
        onProgress: () => {
          if (!announced)
            onDownload?.("Downloading Chrome Headless Shell for rendering (one time, ~100 MB)…");
          announced = true;
        },
      };
    },
  });
  return openBrowser("chrome", { chromiumOptions });
}

/**
 * How to spread rendering: several browsers, each with a few tabs. One Chrome process tops out early
 * (its compositor is shared by all tabs), so 3 browsers × 4 tabs renders ~1.5× faster than 1 × 12 on a
 * 12-thread machine. `total` = RENDER_CONCURRENCY or the number of logical CPUs.
 */
export function renderParallelism(total?: number): { workers: number; tabsPerWorker: number; total: number } {
  const t = Math.max(1, total || os.cpus().length);
  const workers = Math.min(4, Math.max(1, Math.round(t / 4)));
  return { workers, tabsPerWorker: Math.max(1, Math.ceil(t / workers)), total: t };
}

/**
 * delayRender timeout for every Remotion call. Remotion's 30 s default is too tight on a cold start:
 * a freshly downloaded browser can take ~30 s to launch while the OS scans it (macOS Gatekeeper, Windows Defender).
 */
export const REMOTION_TIMEOUT_MS = 120_000;
