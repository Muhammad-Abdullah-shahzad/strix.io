/**
 * A whole product video through the fixture harness: a local product page (127.0.0.1, with the test-only
 * loopback allowance) → read → brief → script → scenes → voice → render, then the frames are checked for
 * the page's own picture. Needs FFmpeg and the audio service (pnpm dev starts it); skipped without them.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProductBriefSchema, type VideoProps } from "@strix/shared";
import { getConfig, setConfigForTests } from "../src/config";
import { generate } from "../src/orchestrator";
import { allowLoopbackForTests } from "../src/product/net";
import { FFMPEG } from "../src/util/ffmpeg";
import { commandExists } from "../src/util/proc";
import { brightloopHtml, checkerPng, send, serve } from "./product-helpers";

const base = getConfig();
const audioUp = await fetch(`${base.env.AUDIO_SERVICE_URL}/health`, { signal: AbortSignal.timeout(3000) })
  .then((r) => r.ok)
  .catch(() => false);
const ready = audioUp && (await commandExists("ffmpeg"));

/** The picture's colour: a magenta no theme uses. */
const PICTURE: [number, number, number] = [228, 24, 150];

/** Share of pixels close to the picture's colour in the frame at `sec`. */
function pictureShare(video: string, sec: number): number {
  const w = 108;
  const h = 192;
  const raw = execFileSync(
    FFMPEG,
    [
      "-v",
      "error",
      "-ss",
      String(sec),
      "-i",
      video,
      "-frames:v",
      "1",
      "-vf",
      `scale=${w}:${h}`,
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-",
    ],
    {
      maxBuffer: 10 * 1024 * 1024,
    },
  );
  return colourShare(raw);
}

function colourShare(rgb: Buffer): number {
  let hits = 0;
  const n = Math.floor(rgb.length / 3);
  for (let i = 0; i < n; i++) {
    const d =
      Math.abs(rgb[i * 3]! - PICTURE[0]) +
      Math.abs(rgb[i * 3 + 1]! - PICTURE[1]) +
      Math.abs(rgb[i * 3 + 2]! - PICTURE[2]);
    if (d < 60) hits++;
  }
  return hits / n;
}

describe.skipIf(!ready)("product video, end to end (fixture harness)", () => {
  let site: Awaited<ReturnType<typeof serve>>;
  let tmp: string;
  let passed = false;

  beforeAll(async () => {
    allowLoopbackForTests(true);
    site = await serve({
      "/robots.txt": send("text/plain", "User-agent: *\nAllow: /\n"),
      "/": send("text/html; charset=utf-8", brightloopHtml({ image: "/hero.png" })),
      "/hero.png": send("image/png", checkerPng(1200, 800, PICTURE, [250, 250, 250], 100)),
    });
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "strix-product-e2e-"));
    const runsDir = path.join(tmp, "runs");
    const cacheDir = path.join(runsDir, ".cache");
    fs.mkdirSync(cacheDir, { recursive: true });
    // Reuse the template bundles (bundling takes a minute); everything else stays in the temp folder.
    const bundles = path.join(base.cacheDir, "bundles");
    fs.mkdirSync(bundles, { recursive: true });
    fs.symlinkSync(bundles, path.join(cacheDir, "bundles"));
    setConfigForTests({
      runsDir,
      cacheDir,
      env: { ...base.env, DATABASE_URL: `file:${path.join(tmp, "strix.db")}` },
    });
  });

  afterAll(async () => {
    allowLoopbackForTests(false);
    setConfigForTests(base);
    await site?.close();
    // A failed run stays for a look.
    if (tmp && passed) fs.rmSync(tmp, { recursive: true, force: true });
    else if (tmp) console.warn(`Kept the failed run in ${tmp}`);
  });

  it(
    "reads the page, writes from it, and shows its picture in the video and the thumbnail without fetching it again",
    async () => {
      const result = await generate({
        input: {
          scriptMode: "ai-product",
          productUrl: `${site.origin}/`,
          format: "short",
          style: "kinetic-explainer",
          language: "en",
        },
        llm: { harness: "fixture" },
      });
      const dir = result.dir;
      expect(result.qa.checks.filter((c) => !c.passed)).toEqual([]);

      // The brief: the page's facts, its price as written, its picture copied into the run.
      const brief = ProductBriefSchema.parse(
        JSON.parse(fs.readFileSync(path.join(dir, "product.json"), "utf8")),
      );
      expect(brief.name).toBe("Brightloop");
      expect(brief.price).toBe("$4/month");
      expect(brief.cta).toBe("Start free trial");
      expect(brief.images.map((i) => i.id)).toEqual(["p1"]);
      expect(fs.existsSync(path.join(dir, "product", "p1.png"))).toBe(true);
      expect(path.basename(dir)).toMatch(/127-0-0-1/);

      // The composition: product pictures by id, the hero on the first and last scene, the page's colour.
      const props = (
        JSON.parse(fs.readFileSync(path.join(dir, "compose.json"), "utf8")) as { props: VideoProps }
      ).props;
      expect(props.product?.images).toEqual([
        expect.objectContaining({ id: "p1", file: "product/p1.png", width: 1200, height: 800 }),
      ]);
      expect(props.scenes[0]!.productShot).toBe("hero");
      expect(props.scenes.at(-1)!.productShot).toBe("hero");
      expect(props.theme.accent.toLowerCase()).toBe("#2f6fe4");
      const frames = props.scenes
        .filter((s) => s.visual.component === "ImageFrame")
        .map((s) => (s.visual.props as { src?: string }).src);
      expect(frames.length).toBeGreaterThan(0);
      for (const src of frames) expect(src).toBe("p1");

      // The render: the picture fills a good part of the opening hero and of an ImageFrame scene.
      const final = path.join(dir, "final.mp4");
      expect(fs.existsSync(final)).toBe(true);
      const at = (s: VideoProps["scenes"][number]) => (s.startFrame + s.durationInFrames * 0.6) / props.fps;
      expect(pictureShare(final, at(props.scenes[0]!))).toBeGreaterThan(0.03);
      const frameScene = props.scenes.find((s) => s.visual.component === "ImageFrame")!;
      expect(pictureShare(final, at(frameScene))).toBeGreaterThan(0.03);
      // A scene without the picture doesn't show it.
      const plain = props.scenes.find((s) => s.visual.component === "BulletReveal")!;
      expect(pictureShare(final, at(plain))).toBeLessThan(0.01);

      // The thumbnail uses it too.
      const thumb = execFileSync(
        FFMPEG,
        [
          "-v",
          "error",
          "-i",
          path.join(dir, "thumbnail.png"),
          "-vf",
          "scale=108:192",
          "-f",
          "rawvideo",
          "-pix_fmt",
          "rgb24",
          "-",
        ],
        {
          maxBuffer: 10 * 1024 * 1024,
        },
      );
      expect(colourShare(thumb)).toBeGreaterThan(0.03);

      // Offline render: the page server saw the picture once (the reader), never from the renderer.
      expect(site.hits.filter((h) => h === "/hero.png")).toHaveLength(1);

      // Packaging points to the product page.
      const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8")) as {
        description: string;
        titles: string[];
      };
      expect(meta.description).toContain(`Product page:\n• ${site.origin}/`);
      expect(meta.titles.some((t) => t.includes("Brightloop"))).toBe(true);
      passed = true;
    },
    15 * 60_000,
  );
});
