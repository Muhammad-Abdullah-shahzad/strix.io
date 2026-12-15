import { ResearchSchema, type Research } from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";
import { modelForStep } from "../providers/llm";
import { decodeText, safeFetch, type SafeResponse } from "../product/net";

const MAX_SOURCE_CHARS = 20_000;
const MAX_SOURCE_BYTES = 3 * 1024 * 1024;

/** Step 1: facts with sources. With `sources`/`sourceUrl`, only those texts are used. */
export async function researchStep(ctx: JobContext): Promise<Research> {
  const { input } = ctx;
  if (input.scriptMode === "user-script") {
    return runStep(ctx, "research", {
      inputs: { mode: "user-script" },
      version: "1",
      compute: async () => ({
        angle: "Creator-provided script",
        facts: [],
        sensitive: { isSensitive: false, category: "none" as const, note: "User script; not researched" },
      }),
      summary: () => "skipped (user script)",
    });
  }

  const prompt = loadPrompt("research");
  const sourceUrls = [input.sourceUrl, ...input.sources].filter((u): u is string => Boolean(u)).slice(0, 6);
  const model = modelForStep(ctx.cfg, "research");
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: model ?? ctx.llmModel,
    topic: input.topic ?? null,
    audience: input.audience,
    language: input.language,
    hookStyle: input.hookStyle,
    include: input.include,
    avoid: input.avoid,
    outline: input.outline ?? [],
    sourceUrls,
  };

  return runStep(ctx, "research", {
    inputs,
    version: "1",
    summary: (r) => `${r.facts.length} facts · angle: ${r.angle.slice(0, 70)}`,
    compute: async (rec) => {
      const texts: string[] = [];
      for (const url of sourceUrls) {
        rec.log(`Fetching source ${url}`);
        texts.push(`--- SOURCE ${url} ---\n${await fetchSourceText(url)}`);
      }
      const user = renderPrompt(prompt.user, {
        topic: input.topic ?? `The article at ${input.sourceUrl}`,
        audience: input.audience,
        language: input.language,
        hookStyle: input.hookStyle,
        include: input.include,
        avoid: input.avoid,
        outline: input.outline ?? [],
        sourceTexts: texts.join("\n\n"),
        factCount: input.format === "long" ? "12-20" : "8-12",
      });
      const research = await ctx.llm.generateJSON({
        system: prompt.system,
        prompt: user,
        schema: ResearchSchema,
        step: "research",
        model,
        onUsage: rec.onUsage,
        validate: (r) =>
          sourceUrls.length
            ? r.facts
                .filter((f) => !sourceUrls.some((u) => f.source.includes(u) || u.includes(f.source)))
                .map(
                  (f) =>
                    `Fact "${f.claim.slice(0, 60)}" cites "${f.source}", which is not one of the provided sources`,
                )
            : [],
      });
      if (research.sensitive.isSensitive) {
        rec.log(
          `Sensitive topic (${research.sensitive.category}): ${research.sensitive.note}` +
            (sourceUrls.length
              ? ""
              : " — add `sources` to the input; this video will be flagged for review."),
          "warn",
        );
      }
      return research;
    },
  });
}

/**
 * Fetch a page and reduce it to readable text (no external parser; good enough for articles). Goes through
 * the product reader's guarded fetcher (src/product/net.ts): http(s) on ports 80/443 only, no private or
 * local addresses on any redirect hop, 20 s, the first 3 MB.
 */
export async function fetchSourceText(url: string): Promise<string> {
  let res: SafeResponse;
  try {
    res = await safeFetch(url, {
      accept: "text/html,text/plain;q=0.9,*/*;q=0.5",
      maxBytes: MAX_SOURCE_BYTES,
      truncate: true,
      userAgent: "Mozilla/5.0 (compatible; StrixResearch/0.1)",
    });
  } catch (e) {
    throw new Error(`Could not fetch source ${url}: ${(e as Error).message}`, { cause: e });
  }
  if (res.status < 200 || res.status >= 300)
    throw new Error(`Could not fetch source ${url}: HTTP ${res.status}`);
  const body = decodeText(res.body, res.contentType);
  const text =
    res.contentType.includes("html") || /<html/i.test(body.slice(0, 500)) ? htmlToText(body) : body;
  return text.slice(0, MAX_SOURCE_CHARS);
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|nav|footer|header|form|aside)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
