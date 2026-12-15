import { MetaLLMSchema, type MetaLLM, type Script } from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";

/** Titles, description, tags, hashtags and thumbnail text. Runs in parallel with voice/render. */
export async function metaStep(ctx: JobContext, script: Script): Promise<MetaLLM> {
  const { input } = ctx;
  const prompt = loadPrompt("meta");
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: ctx.llmModel,
    fullText: script.fullText,
    hook: script.hook,
    topic: input.topic ?? null,
    language: input.language,
    format: input.format,
  };
  return runStep(ctx, "meta", {
    inputs,
    version: "1",
    // Not meta.json: that name is the packaged result (with sources and disclosure) written by step 10.
    file: "meta-llm.json",
    summary: (m) => `"${m.titles[0]}"`,
    compute: async (rec) => {
      const meta = await ctx.llm.generateJSON({
        system: prompt.system,
        prompt: renderPrompt(prompt.user, {
          formatLabel: input.format === "short" ? "short (Shorts/TikTok/Reels)" : "long-form YouTube",
          topic: input.topic ?? script.hook,
          language: input.language,
          hook: script.hook,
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
