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
export const CartoonColorSchema = z.enum([
  "red",
  "blue",
  "green",
  "purple",
  "gold",
  "white",
  "brown",
  "gray",
  "black",
  "orange",
  "teal",
  "pink",
]);
export const HeadwearSchema = z.enum([
  "none",
  "crown",
  "laurel",
  "helmet",
  "hat",
  "cap",
  "hood",
  "turban",
  "headscarf",
  "hard-hat",
  "space-helmet",
]);
export const FacialHairSchema = z.enum(["none", "beard", "mustache", "stubble"]);
export const AccessorySchema = z.enum(["none", "glasses", "cape", "sash", "necklace", "scarf", "headphones"]);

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

/** The classic places every look draws. */
export const BASE_SETS = [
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
export type BaseSet = (typeof BASE_SETS)[number];
/** Everyday places (product stories). Drawn in 3D; the 2D packs draw the nearest classic place (SET_FALLBACK). */
export const EVERYDAY_SETS = ["bedroom", "kitchen", "cafe", "gym", "shop"] as const;
export type EverydaySet = (typeof EVERYDAY_SETS)[number];
export const SET_FALLBACK: Record<EverydaySet, BaseSet> = {
  bedroom: "home",
  kitchen: "home",
  cafe: "market",
  gym: "modern-city",
  shop: "market",
};
export const CARTOON_SETS = [...BASE_SETS, ...EVERYDAY_SETS] as const;
export const CartoonSetSchema = z.enum(CARTOON_SETS);
export type CartoonSet = z.infer<typeof CartoonSetSchema>;
export const TimeOfDaySchema = z.enum(["day", "sunset", "night"]);
export type TimeOfDay = z.infer<typeof TimeOfDaySchema>;

/** The classic actions every look draws. */
export const BASE_ACTIONS = [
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
export type BaseAction = (typeof BASE_ACTIONS)[number];
/**
 * Everyday actions (product stories): what people do with products. Drawn in 3D; the 2D packs draw the
 * nearest classic action (ACTION_FALLBACK). Some come with an item in hand when none is given (ACTION_ITEM).
 */
export const EVERYDAY_ACTIONS = [
  "use-phone",
  "type",
  "listen",
  "dance",
  "carry",
  "drink",
  "eat",
  "stressed",
  "search",
  "photo",
  "relax",
  "exercise",
  "write",
  "sleep",
  "cook",
] as const;
export type EverydayAction = (typeof EVERYDAY_ACTIONS)[number];
export const ACTION_FALLBACK: Record<EverydayAction, BaseAction> = {
  "use-phone": "idle",
  type: "sit",
  listen: "nod",
  dance: "cheer",
  carry: "give",
  drink: "idle",
  eat: "idle",
  stressed: "shocked",
  search: "think",
  photo: "point",
  relax: "sit",
  exercise: "cheer",
  write: "count-money",
  sleep: "sad",
  cook: "count-money",
};
export const CARTOON_ACTIONS = [...BASE_ACTIONS, ...EVERYDAY_ACTIONS] as const;
export const CartoonActionSchema = z.enum(CARTOON_ACTIONS);
export type CartoonAction = z.infer<typeof CartoonActionSchema>;
export const ExpressionSchema = z.enum(["neutral", "happy", "sad", "angry", "surprised", "worried", "smug"]);
export type Expression = z.infer<typeof ExpressionSchema>;

/**
 * Product videos (scriptMode "ai-product") have one more thing to hold and to place: "product", the
 * product itself. The 3D looks draw it in its own form (ProductVisual.form) with the product's own picture
 * on it: an app on a phone, a box with the picture on its front, a bottle with the picture as its label; as
 * a scene prop it stands big on a glowing stand. Other videos never use it (the storyboard check drops it).
 */

/** Small things a character can hold: the classic ones every look draws. */
export const BASE_HANDHELD = [
  "coin",
  "money-bag",
  "scroll",
  "book",
  "sword",
  "shield",
  "spear",
  "torch",
  "flag",
  "crown",
  "phone",
  "test-tube",
  "lightbulb",
  "bread",
] as const;
export type BaseHandheld = (typeof BASE_HANDHELD)[number];
/** Everyday things to hold (3D; the 2D packs draw the fallback, or an empty hand for null). */
export const EVERYDAY_HANDHELD = [
  "laptop",
  "tablet",
  "cup",
  "package",
  "shopping-bag",
  "microphone",
  "camera",
  "card",
  "notebook",
  "pen",
  "dumbbell",
  "pan",
  "wrench",
  "key",
  "bottle",
  "product",
] as const;
export type EverydayHandheld = (typeof EVERYDAY_HANDHELD)[number];
export const HANDHELD_FALLBACK: Record<EverydayHandheld, BaseHandheld | null> = {
  laptop: "book",
  tablet: "phone",
  cup: null,
  package: "money-bag",
  "shopping-bag": "money-bag",
  microphone: null,
  camera: null,
  card: "coin",
  notebook: "book",
  pen: "scroll",
  dumbbell: null,
  pan: null,
  wrench: null,
  key: "coin",
  bottle: null,
  // Product videos: the 2D packs show the product card instead of a stand-in in the hand.
  product: null,
};
export const HANDHELD_PROPS = [...BASE_HANDHELD, ...EVERYDAY_HANDHELD] as const;
export const HandheldPropSchema = z.enum(HANDHELD_PROPS);
export type HandheldProp = z.infer<typeof HandheldPropSchema>;

/** Things placed in the set: the classic ones every look draws. */
export const BASE_SCENE_PROPS = [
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
export type BaseSceneProp = (typeof BASE_SCENE_PROPS)[number];
/** Everyday things (3D; the 2D packs draw the fallback). */
export const EVERYDAY_SCENE_PROPS = [
  "desk",
  "sofa",
  "bed",
  "package",
  "package-pile",
  "shopping-bags",
  "shopping-cart",
  "speaker",
  "microphone",
  "camera",
  "tv",
  "plant",
  "lamp",
  "fridge",
  "car",
  "bike",
  "paper-pile",
  "trash-bin",
  "whiteboard",
  "dumbbells",
  "product",
] as const;
export type EverydaySceneProp = (typeof EVERYDAY_SCENE_PROPS)[number];
export const SCENE_PROP_FALLBACK: Record<EverydaySceneProp, BaseSceneProp> = {
  desk: "computer",
  sofa: "table",
  bed: "table",
  package: "barrel",
  "package-pile": "barrel",
  "shopping-bags": "money-bag",
  "shopping-cart": "cart",
  speaker: "barrel",
  microphone: "torch",
  camera: "globe",
  tv: "computer",
  plant: "wheat",
  lamp: "torch",
  fridge: "column",
  car: "cart",
  bike: "cart",
  "paper-pile": "books",
  "trash-bin": "barrel",
  whiteboard: "chart-board",
  dumbbells: "rock",
  product: "table",
};
export const SCENE_PROPS = [...BASE_SCENE_PROPS, ...EVERYDAY_SCENE_PROPS] as const;
export const ScenePropSchema = z.enum(SCENE_PROPS);
export type SceneProp = z.infer<typeof ScenePropSchema>;

/** Five slots across the stage, left to right. */
export const StagePositionSchema = z.enum(["left", "center-left", "center", "center-right", "right"]);
export type StagePosition = z.infer<typeof StagePositionSchema>;

/** Furniture an actor sits on (3D looks). "desk" is a chair at a desk with a laptop on it. */
export const SEATS = ["chair", "sofa", "bed", "desk"] as const;
export const SeatSchema = z.enum(SEATS);
export type Seat = z.infer<typeof SeatSchema>;

/** Signs floating over an actor's head (3D looks): music notes, sparkles, sleep, sweat, hearts, a question, an idea, anger, money. */
export const EMOTES = [
  "music",
  "sparkle",
  "zzz",
  "sweat",
  "heart",
  "question",
  "idea",
  "anger",
  "money",
] as const;
export const EmoteSchema = z.enum(EMOTES);
export type Emote = z.infer<typeof EmoteSchema>;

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
  bubble: z.object({ kind: z.enum(["say", "think"]), text: z.string().min(1).max(28) }).optional(),
  /** Sits on this while doing the action (3D): in bed, on a sofa, at a desk with a laptop, on a chair. */
  seat: SeatSchema.optional(),
  /** A small sign over the head that shows the feeling or what is going on (3D). */
  emote: EmoteSchema.optional(),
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

/** What a device shows in a product-screen shot. */
export const StageScreenSchema = z.object({
  device: z.enum(["phone", "laptop"]).default("phone"),
  /** The headline on the screen: the product's name, or a 1–4 word label of what it is doing. */
  title: z.string().min(1).max(40),
  /** Rows that appear one by one (what it does, steps, items): 0–4, a few words each. */
  lines: z.array(z.string().min(1).max(44)).max(4).default([]),
  /** A product picture by id ("p1"…), shown on the screen. */
  picture: z
    .string()
    .regex(/^p[1-8]$/)
    .optional(),
  /** A small tag: the price as the page gives it, or a short count. */
  badge: z.string().min(1).max(24).optional(),
  /** A button at the bottom: the call to action. */
  button: z.string().min(1).max(26).optional(),
});
export type StageScreen = z.infer<typeof StageScreenSchema>;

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
  /**
   * A close shot of a device showing the product (product stories): the scene is the screen, full frame,
   * instead of the actors. Every text on it comes from the product brief.
   */
  screen: StageScreenSchema.optional(),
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

/* ---------- Classic vocabulary (2D packs) ---------- */

const BASE_ACTION_SET: ReadonlySet<string> = new Set(BASE_ACTIONS);
const BASE_SET_SET: ReadonlySet<string> = new Set(BASE_SETS);
const BASE_HELD_SET: ReadonlySet<string> = new Set(BASE_HANDHELD);
const BASE_PROP_SET: ReadonlySet<string> = new Set(BASE_SCENE_PROPS);

export const isEverydayAction = (a: CartoonAction): a is EverydayAction => !BASE_ACTION_SET.has(a);
export const baseAction = (a: CartoonAction): BaseAction =>
  isEverydayAction(a) ? ACTION_FALLBACK[a] : (a as BaseAction);
export const baseSet = (s: CartoonSet): BaseSet =>
  BASE_SET_SET.has(s) ? (s as BaseSet) : SET_FALLBACK[s as EverydaySet];
export const baseHandheld = (h: HandheldProp | undefined): BaseHandheld | undefined =>
  h === undefined
    ? undefined
    : BASE_HELD_SET.has(h)
      ? (h as BaseHandheld)
      : (HANDHELD_FALLBACK[h as EverydayHandheld] ?? undefined);
export const baseSceneProp = (p: SceneProp): BaseSceneProp =>
  BASE_PROP_SET.has(p) ? (p as BaseSceneProp) : SCENE_PROP_FALLBACK[p as EverydaySceneProp];

/** What an everyday action has in hand when the stage names nothing. */
export const ACTION_ITEM: Partial<Record<CartoonAction, HandheldProp>> = {
  "use-phone": "phone",
  photo: "phone",
  carry: "package",
  drink: "cup",
  eat: "bread",
  write: "pen",
  exercise: "dumbbell",
  cook: "pan",
};

/** Actions an actor can do sitting down (StageActor.seat); the others stand up and ignore the seat. */
export const SEATED_ACTIONS: ReadonlySet<CartoonAction> = new Set<CartoonAction>([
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
  "sit",
  "count-money",
  "use-phone",
  "type",
  "listen",
  "drink",
  "eat",
  "stressed",
  "search",
  "photo",
  "relax",
  "write",
  "sleep",
]);

/** The item an actor ends up holding: the stage's own, else the action's. */
export const heldFor = (a: Pick<StageActor, "action" | "holding">): HandheldProp | undefined =>
  a.holding ?? ACTION_ITEM[a.action];

/**
 * The same stage in the classic vocabulary, for the 2D packs: everyday places, actions and things become
 * their nearest classic ones, seated actors sit, and the product screen and emotes are left out.
 */
export function classicStage(stage: Stage): Stage {
  return {
    ...stage,
    set: baseSet(stage.set),
    screen: undefined,
    actors: stage.actors.map((a) => {
      const { seat, emote: _emote, ...rest } = a;
      const action = baseAction(a.action);
      const passive = action === "idle" || action === "nod" || action === "think" || action === "sad";
      const holding = baseHandheld(heldFor(a));
      const out: StageActor = { ...rest, action: seat && passive ? "sit" : action };
      if (holding) out.holding = holding;
      else delete out.holding;
      return out;
    }),
    props: stage.props.map((p) => ({ ...p, kind: baseSceneProp(p.kind) })),
  };
}

/** A table the 2D packs keep for the classic things, filled out for the everyday ones with their fallbacks. */
export function withEverydayProps<T>(base: Record<BaseSceneProp, T>): Record<SceneProp, T> {
  const out = { ...base } as Record<SceneProp, T>;
  for (const k of EVERYDAY_SCENE_PROPS) out[k] = base[SCENE_PROP_FALLBACK[k]];
  return out;
}
export function withEverydayHeld<T>(base: Record<BaseHandheld, T>): Record<HandheldProp, T> {
  const out = { ...base } as Record<HandheldProp, T>;
  for (const k of EVERYDAY_HANDHELD) out[k] = base[HANDHELD_FALLBACK[k] ?? "coin"];
  return out;
}
export function withEverydaySets<T>(base: Record<BaseSet, T>): Record<CartoonSet, T> {
  const out = { ...base } as Record<CartoonSet, T>;
  for (const k of EVERYDAY_SETS) out[k] = base[SET_FALLBACK[k]];
  return out;
}
