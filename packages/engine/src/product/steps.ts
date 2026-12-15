/**
 * The run's product steps (scriptMode "ai-product", docs/decisions/phase-5.md §8):
 * - product: reads the page (through the one-hour cache the preview filled), writes runs/<id>/product.json
 *   and copies the pictures to runs/<id>/product/. It reports as the timeline's first step ("research"
 *   slot), which the progress screen calls "Reading the product page" for product videos.
 * - script, scenes and meta: the product prompts (script.product, scenes.product, meta.product), written
 *   only from the brief. The existing prompts are untouched.
 */
import fs from "node:fs";
import path from "node:path";
import {
  MetaLLMSchema,
  ProductBriefSchema,
  ScenePlanSchema,
  ScriptSchema,
  VideoInputSchema,
  type MetaLLM,
  type ProductBrief,
  type Research,
  type ScenePlan,
  type Script,
  type VideoInput,
} from "@strix/shared";
import type { EngineConfig } from "../config";
import { runStep, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";
import { modelForStep } from "../providers/llm";
import { ensureDir, linkOrCopy, readJson } from "../util/fs";
import { hashOf, seedFrom } from "../util/hash";
import { normalizeWord, tokenize } from "../util/text";
import { normalizeScenePlan, sceneCountRange, validateScenePlan } from "../steps/scenes";
import { formatFacts, validateScript, wordBudget } from "../steps/script";
import { productBrief } from "./brief";
import { ProductReader } from "./reader";

/** One reader per cache folder (its robots.txt cache and in-flight reads are shared by the server's routes and jobs). */
const readers = new Map<string, ProductReader>();
export function productReader(cfg: Pick<EngineConfig, "cacheDir">): ProductReader {
  const dir = path.join(cfg.cacheDir, "product-pages");
  let r = readers.get(dir);
  if (!r) {
    r = new ProductReader({ dir });
    readers.set(dir, r);
  }
  return r;
}

export const PRODUCT_DIR = "product";

/** The run's brief if it was read before and all its pictures are in runs/<id>/product/. */
export function loadRunProduct(dir: string): ProductBrief | null {
  const file = path.join(dir, "product.json");
  if (!fs.existsSync(file)) return null;
  try {
    const brief = ProductBriefSchema.parse(readJson(file));
    const ok = brief.images.every((i) => fs.existsSync(path.join(dir, PRODUCT_DIR, path.basename(i.src))));
    return ok ? brief : null;
  } catch {
    return null;
  }
}

/** The brief without what changes between reads and runs (read time, the run's own picture paths), for cache keys. */
export function briefFingerprint(b: ProductBrief) {
  const { readAt: _r, images, url: _u, ...rest } = b;
  return { ...rest, images: images.map((i) => ({ id: i.id, width: i.width, height: i.height, alt: i.alt })) };
}

/** The schema's default call to action ("Follow for part 2") means the user didn't write one. */
const DEFAULT_CTA = VideoInputSchema.parse({
  topic: "placeholder",
  format: "short",
  style: "kinetic-explainer",
  language: "en",
}).cta;

/** The user's call to action, else the page's own, else a plain invitation. */
export function productCta(input: VideoInput, brief: ProductBrief): string {
  if (input.cta && input.cta !== DEFAULT_CTA) return input.cta;
  return brief.cta ?? `Give ${brief.name} a try`.slice(0, 80);
}

/** A theme colour that works as an accent (not near white, black or grey). */
export function usableAccent(hex: string | null): boolean {
  if (!hex) return false;
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return s >= 0.3 && l >= 0.3 && l <= 0.75;
}

/** The page's brand colour as the accent when the user didn't pick one. */
export function withProductAccent(input: VideoInput, brief: ProductBrief): VideoInput {
  if (input.brandKit?.accent || !usableAccent(brief.brandColor)) return input;
  return { ...input, brandKit: { ...(input.brandKit ?? {}), accent: brief.brandColor! } };
}

/**
 * The video's title when it has one (a content calendar's planned day passes its topic): the angle the
 * script, scenes, titles and storyboard all serve. A product video made from the form has none.
 */
export function productAngle(input: Pick<VideoInput, "topic">): string | null {
  const t = input.topic?.trim();
  return t ? t : null;
}

export function productFacts(brief: ProductBrief, research: Research): string {
  return formatFacts(research) + (brief.price ? "" : "\n(The page shows no price.)");
}

const picturesList = (brief: ProductBrief) =>
  brief.images.length
    ? brief.images
        .map(
          (i) =>
            `- ${i.id}: ${i.width}×${i.height}${i.width > i.height * 1.3 ? " (wide)" : i.height > i.width * 1.3 ? " (tall)" : ""}${i.alt ? `, "${i.alt}"` : ""}`,
        )
        .join("\n")
    : "(none: leave src out)";

/* ---------- product (the research slot) ---------- */

export async function productStep(ctx: JobContext): Promise<ProductBrief> {
  const url = ctx.input.productUrl;
  if (!url) throw new Error('scriptMode "ai-product" needs a productUrl');
  return runStep(ctx, "research", {
    inputs: { mode: "product", url },
    version: "product-1",
    cache: "none",
    file: "product.json",
    summary: (b) =>
      `${b.name} · ${b.features.length} features · ${b.images.length} ${b.images.length === 1 ? "picture" : "pictures"}${b.price ? ` · ${b.price}` : ""}`,
    compute: async (rec) => {
      const kept = loadRunProduct(ctx.dir);
      if (kept) {
        rec.log("Using the page as it was read when this video was first made");
        return kept;
      }
      const host = new URL(url).hostname;
      rec.progress(5, `reading ${host}`);
      const reader = productReader(ctx.cfg);
      const page = await reader.read(url, { signal: ctx.signal });
      rec.log(
        `Read ${page.finalUrl}${page.extraPages.length ? ` and ${page.extraPages.length} more ${page.extraPages.length === 1 ? "page" : "pages"}` : ""}; ${page.images.length} usable ${page.images.length === 1 ? "picture" : "pictures"}`,
      );
      rec.progress(50, "writing down what it does");
      const brief = await productBrief(page, {
        llm: ctx.llm,
        model: ctx.llmModel,
        cache: ctx.cache,
        fresh: ctx.fresh,
        onUsage: rec.onUsage,
        imageSrc: (file) => `/files/${ctx.runId}/${PRODUCT_DIR}/${file}`,
      });
      const out = ensureDir(path.join(ctx.dir, PRODUCT_DIR));
      for (const img of page.images)
        linkOrCopy(path.join(reader.pageDir(page.key), img.file), path.join(out, img.file));
      return brief;
    },
  });
}

/* ---------- script ---------- */

const HOOKS = ["question", "story", "contrarian", "shocking-fact"] as const;
const PRICE_WORDS =
  /[$€£¥₹]\s?\d|\b\d+([.,]\d+)?\s?(dollars?|euros?|pounds?|usd|eur|gbp|per month|a month|\/mo)\b/i;
const NO_GO =
  /\b\d(\.\d)?\s*(\/\s*5|out of 5|stars?)\b|\breviews?\b|\btestimonials?\b|\b\d{1,2}\s*%\s*off\b|\bdiscount\b|\b(number one|#1)\b|\bclinically\b|\bguaranteed\b/i;

export function productScriptProblems(s: Script, brief: ProductBrief): string[] {
  const problems: string[] = [];
  const text = s.fullText;
  const nameWords = tokenize(brief.name)
    .map(normalizeWord)
    .filter((w) => w.length > 1);
  const spoken = new Set(tokenize(text).map(normalizeWord));
  if (nameWords.length && !nameWords.every((w) => spoken.has(w)))
    problems.push(`Say the product's name ("${brief.name}") in the script`);
  if (!brief.price && PRICE_WORDS.test(text)) problems.push("The page shows no price: don't mention one");
  const bad = NO_GO.exec(text);
  if (bad)
    problems.push(
      `Remove "${bad[0]}": no ratings, reviews, discounts, rankings or guarantees in a product video`,
    );
  return problems;
}

export async function productScriptStep(
  ctx: JobContext,
  brief: ProductBrief,
  research: Research,
  voiceWpm: number | null,
): Promise<Script> {
  const { input } = ctx;
  const prompt = loadPrompt("script.product");
  const model = modelForStep(ctx.cfg, "script");
  const budget = wordBudget(input.targetDurationSec, input.voice.speed, voiceWpm);
  const cta = productCta(input, brief);
  const angle = productAngle(input);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: model ?? ctx.llmModel,
    brief: briefFingerprint(brief),
    angle,
    audience: input.audience,
    tone: input.tone,
    language: input.language,
    format: input.format,
    targetSec: input.targetDurationSec,
    speed: input.voice.speed,
    voiceWpm,
    hookStyle: input.hookStyle,
    cta,
    include: input.include,
    avoid: input.avoid,
  };
  return runStep(ctx, "script", {
    inputs,
    version: "product-1",
    summary: (s) => `${tokenize(s.fullText).length} words · product · hook ${s.hookType}`,
    compute: async (rec) => {
      const seed = seedFrom(hashOf(inputs, ctx.fresh ? ctx.runId : ""));
      const hookType =
        ctx.llm.pinnedTemplate?.hookType ?? (input.hookStyle !== "auto" ? input.hookStyle : HOOKS[seed % 3]!);
      rec.log(`Product script for ${brief.name}, hook: ${hookType}${angle ? `, angle: "${angle}"` : ""}`);
      return ctx.llm.generateJSON({
        system: prompt.system,
        prompt: renderPrompt(prompt.user, {
          name: brief.name,
          angle,
          facts: productFacts(brief, research),
          price: brief.price ?? "none shown on the page (never mention a price)",
          audience: brief.audience ?? input.audience,
          tone: input.tone,
          language: input.language,
          formatLabel: input.format === "short" ? "vertical short (9:16)" : "long-form YouTube (16:9)",
          hookType,
          minWords: budget.min,
          maxWords: budget.max,
          targetWords: budget.target,
          targetSec: input.targetDurationSec,
          cta,
          include: input.include,
          avoid: input.avoid,
        }),
        schema: ScriptSchema,
        step: "script",
        model,
        onUsage: rec.onUsage,
        validate: (s) => [
          ...validateScript(s, {
            templateId: "product",
            hookType,
            budget,
            avoid: input.avoid,
            factCount: research.facts.length,
          }),
          ...productScriptProblems(s, brief),
        ],
      });
    },
  });
}

/* ---------- scenes ---------- */

export const PICTURE_ID = /^p[1-8]$/;

/** ImageFrame src kept only when it names one of this brief's pictures (else the frame draws its icon art). */
export function withPictureIds(plan: ScenePlan, pictureIds: ReadonlySet<string>): ScenePlan {
  return {
    scenes: plan.scenes.map((s) => {
      if (
        s.visual.component !== "ImageFrame" ||
        s.visual.props.src === undefined ||
        pictureIds.has(s.visual.props.src)
      )
        return s;
      const { src: _src, ...props } = s.visual.props;
      return {
        ...s,
        visual: { component: "ImageFrame" as const, props: { ...props, icon: props.icon ?? "Image" } },
      };
    }),
  };
}

/** The usual scene checks (with 5 distinct components instead of 6), no QuoteCard, and pictures only by id. */
export function productScenePlanProblems(
  plan: ScenePlan,
  script: Script,
  input: Pick<VideoInput, "format">,
  range: { min: number; max: number },
  pictureIds: ReadonlySet<string>,
): string[] {
  const problems = validateScenePlan(plan, script, input.format, range).filter(
    (p) => !p.startsWith("Use at least"),
  );
  const distinct = new Set(plan.scenes.map((s) => s.visual.component)).size;
  const need = Math.min(5, plan.scenes.length - 1);
  if (distinct < need) problems.push(`Use at least ${need} different components (you used ${distinct})`);
  plan.scenes.forEach((s, i) => {
    if (s.visual.component === "QuoteCard")
      problems.push(`Scene ${i + 1} uses QuoteCard: never quote anyone in a product video`);
    // Only picture ids: never a web address or a path. (A well-formed id the page didn't give is dropped quietly: see withPictureIds.)
    if (
      s.visual.component === "ImageFrame" &&
      s.visual.props.src !== undefined &&
      !PICTURE_ID.test(s.visual.props.src)
    ) {
      problems.push(
        `Scene ${i + 1}: ImageFrame src "${s.visual.props.src.slice(0, 40)}" must be a picture id (${[...pictureIds].join(", ") || "none: leave src out"}), never an address`,
      );
    }
  });
  return problems;
}

export async function productScenesStep(
  ctx: JobContext,
  script: Script,
  brief: ProductBrief,
  research: Research,
): Promise<ScenePlan> {
  const { input } = ctx;
  const prompt = loadPrompt("scenes.product");
  const range = sceneCountRange(input);
  const ids = new Set(brief.images.map((i) => i.id));
  const angle = productAngle(input);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: ctx.llmModel,
    fullText: script.fullText,
    brief: briefFingerprint(brief),
    angle,
    pacing: input.pacing,
    format: input.format,
    language: input.language,
    cta: script.cta,
    targetSec: input.targetDurationSec,
    style: input.style,
  };
  return runStep(ctx, "scenes", {
    inputs,
    version: "product-1",
    summary: (p) =>
      `${p.scenes.length} scenes · ${new Set(p.scenes.map((s) => s.visual.component)).size} components · ${p.scenes.filter((s) => s.visual.component === "ImageFrame" && s.visual.props.src).length} with product pictures`,
    compute: async (rec) => {
      const plan = await ctx.llm.generateJSON({
        system: prompt.system,
        prompt: renderPrompt(prompt.user, {
          name: brief.name,
          angle,
          formatLabel: input.format === "short" ? "vertical 9:16 short" : "16:9 long-form",
          fullText: script.fullText,
          pacing: input.pacing,
          sceneMinSec: range.minSec,
          sceneMaxSec: range.maxSec,
          sceneCountMin: range.min,
          sceneCountMax: range.max,
          language: input.language,
          cta: script.cta,
          price: brief.price ?? "none (never show a price)",
          pictures: picturesList(brief),
          facts: productFacts(brief, research),
        }),
        schema: ScenePlanSchema,
        step: "scenes",
        onUsage: rec.onUsage,
        validate: (p) => productScenePlanProblems(p, script, input, range, ids),
      });
      return withPictureIds(normalizeScenePlan(plan), ids);
    },
  });
}

/* ---------- meta ---------- */

export async function productMetaStep(
  ctx: JobContext,
  script: Script,
  brief: ProductBrief,
  research: Research,
): Promise<MetaLLM> {
  const { input } = ctx;
  const prompt = loadPrompt("meta.product");
  const angle = productAngle(input);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: ctx.llmModel,
    fullText: script.fullText,
    hook: script.hook,
    brief: briefFingerprint(brief),
    angle,
    language: input.language,
    format: input.format,
  };
  return runStep(ctx, "meta", {
    inputs,
    version: "product-1",
    file: "meta-llm.json",
    summary: (m) => `"${m.titles[0]}"`,
    compute: async (rec) => {
      const meta = await ctx.llm.generateJSON({
        system: prompt.system,
        prompt: renderPrompt(prompt.user, {
          formatLabel: input.format === "short" ? "short (Shorts/TikTok/Reels)" : "long-form YouTube",
          name: brief.name,
          angle,
          language: input.language,
          hook: script.hook,
          facts: productFacts(brief, research),
          fullText: script.fullText,
        }),
        schema: MetaLLMSchema,
        step: "meta",
        onUsage: rec.onUsage,
        validate: (m) => {
          const max = input.format === "short" ? 70 : 80;
          const problems = m.titles
            .filter((t) => t.length > max)
            .map((t) => `Title too long (${t.length} > ${max}): "${t}"`);
          if (new Set(m.titles.map((t) => t.toLowerCase())).size < 3)
            problems.push("The 3 titles must be different");
          const name = brief.name.toLowerCase();
          if (!m.titles.some((t) => t.toLowerCase().includes(name)))
            problems.push(`At least one title must name the product ("${brief.name}")`);
          const bad = NO_GO.exec(`${m.titles.join(" ")} ${m.description}`);
          if (bad)
            problems.push(`Remove "${bad[0]}": no ratings, reviews, discounts, rankings or guarantees`);
          return problems;
        },
      });
      if (input.format === "short" && !meta.hashtags.some((h) => h.toLowerCase() === "#shorts")) {
        meta.hashtags = ["#shorts", ...meta.hashtags].slice(0, 6);
      }
      return meta;
    },
  });
}
