import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  AccessorySchema,
  BuildSchema,
  CartoonActionSchema,
  CartoonColorSchema,
  CartoonSetSchema,
  CharacterKindSchema,
  ExpressionSchema,
  FacialHairSchema,
  HairColorSchema,
  HairSchema,
  HandheldPropSchema,
  HeadwearSchema,
  OutfitSchema,
  ScenePropSchema,
  SkinSchema,
  STAGE_X,
  StageActorSchema,
  StagePositionSchema,
  StagePropSchema,
  StageSchema,
  StoryboardSchema,
  STYLE_INFO,
  TimeOfDaySchema,
  type CastMember,
  type KineticVisual,
  type ScenePlan,
  type ScenePlanItem,
  type Script,
  type Stage,
  type StageActor,
  type Storyboard,
  type StoryLook,
  type Style,
} from "@strix/shared";
import { and, eq, scenes as scenesTable, sql } from "@strix/db";
import { runStep, StepRecorder, type JobContext } from "../job";
import { loadPrompt, promptFingerprint, renderPrompt, type PromptVars } from "../prompts";
import { readJson, writeJson } from "../util/fs";
import { normalizeWord, tokenize } from "../util/text";
import { autoStage, autoStoryboard, OVERLAY_COMPONENTS, OWL_NARRATOR, setForText, stageVariant } from "../storyboard-auto";

/** The storyboard step's output: the storyboard plus where each stage came from. */
export interface StoryboardOutput extends Storyboard {
  /** Scene ids whose stage came from the rule-based fallback (QA wants under 20%). */
  fallback: string[];
  /** "llm": the model's storyboard (invalid scenes patched by rules); "fallback": rule-based throughout. */
  source: "llm" | "fallback";
}

export interface StoryboardRules {
  host: "owl" | "none";
}

export const STORYBOARD_LIMITS = { actors: 3, props: 4, bubbleChars: 28, bubbleWords: 5 } as const;

/** Distinct actions a storyboard of `n` scenes should use. */
export function minDistinctActions(n: number): number {
  return Math.min(6, Math.max(2, Math.ceil(n / 2)));
}

/* ---------- Prompt variables ---------- */

const list = (values: readonly string[]) => values.join(", ");

/** The library (sets, actions, props, traits…) straight from the shared schemas, for the prompt. */
export function libraryVars(sceneCount: number): PromptVars {
  return {
    maxActors: STORYBOARD_LIMITS.actors,
    maxProps: STORYBOARD_LIMITS.props,
    bubbleChars: STORYBOARD_LIMITS.bubbleChars,
    minActions: minDistinctActions(sceneCount),
    overlayComponents: list([...OVERLAY_COMPONENTS]),
    sets: list(CartoonSetSchema.options),
    times: list(TimeOfDaySchema.options),
    cameras: list(StageSchema.shape.camera.unwrap().options),
    positions: list(StagePositionSchema.options),
    facings: list(StageActorSchema.shape.facing.unwrap().options),
    actions: list(CartoonActionSchema.options),
    expressions: list(ExpressionSchema.options),
    heldProps: list(HandheldPropSchema.options),
    sceneProps: list(ScenePropSchema.options),
    propSizes: list(StagePropSchema.shape.size.unwrap().options),
    propMotions: list(StagePropSchema.shape.motion.unwrap().options),
    bubbleKinds: list(StageActorSchema.shape.bubble.unwrap().shape.kind.options),
    kinds: list(CharacterKindSchema.options),
    builds: list(BuildSchema.options),
    skins: list(SkinSchema.options),
    hairs: list(HairSchema.options),
    hairColors: list(HairColorSchema.options),
    outfits: list(OutfitSchema.options),
    colors: list(CartoonColorSchema.options),
    headwear: list(HeadwearSchema.options),
    facialHair: list(FacialHairSchema.options),
    accessories: list(AccessorySchema.options),
  };
}

const LOOK_FLAGS: Record<StoryLook, string> = {
  flat: "lookFlat",
  stick: "lookStick",
  pixel: "lookPixel",
  blocky: "lookBlocky",
  lowpoly: "lookLowpoly",
  toon: "lookToon",
};

/** The style's label and look, as prompt flags (the look notes live in the prompt file). */
export function lookVars(style: Style): PromptVars {
  const info = STYLE_INFO[style];
  const look = info.look ?? "flat";
  const vars: PromptVars = { lookLabel: info.label };
  for (const [l, flag] of Object.entries(LOOK_FLAGS)) vars[flag] = l === look;
  return vars;
}

export function formatLabel(format: "short" | "long"): string {
  return format === "short"
    ? "vertical 9:16 short (a tall stage: an overlay card sits in the upper part, the actors stand below it)"
    : "16:9 long-form (a wide stage: the five positions spread out, an overlay card is a side panel)";
}

/** One line of what the kinetic visual shows: the card text an overlay would display. */
export function describeVisual(visual: KineticVisual): string {
  const v = visual;
  switch (v.component) {
    case "TitleCard":
      return `TitleCard "${v.props.title}"`;
    case "BigNumber":
      return `BigNumber "${v.props.prefix ?? ""}${v.props.value}${v.props.suffix ?? ""}: ${v.props.label}"`;
    case "BulletReveal":
      return `BulletReveal: ${v.props.bullets.join(" / ")}`;
    case "QuoteCard":
      return `QuoteCard by ${v.props.author}`;
    case "Comparison":
      return `Comparison ${v.props.left.label} vs ${v.props.right.label}`;
    case "Timeline":
      return `Timeline: ${v.props.events.map((e) => e.label).join(", ")}`;
    case "MapPin":
      return `MapPin (${v.props.region}): ${v.props.pins.map((p) => p.label).join(", ")}`;
    case "BarChart":
      return `BarChart${v.props.title ? ` "${v.props.title}"` : ""}: ${v.props.bars.map((b) => `${b.label} ${b.value}${v.props.unit ?? ""}`).join(", ")}`;
    case "IconGrid":
      return `IconGrid: ${v.props.items.map((i) => i.label).join(", ")}`;
    case "ImageFrame":
      return `ImageFrame "${v.props.caption}"`;
    case "Outro":
      return `Outro "${v.props.cta}"`;
  }
}

function sceneLines(scenes: readonly ScenePlanItem[]): string {
  return scenes
    .map((s) => {
      const overlay = OVERLAY_COMPONENTS.has(s.visual.component) ? " → overlay" : "";
      const sfx = s.sfx !== "none" ? ` · sfx ${s.sfx}` : "";
      return `${s.id} · ~${s.durationHint} s · kinetic visual: ${describeVisual(s.visual)}${overlay}${sfx}\n  Narration: "${s.narration}"`;
    })
    .join("\n");
}

/* ---------- Validation ---------- */

const normWords = (text: string) => tokenize(text).map(normalizeWord).filter(Boolean);

/** True when the bubble's words (2+) appear in the narration in the same order: it repeats the caption. */
export function bubbleRepeatsNarration(bubble: string, narration: string): boolean {
  const b = normWords(bubble);
  if (b.length < 2) return false;
  return ` ${normWords(narration).join(" ")} `.includes(` ${b.join(" ")} `);
}

/** Problems with one scene's stage, prefixed with its label. Shared by the storyboard, regen and patching. */
export function stageProblems(stage: Stage, opts: { castIds: ReadonlySet<string>; narration: string; label: string; first?: boolean }): string[] {
  const { label } = opts;
  const problems: string[] = [];
  if (stage.actors.length > STORYBOARD_LIMITS.actors) problems.push(`${label}: ${stage.actors.length} actors; use at most ${STORYBOARD_LIMITS.actors}`);
  if (opts.first && stage.actors.length === 0) problems.push(`${label}: the first scene (the hook) needs at least one actor`);
  const seenCast = new Set<string>();
  const seenPos = new Set<string>();
  for (const a of stage.actors) {
    if (!opts.castIds.has(a.cast)) problems.push(`${label}: actor "${a.cast}" is not in the cast (${[...opts.castIds].join(", ")})`);
    if (seenCast.has(a.cast)) problems.push(`${label}: ${a.cast} appears twice; a character can only be in one place`);
    if (seenPos.has(a.position)) problems.push(`${label}: two actors stand at "${a.position}"; give each actor its own position`);
    seenCast.add(a.cast);
    seenPos.add(a.position);
    if (a.bubble) {
      const text = a.bubble.text.trim();
      const words = tokenize(text).length;
      if (text.length > STORYBOARD_LIMITS.bubbleChars || words > STORYBOARD_LIMITS.bubbleWords) {
        problems.push(`${label}: bubble "${text}" is too long (${text.length} characters, ${words} words); use 1–5 words, at most ${STORYBOARD_LIMITS.bubbleChars} characters`);
      } else if (bubbleRepeatsNarration(text, opts.narration)) {
        problems.push(`${label}: bubble "${text}" repeats the narration (the captions already show it); use a reaction or drop the bubble`);
      }
    }
  }
  return problems;
}

/** Every problem with a storyboard for this scene plan; fed back to the model on retry. */
export function validateStoryboard(sb: Storyboard, plan: ScenePlan, rules: StoryboardRules): string[] {
  const problems: string[] = [];
  const ids = sb.cast.map((m) => m.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) problems.push(`Cast ids must be unique (repeated: ${[...new Set(dupes)].join(", ")})`);
  if (rules.host === "owl" && !sb.cast.some((m) => m.kind === "owl")) {
    problems.push('The owl host narrates this video: add it to the cast (id "c1", kind "owl", name "The owl (narrator)")');
  }

  const want = plan.scenes.map((s) => s.id);
  const got = sb.scenes.map((s) => s.id);
  if (want.join(",") !== got.join(",")) {
    const missing = want.filter((id) => !got.includes(id));
    const extra = got.filter((id) => !want.includes(id));
    const detail = [missing.length ? `missing ${missing.join(", ")}` : "", extra.length ? `unexpected ${extra.join(", ")}` : "", !missing.length && !extra.length ? "wrong order or repeated ids" : ""]
      .filter(Boolean)
      .join("; ");
    problems.push(`Give exactly one stage per scene, in order: ${want.join(", ")} (${detail})`);
  }

  const castIds = new Set(ids);
  plan.scenes.forEach((scene, i) => {
    const stage = sb.scenes.find((s) => s.id === scene.id)?.stage;
    if (stage) problems.push(...stageProblems(stage, { castIds, narration: scene.narration, label: scene.id, first: i === 0 }));
  });

  const actions = new Set(sb.scenes.flatMap((s) => s.stage.actors.map((a) => a.action)));
  const need = minDistinctActions(plan.scenes.length);
  if (actions.size < need) problems.push(`Use at least ${need} different actions across the video (you used ${actions.size}: ${[...actions].join(", ") || "none"})`);
  // The prompt asks for "never three running"; only four in a row costs a retry.
  for (const id of castIds) {
    const per = sb.scenes.map((s) => s.stage.actors.find((a) => a.cast === id)?.action ?? null);
    for (let i = 3; i < per.length; i++) {
      const a = per[i];
      if (a && a !== "idle" && a === per[i - 1] && a === per[i - 2] && a === per[i - 3]) {
        problems.push(`${id} does "${a}" in ${sb.scenes[i - 3]!.id}–${sb.scenes[i]!.id}; vary the action`);
        break;
      }
    }
  }
  return problems;
}

/* ---------- Normalisation ---------- */

const ANIMALS_HOLD_NOTHING = new Set<CastMember["kind"]>(["dog", "cat", "bird"]);

/**
 * Default facing: walkers face where they go (walk-out: the nearer edge; walk-in and run: in from it);
 * everyone else faces the other actors, or the centre when alone; a lone actor in the middle faces the viewer.
 */
export function facingFor(actor: StageActor, others: readonly StageActor[]): NonNullable<StageActor["facing"]> {
  const x = STAGE_X[actor.position];
  if (actor.action === "walk-out") return x < 0.5 ? "left" : "right";
  if (actor.action === "walk-in" || actor.action === "run") return x < 0.5 ? "right" : "left";
  const target = others.length ? others.reduce((s, o) => s + STAGE_X[o.position], 0) / others.length : 0.5;
  if (Math.abs(target - x) < 0.01) return "front";
  return target > x ? "right" : "left";
}

/**
 * Deterministic clean-ups of one stage: drop actors not in the cast, repeated characters, actors sharing
 * a position and bad bubbles; keep one speaker; fill facing; drop colliding props; no "focus" without a
 * speaker; animals hold nothing.
 */
export function normalizeStage(stage: Stage, cast: readonly CastMember[], narration = ""): Stage {
  const kinds = new Map(cast.map((m) => [m.id, m.kind]));
  const seenCast = new Set<string>();
  const seenPos = new Set<string>();
  let speaker = false;
  const actors: StageActor[] = [];
  for (const raw of stage.actors) {
    if (!kinds.has(raw.cast) || seenCast.has(raw.cast) || seenPos.has(raw.position)) continue;
    if (actors.length >= STORYBOARD_LIMITS.actors) break;
    seenCast.add(raw.cast);
    seenPos.add(raw.position);
    const a: StageActor = { ...raw, speaking: raw.speaking && !speaker };
    speaker ||= a.speaking;
    if (a.holding && ANIMALS_HOLD_NOTHING.has(kinds.get(a.cast)!)) delete a.holding;
    if (a.bubble) {
      const text = a.bubble.text.trim().replace(/\s+/g, " ");
      const ok =
        text.length > 0 &&
        text.length <= STORYBOARD_LIMITS.bubbleChars &&
        tokenize(text).length <= STORYBOARD_LIMITS.bubbleWords &&
        !bubbleRepeatsNarration(text, narration);
      if (ok) a.bubble = { ...a.bubble, text };
      else delete a.bubble;
    }
    actors.push(a);
  }
  for (const a of actors) {
    if (!a.facing) a.facing = facingFor(a, actors.filter((o) => o !== a));
  }
  const propPos = new Set<string>();
  const props = stage.props.filter((p) => {
    if (propPos.has(p.position)) return false;
    propPos.add(p.position);
    return true;
  });
  const camera = stage.camera === "focus" && !speaker ? "zoom-in" : stage.camera;
  return { ...stage, camera, actors, props: props.slice(0, STORYBOARD_LIMITS.props) };
}

/** Scenes in plan order and every stage normalised; cast ids made unique. */
export function normalizeStoryboard(sb: Storyboard, plan: ScenePlan): Storyboard {
  const cast = sb.cast.filter((m, i) => sb.cast.findIndex((o) => o.id === m.id) === i);
  const byId = new Map(sb.scenes.map((s) => [s.id, s.stage]));
  return {
    cast,
    scenes: plan.scenes.flatMap((scene) => {
      const stage = byId.get(scene.id);
      return stage ? [{ id: scene.id, stage: normalizeStage(stage, cast, scene.narration) }] : [];
    }),
  };
}

/**
 * Keep what the model got right, re-stage the rest by rules: missing or invalid scenes are cleaned up
 * first, and replaced with a rule-based stage only if they still break a rule. Returns the patched ids.
 */
export function patchStoryboard(sb: Storyboard, plan: ScenePlan, opts: StoryboardRules & { topic: string }): { storyboard: Storyboard; patched: string[] } {
  let cast = sb.cast.filter((m, i) => sb.cast.findIndex((o) => o.id === m.id) === i);
  if (opts.host === "owl" && !cast.some((m) => m.kind === "owl")) {
    const used = new Set(cast.map((m) => m.id));
    let n = cast.length + 1;
    while (used.has(`c${n}`)) n++;
    cast = [{ ...OWL_NARRATOR, id: `c${n}` }, ...cast].slice(0, 6);
  }
  const castIds = new Set(cast.map((m) => m.id));
  const byId = new Map(sb.scenes.map((s) => [s.id, s.stage]));
  const topicSet = setForText(opts.topic) ?? setForText(plan.scenes.map((s) => s.narration).join(" ")) ?? "modern-city";
  const patched: string[] = [];
  const scenes: Storyboard["scenes"] = [];
  plan.scenes.forEach((scene, index) => {
    const raw = byId.get(scene.id);
    const cleaned = raw ? normalizeStage(raw, cast, scene.narration) : null;
    // Clean-up may only trim a stage: one that lost all its actors is re-staged instead.
    const emptied = raw && cleaned && raw.actors.length > 0 && cleaned.actors.length === 0;
    const ok = cleaned && !emptied && stageProblems(cleaned, { castIds, narration: scene.narration, label: scene.id, first: index === 0 }).length === 0;
    if (ok) {
      scenes.push({ id: scene.id, stage: cleaned });
    } else {
      const prev = scenes[index - 1]?.stage ?? null;
      scenes.push({ id: scene.id, stage: normalizeStage(autoStage(scene, { index, count: plan.scenes.length, cast, prev, topicSet }), cast, scene.narration) });
      patched.push(scene.id);
    }
  });
  return { storyboard: { cast, scenes }, patched };
}

/** The rule-based storyboard, normalised like model output. */
export function fallbackStoryboard(plan: ScenePlan, opts: StoryboardRules & { topic: string }): Storyboard {
  return normalizeStoryboard(autoStoryboard(plan.scenes, { topic: opts.topic, host: opts.host }), plan);
}

/* ---------- The step ---------- */

export function storyboardTopic(ctx: JobContext, script: Script): string {
  return ctx.input.topic ?? script.hook;
}

/**
 * Story styles: the cast and a stage per scene. Needs only the scene plan, so the orchestrator runs it
 * alongside voice + align. Two model attempts; then invalid scenes are patched by rules, or the whole
 * storyboard comes from rules (with a warning).
 */
export async function storyboardStep(ctx: JobContext, plan: ScenePlan, script: Script): Promise<StoryboardOutput> {
  const { input } = ctx;
  const prompt = loadPrompt("storyboard");
  const host: StoryboardRules["host"] = input.host?.character === "owl" ? "owl" : "none";
  const topic = storyboardTopic(ctx, script);
  const inputs = {
    prompt: promptFingerprint(prompt),
    provider: ctx.llm.name,
    model: ctx.llmModel,
    plan: plan.scenes,
    script: script.fullText,
    language: input.language,
    format: input.format,
    style: input.style,
    host,
    topic,
  };
  return runStep(ctx, "storyboard", {
    inputs,
    version: "1",
    // A rule-based result after a failed model call stays out of the shared cache: a new run asks the
    // model again, while resuming this job (e.g. --regen-scene) keeps it.
    cacheIf: (s) => s.fallback.length === 0,
    summary: (s) => {
      const sets = new Set(s.scenes.map((x) => x.stage.set)).size;
      const actions = new Set(s.scenes.flatMap((x) => x.stage.actors.map((a) => a.action))).size;
      const fb = s.fallback.length ? ` · ${s.fallback.length}/${s.scenes.length} staged by rules` : "";
      return `${s.cast.length} characters · ${sets} sets · ${actions} actions${fb}`;
    },
    compute: async (rec) => {
      const rules: StoryboardRules = { host };
      const seen: { last: Storyboard | null } = { last: null };
      try {
        const sb = await ctx.llm.generateJSON({
          system: renderPrompt(prompt.system, libraryVars(plan.scenes.length)),
          prompt: renderPrompt(prompt.user, {
            ...lookVars(input.style),
            formatLabel: formatLabel(input.format),
            topic,
            language: input.language,
            owl: host === "owl",
            sceneCount: plan.scenes.length,
            sceneIds: plan.scenes.map((s) => s.id).join(", "),
            scenes: sceneLines(plan.scenes),
          }),
          schema: StoryboardSchema,
          step: "storyboard",
          // Fixture files hold one storyboard per host ("default", "owl").
          fixtureKey: host === "owl" ? "owl" : "default",
          maxRetries: 1,
          onUsage: rec.onUsage,
          validate: (s) => {
            seen.last = s;
            return validateStoryboard(s, plan, rules);
          },
        });
        return { ...normalizeStoryboard(sb, plan), fallback: [], source: "llm" as const };
      } catch (err) {
        const reason = (err as Error).message.split("\n").slice(0, 3).join(" ").replace(/\s+/g, " ").slice(0, 240);
        if (seen.last) {
          const { storyboard, patched } = patchStoryboard(seen.last, plan, { ...rules, topic });
          rec.log(`Storyboard still had problems after 2 attempts (${reason}); ${patched.length}/${plan.scenes.length} scene(s) staged by rules`, "warn");
          return { ...storyboard, fallback: patched, source: "llm" as const };
        }
        rec.log(`Storyboard failed (${reason}); using the rule-based storyboard for all ${plan.scenes.length} scenes`, "warn");
        return { ...fallbackStoryboard(plan, { ...rules, topic }), fallback: plan.scenes.map((s) => s.id), source: "fallback" as const };
      }
    },
  });
}

/* ---------- Per-scene overrides (--regen-scene, QA auto-fix) ---------- */

export interface StageOverride {
  stage: Stage;
  count: number;
  /** One-line summaries of the stages already used for this scene. */
  history: string[];
  /** "llm": re-staged by the model; "variant": deterministic variant (fixture mode); "fallback": the model failed. */
  source: "llm" | "variant" | "fallback";
}
export type StageOverrides = Record<string, StageOverride>;

function stageOverridesPath(ctx: JobContext): string {
  return path.join(ctx.dir, "stage-overrides.json");
}

export function loadStageOverrides(ctx: JobContext): StageOverrides {
  const p = stageOverridesPath(ctx);
  return fs.existsSync(p) ? readJson<StageOverrides>(p) : {};
}

/** The storyboard with re-staged scenes swapped in (and the fallback list updated to match). */
export function applyStageOverrides(sb: StoryboardOutput, overrides: StageOverrides): StoryboardOutput {
  const fallback = sb.scenes
    .map((s) => s.id)
    .filter((id) => (overrides[id] ? overrides[id]!.source === "fallback" : sb.fallback.includes(id)));
  return {
    ...sb,
    scenes: sb.scenes.map((s) => (overrides[s.id] ? { id: s.id, stage: overrides[s.id]!.stage } : s)),
    fallback,
  };
}

/** "market/day/zoom-in: c1 explain@left, c2 shocked@right; props coin-pile" */
export function stageSummary(stage: Stage): string {
  const actors = stage.actors.map((a) => `${a.cast} ${a.action}@${a.position}`).join(", ") || "no actors";
  const props = stage.props.length ? `; props ${stage.props.map((p) => p.kind).join(", ")}` : "";
  return `${stage.set}/${stage.time}/${stage.camera}: ${actors}${props}`;
}

/** Same set, camera, actors and props in the same places? (Facing and bubbles alone don't count.) */
export function sameStaging(a: Stage, b: Stage): boolean {
  const key = (s: Stage) =>
    JSON.stringify([
      s.set,
      s.camera,
      [...s.actors].map((x) => `${x.cast}:${x.position}:${x.action}:${x.expression}:${x.holding ?? ""}`).sort(),
      [...s.props].map((p) => `${p.kind}:${p.position}`).sort(),
    ]);
  return key(a) === key(b);
}

const StageRegenSchema = z.object({ stage: StageSchema });

/**
 * Give one scene a different staging and store it as an override (stage-overrides.json), so only that
 * scene's segment re-renders. The cast stays fixed. Fixture mode (and a failing model) use a
 * deterministic variant instead of a model call.
 */
export async function restageScene(ctx: JobContext, plan: ScenePlan, storyboard: StoryboardOutput, index: number, reason: string): Promise<void> {
  const scene = plan.scenes[index];
  const current = storyboard.scenes.find((s) => s.id === scene?.id)?.stage;
  if (!scene || !current) throw new Error(`Scene ${index + 1} does not exist (this video has ${plan.scenes.length} scenes)`);
  const overrides = loadStageOverrides(ctx);
  const prev = overrides[scene.id];
  const count = (prev?.count ?? 0) + 1;
  const history = [...(prev?.history ?? []), stageSummary(current)];
  const cast = storyboard.cast;
  const castIds = new Set(cast.map((m) => m.id));
  const rec = new StepRecorder(ctx, "storyboard");
  rec.log(`Re-staging scene ${index + 1} (${reason})`);
  const started = Date.now();

  const variant = () => normalizeStage(stageVariant(current, cast, count), cast, scene.narration);
  let stage: Stage;
  let source: StageOverride["source"];
  if (ctx.llm.name === "fixture") {
    stage = variant();
    source = "variant";
  } else {
    try {
      const sb = loadPrompt("storyboard");
      const regen = loadPrompt("stage-regen");
      const neighbour = (j: number) => {
        const s = storyboard.scenes[j];
        return s ? stageSummary(s.stage) : "none";
      };
      const out = await ctx.llm.generateJSON({
        system: `${renderPrompt(sb.system, libraryVars(plan.scenes.length))}\n\n${regen.system}`,
        prompt: renderPrompt(regen.user, {
          sceneNumber: index + 1,
          sceneCount: plan.scenes.length,
          sceneId: scene.id,
          formatLabel: formatLabel(ctx.input.format),
          lookLabel: STYLE_INFO[ctx.input.style].label,
          narration: scene.narration,
          visual: describeVisual(scene.visual) + (OVERLAY_COMPONENTS.has(scene.visual.component) ? " (overlay suggested)" : ""),
          language: ctx.input.language,
          cast: cast.map((m) => `- ${m.id}: ${m.name} (${m.kind}${m.kind === "person" ? `, ${m.outfit}` : ""})`).join("\n"),
          currentStage: JSON.stringify(current),
          tried: prev?.history ?? [],
          prevStage: neighbour(index - 1),
          nextStage: neighbour(index + 1),
        }),
        schema: StageRegenSchema,
        step: "stage-regen",
        fixtureKey: `${scene.id}#${count}`,
        maxRetries: 1,
        onUsage: rec.onUsage,
        validate: (r) => {
          const problems = stageProblems(r.stage, { castIds, narration: scene.narration, label: scene.id, first: index === 0 });
          const fresh = normalizeStage(r.stage, cast, scene.narration);
          if (sameStaging(fresh, current)) problems.push("The new stage is the same as the current one: change the actions, positions, camera or props");
          return problems;
        },
      });
      stage = normalizeStage(out.stage, cast, scene.narration);
      source = "llm";
    } catch (err) {
      rec.log(`Re-staging scene ${index + 1} by rules: ${(err as Error).message.split("\n")[0]}`, "warn");
      stage = variant();
      source = "fallback";
    }
  }

  overrides[scene.id] = { stage, count, history, source };
  writeJson(stageOverridesPath(ctx), overrides);
  rec.log(`Scene ${index + 1}: ${stageSummary(current)} → ${stageSummary(stage)}`);
  ctx.stepLog.push({
    step: "storyboard", status: "succeeded", inputHash: `restage:${scene.id}:${count}`,
    durationMs: Date.now() - started, tokensIn: rec.usage.reduce((s, u) => s + u.inputTokens, 0),
    tokensOut: rec.usage.reduce((s, u) => s + u.outputTokens, 0), cacheReadTokens: 0,
    costUsd: rec.usage.reduce((s, u) => s + u.costUsd, 0), attempts: rec.usage.length, llmCalls: rec.usage.length,
    note: `restage scene ${index + 1} (${source}): ${reason}`,
  });
  // Same count as kinetic regenerations (the scene row exists once the video has been packaged).
  await ctx.db
    .update(scenesTable)
    .set({ regeneratedCount: sql`${scenesTable.regeneratedCount} + 1` })
    .where(and(eq(scenesTable.videoId, ctx.runId), eq(scenesTable.idx, index)));
}

