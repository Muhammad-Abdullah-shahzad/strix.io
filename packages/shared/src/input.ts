import { z } from "zod";
import { DEFAULT_DURATION_SEC } from "./constants";
import { HostConfigSchema } from "./host";

export const FormatSchema = z.enum(["short", "long"]);
export type Format = z.infer<typeof FormatSchema>;

/**
 * Every style is drawn entirely in code (owner decision, Phase 2): no stock footage, no generated images.
 * Twelve styles (owner decision 2026-12-13, matching the range of Creatorize). See STYLE_INFO.
 */
export const StyleSchema = z.enum([
  "kinetic-explainer",
  "cartoon-story",
  "stick-story",
  "pixel-story",
  "blocky-3d",
  "lowpoly-3d",
  "toon-3d",
  "explainer-3d",
  "documentary-3d",
  "reconstruction-3d",
  "flat-documentary",
  "tech-documentary",
]);
export type Style = z.infer<typeof StyleSchema>;

/** How a style's scenes are drawn. */
export const StoryLookSchema = z.enum(["flat", "stick", "pixel", "blocky", "lowpoly", "toon"]);
export type StoryLook = z.infer<typeof StoryLookSchema>;

export type StyleInfo = {
  /** Caption look used when the input leaves captions.style on "auto". */
  captions: CaptionLook;
  label: string;
  /** "kinetic": kinetic components per scene. "story": the storyboard step (cast + stage per scene). "shots": a 3D/2D shot list (later). */
  family: "kinetic" | "story" | "shots";
  /** story family: which art pack draws the storyboard; 3D looks use the three/ renderer. */
  look?: StoryLook;
  /** Format the style is designed for first (both formats still render). */
  bestFor: "short" | "long" | "both";
};

export const STYLE_INFO: Record<Style, StyleInfo> = {
  "kinetic-explainer": {
    captions: "bold-pop",
    label: "Animated graphics",
    family: "kinetic",
    bestFor: "both",
  },
  "cartoon-story": {
    captions: "bold-pop",
    label: "Cartoon story",
    family: "story",
    look: "flat",
    bestFor: "both",
  },
  "stick-story": {
    captions: "two-word",
    label: "Stick stories",
    family: "story",
    look: "stick",
    bestFor: "long",
  },
  "pixel-story": {
    captions: "two-word",
    label: "Pixel art",
    family: "story",
    look: "pixel",
    bestFor: "long",
  },
  "blocky-3d": {
    captions: "single-word",
    label: "Blocky 3D world",
    family: "story",
    look: "blocky",
    bestFor: "short",
  },
  "lowpoly-3d": {
    captions: "single-word",
    label: "Low poly 3D",
    family: "story",
    look: "lowpoly",
    bestFor: "short",
  },
  "toon-3d": { captions: "bold-pop", label: "3D cartoon", family: "story", look: "toon", bestFor: "short" },
  "explainer-3d": { captions: "bold-pop", label: "3D explainer", family: "shots", bestFor: "short" },
  "documentary-3d": { captions: "minimal", label: "3D documentary", family: "shots", bestFor: "long" },
  "reconstruction-3d": { captions: "minimal", label: "3D reconstruction", family: "shots", bestFor: "long" },
  "flat-documentary": { captions: "minimal", label: "Flat documentary", family: "shots", bestFor: "long" },
  "tech-documentary": { captions: "minimal", label: "Tech documentary", family: "shots", bestFor: "long" },
};

/** True when the style runs the storyboard step (cast + a stage per scene). */
export const usesStoryboard = (style: Style): boolean => STYLE_INFO[style].family === "story";

/** The caption look to draw: the input's choice, or the style's own default for "auto". */
export const resolveCaptionLook = (style: Style, choice: CaptionStyle | undefined): CaptionLook =>
  !choice || choice === "auto" ? STYLE_INFO[style].captions : choice;

/** Styles the engine can render today. */
export const IMPLEMENTED_STYLES: readonly Style[] = [
  "kinetic-explainer",
  "cartoon-story",
  "stick-story",
  "pixel-story",
  "blocky-3d",
  "lowpoly-3d",
  "toon-3d",
];

export const HookStyleSchema = z.enum(["auto", "question", "shocking-fact", "story", "contrarian"]);
/** "ai-product": a product video written only from the product page at `productUrl` (phase-5.md §8). */
export const ScriptModeSchema = z.enum(["ai-full", "ai-from-outline", "user-script", "ai-product"]);
export const PacingSchema = z.enum(["fast", "medium", "slow"]);
export type Pacing = z.infer<typeof PacingSchema>;

/**
 * Caption looks. "auto" picks the style's own default (STYLE_INFO[style].captions):
 * - single-word: one word at a time, chartreuse with a black outline, key words bigger (blocky shorts);
 * - two-word: two words, uppercase, white with the key word in yellow (stick long-form).
 */
export const CaptionStyleSchema = z.enum([
  "auto",
  "bold-pop",
  "minimal",
  "karaoke",
  "single-word",
  "two-word",
]);
export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;
/** A caption look the renderer draws ("auto" resolved). */
export const CaptionLookSchema = CaptionStyleSchema.exclude(["auto"]);
export type CaptionLook = z.infer<typeof CaptionLookSchema>;
export const CaptionPositionSchema = z.enum(["top", "center", "bottom"]);

export const VoiceConfigSchema = z.object({
  provider: z.enum(["kokoro", "elevenlabs"]).default("kokoro"),
  voiceId: z.string().min(1).default("af_heart"),
  speed: z.number().min(0.5).max(2).default(1.0),
});
export type VoiceConfig = z.infer<typeof VoiceConfigSchema>;

export const CaptionConfigSchema = z.object({
  style: CaptionStyleSchema.default("auto"),
  position: CaptionPositionSchema.default("center"),
  highlightWords: z.boolean().default(true),
});
export type CaptionConfig = z.infer<typeof CaptionConfigSchema>;
/** Captions as the renderer gets them: the look is resolved (never "auto"). */
export const VideoCaptionsSchema = CaptionConfigSchema.extend({ style: CaptionLookSchema });
export type VideoCaptions = z.infer<typeof VideoCaptionsSchema>;

export const MusicConfigSchema = z.object({
  /** Free text; matched against the tags in assets/music/manifest.json. */
  mood: z.string().min(1).default("mysterious"),
  /** 0 disables music. */
  volume: z.number().min(0).max(1).default(0.12),
});
export type MusicConfig = z.infer<typeof MusicConfigSchema>;

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #FF5A1F");

export const BrandKitSchema = z.object({
  accent: HexColor.optional(),
  background: HexColor.optional(),
  text: HexColor.optional(),
  /** Font family name from the bundled set (see packages/video/src/fonts.ts). */
  font: z.string().optional(),
  /** Path to a PNG/SVG logo. Phase 2+. */
  logoPath: z.string().optional(),
  handle: z.string().max(30).optional(),
  introText: z.string().max(60).optional(),
  outroText: z.string().max(60).optional(),
});
export type BrandKit = z.infer<typeof BrandKitSchema>;

export const OutputKindSchema = z.enum(["video", "title", "description", "tags", "thumbnail"]);

const VideoInputBase = z.object({
  topic: z.string().trim().min(3, "Topic is too short").max(200).optional(),
  outline: z.array(z.string().trim().min(1)).min(1).max(30).optional(),
  script: z.string().trim().min(20, "Script is too short").max(20000).optional(),
  sourceUrl: z.url().optional(),
  /** The product page a product video is made from (scriptMode "ai-product"). http(s) only. */
  productUrl: z.url({ protocol: /^https?$/ }).optional(),

  format: FormatSchema,
  style: StyleSchema,
  language: z
    .string()
    .trim()
    .regex(/^[a-z]{2}(-[A-Za-z]{2})?$/, 'Use a language code like "en", "es" or "en-GB"'),

  targetDurationSec: z.number().int().min(10).max(1200).optional(),
  channelProfileId: z.string().optional(),
  audience: z.string().trim().min(1).default("general, 18–35"),
  tone: z.string().trim().min(1).default("curious, energetic"),
  hookStyle: HookStyleSchema.default("auto"),
  scriptMode: ScriptModeSchema.default("ai-full"),
  sources: z.array(z.url()).max(10).default([]),
  voice: VoiceConfigSchema.prefault({}),
  captions: CaptionConfigSchema.prefault({}),
  music: MusicConfigSchema.prefault({}),
  brandKit: BrandKitSchema.optional(),
  /** Animated host character presenting the video ("none" = motion graphics only). */
  host: HostConfigSchema.optional(),
  pacing: PacingSchema.default("medium"),
  cta: z.string().trim().min(1).max(80).default("Follow for part 2"),
  include: z.array(z.string().trim().min(1)).max(20).default([]),
  avoid: z.array(z.string().trim().min(1)).max(20).default([]),
  outputs: z.array(OutputKindSchema).min(1).default(["video", "title", "description", "tags", "thumbnail"]),
});

/**
 * The user's request for one video (spec section 3). Parse with `parseVideoInput` to get readable errors.
 */
export const VideoInputSchema = VideoInputBase.superRefine((v, ctx) => {
  if (v.scriptMode === "user-script" && !v.script) {
    ctx.addIssue({ code: "custom", path: ["script"], message: 'scriptMode "user-script" needs a "script"' });
  }
  if (v.scriptMode === "ai-from-outline" && !v.outline?.length) {
    ctx.addIssue({
      code: "custom",
      path: ["outline"],
      message: 'scriptMode "ai-from-outline" needs an "outline"',
    });
  }
  if (v.scriptMode === "ai-product" && !v.productUrl) {
    ctx.addIssue({
      code: "custom",
      path: ["productUrl"],
      message: 'scriptMode "ai-product" needs a "productUrl"',
    });
  }
  if (v.scriptMode === "ai-full" && !v.topic && !v.sourceUrl) {
    ctx.addIssue({ code: "custom", path: ["topic"], message: 'Give a "topic" or a "sourceUrl"' });
  }
  if (v.targetDurationSec !== undefined) {
    const [min, max] = v.format === "short" ? [15, 180] : [60, 1200];
    if (v.targetDurationSec < min || v.targetDurationSec > max) {
      ctx.addIssue({
        code: "custom",
        path: ["targetDurationSec"],
        message: `For format "${v.format}" use ${min}–${max} seconds`,
      });
    }
  }
}).transform((v) => ({
  ...v,
  targetDurationSec: v.targetDurationSec ?? DEFAULT_DURATION_SEC[v.format],
}));

export type VideoInput = z.output<typeof VideoInputSchema>;
export type VideoInputRaw = z.input<typeof VideoInputSchema>;

export class InputValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid video input:\n${issues.map((i) => `  • ${i}`).join("\n")}`);
    this.name = "InputValidationError";
  }
}

/** Parse and validate input; throws InputValidationError with one readable line per problem. */
export function parseVideoInput(raw: unknown): VideoInput {
  const result = VideoInputSchema.safeParse(raw);
  if (result.success) return result.data;
  throw new InputValidationError(formatIssues(result.error));
}

export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = issue.path.length ? issue.path.join(".") : "(root)";
    return `${where}: ${issue.message}`;
  });
}
