import fs from "node:fs";
import path from "node:path";
import {
  VisualRegenSchema,
  type KineticVisual,
  type Research,
  type ScenePlan,
  type Sfx,
  type Transition,
  type VisualRegen,
} from "@strix/shared";
import { and, eq, scenes as scenesTable, sql } from "@strix/db";
import { runStep, StepRecorder, type JobContext } from "../job";
import { loadRunProduct } from "../product/steps";
import { loadPrompt, renderPrompt } from "../prompts";
import { readJson, writeJson } from "../util/fs";
import { formatFacts } from "./script";

export interface VisualsOutput {
  scenes: Array<{
    index: number;
    id: string;
    visual: KineticVisual;
    onScreenText: string;
    transition: Transition;
    sfx: Sfx;
    emphasisWords: string[];
    regenCount: number;
    warnings: string[];
  }>;
}

interface Override extends VisualRegen {
  count: number;
  history: string[];
}
type Overrides = Record<string, Override>;

function overridesPath(ctx: JobContext): string {
  return path.join(ctx.dir, "visual-overrides.json");
}

export function loadOverrides(ctx: JobContext): Overrides {
  const p = overridesPath(ctx);
  return fs.existsSync(p) ? readJson<Overrides>(p) : {};
}

/** Step 6: the per-scene visual (kinetic props now; stock clips / generated images in Phase 2). */
export async function visualsStep(ctx: JobContext, plan: ScenePlan): Promise<VisualsOutput> {
  const overrides = loadOverrides(ctx);
  // Product videos: ImageFrame may name the run's own pictures by id (src/product).
  const productImages =
    ctx.input.scriptMode === "ai-product" ? (loadRunProduct(ctx.dir)?.images.map((i) => i.id) ?? []) : [];
  return runStep(ctx, "visuals", {
    inputs: {
      plan: plan.scenes,
      overrides,
      image: ctx.cfg.env.IMAGE_PROVIDER,
      style: ctx.input.style,
      ...(productImages.length ? { productImages } : {}),
    },
    version: "1",
    summary: (v) => {
      const regen = v.scenes.filter((s) => s.regenCount > 0).length;
      const kinds = new Set(v.scenes.map((s) => s.visual.component)).size;
      return `${kinds} component types` + (regen ? ` · ${regen} regenerated` : "");
    },
    compute: async (rec) => {
      const out: VisualsOutput["scenes"] = [];
      for (const [i, scene] of plan.scenes.entries()) {
        const o = overrides[scene.id];
        const effective = o
          ? {
              ...scene,
              visual: o.visual,
              visualType: o.visual.component,
              visualPrompt: o.visualPrompt,
              onScreenText: o.onScreenText,
              transition: o.transition,
              sfx: o.sfx,
            }
          : scene;
        const { visual, warnings } = await ctx.visuals.prepare(effective, {
          imageProvider: ctx.cfg.env.IMAGE_PROVIDER,
          productImages,
        });
        warnings.forEach((w) => rec.log(w, "warn"));
        out.push({
          index: i,
          id: scene.id,
          visual,
          onScreenText: effective.onScreenText,
          transition: effective.transition,
          sfx: effective.sfx,
          emphasisWords: scene.emphasisWords,
          regenCount: o?.count ?? 0,
          warnings,
        });
      }
      return { scenes: out };
    },
  });
}

/**
 * Ask the LLM for a different visual for one scene and store it as an override.
 * Used by `--regen-scene N` and by the QA auto-fix loop. Only steps 6–8 re-run for that scene.
 */
export async function regenerateSceneVisual(
  ctx: JobContext,
  plan: ScenePlan,
  research: Research,
  index: number,
  reason: string,
): Promise<void> {
  const scene = plan.scenes[index];
  if (!scene)
    throw new Error(`Scene ${index + 1} does not exist (this video has ${plan.scenes.length} scenes)`);
  const overrides = loadOverrides(ctx);
  const prev = overrides[scene.id];
  const current: KineticVisual = prev?.visual ?? scene.visual;
  const history = [...(prev?.history ?? []), current.component];
  const isLast = index === plan.scenes.length - 1;
  const neighbour = (j: number) =>
    plan.scenes[j] ? (overrides[plan.scenes[j]!.id]?.visual ?? plan.scenes[j]!.visual).component : "none";
  const prompt = loadPrompt("visual-regen");
  const rec = new StepRecorder(ctx, "visuals");
  rec.log(`Regenerating the visual for scene ${index + 1} (${reason})`);
  const started = Date.now();

  const regen = await ctx.llm.generateJSON({
    system: prompt.system,
    prompt: renderPrompt(prompt.user, {
      sceneNumber: index + 1,
      sceneCount: plan.scenes.length,
      narration: scene.narration,
      currentVisual: JSON.stringify(current, null, 2),
      prevComponent: neighbour(index - 1),
      nextComponent: neighbour(index + 1),
      avoidComponents: isLast ? [] : history,
      facts: research.facts.length ? formatFacts(research) : "(none)",
    }),
    schema: VisualRegenSchema,
    step: "visual-regen",
    fixtureKey: `${scene.id}#${(prev?.count ?? 0) + 1}`,
    onUsage: rec.onUsage,
    validate: (r) => {
      const problems: string[] = [];
      if (isLast && r.visual.component !== "Outro") problems.push("This is the last scene: use Outro");
      if (!isLast && r.visual.component === "Outro") problems.push("Only the last scene may use Outro");
      if (JSON.stringify(r.visual) === JSON.stringify(current))
        problems.push("The new visual is identical to the current one");
      return problems;
    },
  });

  overrides[scene.id] = { ...regen, count: (prev?.count ?? 0) + 1, history };
  writeJson(overridesPath(ctx), overrides);
  const tokens = rec.usage.reduce((s, u) => s + u.inputTokens + u.outputTokens, 0);
  rec.log(
    `Scene ${index + 1}: ${current.component} → ${regen.visual.component} (${Date.now() - started} ms, ${tokens} tokens)`,
  );
  ctx.stepLog.push({
    step: "visuals",
    status: "succeeded",
    inputHash: `regen:${scene.id}:${overrides[scene.id]!.count}`,
    durationMs: Date.now() - started,
    tokensIn: rec.usage.reduce((s, u) => s + u.inputTokens, 0),
    tokensOut: rec.usage.reduce((s, u) => s + u.outputTokens, 0),
    cacheReadTokens: 0,
    costUsd: rec.usage.reduce((s, u) => s + u.costUsd, 0),
    attempts: rec.usage.length,
    llmCalls: rec.usage.length,
    note: `regen scene ${index + 1}: ${reason}`,
  });
  await ctx.db
    .update(scenesTable)
    .set({
      regeneratedCount: sql`${scenesTable.regeneratedCount} + 1`,
      visualType: regen.visual.component,
      visualPropsJson: regen.visual.props,
    })
    .where(and(eq(scenesTable.videoId, ctx.runId), eq(scenesTable.idx, index)));
}
