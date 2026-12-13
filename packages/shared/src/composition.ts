import { z } from "zod";
import { FormatSchema, StyleSchema, VideoCaptionsSchema } from "./input";
import { KineticVisualSchema, SfxSchema, TransitionSchema } from "./visuals";
import { WordTimingSchema } from "./pipeline";
import { HostPoseSchema } from "./host";
import { CastMemberSchema, StageSchema } from "./cartoon";
import { StoryLookSchema } from "./input";

/** Colours and fonts for one video. packages/video owns the look; the engine only picks a palette. */
export const ThemeSchema = z.object({
  id: z.string(),
  background: z.string(),
  backgroundAlt: z.string(),
  surface: z.string(),
  text: z.string(),
  textMuted: z.string(),
  accent: z.string(),
  accentAlt: z.string(),
  /** Font family names registered in packages/video/src/fonts.ts */
  fontDisplay: z.string(),
  fontBody: z.string(),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const VideoSceneSchema = z.object({
  id: z.string(),
  index: z.number().int().min(0),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().min(1),
  visual: KineticVisualSchema,
  onScreenText: z.string(),
  emphasisWords: z.array(z.string()),
  transition: TransitionSchema,
  sfx: SfxSchema,
  /** What the host does in this scene (only used when VideoProps.host is set). */
  hostPose: HostPoseSchema.optional(),
  /** cartoon-story: the scene's set, actors, props and camera. */
  stage: StageSchema.optional(),
});
export type VideoScene = z.infer<typeof VideoSceneSchema>;

/**
 * Input props of the `StrixVideo` Remotion composition.
 * Frame size, fps and duration come from these props via calculateMetadata.
 */
export const VideoPropsSchema = z.object({
  format: FormatSchema,
  style: StyleSchema,
  width: z.number().int(),
  height: z.number().int(),
  fps: z.number().int(),
  durationInFrames: z.number().int().min(1),
  theme: ThemeSchema,
  scenes: z.array(VideoSceneSchema).min(1),
  /** Word timings for captions, in ms from video start, sorted. */
  words: z.array(WordTimingSchema),
  captions: VideoCaptionsSchema,
  /** Narration+music mix for previews (Studio/Player). Null when rendering: audio is muxed afterwards by FFmpeg. */
  audioSrc: z.string().nullable(),
  /** Watermark text (free tier), or null. */
  watermark: z.string().nullable(),
  /** Brand handle shown on the outro, if any. */
  handle: z.string().nullable(),
  /** Deterministic seed for background variation. */
  seed: z.number().int(),
  /** Animated host character, or null/absent for none. */
  host: z.object({ character: z.literal("owl") }).nullable().optional(),
  /**
   * Narration loudness per video frame (0–100), used for the host's lip sync. Without it the host
   * moves its beak from the word timings instead.
   */
  voiceLevels: z.array(z.number().int().min(0).max(100)).nullable().optional(),
  /** cartoon-story: the recurring characters (StageActor.cast refers to CastMember.id). */
  cast: z.array(CastMemberSchema).optional(),
  /** Story styles: which art pack draws the stages (flat, stick, pixel: 2D; blocky, lowpoly, toon: 3D). Default flat. */
  storyLook: StoryLookSchema.optional(),
});
export type VideoProps = z.infer<typeof VideoPropsSchema>;

/** Input props of the `StrixThumbnail` composition (rendered with renderStill). */
export const ThumbnailPropsSchema = z.object({
  format: FormatSchema,
  width: z.number().int(),
  height: z.number().int(),
  theme: ThemeSchema,
  /** 2–5 punchy words. */
  text: z.string(),
  kicker: z.string().nullable(),
  /** The hero scene's visual, drawn behind/beside the text. */
  visual: KineticVisualSchema.nullable(),
  seed: z.number().int(),
  /** Host character to feature on the thumbnail, if the video has one. */
  host: z.object({ character: z.literal("owl") }).nullable().optional(),
  /** cartoon-story: the hero scene's stage and the cast, drawn behind the text. */
  stage: StageSchema.nullable().optional(),
  cast: z.array(CastMemberSchema).optional(),
  storyLook: StoryLookSchema.optional(),
});
export type ThumbnailProps = z.infer<typeof ThumbnailPropsSchema>;

export const COMPOSITION_IDS = { video: "StrixVideo", thumbnail: "StrixThumbnail" } as const;
