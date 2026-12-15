import {
  PACING_SCENE_SEC,
  ScenePlanSchema,
  type Research,
  type ScenePlan,
  type Script,
  type VideoInput,
} from "@strix/shared";
import { runStep, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt } from "../prompts";
import { normalizeWord, tokenize, wordErrorRate } from "../util/text";
import { formatFacts } from "./script";

export function sceneCountRange(input: VideoInput): {
  min: number;
  max: number;
  minSec: number;
  maxSec: number;
} {
  const p = PACING_SCENE_SEC[input.pacing];
  return {
    min: Math.max(3, Math.floor(input.targetDurationSec / p.max)),
    max: Math.max(4, Math.ceil(input.targetDurationSec / p.min)),
    minSec: p.min,
    maxSec: p.max,
  };
}

/** Step 3: split narration into scenes and choose a kinetic component + props per scene. */
export async function scenesStep(ctx: JobContext, script: Script, research: Research): Promise<ScenePlan> {
  const { input } = ctx;
  const prompt = loadPrompt("scenes");
  const range = sceneCountRange(input);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: ctx.llmModel,
    fullText: script.fullText,
    facts: research.facts,
    pacing: input.pacing,
    format: input.format,
    language: input.language,
    cta: script.cta,
    targetSec: input.targetDurationSec,
    style: input.style,
  };
  return runStep(ctx, "scenes", {
    inputs,
    version: "1",
    summary: (p) =>
      `${p.scenes.length} scenes · ${new Set(p.scenes.map((s) => s.visual.component)).size} components`,
    compute: async (rec) => {
      const user = renderPrompt(prompt.user, {
        formatLabel: input.format === "short" ? "vertical 9:16 short" : "16:9 long-form",
        fullText: script.fullText,
        pacing: input.pacing,
        sceneMinSec: range.minSec,
        sceneMaxSec: range.maxSec,
        sceneCountMin: range.min,
        sceneCountMax: range.max,
        language: input.language,
        cta: script.cta,
        facts: research.facts.length ? formatFacts(research) : "(none: user script)",
      });
      const plan = await ctx.llm.generateJSON({
        system: prompt.system,
        prompt: user,
        schema: ScenePlanSchema,
        step: "scenes",
        onUsage: rec.onUsage,
        validate: (p) => validateScenePlan(p, script, input.format, range),
      });
      return normalizeScenePlan(plan);
    },
  });
}

export function validateScenePlan(
  plan: ScenePlan,
  script: Script,
  format: VideoInput["format"],
  range: { min: number; max: number },
): string[] {
  const problems: string[] = [];
  const scenes = plan.scenes;
  const narration = scenes.flatMap((s) => tokenize(s.narration));
  const wer = wordErrorRate(tokenize(script.fullText), narration);
  if (wer > 0.04) {
    problems.push(
      `The scenes' narration must copy the script exactly (word error ${(wer * 100).toFixed(0)}%). Every script word, once, in order.`,
    );
  }
  const lo = Math.max(3, Math.floor(range.min * 0.7));
  const hi = Math.ceil(range.max * 1.4);
  if (scenes.length < lo || scenes.length > hi)
    problems.push(`Use ${range.min}–${range.max} scenes (you used ${scenes.length})`);
  const distinct = new Set(scenes.map((s) => s.visual.component)).size;
  const needDistinct = Math.min(format === "short" ? 6 : 8, scenes.length - 1);
  if (distinct < needDistinct)
    problems.push(`Use at least ${needDistinct} different components (you used ${distinct})`);
  for (let i = 2; i < scenes.length; i++) {
    const c = scenes[i]!.visual.component;
    if (c === scenes[i - 1]!.visual.component && c === scenes[i - 2]!.visual.component) {
      problems.push(`Scenes ${i - 1}–${i + 1} all use ${c}; never use a component 3 times in a row`);
    }
  }
  const last = scenes[scenes.length - 1];
  if (last && last.visual.component !== "Outro")
    problems.push("The last scene must use the Outro component with the call to action");
  scenes.slice(0, -1).forEach((s, i) => {
    if (s.visual.component === "Outro") problems.push(`Scene ${i + 1} uses Outro; only the last scene may`);
  });
  return problems;
}

/** Deterministic clean-ups that don't need another LLM round-trip. */
export function normalizeScenePlan(plan: ScenePlan): ScenePlan {
  return {
    scenes: plan.scenes.map((s, i) => {
      const words = new Set(tokenize(s.narration).map(normalizeWord));
      return {
        ...s,
        id: `s${i + 1}`,
        visualType: s.visual.component,
        onScreenText: s.onScreenText.trim(),
        emphasisWords: s.emphasisWords.filter((w) => words.has(normalizeWord(w))),
      };
    }),
  };
}
