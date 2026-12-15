import { z } from "zod";
import { FormatSchema, StyleSchema, VideoCaptionsSchema } from "./input";
import { KineticVisualSchema, SfxSchema, TransitionSchema } from "./visuals";
import { WordTimingSchema } from "./pipeline";
import { HostPoseSchema } from "./host";
import { CastMemberSchema, StageSchema } from "./cartoon";
import { StoryLookSchema } from "./input";
import { ProductFormSchema } from "./product";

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

/**
 * Product videos (docs/decisions/phase-5.md §8): the product's name, price and the run's own pictures.
 * `file` is a path under the render's public folder (staticFile), never a URL: the engine copies the
 * pictures into a per-render folder, so the renderer loads them offline and nothing else is reachable.
 */
export const ProductVisualSchema = z.object({
  name: z.string(),
  price: z.string().nullable(),
  /**
   * Words from the product's page for its screen when it has no picture (a laptop, monitor or phone shows
   * its name, tagline, feature names and call to action instead of a blank glow).
   */
  tagline: z.string().nullable().optional(),
  features: z.array(z.string()).max(4).optional(),
  cta: z.string().nullable().optional(),
  /** How the 3D story looks draw the product (held, on its stand, on a screen). */
  form: ProductFormSchema.default("box"),
  images: z.array(
    z.object({
      id: z.string().regex(/^p[1-8]$/),
      file: z.string().regex(/^product\/[a-z0-9-]+\.(jpg|png|webp)$/),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      /** Content hash, so a changed picture changes the scene's render cache key. */
      hash: z.string(),
    }),
  ),
});
export type ProductVisual = z.infer<typeof ProductVisualSchema>;

/** How a product video shows the product in one scene: the big hero (kinetic: first and last), or the card over a story stage. */
export const ProductShotSchema = z.enum(["hero", "card"]);
export type ProductShot = z.infer<typeof ProductShotSchema>;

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
  /** Product videos: draw the product hero (kinetic) or the product card over the stage (story styles). */
  productShot: ProductShotSchema.optional(),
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
  host: z
    .object({ character: z.literal("owl") })
    .nullable()
    .optional(),
  /**
   * Narration loudness per video frame (0–100), used for the host's lip sync. Without it the host
   * moves its beak from the word timings instead.
   */
  voiceLevels: z.array(z.number().int().min(0).max(100)).nullable().optional(),
  /** cartoon-story: the recurring characters (StageActor.cast refers to CastMember.id). */
  cast: z.array(CastMemberSchema).optional(),
  /** Story styles: which art pack draws the stages (flat, stick, pixel: 2D; blocky, lowpoly, toon: 3D). Default flat. */
  storyLook: StoryLookSchema.optional(),
  /** Product videos: the product and its pictures (ImageFrame src "p1"… resolves against these). */
  product: ProductVisualSchema.nullable().optional(),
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
  host: z
    .object({ character: z.literal("owl") })
    .nullable()
    .optional(),
  /** cartoon-story: the hero scene's stage and the cast, drawn behind the text. */
  stage: StageSchema.nullable().optional(),
  cast: z.array(CastMemberSchema).optional(),
  storyLook: StoryLookSchema.optional(),
  /** Product videos: the product picture is the hero graphic. */
  product: ProductVisualSchema.nullable().optional(),
});
export type ThumbnailProps = z.infer<typeof ThumbnailPropsSchema>;

export const COMPOSITION_IDS = { video: "StrixVideo", thumbnail: "StrixThumbnail" } as const;
