import fs from "node:fs";
import path from "node:path";
import { renderStill, selectComposition } from "@remotion/renderer";
import {
  COMPOSITION_IDS,
  DIMENSIONS,
  type Meta,
  type MetaLLM,
  type QAReport,
  type Research,
  type Script,
  type ThumbnailProps,
  type VideoScene,
} from "@strix/shared";
import { eq, scenes as scenesTable, videos } from "@strix/db";
import { runStep, type JobContext } from "../job";
import { chromiumOptionsFor, getBundle, openRenderBrowser, REMOTION_TIMEOUT_MS } from "../remotion";
import { sha256 } from "../util/hash";
import { writeJson } from "../util/fs";
import { buildSrt } from "../util/text";
import type { ComposeOutput } from "./compose";
import type { RenderOutput } from "./render";
import { serveUrlFor } from "../product/render";

export interface PackageOutput {
  video: string;
  captions: string;
  meta: string;
  thumbnail: string | null;
  urls: Record<string, string>;
}

const DISCLOSURE =
  "The narration uses a synthetic (text-to-speech) voice. If any part of this video could be mistaken for real people, places or events, " +
  'tick YouTube\'s "Altered or synthetic content" setting when you upload. Review the video and its sources before publishing.';

/** Step 10: final MP4 + .srt + meta.json (3 titles, description with sources, tags) + thumbnail. */
export async function packageStep(
  ctx: JobContext,
  deps: {
    research: Research;
    script: Script;
    meta: MetaLLM;
    compose: ComposeOutput;
    render: RenderOutput;
    qa: QAReport;
  },
): Promise<PackageOutput> {
  const { input } = ctx;
  return runStep(ctx, "package", {
    inputs: { final: deps.render.segments.map((s) => s.hash), meta: deps.meta },
    version: "1",
    cache: "none",
    file: "outputs.json",
    summary: (p) => `final.mp4, captions.srt, meta.json${p.thumbnail ? ", thumbnail.png" : ""}`,
    compute: async (rec) => {
      const { research, script, compose, qa } = deps;
      const props = compose.props;

      fs.writeFileSync(path.join(ctx.dir, "captions.srt"), buildSrt(props.words));

      const sources = [
        ...new Set(
          research.facts
            .filter((_, i) => script.factRefs.includes(i) || !script.factRefs.length)
            .map((f) => f.source),
        ),
      ];
      const sensitiveWarning = research.sensitive.isSensitive
        ? `Sensitive topic (${research.sensitive.category}). ${research.sensitive.note} Check every claim against the listed sources before publishing.`
        : null;
      const description = [
        deps.meta.description.trim(),
        sources.length
          ? `${input.scriptMode === "ai-product" ? "Product page" : "Sources"}:\n${sources.map((s) => `• ${s}`).join("\n")}`
          : "",
        deps.meta.hashtags.join(" "),
      ]
        .filter(Boolean)
        .join("\n\n");
      const meta: Meta = {
        ...deps.meta,
        description,
        sources,
        narrativeTemplateId: script.templateId,
        disclosure: DISCLOSURE,
        sensitiveWarning,
      };
      writeJson(path.join(ctx.dir, "meta.json"), meta);

      let thumbnail: string | null = null;
      if (input.outputs.includes("thumbnail")) {
        rec.log("Rendering thumbnail…");
        const stageHero = props.cast ? pickStageHero(props.scenes) : null;
        const hero =
          stageHero ??
          props.scenes.find((s) =>
            ["BigNumber", "MapPin", "Comparison", "TitleCard"].includes(s.visual.component),
          ) ??
          props.scenes[0]!;
        const size = input.format === "short" ? DIMENSIONS.short : { width: 1280, height: 720 };
        const thumbProps: ThumbnailProps = {
          format: input.format,
          width: size.width,
          height: size.height,
          theme: props.theme,
          text: deps.meta.thumbnailText,
          kicker: hero.onScreenText || null,
          // Story styles: the stage is the picture; the kinetic card only when that scene shows it too.
          visual: stageHero && !stageHero.stage?.overlay ? null : hero.visual,
          seed: props.seed,
          host: props.host ?? null,
          ...(stageHero
            ? { stage: stageHero.stage ?? null, cast: props.cast, storyLook: props.storyLook }
            : {}),
          // Product videos: the product's main picture, name and price.
          ...(props.product?.images.length ? { product: props.product } : {}),
        };
        const bundleInfo = await getBundle(ctx.cfg.root, ctx.cache);
        const serveUrl = serveUrlFor(bundleInfo, ctx.dir, props.product);
        const browser = await openRenderBrowser(undefined, chromiumOptionsFor(props.storyLook));
        try {
          const composition = await selectComposition({
            timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
            serveUrl,
            id: COMPOSITION_IDS.thumbnail,
            inputProps: thumbProps,
            puppeteerInstance: browser,
            logLevel: "error",
          });
          await renderStill({
            timeoutInMilliseconds: REMOTION_TIMEOUT_MS,
            composition,
            serveUrl,
            output: path.join(ctx.dir, "thumbnail.png"),
            inputProps: thumbProps,
            imageFormat: "png",
            puppeteerInstance: browser,
            logLevel: "error",
            licenseKey: process.env.REMOTION_LICENSE_KEY || null,
          });
        } finally {
          await browser.close({ silent: true }).catch(() => undefined);
        }
        thumbnail = "thumbnail.png";
      }

      const urls: Record<string, string> = {
        video: await ctx.storage.put(path.join(ctx.dir, "final.mp4"), `${ctx.runId}/final.mp4`),
        captions: await ctx.storage.put(path.join(ctx.dir, "captions.srt"), `${ctx.runId}/captions.srt`),
      };
      if (thumbnail)
        urls.thumbnail = await ctx.storage.put(path.join(ctx.dir, thumbnail), `${ctx.runId}/${thumbnail}`);

      await ctx.db
        .update(videos)
        .set({
          status: qa.passed ? "ready" : "needs-review",
          durationSec: deps.render.durationSec,
          outputUrl: urls.video,
          srtUrl: urls.captions,
          thumbnailUrl: urls.thumbnail ?? null,
          titleOptions: meta.titles,
          description: meta.description,
          tags: meta.tags,
          watermark: ctx.watermark,
          resolution: `${props.width}x${props.height}`,
          narrativeTemplateId: script.templateId,
          contentHash: sha256(script.fullText),
        })
        .where(eq(videos.id, ctx.runId));
      for (const s of props.scenes) {
        const row = {
          narration: (await sceneNarration(ctx, s.index)) ?? "",
          startMs: Math.round((s.startFrame * 1000) / props.fps),
          endMs: Math.round(((s.startFrame + s.durationInFrames) * 1000) / props.fps),
          visualType: s.visual.component,
          visualPropsJson: s.visual.props,
          assetPath: deps.render.segments[s.index]?.file ?? null,
        };
        await ctx.db
          .insert(scenesTable)
          .values({ id: `${ctx.runId}/${s.id}`, videoId: ctx.runId, idx: s.index, ...row })
          .onConflictDoUpdate({ target: [scenesTable.videoId, scenesTable.idx], set: row });
      }
      return { video: "final.mp4", captions: "captions.srt", meta: "meta.json", thumbnail, urls };
    },
  });
}

const STRONG_EXPRESSIONS = new Set(["surprised", "angry", "happy", "worried", "smug", "sad"]);
const STRONG_ACTIONS = new Set([
  "shocked",
  "cheer",
  "angry",
  "fight",
  "point",
  "count-money",
  "give",
  "think",
  "sad",
  "explain",
]);
/** Actors that may be off-stage at the still's frame. */
const MOVING_ACTIONS = new Set(["walk-in", "walk-out", "run"]);

/**
 * Story styles' thumbnail scene: early in the video, 1–2 actors (readable at thumbnail size) with a strong
 * expression or action, nobody walking on or off. Null when no scene has actors.
 */
export function pickStageHero(scenes: readonly VideoScene[]): VideoScene | null {
  let best: VideoScene | null = null;
  let bestScore = -Infinity;
  scenes.forEach((s, i) => {
    const actors = s.stage?.actors ?? [];
    if (!actors.length) return;
    let score = actors.length <= 2 ? 3 : 0;
    if (actors.some((a) => STRONG_EXPRESSIONS.has(a.expression))) score += 2;
    if (actors.some((a) => STRONG_ACTIONS.has(a.action))) score += 2;
    if (actors.some((a) => MOVING_ACTIONS.has(a.action))) score -= 5;
    if (s.stage?.overlay) score -= 1;
    if (i === scenes.length - 1) score -= 3;
    score -= (i / Math.max(1, scenes.length)) * 4;
    if (score > bestScore) [best, bestScore] = [s, score];
  });
  return best;
}

async function sceneNarration(ctx: JobContext, index: number): Promise<string | undefined> {
  const file = path.join(ctx.dir, "scenes.json");
  if (!fs.existsSync(file)) return undefined;
  const plan = JSON.parse(fs.readFileSync(file, "utf8")) as { scenes: Array<{ narration: string }> };
  return plan.scenes[index]?.narration;
}
