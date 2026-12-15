/**
 * Scene edits and voice swaps from the web app's editor.
 *
 * An edit rewrites the run's own files (scenes.json, script.json, the visual or stage overrides, the
 * storyboard); the job then runs generate() with keepText, so research, script, scenes, storyboard and
 * meta are used as they are and only what changed is redone:
 * - narration: that scene's voice clip and word timing (both cached per scene elsewhere), the mix, and
 *   every segment whose frames changed: this scene, plus the later scenes when its length changes
 *   (they move on the timeline);
 * - on-screen text (card fields, the scene's label chip, speech bubbles): that scene's segment only.
 * The previous video is kept as final.prev.mp4 by the render step, as with --regen-scene.
 */
import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  KineticVisualSchema,
  STYLE_INFO,
  parseVideoInput,
  type CastMember,
  type KineticVisual,
  type ScenePlan,
  type ScenePlanItem,
  type Script,
  type Sfx,
  type Stage,
  type Style,
  type Transition,
  type VideoInput,
  type VoiceConfig,
} from "@strix/shared";
import { readJson, writeJson } from "./util/fs";
import { normalizeWord, tokenize } from "./util/text";

/** Written by every edit; its presence makes generate() keep the run's text steps (keepText). */
export const EDITS_FILE = "edits.json";

export interface EditLogEntry {
  at: string;
  kind: "edit-scene" | "swap-voice";
  /** 0-based scene index. */
  scene?: number;
  narration?: string;
  onScreenText?: Record<string, string>;
  voice?: VoiceConfig;
}

export function isEdited(dir: string): boolean {
  return fs.existsSync(path.join(dir, EDITS_FILE));
}

export function logEdit(dir: string, entry: EditLogEntry): void {
  const file = path.join(dir, EDITS_FILE);
  const log = fs.existsSync(file) ? readJson<EditLogEntry[]>(file) : [];
  log.push(entry);
  writeJson(file, log);
}

export interface EditIssue {
  path: string;
  message: string;
}

/** A scene edit that can't be applied: field issues, or a scene that doesn't exist. */
export class SceneEditError extends Error {
  constructor(
    message: string,
    readonly issues: EditIssue[] = [],
  ) {
    super(message);
    this.name = "SceneEditError";
  }
}

/** The edit asks for what the scene already says. */
export class NothingChangedError extends SceneEditError {
  constructor() {
    super("Nothing changed: the narration and on-screen text are the same as before");
    this.name = "NothingChangedError";
  }
}

/** visual-overrides.json entry (steps/visuals.ts). */
interface VisualOverride {
  visualPrompt: string;
  onScreenText: string;
  transition: Transition;
  sfx: Sfx;
  visual: KineticVisual;
  count: number;
  history: string[];
}

/** stage-overrides.json entry (steps/storyboard.ts). */
interface StageOverride {
  stage: Stage;
  count: number;
  history: string[];
  source: string;
}

/** Everything one scene is drawn from, as the next render will see it. */
export interface SceneSources {
  index: number;
  style: Style;
  plan: ScenePlanItem;
  /** A regenerated visual (--regen-scene, QA fix) that replaces the plan's. */
  visualOverride: VisualOverride | null;
  /** Story styles: the scene's stage (a re-staged override first) and where it lives. */
  stage: Stage | null;
  stageFrom: "storyboard" | "override" | null;
  cast: CastMember[];
}

const FILES = {
  scenes: "scenes.json",
  script: "script.json",
  visualOverrides: "visual-overrides.json",
  storyboard: "storyboard.json",
  stageOverrides: "stage-overrides.json",
} as const;

const readIf = <T>(file: string): T | null => (fs.existsSync(file) ? readJson<T>(file) : null);

/** Scenes in the run's plan (0 before the scenes step has run). */
export function sceneCount(dir: string): number {
  return readIf<ScenePlan>(path.join(dir, FILES.scenes))?.scenes.length ?? 0;
}

export function loadSceneSources(dir: string, style: Style, index: number): SceneSources {
  const plan = readIf<ScenePlan>(path.join(dir, FILES.scenes));
  if (!plan) throw new SceneEditError("This video has no scene plan yet");
  const scene = plan.scenes[index];
  if (!scene)
    throw new SceneEditError(
      `Scene ${index} does not exist (this video has scenes 0–${plan.scenes.length - 1})`,
    );
  const visualOverride =
    readIf<Record<string, VisualOverride>>(path.join(dir, FILES.visualOverrides))?.[scene.id] ?? null;
  let stage: Stage | null = null;
  let stageFrom: SceneSources["stageFrom"] = null;
  let cast: CastMember[] = [];
  if (STYLE_INFO[style].family === "story") {
    const sb = readIf<{ cast: CastMember[]; scenes: Array<{ id: string; stage: Stage }> }>(
      path.join(dir, FILES.storyboard),
    );
    cast = sb?.cast ?? [];
    const override = readIf<Record<string, StageOverride>>(path.join(dir, FILES.stageOverrides))?.[scene.id];
    if (override) [stage, stageFrom] = [override.stage, "override"];
    else {
      const s = sb?.scenes.find((x) => x.id === scene.id)?.stage;
      if (s) [stage, stageFrom] = [s, "storyboard"];
    }
  }
  return { index, style, plan: scene, visualOverride, stage, stageFrom, cast };
}

/** The visual, label chip and visual prompt the scene renders with (a regenerated visual wins). */
export function effectiveVisual(src: SceneSources): {
  visual: KineticVisual;
  chip: string;
  visualPrompt: string;
} {
  const o = src.visualOverride;
  return o
    ? { visual: o.visual, chip: o.onScreenText, visualPrompt: o.visualPrompt }
    : { visual: src.plan.visual, chip: src.plan.onScreenText, visualPrompt: src.plan.visualPrompt };
}

/** Kinetic styles always draw the scene's card; story styles only when the stage asks for the overlay. */
export function drawsCard(src: SceneSources): boolean {
  return STYLE_INFO[src.style].family !== "story" || Boolean(src.stage?.overlay);
}

/** Card props that aren't on-screen words (icons, image sources, map regions, motion presets). */
const NON_TEXT_KEYS = new Set(["icon", "src", "region", "motion"]);

/** A card's on-screen strings by dotted path: `title`, `bullets.0`, `left.points.1`, `events.2.text`. */
export function cardTextFields(value: unknown, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (v: unknown, at: string) => {
    if (typeof v === "string") out[at] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, at ? `${at}.${i}` : String(i)));
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) if (!NON_TEXT_KEYS.has(k)) walk(x, at ? `${at}.${k}` : k);
    }
  };
  walk(value, prefix);
  return out;
}

/** Speech-bubble keys: `bubble` when the scene has one, `bubble.<cast id>` when it has several. */
export function bubbleKeys(stage: Stage | null): Array<{ key: string; cast: string; text: string }> {
  const withBubble = (stage?.actors ?? []).filter((a) => a.bubble);
  return withBubble.map((a) => ({
    key: withBubble.length === 1 ? "bubble" : `bubble.${a.cast}`,
    cast: a.cast,
    text: a.bubble!.text,
  }));
}

/**
 * The scene's editable on-screen text, by key: the card's fields (when the card is drawn), `chip` (the
 * short label shown with the scene), and speech bubbles. The web editor sends back the keys it changes.
 */
export function sceneTextFields(src: SceneSources): Record<string, string> {
  const { visual, chip } = effectiveVisual(src);
  const out: Record<string, string> = drawsCard(src) ? cardTextFields(visual.props) : {};
  out.chip = chip;
  for (const b of bubbleKeys(src.stage)) out[b.key] = b.text;
  return out;
}

const isBubbleKey = (key: string) => key === "bubble" || key.startsWith("bubble.");

/** The steps an edit makes do new work, in pipeline order. */
export type EditStep = "voice" | "align" | "visuals" | "compose" | "render" | "qa" | "package";

export interface SceneEditPlan {
  index: number;
  /** The new narration, or null when it is unchanged. */
  narration: string | null;
  /** Only the on-screen text fields that change. */
  text: Record<string, string>;
  redo: EditStep[];
  /** Run files the edit rewrites (besides edits.json). */
  files: string[];
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Set `value` at a dotted path (`bullets.0`, `left.points.1`) in a deep copy of `obj`. */
function setPath<T>(obj: T, dotted: string, value: string): T {
  const copy = structuredClone(obj) as Record<string, unknown>;
  const keys = dotted.split(".");
  let node: Record<string, unknown> = copy;
  for (const k of keys.slice(0, -1)) node = node[k] as Record<string, unknown>;
  node[keys[keys.length - 1]!] = value;
  return copy as T;
}

function friendly(issue: z.core.$ZodIssue): string {
  if (issue.code === "too_big" && issue.origin === "string")
    return `At most ${String(issue.maximum)} characters`;
  if (issue.code === "too_small" && issue.origin === "string") return "Can't be empty";
  return issue.message;
}

const CHIP_MAX = 40;
const BUBBLE_MAX = 28;

/** The scene's visual with the card edits applied; throws SceneEditError when a field breaks the card's limits. */
function editedVisual(src: SceneSources, card: Record<string, string>): KineticVisual {
  let visual = effectiveVisual(src).visual;
  for (const [k, v] of Object.entries(card)) visual = setPath(visual, `props.${k}`, v);
  const parsed = KineticVisualSchema.safeParse(visual);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.map((i) => ({
    path: `onScreenText.${i.path.slice(1).join(".")}`,
    message: friendly(i),
  }));
  throw new SceneEditError("The on-screen text doesn't fit the scene's card", issues);
}

/**
 * What an edit changes and which steps it redoes. Pure: validates against the scene as it is now.
 * Throws SceneEditError with field issues (unknown key, text too long, required card text emptied),
 * or NothingChangedError.
 */
export function planSceneEdit(
  src: SceneSources,
  req: { narration?: string; onScreenText?: Record<string, string> },
): SceneEditPlan {
  const issues: EditIssue[] = [];
  const narration = req.narration === undefined ? null : clean(req.narration);
  if (narration === "") issues.push({ path: "narration", message: "Can't be empty" });
  const narrationChanged = narration !== null && narration !== "" && narration !== src.plan.narration;

  const fields = sceneTextFields(src);
  const text: Record<string, string> = {};
  for (const [key, raw] of Object.entries(req.onScreenText ?? {})) {
    if (!(key in fields)) {
      issues.push({
        path: `onScreenText.${key}`,
        message: `Not an on-screen text field of this scene (fields: ${Object.keys(fields).join(", ")})`,
      });
      continue;
    }
    const value = clean(raw);
    if (value !== fields[key]) text[key] = value;
  }
  const card = Object.fromEntries(Object.entries(text).filter(([k]) => k !== "chip" && !isBubbleKey(k)));
  if (Object.keys(card).length) {
    try {
      editedVisual(src, card);
    } catch (e) {
      if (e instanceof SceneEditError) issues.push(...e.issues);
      else throw e;
    }
  }
  if (text.chip !== undefined && text.chip.length > CHIP_MAX)
    issues.push({ path: "onScreenText.chip", message: `At most ${CHIP_MAX} characters` });
  for (const [k, v] of Object.entries(text)) {
    if (isBubbleKey(k) && v.length > BUBBLE_MAX)
      issues.push({
        path: `onScreenText.${k}`,
        message: `At most ${BUBBLE_MAX} characters (leave it empty to remove the bubble)`,
      });
  }
  if (issues.length) throw new SceneEditError("The edit has problems", issues);

  const keys = Object.keys(text);
  if (!narrationChanged && !keys.length) throw new NothingChangedError();
  const visualChanged = keys.some((k) => !isBubbleKey(k));
  const bubblesChanged = keys.some(isBubbleKey);
  const redo: EditStep[] = [
    ...(narrationChanged ? (["voice", "align"] as const) : []),
    ...(visualChanged ? (["visuals"] as const) : []),
    "compose",
    "render",
    "qa",
    "package",
  ];
  const files = new Set<string>();
  if (narrationChanged) [FILES.scenes, FILES.script].forEach((f) => files.add(f));
  if (visualChanged) files.add(src.visualOverride ? FILES.visualOverrides : FILES.scenes);
  if (bubblesChanged) files.add(src.stageFrom === "override" ? FILES.stageOverrides : FILES.storyboard);
  return { index: src.index, narration: narrationChanged ? narration : null, text, redo, files: [...files] };
}

/**
 * The script with one scene's narration replaced, so fullText stays exactly what is spoken. The beats
 * (hook, body, payoff, cta) that contain the old words verbatim are updated too.
 */
export function withNarration(
  script: Script,
  oldText: string,
  newText: string,
  allNarrations: readonly string[],
): Script {
  const swap = (s: string) => (s.includes(oldText) ? s.replace(oldText, () => newText) : s);
  return {
    ...script,
    hook: swap(script.hook),
    body: script.body.map(swap),
    payoff: swap(script.payoff),
    cta: swap(script.cta),
    fullText: script.fullText.includes(oldText) ? swap(script.fullText) : allNarrations.join(" "),
  };
}

/**
 * Apply an edit to the run's files. Returns the plan, or null when the files already say this (a job
 * re-queued after a restart re-applies its edit).
 */
export function applySceneEdit(
  dir: string,
  style: Style,
  index: number,
  req: { narration?: string; onScreenText?: Record<string, string> },
): SceneEditPlan | null {
  const src = loadSceneSources(dir, style, index);
  let plan: SceneEditPlan;
  try {
    plan = planSceneEdit(src, req);
  } catch (e) {
    if (e instanceof NothingChangedError) return null;
    throw e;
  }
  const id = src.plan.id;
  const scenesFile = path.join(dir, FILES.scenes);
  const scenes = readJson<ScenePlan>(scenesFile);
  let scenesChanged = false;

  if (plan.narration !== null) {
    const old = scenes.scenes[index]!.narration;
    const words = new Set(tokenize(plan.narration).map(normalizeWord));
    scenes.scenes[index] = {
      ...scenes.scenes[index]!,
      narration: plan.narration,
      emphasisWords: scenes.scenes[index]!.emphasisWords.filter((w) => words.has(normalizeWord(w))),
    };
    scenesChanged = true;
    const scriptFile = path.join(dir, FILES.script);
    if (fs.existsSync(scriptFile)) {
      writeJson(
        scriptFile,
        withNarration(
          readJson<Script>(scriptFile),
          old,
          plan.narration,
          scenes.scenes.map((s) => s.narration),
        ),
      );
    }
  }

  const card = Object.fromEntries(Object.entries(plan.text).filter(([k]) => k !== "chip" && !isBubbleKey(k)));
  if (Object.keys(card).length || plan.text.chip !== undefined) {
    const visual = Object.keys(card).length ? editedVisual(src, card) : effectiveVisual(src).visual;
    const chip = plan.text.chip ?? effectiveVisual(src).chip;
    if (src.visualOverride) {
      const file = path.join(dir, FILES.visualOverrides);
      const overrides = readJson<Record<string, VisualOverride>>(file);
      overrides[id] = { ...overrides[id]!, visual, onScreenText: chip };
      writeJson(file, overrides);
    } else {
      scenes.scenes[index] = {
        ...scenes.scenes[index]!,
        visual,
        visualType: visual.component,
        onScreenText: chip,
      };
      scenesChanged = true;
    }
  }
  if (scenesChanged) writeJson(scenesFile, scenes);

  const bubbles = Object.entries(plan.text).filter(([k]) => isBubbleKey(k));
  if (bubbles.length && src.stage) {
    const byCast = new Map(bubbleKeys(src.stage).map((b) => [b.key, b.cast]));
    const stage: Stage = {
      ...src.stage,
      actors: src.stage.actors.map((a) => {
        const hit = bubbles.find(([k]) => byCast.get(k) === a.cast);
        if (!hit || !a.bubble) return a;
        const { bubble, ...rest } = a;
        return hit[1] ? { ...rest, bubble: { ...bubble, text: hit[1] } } : rest;
      }),
    };
    if (src.stageFrom === "override") {
      const file = path.join(dir, FILES.stageOverrides);
      const overrides = readJson<Record<string, StageOverride>>(file);
      overrides[id] = { ...overrides[id]!, stage };
      writeJson(file, overrides);
    } else {
      const file = path.join(dir, FILES.storyboard);
      const sb = readJson<{ scenes: Array<{ id: string; stage: Stage }> }>(file);
      sb.scenes = sb.scenes.map((s) => (s.id === id ? { ...s, stage } : s));
      writeJson(file, sb);
    }
  }

  logEdit(dir, {
    at: new Date().toISOString(),
    kind: "edit-scene",
    scene: index,
    ...(plan.narration !== null ? { narration: plan.narration } : {}),
    ...(Object.keys(plan.text).length ? { onScreenText: plan.text } : {}),
  });
  return plan;
}

/** Swap the run's voice (input.json); the script, scenes and storyboard stay. Returns the new input. */
export function applyVoiceSwap(dir: string, voice: VoiceConfig): VideoInput {
  const file = path.join(dir, "input.json");
  const input = { ...parseVideoInput(readJson(file)), voice };
  writeJson(file, input);
  logEdit(dir, { at: new Date().toISOString(), kind: "swap-voice", voice });
  return input;
}
