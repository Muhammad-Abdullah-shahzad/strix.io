/**
 * Dev tool: render stills of any composition at chosen frames and tile them into one contact sheet.
 *   pnpm --filter @strix/engine stills <compositionId|runDir> <frame,frame,...> [out.png]
 * A run folder renders that job's video with its own props (runs/<id>/compose.json).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderStill, selectComposition } from "@remotion/renderer";
import { COMPOSITION_IDS, type VideoProps } from "@strix/shared";
import { Cache } from "../src/cache";
import { getConfig } from "../src/config";
import { getBundle, openRenderBrowser, REMOTION_TIMEOUT_MS } from "../src/remotion";
import { ffmpeg } from "../src/util/ffmpeg";
import { readJson } from "../src/util/fs";

const [target, framesArg = "0", outArg] = process.argv.slice(2);
if (!target) {
  console.error("Usage: stills <compositionId|runDir> <frame,frame,...> [out.png]");
  process.exit(1);
}
const isRun = fs.existsSync(path.join(path.resolve(target), "compose.json"));
const id = isRun ? COMPOSITION_IDS.video : target;
const inputProps: Record<string, unknown> = isRun
  ? readJson<{ props: VideoProps }>(path.join(path.resolve(target), "compose.json")).props
  : {};
const frames = framesArg.split(",").map(Number);
const out = path.resolve(outArg ?? path.join(os.tmpdir(), `strix-stills-${id}.png`));

const cfg = getConfig();
const bundle = await getBundle(cfg.root, new Cache(cfg.cacheDir));
const browser = await openRenderBrowser();
const composition = await selectComposition({
  serveUrl: bundle.serveUrl,
  id,
  inputProps,
  puppeteerInstance: browser,
  timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
  logLevel: "error",
});
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-stills-"));
const files: string[] = [];
await Promise.all(
  frames.map(async (frame, i) => {
    const file = path.join(dir, `${String(i).padStart(3, "0")}.png`);
    await renderStill({
      composition,
      serveUrl: bundle.serveUrl,
      inputProps,
      frame,
      output: file,
      puppeteerInstance: browser,
      timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
      logLevel: "error",
    });
    files[i] = file;
  }),
);
await browser.close({ silent: true });
const cols = Math.min(frames.length, composition.width > composition.height ? 2 : 4);
const scale = Number(process.env.STILLS_WIDTH) || (composition.width > composition.height ? 960 : 540);
const inputs = files.flatMap((f) => ["-i", f]);
const chains = files.map((_, i) => `[${i}:v]scale=${scale}:-1[v${i}]`).join(";");
const rows = Math.ceil(files.length / cols);
const pad = files.length < rows * cols ? rows * cols - files.length : 0;
const layout = Array.from(
  { length: files.length + pad },
  (_, i) =>
    `${i % cols ? Array.from({ length: i % cols }, (_, k) => `w${k}`).join("+") : "0"}_${Math.floor(i / cols) ? Array.from({ length: Math.floor(i / cols) }, (_, k) => `h${k * cols}`).join("+") : "0"}`,
).slice(0, files.length);
const filter =
  files.length > 1
    ? `${chains};${files.map((_, i) => `[v${i}]`).join("")}xstack=inputs=${files.length}:layout=${layout.join("|")}:fill=black`
    : `[0:v]scale=${scale}:-1`;
await ffmpeg(["-y", ...inputs, "-filter_complex", filter, "-frames:v", "1", out]);
console.log(out);
