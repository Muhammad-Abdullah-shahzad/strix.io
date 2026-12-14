/**
 * Page → ProductBrief (prompts/product.v1.md). The model only fills in the words (name, tagline, summary,
 * features, price, audience, call to action); the engine adds what it measured itself (links, pictures,
 * the theme colour) and checks the words against the page: a price or call to action that isn't on the
 * page exactly as written becomes null.
 */
import { z } from "zod";
import {
  ProductBriefSchema,
  ProductFeatureSchema,
  ProductFormSchema,
  type ProductBrief,
  type ProductForm,
  type Research,
} from "@strix/shared";
import type { Cache } from "../cache";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";
import type { LLMProvider, LLMUsage } from "../providers/llm";
import { hashOf } from "../util/hash";
import { ProductReadFailure } from "./net";
import type { PageRead } from "./reader";

/** What the model writes. */
export const ProductDraftSchema = z.object({
  isProduct: z
    .boolean()
    .describe("false when the page doesn't present one product, app or service someone can get"),
  name: z.string().max(100).describe("The product's own name, as the page writes it"),
  siteName: z.string().max(80).nullable(),
  tagline: z.string().max(140).nullable(),
  summary: z.string().max(500),
  features: z.array(ProductFeatureSchema).max(8),
  price: z.string().max(40).nullable().describe("Exactly as the page shows it, or null"),
  audience: z.string().max(140).nullable(),
  cta: z.string().max(60).nullable().describe("The page's own call-to-action button text, or null"),
  form: ProductFormSchema.nullable()
    .optional()
    .describe(
      "app: software, website or online service; bottle: drinks, cosmetics, liquids; box: any other physical product",
    ),
});
export type ProductDraft = z.infer<typeof ProductDraftSchema>;

const MAX_PROMPT_TEXT = 22_000;

/** Claims a brief must never make: ratings, reviews, discounts, and health or money promises. */
const BANNED: Array<[RegExp, string]> = [
  [
    /\b\d(\.\d)?\s*(\/\s*5|out of 5|stars?)\b|\brated\b|\breviews?\b|\btestimonials?\b/i,
    "ratings or reviews",
  ],
  [/\b\d{1,2}\s*%\s*off\b|\bdiscount(ed)?\b|\bon sale\b|\bcoupon\b/i, "discounts"],
  [
    /\b(cures?|heals?|treats?|prevents?)\s+(cancer|disease|diabetes|depression|anxiety|covid|illness)|\bclinically proven\b|\bfda[- ]approved\b/i,
    "medical claims",
  ],
  [
    /\bguaranteed (returns?|profits?|income)\b|\brisk[- ]free\b|\bget rich\b|\bdouble your money\b/i,
    "financial promises",
  ],
];

const APP_WORDS =
  /\b(app|apps|software|saas|platform|dashboard|online|website|web app|plugin|extension|download|sign up|signup|log in|subscription|api|ai|cloud|account|course|widget|sync)\b/gi;
const PHONE_WORDS =
  /\b(iphone|ipad|android|ios|app store|google play|play store|mobile|phones?|smartphones?|on the go|tap|swipe|notifications?|widget)\b/gi;
const COMPUTER_WORDS =
  /\b(windows|macos|mac|linux|desktop|pc|computers?|laptops?|browser|chrome|web app|website|dashboard|saas|plugins?|extensions?|vst|export|editor|editing|workflow|team|teams|enterprise|api|integrations?)\b/gi;
const BOTTLE_WORDS =
  /\b(bottle|drink|beverage|juice|serum|shampoo|conditioner|lotion|cream|oil|perfume|fragrance|cologne|sauce|syrup|supplement|vitamins?|cleanser|toner|spray|\d+\s?(ml|oz))\b/gi;

/**
 * The product's form from its words when the model didn't name one: whichever of the app and bottle
 * words the page uses more (a tie goes to the bottle: an app rarely names liquids), else a box. Software
 * is a phone app when the page talks about phones more than computers, else computer software.
 */
export function guessForm(b: Pick<ProductBrief, "name" | "tagline" | "summary" | "features">): ProductForm {
  const text = [b.name, b.tagline, b.summary, ...b.features.flatMap((f) => [f.title, f.detail])]
    .filter(Boolean)
    .join(" ");
  const app = text.match(APP_WORDS)?.length ?? 0;
  const bottle = text.match(BOTTLE_WORDS)?.length ?? 0;
  if (bottle > 0 && bottle >= app) return "bottle";
  if (app === 0) return "box";
  const phone = text.match(PHONE_WORDS)?.length ?? 0;
  const computer = text.match(COMPUTER_WORDS)?.length ?? 0;
  return computer > phone ? "software" : "app";
}

/** The brief's form, guessed for briefs read before forms existed. */
export const formOf = (
  b: Pick<ProductBrief, "form" | "name" | "tagline" | "summary" | "features">,
): ProductForm => b.form ?? guessForm(b);

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** Everything the page shows, flattened, to check copied words against. */
export function pageHaystack(page: PageRead): string {
  const f = page.facts;
  return squash(
    [
      page.text,
      f.title,
      f.description,
      f.siteName,
      ...Object.values(f.meta),
      ...f.buttons,
      JSON.stringify(f.jsonLd),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/** Problems the model is asked to fix (fed back on retry). */
export function validateDraft(d: ProductDraft): string[] {
  if (!d.isProduct) return [];
  const problems: string[] = [];
  if (!d.name.trim()) problems.push("name is empty: use the product's name as the page writes it");
  if (!d.summary.trim()) problems.push("summary is empty");
  if (d.features.length < 1) problems.push("List at least one feature the page names (3 to 6 is best)");
  const words = [d.tagline, d.summary, ...d.features.flatMap((x) => [x.title, x.detail])]
    .filter(Boolean)
    .join(" ");
  for (const [re, what] of BANNED) {
    if (re.test(words))
      problems.push(`Leave out ${what}: the brief states only what the product is and does`);
  }
  return problems;
}

/** The draft plus what the engine measured; price and CTA kept only when the page shows them as written. */
export function finishBrief(
  draft: ProductDraft,
  page: PageRead,
  imageSrc: (file: string) => string,
): ProductBrief {
  const hay = pageHaystack(page);
  const onPage = (s: string | null) => (s && s.trim() && hay.includes(squash(s)) ? s.trim() : null);
  const host = new URL(page.finalUrl).hostname.replace(/^www\./, "");
  const brief: ProductBrief = {
    url: page.url,
    finalUrl: page.finalUrl,
    siteName: (draft.siteName?.trim() || page.facts.siteName || host).slice(0, 80),
    name: draft.name.trim().slice(0, 100),
    tagline: draft.tagline?.trim() || null,
    summary: draft.summary.trim(),
    features: draft.features.slice(0, 8),
    price: onPage(draft.price),
    audience: draft.audience?.trim() || null,
    cta: onPage(draft.cta),
    brandColor: page.facts.themeColor,
    form: null,
    images: page.images.map((i) => ({
      id: i.id,
      src: imageSrc(i.file),
      width: i.width,
      height: i.height,
      alt: i.alt,
    })),
    readAt: page.readAt,
  };
  brief.form = draft.form ?? guessForm(brief);
  return ProductBriefSchema.parse(brief);
}

function promptVars(page: PageRead) {
  const f = page.facts;
  const meta = Object.entries(f.meta)
    .filter(([k]) => !/image|url|card|creator|site$|:type$|:locale/.test(k))
    .map(([k, v]) => `${k}: ${v}`);
  const text = page.text.length > MAX_PROMPT_TEXT ? `${page.text.slice(0, MAX_PROMPT_TEXT)}\n…` : page.text;
  return {
    url: page.finalUrl,
    title: f.title ?? "(none)",
    description: f.description ?? "(none)",
    siteName: f.siteName ?? "(none)",
    lang: f.lang ?? "unknown",
    meta,
    jsonLd: f.jsonLd.length ? JSON.stringify(f.jsonLd, null, 1).slice(0, 6000) : "",
    buttons: f.buttons,
    pictures: page.images.map((i) => `${i.id}: ${i.width}×${i.height}${i.alt ? `, "${i.alt}"` : ""}`),
    extraPages: page.extraPages,
    text: text || "(no readable text: the page may only work with JavaScript)",
  };
}

export interface BriefOptions {
  llm: LLMProvider;
  model?: string;
  cache: Cache;
  /** Skip the brief cache (a new creative variant). */
  fresh?: boolean;
  onUsage?: (u: LLMUsage) => void;
  imageSrc: (file: string) => string;
}

/**
 * The ProductBrief for a page read. The model's draft is cached by the page's content, the prompt and the
 * model, so the preview and the run write the same brief. Throws ProductReadFailure("no-product").
 */
export async function productBrief(page: PageRead, opts: BriefOptions): Promise<ProductBrief> {
  const prompt = loadPrompt("product");
  const key = hashOf(
    "product-brief",
    1,
    promptFingerprint(prompt),
    opts.llm.name,
    opts.model ?? null,
    page.contentHash,
  );
  let draft = opts.fresh ? null : opts.cache.getJson<ProductDraft>("product-brief", key);
  if (!draft) {
    draft = await opts.llm.generateJSON({
      system: prompt.system,
      prompt: renderPrompt(prompt.user, promptVars(page)),
      schema: ProductDraftSchema,
      step: "product",
      model: opts.model,
      onUsage: opts.onUsage,
      validate: validateDraft,
    });
    opts.cache.putJson("product-brief", key, draft);
  }
  if (!draft.isProduct || !draft.name.trim() || !draft.features.length) {
    throw new ProductReadFailure("no-product", "Strix couldn't find a product on that page");
  }
  return finishBrief(draft, page, opts.imageSrc);
}

/** The brief as numbered facts, so the script's factRefs, the QA checks and the sources list work as for research. */
export function researchFromBrief(brief: ProductBrief): Research {
  const source = brief.finalUrl;
  const facts: Research["facts"] = [
    {
      claim: `${brief.name}${brief.tagline ? `: ${brief.tagline}` : ""}. ${brief.summary}`,
      source,
      confidence: "high",
    },
    ...brief.features.map((f) => ({
      claim: `${f.title}${f.detail ? `: ${f.detail}` : ""}`,
      source,
      confidence: "high" as const,
    })),
  ];
  if (brief.price)
    facts.push({ claim: `Price, exactly as the page shows it: ${brief.price}`, source, confidence: "high" });
  if (brief.audience) facts.push({ claim: `Made for: ${brief.audience}`, source, confidence: "high" });
  return {
    angle: brief.tagline ?? brief.summary.slice(0, 140),
    facts,
    sensitive: {
      isSensitive: false,
      category: "none",
      note: "Product video written only from the product's own page",
    },
  };
}
