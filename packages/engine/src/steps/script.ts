import { ScriptSchema, WORDS_PER_MINUTE, type Research, type Script } from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";
import { modelForStep } from "../providers/llm";
import { hashOf, seedFrom } from "../util/hash";
import { countWords, spokenWordCount, tokenize, wordErrorRate } from "../util/text";
import { loadTemplates, pickHookType, pickTemplate, recentTemplateIds } from "../variation";

/**
 * Spoken words that fit the target duration (pauses between scenes take ~10%). `wpm` is the voice's
 * measured rate at this speed (see voice-rate.ts); without it, the default rate scaled by speed.
 */
export function wordBudget(
  targetSec: number,
  speed: number,
  wpm?: number | null,
): { target: number; min: number; max: number } {
  const rate = wpm ?? WORDS_PER_MINUTE * speed;
  const target = Math.round(targetSec * (rate / 60) * 0.9);
  return { target, min: Math.round(target * 0.9), max: Math.round(target * 1.1) };
}

export function formatFacts(research: Research): string {
  return research.facts
    .map((f, i) => `[${i}] ${f.claim} (source: ${f.source}; confidence: ${f.confidence})`)
    .join("\n");
}

/** Step 2: the narration. Picks a narrative template not used in the channel's last 5 videos. */
export async function scriptStep(
  ctx: JobContext,
  research: Research,
  voiceWpm: number | null = null,
): Promise<Script> {
  const { input } = ctx;

  if (input.scriptMode === "user-script") {
    return runStep(ctx, "script", {
      inputs: { script: input.script },
      version: "1",
      summary: (s) => `${countWords(s.fullText)} words (user script)`,
      compute: async () => userScript(input.script!, input.cta),
    });
  }

  const prompt = loadPrompt("script");
  const model = modelForStep(ctx.cfg, "script");
  const budget = wordBudget(input.targetDurationSec, input.voice.speed, voiceWpm);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: model ?? ctx.llmModel,
    research,
    topic: input.topic ?? null,
    audience: input.audience,
    tone: input.tone,
    language: input.language,
    format: input.format,
    targetSec: input.targetDurationSec,
    speed: input.voice.speed,
    voiceWpm,
    hookStyle: input.hookStyle,
    cta: input.cta,
    include: input.include,
    avoid: input.avoid,
    outline: input.outline ?? [],
    channel: input.channelProfileId ?? null,
  };

  return runStep(ctx, "script", {
    inputs,
    version: "1",
    summary: (s) => {
      const spoken = spokenWordCount(s.fullText);
      const written = countWords(s.fullText);
      return `${written} words${spoken !== written ? ` (${spoken} spoken)` : ""} · template ${s.templateId} · hook ${s.hookType}`;
    },
    compute: async (rec) => {
      // Template choice happens only on a cache miss, so re-running the same input reuses the same script.
      const recent = await recentTemplateIds(ctx.db, input.channelProfileId);
      const seed = seedFrom(hashOf(inputs, ctx.fresh ? ctx.runId : ""));
      const templates = loadTemplates();
      const pinned =
        ctx.llm.pinnedTemplate && templates.find((t) => t.id === ctx.llm.pinnedTemplate!.templateId);
      const template = pinned ?? pickTemplate(templates, recent, seed, input.hookStyle, input.style);
      const hookType = ctx.llm.pinnedTemplate?.hookType ?? pickHookType(template, input.hookStyle, seed);
      rec.log(
        `Narrative template: ${template.id} (avoiding recent: ${recent.join(", ") || "none"}), hook: ${hookType}`,
      );
      const user = renderPrompt(prompt.user, {
        topic: input.topic ?? "(from the source article)",
        angle: research.angle,
        audience: input.audience,
        tone: input.tone,
        language: input.language,
        formatLabel: input.format === "short" ? "vertical short (9:16)" : "long-form YouTube (16:9)",
        templateName: template.name,
        templateId: template.id,
        templateBeats: template.beats,
        templateVoice: template.voice ?? "",
        hookType,
        minWords: budget.min,
        maxWords: budget.max,
        targetWords: budget.target,
        targetSec: input.targetDurationSec,
        cta: input.cta,
        include: input.include,
        avoid: input.avoid,
        outline: input.outline ?? [],
        facts: formatFacts(research),
      });
      return ctx.llm.generateJSON({
        system: prompt.system,
        prompt: user,
        schema: ScriptSchema,
        step: "script",
        model,
        onUsage: rec.onUsage,
        validate: (s) =>
          validateScript(s, {
            templateId: template.id,
            hookType,
            budget,
            avoid: input.avoid,
            factCount: research.facts.length,
          }),
      });
    },
  });
}

export function validateScript(
  s: Script,
  expect: {
    templateId: string;
    hookType: string;
    budget: { min: number; max: number };
    avoid: string[];
    factCount: number;
  },
): string[] {
  const problems: string[] = [];
  // Budget by spoken words: "476" takes as long to say as four words.
  const words = spokenWordCount(s.fullText);
  const written = countWords(s.fullText);
  // Accept a little beyond the asked range before spending a retry.
  const lo = Math.floor(expect.budget.min * 0.93);
  const hi = Math.ceil(expect.budget.max * 1.07);
  if (words < lo || words > hi) {
    const numbers =
      words - written > 3
        ? ` (${written} written, but the numbers alone add ${words - written} spoken words: "476" is read "four hundred seventy six")`
        : "";
    problems.push(
      `fullText runs to ${words} spoken words${numbers}; it must have ${expect.budget.min}–${expect.budget.max}. ${words > hi ? "Cut" : "Add"} about ${Math.abs(words - Math.round((expect.budget.min + expect.budget.max) / 2))} words${words > hi && numbers ? ", or drop some numbers" : ""}.`,
    );
  }
  if (s.templateId !== expect.templateId) problems.push(`templateId must be "${expect.templateId}"`);
  if (s.hookType !== expect.hookType) problems.push(`hookType must be "${expect.hookType}"`);
  if (countWords(s.hook) > 20) problems.push(`hook has ${countWords(s.hook)} words; keep it under 16`);
  if (expect.templateId === "town-rule" && !/^\s*in this (town|world)\b/i.test(s.hook)) {
    problems.push(`The hook must start with "In this town," followed by the rule`);
  }
  if (expect.templateId === "what-if-you" && !/\byou(r)?\b/i.test(s.hook)) {
    problems.push(`The hook must speak to the viewer as "you" (second person)`);
  }
  const joined = [s.hook, ...s.body, s.payoff, s.cta].join(" ");
  if (wordErrorRate(tokenize(joined), tokenize(s.fullText)) > 0.05) {
    problems.push("fullText must be exactly hook + body + payoff + cta joined with spaces");
  }
  for (const a of expect.avoid) {
    if (a.length > 3 && s.fullText.toLowerCase().includes(a.toLowerCase()))
      problems.push(`The script mentions "${a}", which must be avoided`);
  }
  const badRefs = s.factRefs.filter((r) => r >= expect.factCount);
  if (badRefs.length)
    problems.push(`factRefs ${badRefs.join(", ")} don't exist (there are ${expect.factCount} facts)`);
  return problems;
}

function userScript(text: string, cta: string): Script {
  const fullText = text.replace(/\s+/g, " ").trim();
  const sentences = fullText
    .match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g)
    ?.map((x) => x.trim())
    .filter(Boolean) ?? [fullText];
  return {
    templateId: "user-script",
    hookType: "story",
    hook: sentences[0]!,
    body: sentences.length > 2 ? sentences.slice(1, -1) : [sentences[1] ?? sentences[0]!],
    payoff: sentences[sentences.length - 1]!,
    cta,
    fullText,
    factRefs: [],
  };
}
