import { z } from "zod";

/**
 * Props for every kinetic-explainer component (spec section 5).
 * These schemas are the contract between the LLM (scene plan), the engine (validation)
 * and packages/video (rendering). Text limits keep copy readable on a phone screen;
 * components still auto-fit text inside these limits.
 */

const text = (max: number) => z.string().trim().min(1).max(max);
const optText = (max: number) => z.string().trim().max(max).optional();

/** Lucide icon name in PascalCase, e.g. "Crown", "Swords", "Coins". Unknown names fall back to a default icon. */
export const IconNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .describe('Lucide icon name in PascalCase, e.g. "Crown", "Swords", "Coins", "Landmark"');

export const TitleCardPropsSchema = z.object({
  kicker: optText(30).describe("Small label above the title, 1-3 words"),
  title: text(70),
  subtitle: optText(90),
  icon: IconNameSchema.optional(),
});

export const BigNumberPropsSchema = z.object({
  value: z.number().describe("The number to count up to"),
  decimals: z.number().int().min(0).max(2).optional(),
  prefix: optText(4).describe('e.g. "$" or "~"'),
  suffix: optText(12).describe('e.g. "%", "M", " years"'),
  label: text(70).describe("What the number means"),
  icon: IconNameSchema.optional(),
});

export const BulletRevealPropsSchema = z.object({
  title: optText(50),
  bullets: z.array(text(48)).min(2).max(5),
  icon: IconNameSchema.optional(),
});

export const QuoteCardPropsSchema = z.object({
  quote: text(160),
  author: text(40),
  role: optText(50),
});

export const ComparisonSideSchema = z.object({
  label: text(24),
  points: z.array(text(40)).min(1).max(3),
  icon: IconNameSchema.optional(),
});

export const ComparisonPropsSchema = z.object({
  title: optText(50),
  left: ComparisonSideSchema,
  right: ComparisonSideSchema,
  verdict: optText(60),
});

export const TimelinePropsSchema = z.object({
  title: optText(50),
  events: z
    .array(z.object({ label: text(16).describe('Date or step label, e.g. "476 AD"'), text: text(48) }))
    .min(2)
    .max(5),
  highlightIndex: z.number().int().min(0).max(4).optional(),
});

export const MapRegionSchema = z.enum([
  "world",
  "europe",
  "mediterranean",
  "middle-east",
  "asia",
  "africa",
  "north-america",
  "south-america",
  "oceania",
]);
export type MapRegion = z.infer<typeof MapRegionSchema>;

export const MapPinPropsSchema = z.object({
  title: optText(50),
  region: MapRegionSchema,
  pins: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lon: z.number().min(-180).max(180),
        label: text(28),
      }),
    )
    .min(1)
    .max(4),
});

export const BarChartPropsSchema = z.object({
  title: optText(50),
  unit: optText(12),
  bars: z
    .array(z.object({ label: text(18), value: z.number(), highlight: z.boolean().optional() }))
    .min(2)
    .max(6),
});

export const IconGridPropsSchema = z.object({
  title: optText(50),
  items: z
    .array(z.object({ icon: IconNameSchema, label: text(22) }))
    .min(2)
    .max(6),
});

export const ImageFrameMotionSchema = z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right"]);

export const ImageFramePropsSchema = z.object({
  /** URL served to the renderer. Empty in Phase 1 (no image provider); the frame then shows the icon art. */
  src: z.string().optional(),
  icon: IconNameSchema.optional(),
  caption: text(70),
  credit: optText(60),
  motion: ImageFrameMotionSchema.optional(),
});

export const OutroPropsSchema = z.object({
  cta: text(60),
  handle: optText(30),
  subtext: optText(70),
  icon: IconNameSchema.optional(),
});

export const KINETIC_COMPONENTS = [
  "TitleCard",
  "BigNumber",
  "BulletReveal",
  "QuoteCard",
  "Comparison",
  "Timeline",
  "MapPin",
  "BarChart",
  "IconGrid",
  "ImageFrame",
  "Outro",
] as const;

export const KineticComponentSchema = z.enum(KINETIC_COMPONENTS);
export type KineticComponent = z.infer<typeof KineticComponentSchema>;

export const KineticVisualSchema = z.discriminatedUnion("component", [
  z.object({ component: z.literal("TitleCard"), props: TitleCardPropsSchema }),
  z.object({ component: z.literal("BigNumber"), props: BigNumberPropsSchema }),
  z.object({ component: z.literal("BulletReveal"), props: BulletRevealPropsSchema }),
  z.object({ component: z.literal("QuoteCard"), props: QuoteCardPropsSchema }),
  z.object({ component: z.literal("Comparison"), props: ComparisonPropsSchema }),
  z.object({ component: z.literal("Timeline"), props: TimelinePropsSchema }),
  z.object({ component: z.literal("MapPin"), props: MapPinPropsSchema }),
  z.object({ component: z.literal("BarChart"), props: BarChartPropsSchema }),
  z.object({ component: z.literal("IconGrid"), props: IconGridPropsSchema }),
  z.object({ component: z.literal("ImageFrame"), props: ImageFramePropsSchema }),
  z.object({ component: z.literal("Outro"), props: OutroPropsSchema }),
]);
export type KineticVisual = z.infer<typeof KineticVisualSchema>;

export type TitleCardProps = z.infer<typeof TitleCardPropsSchema>;
export type BigNumberProps = z.infer<typeof BigNumberPropsSchema>;
export type BulletRevealProps = z.infer<typeof BulletRevealPropsSchema>;
export type QuoteCardProps = z.infer<typeof QuoteCardPropsSchema>;
export type ComparisonProps = z.infer<typeof ComparisonPropsSchema>;
export type TimelineProps = z.infer<typeof TimelinePropsSchema>;
export type MapPinProps = z.infer<typeof MapPinPropsSchema>;
export type BarChartProps = z.infer<typeof BarChartPropsSchema>;
export type IconGridProps = z.infer<typeof IconGridPropsSchema>;
export type ImageFrameProps = z.infer<typeof ImageFramePropsSchema>;
export type OutroProps = z.infer<typeof OutroPropsSchema>;

/** Props type for a given component name. */
export type KineticPropsOf<C extends KineticComponent> = Extract<KineticVisual, { component: C }>["props"];

export const TransitionSchema = z
  .enum(["cut", "fade", "wipe", "zoom", "slide-up", "slide-left", "blur"])
  .describe("Entry animation of this scene");
export type Transition = z.infer<typeof TransitionSchema>;

export const SfxSchema = z.enum(["none", "whoosh", "pop", "hit", "riser", "click"]);
export type Sfx = z.infer<typeof SfxSchema>;
