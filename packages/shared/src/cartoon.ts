import { z } from "zod";

/**
 * cartoon-story style: everything is drawn in code. A video has a cast of recurring characters; each
 * scene has a "stage": a set (place), the actors in it (who does what), props, an optional speech
 * bubble, and a camera move. The LLM writes these in the scene plan; packages/video draws them.
 */

/* ---------- Cast ---------- */

export const CharacterKindSchema = z.enum(["person", "owl", "dog", "cat", "bird"]);
export const BuildSchema = z.enum(["slim", "average", "broad", "child", "elder"]);
export const SkinSchema = z.enum(["light", "fair", "tan", "brown", "dark"]);
export const HairSchema = z.enum(["short", "long", "bun", "curly", "bald", "ponytail", "braids"]);
export const HairColorSchema = z.enum(["black", "brown", "blonde", "red", "gray", "white"]);
export const OutfitSchema = z.enum([
  "toga",
  "armor",
  "robe",
  "royal",
  "tunic",
  "peasant",
  "suit",
  "lab-coat",
  "uniform",
  "casual",
  "dress",
  "spacesuit",
]);
export const CartoonColorSchema = z.enum(["red", "blue", "green", "purple", "gold", "white", "brown", "gray", "black", "orange", "teal", "pink"]);
export const HeadwearSchema = z.enum(["none", "crown", "laurel", "helmet", "hat", "cap", "hood", "turban", "headscarf", "hard-hat", "space-helmet"]);
export const FacialHairSchema = z.enum(["none", "beard", "mustache", "stubble"]);
export const AccessorySchema = z.enum(["none", "glasses", "cape", "sash", "necklace", "scarf"]);

export const CastMemberSchema = z.object({
  /** "c1", "c2", ... referenced by StageActor.cast */
  id: z.string().min(1).max(16),
  /** Who this is, e.g. "Emperor Valens", "A Roman soldier". Not drawn; helps the LLM stay consistent. */
  name: z.string().min(1).max(40),
  kind: CharacterKindSchema,
  /** Look (people only; animals ignore what doesn't apply). */
  build: BuildSchema.default("average"),
  skin: SkinSchema.default("tan"),
  hair: HairSchema.default("short"),
  hairColor: HairColorSchema.default("brown"),
  outfit: OutfitSchema.default("casual"),
  outfitColor: CartoonColorSchema.default("blue"),
  headwear: HeadwearSchema.default("none"),
  facialHair: FacialHairSchema.default("none"),
  accessory: AccessorySchema.default("none"),
});
export type CastMember = z.infer<typeof CastMemberSchema>;

/* ---------- Stage (per scene) ---------- */

export const CARTOON_SETS = [
  "ancient-city",
  "palace",
  "battlefield",
  "countryside",
  "village",
  "desert",
  "ocean",
  "harbor",
  "forest",
  "mountains",
  "market",
  "modern-city",
  "office",
  "classroom",
  "lab",
  "factory",
  "space",
  "home",
] as const;
export const CartoonSetSchema = z.enum(CARTOON_SETS);
export type CartoonSet = z.infer<typeof CartoonSetSchema>;
export const TimeOfDaySchema = z.enum(["day", "sunset", "night"]);
export type TimeOfDay = z.infer<typeof TimeOfDaySchema>;

export const CARTOON_ACTIONS = [
  "idle",
  "talk",
  "explain",
  "point",
  "wave",
  "cheer",
  "shocked",
  "sad",
  "angry",
  "think",
  "shrug",
  "nod",
  "walk-in",
  "walk-out",
  "run",
  "give",
  "fight",
  "bow",
  "sit",
  "count-money",
] as const;
export const CartoonActionSchema = z.enum(CARTOON_ACTIONS);
export type CartoonAction = z.infer<typeof CartoonActionSchema>;
export const ExpressionSchema = z.enum(["neutral", "happy", "sad", "angry", "surprised", "worried", "smug"]);
export type Expression = z.infer<typeof ExpressionSchema>;

/** Small things a character can hold. */
export const HANDHELD_PROPS = ["coin", "money-bag", "scroll", "book", "sword", "shield", "spear", "torch", "flag", "crown", "phone", "test-tube", "lightbulb", "bread"] as const;
export const HandheldPropSchema = z.enum(HANDHELD_PROPS);
export type HandheldProp = z.infer<typeof HandheldPropSchema>;

/** Things placed in the set. */
export const SCENE_PROPS = [
  "coin-pile",
  "money-bag",
  "treasure-chest",
  "scroll",
  "books",
  "crown",
  "sword",
  "shield",
  "flag",
  "torch",
  "cart",
  "ship",
  "tent",
  "column",
  "statue",
  "throne",
  "tree",
  "rock",
  "house",
  "tower",
  "wall",
  "gate",
  "table",
  "computer",
  "chart-board",
  "globe",
  "map",
  "rocket",
  "planet",
  "test-tubes",
  "lightbulb",
  "clock",
  "hourglass",
  "wheat",
  "barrel",
  "fire",
] as const;
export const ScenePropSchema = z.enum(SCENE_PROPS);
export type SceneProp = z.infer<typeof ScenePropSchema>;

/** Five slots across the stage, left to right. */
export const StagePositionSchema = z.enum(["left", "center-left", "center", "center-right", "right"]);
export type StagePosition = z.infer<typeof StagePositionSchema>;

export const StageActorSchema = z.object({
  /** CastMember.id */
  cast: z.string().min(1),
  position: StagePositionSchema,
  /** Default: toward the centre of the stage. */
  facing: z.enum(["left", "right", "front"]).optional(),
  action: CartoonActionSchema,
  expression: ExpressionSchema.default("neutral"),
  holding: HandheldPropSchema.optional(),
  /** Moves its mouth with the narration (a quote, or the narrator speaking). */
  speaking: z.boolean().default(false),
  /** Speech or thought bubble, 1–5 words. */
  bubble: z
    .object({ kind: z.enum(["say", "think"]), text: z.string().min(1).max(28) })
    .optional(),
});
export type StageActor = z.infer<typeof StageActorSchema>;

export const StagePropSchema = z.object({
  kind: ScenePropSchema,
  position: StagePositionSchema,
  size: z.enum(["small", "medium", "large"]).default("medium"),
  /** How it enters or moves: pop in, fall from above, grow, shrink away, shake, float. */
  motion: z.enum(["none", "pop", "fall", "grow", "shrink", "shake", "float"]).default("none"),
  /** Several of the same (coins, columns, trees): 1–5. */
  count: z.number().int().min(1).max(5).default(1),
});
export type StageProp = z.infer<typeof StagePropSchema>;

export const StageSchema = z.object({
  set: CartoonSetSchema,
  time: TimeOfDaySchema.default("day"),
  camera: z.enum(["static", "zoom-in", "zoom-out", "pan-left", "pan-right", "focus"]).default("static"),
  /** 0–3 actors, each in a different position. */
  actors: z.array(StageActorSchema).max(3),
  props: z.array(StagePropSchema).max(4).default([]),
  /**
   * Draw the scene's kinetic visual (number, chart, timeline...) as a card above the stage.
   * Use it when a number or comparison matters; otherwise the stage alone tells the story.
   */
  overlay: z.boolean().default(false),
});
export type Stage = z.infer<typeof StageSchema>;

/* ---------- Storyboard (LLM step output, cartoon-story only) ---------- */

export const StoryboardSceneSchema = z.object({
  /** ScenePlanItem.id ("s1", "s2", ...) */
  id: z.string().min(1),
  stage: StageSchema,
});
export type StoryboardScene = z.infer<typeof StoryboardSceneSchema>;

/** The "director" step's output: one cast for the whole video and a stage for every scene. */
export const StoryboardSchema = z.object({
  cast: z.array(CastMemberSchema).min(1).max(6),
  scenes: z.array(StoryboardSceneSchema).min(1).max(60),
});
export type Storyboard = z.infer<typeof StoryboardSchema>;

/** Stage x-centre of each position, as a fraction of the stage width. */
export const STAGE_X: Record<StagePosition, number> = {
  left: 0.14,
  "center-left": 0.32,
  center: 0.5,
  "center-right": 0.68,
  right: 0.86,
};
