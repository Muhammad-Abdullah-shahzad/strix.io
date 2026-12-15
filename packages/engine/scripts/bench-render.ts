/**
 * Dev tool: measure render speed for one job's composition with different renderer settings.
 *   pnpm --filter @strix/engine bench:render <runDir> [startFrame] [frames]
 * Prints frames per second for each variant. Output files go to the OS temp dir.
 */
import os from "node:os";
import path from "node:path";
import { renderMedia, selectComposition, type ChromiumOptions } from "@remotion/renderer";
import { COMPOSITION_IDS, type VideoProps } from "@strix/shared";
import { Cache } from "../src/cache";
import { getConfig } from "../src/config";
import { getBundle, openRenderBrowser, REMOTION_TIMEOUT_MS } from "../src/remotion";
import { readJson } from "../src/util/fs";

const [runDir, startArg = "0", countArg = "90"] = process.argv.slice(2);
if (!runDir) {
  console.error("Usage: bench-render <runDir> [startFrame] [frames]");
  process.exit(1);
}
const start = Number(startArg);
const count = Number(countArg);
const props = readJson<{ props: VideoProps }>(path.join(path.resolve(runDir), "compose.json")).props;
const cfg = getConfig();
const bundle = await getBundle(cfg.root, new Cache(cfg.cacheDir));

const variants: Array<{
  name: string;
  concurrency: number;
  gl?: ChromiumOptions["gl"];
  jpegQuality?: number;
}> = (process.env.BENCH_VARIANTS ?? "c6,c6-angle,c6-swangle,c9,c12").split(",").map((v) => {
  const [c, gl] = v.split("-");
  return { name: v, concurrency: Number(c!.slice(1)), gl: (gl as ChromiumOptions["gl"]) ?? undefined };
});

for (const v of variants) {
  const chromiumOptions: ChromiumOptions = v.gl ? { gl: v.gl } : {};
  const browser = await openRenderBrowser(undefined, chromiumOptions);
  const composition = await selectComposition({
    serveUrl: bundle.serveUrl,
    id: COMPOSITION_IDS.video,
    inputProps: props,
    puppeteerInstance: browser,
    timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
    logLevel: (process.env.BENCH_LOG as "error") ?? "error",
  });
  const t0 = Date.now();
  await renderMedia({
    composition,
    serveUrl: bundle.serveUrl,
    inputProps: props,
    codec: "h264",
    crf: 18,
    x264Preset: "veryfast",
    imageFormat: "jpeg",
    jpegQuality: v.jpegQuality ?? 92,
    frameRange: [start, start + count - 1],
    muted: true,
    outputLocation: path.join(os.tmpdir(), `strix-bench-${v.name}.mp4`),
    concurrency: v.concurrency,
    chromiumOptions,
    timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
    puppeteerInstance: browser,
    logLevel: "error",
  });
  const sec = (Date.now() - t0) / 1000;
  console.log(`${v.name.padEnd(14)} ${sec.toFixed(1).padStart(6)} s  ${(count / sec).toFixed(1)} fps`);
  await browser.close({ silent: true });
}
