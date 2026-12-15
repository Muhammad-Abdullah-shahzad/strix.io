/**
 * Helpers to assemble `VideoProps` from a list of scenes — used by the Studio fixtures/previews and
 * handy for engine tests. Pure (Node-safe).
 */
import {
  autoHostPoses,
  CastMemberSchema,
  DIMENSIONS,
  StageSchema,
  FPS,
  resolveCaptionLook,
  THEMES,
  type CaptionConfig,
  type Format,
  type HostPose,
  type KineticVisual,
  type Sfx,
  type StoryLook,
  type Style,
  type Theme,
  type Transition,
  type VideoProps,
  type VideoScene,
  type WordTiming,
} from "@strix/shared";
import { normalizeWord } from "../captions/paginate";

/** A scene stage / cast member as written by hand (schema defaults filled in by buildVideoProps). */
export type StageInput = (typeof StageSchema)["_input"];
export type CastMemberInput = (typeof CastMemberSchema)["_input"];

export type SceneSpec = {
  narration: string;
  seconds: number;
  visual: KineticVisual;
  onScreenText?: string;
  emphasisWords?: string[];
  transition?: Transition;
  sfx?: Sfx;
  hostPose?: HostPose;
  /** cartoon-story: the scene's stage (needs `cast` on the input). */
  stage?: StageInput;
};

export type BuildVideoPropsInput = {
  scenes: SceneSpec[];
  format?: Format;
  width?: number;
  height?: number;
  fps?: number;
  /** A Theme, or the id of one of the starter THEMES. */
  theme?: Theme | string;
  captions?: Partial<CaptionConfig>;
  seed?: number;
  watermark?: string | null;
  handle?: string | null;
  audioSrc?: string | null;
  /** Add the owl host (poses picked automatically unless a scene sets `hostPose`). */
  host?: boolean;
  /** Story styles: the recurring characters (scenes then draw their `stage`). */
  cast?: CastMemberInput[];
  /** Story styles: which 2D/3D art draws the stages (default flat). */
  storyLook?: StoryLook;
  /** Defaults to "cartoon-story" with a cast, else "kinetic-explainer". */
  style?: Style;
};

/**
 * Synthetic word timings: the narration's words spread evenly across [startMs, endMs] (slightly
 * weighted by word length, with small pauses after punctuation).
 */
export function synthesizeWords(
  narration: string,
  sceneIndex: number,
  startMs: number,
  endMs: number,
  emphasisWords: readonly string[] = [],
): WordTiming[] {
  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lead = Math.min(150, (endMs - startMs) * 0.05);
  const tail = Math.min(300, (endMs - startMs) * 0.08);
  const span = Math.max(1, endMs - startMs - lead - tail);
  const weights = words.map((w) => 2.5 + Math.min(w.length, 10) * 0.5 + (/[.!?,;:]$/.test(w) ? 1.6 : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  const emphasis = new Set(emphasisWords.map(normalizeWord));
  let t = startMs + lead;
  return words.map((text, i) => {
    const slot = ((weights[i] ?? 1) / total) * span;
    const pause = /[.!?,;:]$/.test(text) ? slot * 0.3 : slot * 0.08;
    const w: WordTiming = {
      text,
      startMs: Math.round(t),
      endMs: Math.round(t + slot - pause),
      sceneIndex,
      ...(emphasis.has(normalizeWord(text)) ? { emphasis: true } : {}),
    };
    t += slot;
    return w;
  });
}

const pickTheme = (theme: Theme | string | undefined): Theme => {
  if (theme && typeof theme === "object") return theme;
  const found = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  if (!found) throw new Error("No themes defined in @strix/shared");
  return found;
};

/** Build complete, schema-valid `VideoProps` from scene specs (startFrame/duration/words computed). */
export function buildVideoProps(input: BuildVideoPropsInput): VideoProps {
  const format = input.format ?? "short";
  const dims = DIMENSIONS[format];
  const width = input.width ?? dims.width;
  const height = input.height ?? dims.height;
  const fps = input.fps ?? FPS;
  const scenes: VideoScene[] = [];
  const words: WordTiming[] = [];
  let frame = 0;
  input.scenes.forEach((s, index) => {
    const durationInFrames = Math.max(1, Math.round(s.seconds * fps));
    scenes.push({
      id: `s${index + 1}`,
      index,
      startFrame: frame,
      durationInFrames,
      visual: s.visual,
      onScreenText: s.onScreenText ?? "",
      emphasisWords: s.emphasisWords ?? [],
      transition: s.transition ?? "cut",
      sfx: s.sfx ?? "none",
      ...(s.stage ? { stage: StageSchema.parse(s.stage) } : {}),
    });
    const startMs = (frame / fps) * 1000;
    const endMs = ((frame + durationInFrames) / fps) * 1000;
    words.push(...synthesizeWords(s.narration, index, startMs, endMs, s.emphasisWords));
    frame += durationInFrames;
  });
  if (input.host) {
    const auto = autoHostPoses(
      input.scenes.map((s) => ({
        component: s.visual.component,
        sfx: s.sfx ?? "none",
        narration: s.narration,
      })),
    );
    scenes.forEach((scene, i) => {
      scene.hostPose = input.scenes[i]?.hostPose ?? auto[i];
    });
  }
  const cast = input.cast?.map((c) => CastMemberSchema.parse(c));
  const style = input.style ?? (cast ? "cartoon-story" : "kinetic-explainer");
  return {
    format,
    style,
    width,
    height,
    fps,
    durationInFrames: Math.max(1, frame),
    theme: pickTheme(input.theme),
    scenes,
    words,
    captions: {
      position: "center",
      highlightWords: true,
      ...input.captions,
      style: resolveCaptionLook(style, input.captions?.style),
    },
    audioSrc: input.audioSrc ?? null,
    watermark: input.watermark ?? null,
    handle: input.handle ?? null,
    seed: input.seed ?? 7,
    host: input.host ? { character: "owl" } : null,
    voiceLevels: null,
    ...(cast ? { cast } : {}),
    ...(input.storyLook ? { storyLook: input.storyLook } : {}),
  };
}
