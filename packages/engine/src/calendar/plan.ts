/**
 * "Plan 30 days" (docs/decisions/phase-5.md §9): the AI writes one distinct topic per empty day with
 * prompts/calendar.v1.md, from the theme or the channel preset's niche, avoiding the user's past topics and
 * banned topics, and can mark some days as product days for one product page.
 */
import { calendarEntries, desc, eq, inArray, projects, videos, type DB } from "@strix/db";
import { z } from "zod";
import { autoPlanStyles, type Format, type ProductBrief, type Style } from "@strix/shared";
import type { LLMProvider } from "../providers/llm";
import { loadPrompt, renderPrompt } from "../prompts";
import { weekdayOf } from "./dates";

const PlanLLMSchema = z.object({
  days: z
    .array(
      z.object({
        topic: z.string().trim().min(3).max(200),
        product: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(80),
});
type PlanLLM = z.infer<typeof PlanLLMSchema>;

export interface PlannedDay {
  date: string;
  topic: string;
  product: boolean;
}

export interface PlanContext {
  /** The dates to fill, in order. */
  dates: string[];
  format: Format;
  theme: string;
  audience: string;
  tone: string;
  language: string;
  pastTopics: string[];
  bannedTopics: string[];
  /** The product page, when some days should be product days. */
  productUrl: string | null;
  /** What the product reader found on it (null: only the link is known). */
  product: ProductBrief | null;
  /** A product campaign: every day is a video about the product. */
  allProduct?: boolean;
}

/** A topic reduced for comparing ("Why Venice sank!" ≈ "why venice sank"). */
export const topicKey = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Whether a topic touches a banned topic (the banned words appear in it). */
function touchesBanned(topic: string, banned: string[]): string | null {
  const key = ` ${topicKey(topic)} `;
  for (const b of banned) {
    const k = topicKey(b);
    if (k && key.includes(` ${k} `)) return b;
  }
  return null;
}

/** How many product days a plan of `n` days should have. */
export function productBounds(n: number): [number, number] {
  return [Math.floor(n / 6), Math.max(1, Math.ceil(n / 3))];
}

/**
 * The usable days from the AI's answer: repeats of past topics, banned topics and duplicates dropped, the
 * first `n` kept. Product flags only count when a product was given.
 */
export function usableDays(
  out: PlanLLM,
  ctx: Pick<PlanContext, "pastTopics" | "bannedTopics" | "productUrl" | "allProduct">,
  n: number,
) {
  const seen = new Set(ctx.pastTopics.map(topicKey));
  const kept: { topic: string; product: boolean }[] = [];
  const problems: string[] = [];
  for (const d of out.days) {
    const topic = d.topic
      .replace(/\s+/g, " ")
      .replace(/^["'“]+|["'”]+$/g, "")
      .trim();
    const key = topicKey(topic);
    if (!key || topic.length < 3) continue;
    if (seen.has(key)) {
      problems.push(`"${topic}" repeats a past or earlier topic`);
      continue;
    }
    const banned = touchesBanned(topic, ctx.bannedTopics);
    if (banned) {
      problems.push(`"${topic}" touches the banned topic "${banned}"`);
      continue;
    }
    seen.add(key);
    kept.push({
      topic: topic.slice(0, 200),
      product: Boolean(ctx.productUrl) && (d.product || Boolean(ctx.allProduct)),
    });
    if (kept.length === n) break;
  }
  return { kept, problems };
}

function planProblems(out: PlanLLM, ctx: PlanContext): string[] {
  const n = ctx.dates.length;
  const { kept, problems } = usableDays(out, ctx, n);
  const issues: string[] = [];
  if (kept.length < n) {
    issues.push(`Give ${n} distinct topics: only ${kept.length} are usable.`, ...problems.slice(0, 10));
    return issues;
  }
  if (ctx.productUrl && !ctx.allProduct) {
    const [min, max] = productBounds(n);
    const count = kept.filter((d) => d.product).length;
    if (count < min || count > max)
      issues.push(`Mark ${min}–${max} of the ${n} days as product days (you marked ${count}).`);
  }
  return issues;
}

/** The product facts the prompt may use: name, tagline, summary, features, price, audience, CTA. */
function productFacts(p: ProductBrief): string[] {
  return [
    `Name: ${p.name}`,
    ...(p.tagline ? [`Tagline: ${p.tagline}`] : []),
    `Summary: ${p.summary}`,
    ...p.features.map((f) => `Feature: ${f.title}${f.detail ? `: ${f.detail}` : ""}`),
    ...(p.price ? [`Price (quote exactly or not at all): ${p.price}`] : []),
    ...(p.audience ? [`For: ${p.audience}`] : []),
  ];
}

/** Ask the AI for the days' topics. Throws LLMError when it can't give a usable plan. */
export async function planTopics(llm: LLMProvider, ctx: PlanContext): Promise<PlannedDay[]> {
  const prompt = loadPrompt("calendar");
  const n = ctx.dates.length;
  const out = await llm.generateJSON({
    system: prompt.system,
    prompt: renderPrompt(prompt.user, {
      count: n,
      formatLabel:
        ctx.format === "short"
          ? "short (Shorts/TikTok/Reels, under a minute)"
          : "long-form YouTube (8–12 minutes)",
      theme: ctx.theme,
      audience: ctx.audience,
      tone: ctx.tone,
      language: ctx.language,
      days: ctx.dates.map((d, i) => `${i + 1}. ${weekdayOf(d)} ${d}`),
      pastTopics: ctx.pastTopics.slice(0, 80),
      bannedTopics: ctx.bannedTopics,
      product: ctx.productUrl
        ? ctx.product
          ? `${ctx.product.name} (${ctx.productUrl})`
          : ctx.productUrl
        : null,
      productFacts: ctx.product ? productFacts(ctx.product) : [],
      allProduct: Boolean(ctx.productUrl && ctx.allProduct),
    }),
    schema: PlanLLMSchema,
    step: "calendar",
    validate: (o) => planProblems(o, ctx),
  });
  const { kept } = usableDays(out, ctx, n);
  return ctx.dates.map((date, i) => ({ date, topic: kept[i]!.topic, product: kept[i]!.product }));
}

/** The styles "auto" rotates (the rule lives with the plans, so the web app can show the same list). */
export const autoStyles = autoPlanStyles;

/**
 * One style per day from `styles`, in turn, starting at `offset`: with two or more styles no two days in a
 * row look the same, and over the days every style gets the same share.
 */
export function rotateStyles(styles: readonly Style[], n: number, offset = 0): Style[] {
  const list = [...new Set(styles)];
  if (!list.length) return [];
  return Array.from({ length: n }, (_, i) => list[(i + offset) % list.length]!);
}

/** Topics the user already has: their videos' (newest first) and their calendar days' (but the days in `replacing`). */
export async function pastTopicsOf(
  db: DB,
  userId: string,
  replacing: ReadonlySet<string> = new Set(),
  limit = 200,
): Promise<string[]> {
  const mine = db.select({ id: projects.id }).from(projects).where(eq(projects.userId, userId));
  const rows = await db
    .select({ input: videos.inputJson })
    .from(videos)
    .where(inArray(videos.projectId, mine))
    .orderBy(desc(videos.createdAt))
    .limit(limit);
  const days = (
    await db
      .select({ id: calendarEntries.id, topic: calendarEntries.topic })
      .from(calendarEntries)
      .where(eq(calendarEntries.userId, userId))
      .orderBy(desc(calendarEntries.date))
      .limit(limit)
  ).filter((d) => !replacing.has(d.id));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of [
    ...rows.map((r) => (r.input as { topic?: unknown } | null)?.topic),
    ...days.map((d) => d.topic),
  ]) {
    if (typeof t !== "string" || !t.trim()) continue;
    const k = topicKey(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t.trim());
  }
  return out;
}
