/**
 * Rule-based storyboard for cartoon-story: used when the LLM storyboard fails validation twice, to patch
 * single invalid scenes, and to vary a stage deterministically (`--regen-scene` in fixture mode).
 * Pure and deterministic: keywords pick the set, the scene's component and sound cue pick the action.
 */
import {
  CastMemberSchema,
  type CartoonAction,
  type CartoonSet,
  type CastMember,
  type Expression,
  type HandheldProp,
  type KineticComponent,
  type SceneProp,
  type ScenePlanItem,
  type Stage,
  type StageActor,
  type StagePosition,
  type StageProp,
  type Storyboard,
  type TimeOfDay,
} from "@strix/shared";
import { normalizeWord, tokenize } from "./util/text";

/** Components whose number, chart or comparison should stay readable as an overlay card. */
export const OVERLAY_COMPONENTS: ReadonlySet<KineticComponent> = new Set<KineticComponent>([
  "BigNumber",
  "BarChart",
  "Timeline",
  "Comparison",
  "MapPin",
]);

export type StoryScene = Pick<
  ScenePlanItem,
  "id" | "narration" | "visual" | "sfx" | "visualPrompt" | "onScreenText"
>;

export const CAMERAS = [
  "static",
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "focus",
] as const satisfies readonly Stage["camera"][];

export const MIRROR: Record<StagePosition, StagePosition> = {
  left: "right",
  "center-left": "center-right",
  center: "center",
  "center-right": "center-left",
  right: "left",
};

/* ---------- Keywords ---------- */

/** Normalised words of a text ("Emperors," → "emperors"). */
export function wordsOf(text: string): string[] {
  return tokenize(text)
    .map(normalizeWord)
    .filter((w) => w.length > 0);
}

/** How many words match a key list. "emperor*" is a prefix ("emperors"); "war" matches only "war". */
export function keywordHits(words: readonly string[], keys: readonly string[]): number {
  let n = 0;
  for (const w of words) {
    if (keys.some((k) => (k.endsWith("*") ? w.startsWith(k.slice(0, -1)) : w === k))) n++;
  }
  return n;
}

const SET_KEYWORDS: ReadonlyArray<readonly [CartoonSet, readonly string[]]> = [
  [
    "palace",
    [
      "emperor*",
      "empress",
      "king",
      "kings",
      "queen*",
      "throne*",
      "palace*",
      "court",
      "royal*",
      "crown*",
      "pharaoh*",
      "sultan*",
      "tsar*",
      "prince*",
      "monarch*",
      "dynast*",
      "reign*",
      "ruler*",
    ],
  ],
  [
    "battlefield",
    [
      "war",
      "wars",
      "battle*",
      "army",
      "armies",
      "soldier*",
      "legion*",
      "fight*",
      "siege*",
      "invad*",
      "barbarian*",
      "troop*",
      "warrior*",
      "conquer*",
      "attack*",
      "sword*",
      "frontier*",
      "enem*",
    ],
  ],
  [
    "market",
    [
      "price*",
      "trade*",
      "trading",
      "merchant*",
      "market*",
      "buy*",
      "sell*",
      "sold",
      "coin*",
      "money",
      "silver",
      "tax*",
      "inflation",
      "bazaar*",
      "shop*",
      "cheap*",
      "wealth*",
      "goods",
    ],
  ],
  [
    "harbor",
    ["port", "ports", "harbor*", "harbour*", "fleet*", "navy", "dock*", "cargo", "export*", "import*"],
  ],
  [
    "ocean",
    [
      "ocean*",
      "sea",
      "seas",
      "swim*",
      "whale*",
      "octopus*",
      "fish*",
      "wave",
      "waves",
      "pacific",
      "atlantic",
      "island*",
      "sail*",
      "voyag*",
      "canoe*",
      "boat*",
      "ship",
      "ships",
      "navigat*",
      "coral*",
      "shark*",
    ],
  ],
  [
    "lab",
    [
      "experiment*",
      "scientist*",
      "lab",
      "labs",
      "laborator*",
      "chemi*",
      "atom*",
      "molecul*",
      "dna",
      "cell",
      "cells",
      "gene*",
      "virus*",
      "bacteri*",
      "blood",
      "research*",
      "discover*",
      "invent*",
      "physic*",
      "biolog*",
      "medicin*",
      "vaccine*",
      "mold",
      "mould",
    ],
  ],
  [
    "space",
    [
      "space",
      "planet*",
      "galax*",
      "orbit*",
      "moon",
      "rocket*",
      "astronaut*",
      "mars",
      "jupiter",
      "universe",
      "cosmos",
      "nasa",
      "satellite*",
      "star",
      "stars",
    ],
  ],
  [
    "classroom",
    [
      "school*",
      "student*",
      "teacher*",
      "learn*",
      "lesson*",
      "exam*",
      "class",
      "classes",
      "classroom*",
      "homework",
      "universit*",
      "professor*",
    ],
  ],
  [
    "office",
    [
      "company",
      "companies",
      "business*",
      "office*",
      "boss*",
      "ceo",
      "startup*",
      "meeting*",
      "job",
      "jobs",
      "salar*",
      "bank*",
      "invest*",
      "profit*",
      "employ*",
      "manager*",
      "official*",
      "ministry",
      "hotel*",
      "deal",
      "contract*",
    ],
  ],
  [
    "factory",
    [
      "factor*",
      "industr*",
      "machine*",
      "steam",
      "production",
      "produc*",
      "manufactur*",
      "worker*",
      "coal",
      "assembl*",
      "scrap",
    ],
  ],
  [
    "modern-city",
    [
      "city",
      "cities",
      "today",
      "modern",
      "street*",
      "car",
      "cars",
      "traffic",
      "smartphone*",
      "phone*",
      "internet",
      "app",
      "apps",
      "downtown",
      "skyscraper*",
      "tower",
      "paris",
      "london",
      "york",
    ],
  ],
  [
    "countryside",
    [
      "farm*",
      "field*",
      "crop*",
      "wheat",
      "harvest*",
      "grain*",
      "cattle",
      "plough*",
      "plow*",
      "rural",
      "emu",
      "emus",
    ],
  ],
  ["village", ["village*", "peasant*", "tribe*", "hut", "huts", "townsfolk", "neighbo*", "town"]],
  [
    "forest",
    [
      "forest*",
      "tree",
      "trees",
      "wood",
      "woods",
      "jungle*",
      "wild",
      "hunt*",
      "wolf",
      "wolves",
      "bear",
      "bears",
    ],
  ],
  ["mountains", ["mountain*", "alps", "climb*", "peak*", "snow*", "himalaya*", "volcano*", "cliff*"]],
  ["desert", ["desert*", "sand*", "egypt*", "pyramid*", "camel*", "sahara", "dune*", "drought*", "nile"]],
  [
    "ancient-city",
    [
      "rome",
      "roman*",
      "athens",
      "greek*",
      "greece",
      "ancient",
      "senate*",
      "forum",
      "temple*",
      "empire*",
      "republic*",
      "citizen*",
      "colosseum",
    ],
  ],
  [
    "home",
    [
      "home*",
      "house",
      "houses",
      "kitchen*",
      "sleep*",
      "bed",
      "dinner*",
      "family",
      "families",
      "child*",
      "mother*",
      "father*",
      "kid",
      "kids",
      "parent*",
      "wife",
      "husband",
    ],
  ],
];

/** Set scores for a text: narration counts double, the visual's wording once. */
function setScores(scene: StoryScene): Map<CartoonSet, number> {
  const narration = wordsOf(scene.narration);
  const extra = wordsOf(`${scene.visualPrompt} ${scene.onScreenText}`);
  const scores = new Map<CartoonSet, number>();
  for (const [set, keys] of SET_KEYWORDS) {
    const s = keywordHits(narration, keys) * 2 + keywordHits(extra, keys);
    if (s > 0) scores.set(set, s);
  }
  return scores;
}

/** The set that best fits a whole text (the topic), or null. */
export function setForText(text: string): CartoonSet | null {
  const words = wordsOf(text);
  let best: CartoonSet | null = null;
  let bestScore = 0;
  for (const [set, keys] of SET_KEYWORDS) {
    const s = keywordHits(words, keys);
    if (s > bestScore) [best, bestScore] = [set, s];
  }
  return best;
}

const NIGHT = ["night*", "midnight", "dark", "darkness", "stars", "sleep*", "moonlight"];
const SUNSET = ["sunset*", "dusk", "evening*", "twilight", "declin*", "collaps*", "dying", "final"];

/* ---------- Cast ---------- */

type Era = "ancient" | "medieval" | "egypt" | "science" | "space" | "business" | "sea" | "modern";

const ERA_KEYWORDS: ReadonlyArray<readonly [Era, readonly string[]]> = [
  ["space", ["space", "planet*", "rocket*", "astronaut*", "nasa", "orbit*", "galax*", "mars", "moon"]],
  ["egypt", ["egypt*", "pharaoh*", "pyramid*", "nile", "cleopatra"]],
  [
    "ancient",
    [
      "rome",
      "roman*",
      "caesar",
      "augustus",
      "athens",
      "athenian*",
      "greek*",
      "greece",
      "sparta*",
      "legion*",
      "senate",
      "gladiator*",
      "empire",
      "emperor*",
      "denarius",
    ],
  ],
  [
    "medieval",
    [
      "medieval",
      "knight*",
      "castle*",
      "viking*",
      "crusade*",
      "plague",
      "feudal",
      "peasant*",
      "monk*",
      "king",
      "queen",
    ],
  ],
  ["sea", ["navigat*", "canoe*", "sail*", "voyag*", "pacific", "island*", "pirate*", "sailor*"]],
  [
    "science",
    [
      "scien*",
      "lab",
      "laborator*",
      "experiment*",
      "atom*",
      "dna",
      "cell",
      "cells",
      "molecul*",
      "chemi*",
      "biolog*",
      "physic*",
      "octopus*",
      "blood",
      "brain*",
      "virus*",
      "bacteri*",
      "evolution",
      "penicillin",
      "medicin*",
    ],
  ],
  [
    "business",
    [
      "company",
      "companies",
      "startup*",
      "econom*",
      "bank*",
      "stock*",
      "invest*",
      "profit*",
      "ceo",
      "brand*",
      "business*",
      "dollar*",
      "con",
      "scam*",
      "fraud*",
      "swindl*",
    ],
  ],
];

type Look = Omit<CastMember, "id" | "kind">;
const look = (name: string, l: Partial<Look>): Look => {
  const { id: _id, kind: _kind, ...rest } = CastMemberSchema.parse({ id: "x", name, kind: "person", ...l });
  return rest;
};

const ERA_CAST: Record<Era, readonly [Look, Look]> = {
  ancient: [
    look("The storyteller", {
      build: "average",
      skin: "tan",
      hair: "short",
      hairColor: "gray",
      outfit: "toga",
      outfitColor: "white",
      headwear: "laurel",
      facialHair: "beard",
      accessory: "sash",
    }),
    look("A soldier", {
      build: "broad",
      skin: "brown",
      hair: "short",
      hairColor: "black",
      outfit: "armor",
      outfitColor: "red",
      headwear: "helmet",
      facialHair: "stubble",
    }),
  ],
  medieval: [
    look("The storyteller", {
      build: "average",
      skin: "fair",
      hair: "long",
      hairColor: "brown",
      outfit: "robe",
      outfitColor: "purple",
      headwear: "hood",
      facialHair: "beard",
    }),
    look("A peasant", {
      build: "slim",
      skin: "tan",
      hair: "curly",
      hairColor: "red",
      outfit: "peasant",
      outfitColor: "brown",
      headwear: "none",
    }),
  ],
  egypt: [
    look("The storyteller", {
      build: "average",
      skin: "brown",
      hair: "short",
      hairColor: "black",
      outfit: "robe",
      outfitColor: "white",
      headwear: "headscarf",
      accessory: "necklace",
    }),
    look("A worker", {
      build: "broad",
      skin: "brown",
      hair: "bald",
      hairColor: "black",
      outfit: "tunic",
      outfitColor: "gold",
    }),
  ],
  science: [
    look("The scientist", {
      build: "average",
      skin: "fair",
      hair: "bun",
      hairColor: "brown",
      outfit: "lab-coat",
      outfitColor: "white",
      accessory: "glasses",
    }),
    look("A curious friend", {
      build: "slim",
      skin: "brown",
      hair: "curly",
      hairColor: "black",
      outfit: "casual",
      outfitColor: "orange",
    }),
  ],
  space: [
    look("The astronaut", {
      build: "average",
      skin: "tan",
      hair: "short",
      hairColor: "brown",
      outfit: "spacesuit",
      outfitColor: "white",
      headwear: "space-helmet",
    }),
    look("Mission control", {
      build: "slim",
      skin: "dark",
      hair: "braids",
      hairColor: "black",
      outfit: "lab-coat",
      outfitColor: "white",
      accessory: "glasses",
    }),
  ],
  business: [
    look("The narrator", {
      build: "average",
      skin: "tan",
      hair: "short",
      hairColor: "black",
      outfit: "suit",
      outfitColor: "gray",
      accessory: "glasses",
    }),
    look("A customer", {
      build: "average",
      skin: "fair",
      hair: "ponytail",
      hairColor: "blonde",
      outfit: "casual",
      outfitColor: "teal",
    }),
  ],
  sea: [
    look("The navigator", {
      build: "broad",
      skin: "brown",
      hair: "long",
      hairColor: "black",
      outfit: "tunic",
      outfitColor: "teal",
      accessory: "necklace",
    }),
    look("A young sailor", {
      build: "slim",
      skin: "brown",
      hair: "curly",
      hairColor: "black",
      outfit: "tunic",
      outfitColor: "orange",
    }),
  ],
  modern: [
    look("The narrator", {
      build: "average",
      skin: "tan",
      hair: "short",
      hairColor: "brown",
      outfit: "casual",
      outfitColor: "blue",
      accessory: "glasses",
    }),
    look("A friend", {
      build: "slim",
      skin: "brown",
      hair: "ponytail",
      hairColor: "black",
      outfit: "casual",
      outfitColor: "orange",
    }),
  ],
};

function eraOf(topic: string, narration: string): Era {
  const t = wordsOf(topic);
  const n = wordsOf(narration);
  let best: Era = "modern";
  let bestScore = 0;
  for (const [era, keys] of ERA_KEYWORDS) {
    const s = keywordHits(t, keys) * 3 + keywordHits(n, keys);
    if (s > bestScore) [best, bestScore] = [era, s];
  }
  return best;
}

/** The owl host as a cast member (the narrator of a cartoon-story video with `--host owl`). */
export const OWL_NARRATOR: CastMember = CastMemberSchema.parse({
  id: "c1",
  name: "The owl (narrator)",
  kind: "owl",
  outfitColor: "brown",
});

/** A two-person cast dressed for the topic's era (plus the owl narrator in front when asked). */
export function autoCast(topic: string, narration: string, host: "owl" | "none" = "none"): CastMember[] {
  const [a, b] = ERA_CAST[eraOf(topic, narration)];
  const people: CastMember[] = [a, b].map((l) => ({ ...l, id: "", kind: "person" as const }));
  const cast = host === "owl" ? [OWL_NARRATOR, ...people] : people;
  return cast.map((m, i) => ({ ...m, id: `c${i + 1}` }));
}

/* ---------- Actions ---------- */

interface Mood {
  action: CartoonAction;
  expression: Expression;
  holding?: HandheldProp;
  /** True when the narration itself suggested it (a story beat), not just the component. */
  fromWords: boolean;
}

const MOOD_KEYWORDS: ReadonlyArray<readonly [readonly string[], Omit<Mood, "fromWords">]> = [
  [
    [
      "money",
      "coin*",
      "silver",
      "gold",
      "pay",
      "pays",
      "paying",
      "price*",
      "tax*",
      "wealth*",
      "cost*",
      "cheap*",
      "cash",
      "bribe*",
      "dollar*",
      "franc*",
    ],
    { action: "count-money", expression: "smug", holding: "coin" },
  ],
  [
    [
      "war",
      "wars",
      "battle*",
      "fight*",
      "army",
      "armies",
      "soldier*",
      "legion*",
      "sword*",
      "attack*",
      "invad*",
      "barbarian*",
      "siege*",
      "troop*",
    ],
    { action: "fight", expression: "angry", holding: "sword" },
  ],
  [
    ["revolt*", "riot*", "protest*", "rebel*", "furious", "angry", "anger", "unpaid", "betray*"],
    { action: "angry", expression: "angry" },
  ],
  [
    [
      "fell",
      "fall",
      "falls",
      "collaps*",
      "lost",
      "lose",
      "loses",
      "broke",
      "broken",
      "died",
      "death",
      "dead",
      "ruin*",
      "weak*",
      "declin*",
      "poor",
      "humiliat*",
      "fail*",
    ],
    { action: "sad", expression: "sad" },
  ],
  [
    [
      "won",
      "win",
      "wins",
      "victor*",
      "success*",
      "triumph*",
      "celebrat*",
      "rose",
      "rise",
      "rises",
      "richer",
      "best",
      "saved",
    ],
    { action: "cheer", expression: "happy" },
  ],
  [
    ["explod*", "crash*", "suddenly", "shock*", "barely", "astonish*", "incredib*", "unbelievab*"],
    { action: "shocked", expression: "surprised" },
  ],
  [
    ["arriv*", "came", "comes", "enter*", "walked", "march*", "travel*", "journey*", "returned", "back"],
    { action: "walk-in", expression: "smug" },
  ],
  [
    ["left", "leave*", "gone", "remov*", "fled", "flee*", "escap*", "abandon*", "depart*", "vanish*"],
    { action: "walk-out", expression: "neutral" },
  ],
  [["run", "runs", "ran", "running", "race*", "rush*", "chase*"], { action: "run", expression: "worried" }],
  [
    ["give", "gave", "gives", "handed", "offer*", "gift*", "paid", "deliver*"],
    { action: "give", expression: "happy", holding: "money-bag" },
  ],
  [
    ["bow*", "obey*", "loyal*", "kneel*", "serve*", "honou*", "honor*"],
    { action: "bow", expression: "neutral" },
  ],
  [["wait*", "sat", "sit", "sits", "rest*"], { action: "sit", expression: "neutral" }],
  [
    ["why", "how", "wonder*", "myster*", "secret*", "question*", "suspicious", "doubt*"],
    { action: "think", expression: "worried" },
  ],
];

const COMPONENT_MOOD: Record<KineticComponent, Omit<Mood, "fromWords">> = {
  TitleCard: { action: "point", expression: "smug" },
  BigNumber: { action: "shocked", expression: "surprised" },
  BulletReveal: { action: "explain", expression: "neutral" },
  QuoteCard: { action: "talk", expression: "neutral" },
  Comparison: { action: "explain", expression: "neutral" },
  Timeline: { action: "point", expression: "neutral" },
  MapPin: { action: "point", expression: "neutral" },
  BarChart: { action: "point", expression: "worried" },
  IconGrid: { action: "think", expression: "neutral" },
  ImageFrame: { action: "talk", expression: "neutral" },
  Outro: { action: "wave", expression: "happy" },
};

/** What the acting character does in a scene: narration words first, then the component and sound cue. */
export function moodFor(scene: StoryScene): Mood {
  const words = wordsOf(scene.narration);
  let best: Omit<Mood, "fromWords"> | null = null;
  let bestHits = 0;
  for (const [keys, mood] of MOOD_KEYWORDS) {
    const n = keywordHits(words, keys);
    if (n > bestHits) [best, bestHits] = [mood, n];
  }
  if (best) return { ...best, fromWords: true };
  if (scene.narration.trim().endsWith("?"))
    return { action: "think", expression: "worried", fromWords: true };
  if (scene.sfx === "hit") return { action: "shocked", expression: "surprised", fromWords: false };
  return { ...COMPONENT_MOOD[scene.visual.component], fromWords: false };
}

/* ---------- Props ---------- */

const PROP_KEYWORDS: ReadonlyArray<readonly [readonly string[], SceneProp]> = [
  [["coin*", "silver", "money", "cash", "pay", "paid", "price*", "franc*", "dollar*"], "coin-pile"],
  [["gold", "treasure*", "wealth*", "fortune*", "rich", "richer"], "treasure-chest"],
  [["tax*", "bill", "bills", "bribe*", "debt*"], "money-bag"],
  [["emperor*", "king", "kings", "queen*", "throne*", "crown*", "reign*"], "throne"],
  [["army", "armies", "soldier*", "legion*", "war", "battle*", "border*", "frontier*"], "shield"],
  [["book*", "study", "studied", "history", "learn*"], "books"],
  [
    ["scroll*", "law", "laws", "letter*", "record*", "document*", "paper*", "newspaper*", "contract*"],
    "scroll",
  ],
  [["map", "maps", "split", "region*", "territor*", "east", "west", "halves"], "map"],
  [["world", "global*", "globe", "countr*"], "globe"],
  [["year", "years", "centur*", "decade*", "clock*", "hour*", "time", "month*"], "hourglass"],
  [["experiment*", "lab", "chemi*", "mold", "mould", "bacteri*"], "test-tubes"],
  [["idea*", "invent*", "discover*", "plan", "scheme*", "genius"], "lightbulb"],
  [["rocket*", "launch*"], "rocket"],
  [["planet*", "mars", "jupiter"], "planet"],
  [["computer*", "internet", "software", "code", "online"], "computer"],
  [["chart*", "data", "statistic*", "percent", "graph*"], "chart-board"],
  [["ship", "ships", "fleet*", "navy", "boat*", "canoe*", "sail*"], "ship"],
  [["wheat", "farm*", "harvest*", "grain*", "bread", "food"], "wheat"],
  [["fire*", "burn*", "flame*", "smoke"], "fire"],
  [["wall", "walls", "defen*"], "wall"],
  [["gate*", "door*"], "gate"],
  [["tower*", "castle*"], "tower"],
  [["tree", "trees", "forest*"], "tree"],
  [["statue*", "temple*", "monument*", "senate*", "forum"], "column"],
  [["table", "meeting*", "dinner*", "deal"], "table"],
];

const FREE_ORDER: readonly StagePosition[] = ["right", "left", "center-right", "center-left", "center"];

function autoProps(scene: StoryScene, taken: ReadonlySet<StagePosition>, max: number): StageProp[] {
  const words = wordsOf(`${scene.narration} ${scene.visualPrompt}`);
  const kinds: SceneProp[] = [];
  for (const [keys, kind] of PROP_KEYWORDS) {
    if (kinds.length >= max) break;
    if (keywordHits(words, keys) > 0 && !kinds.includes(kind)) kinds.push(kind);
  }
  const free = FREE_ORDER.filter((p) => !taken.has(p));
  return kinds.slice(0, free.length).map((kind, i) => ({
    kind,
    position: free[i]!,
    size: kind === "coin-pile" || kind === "hourglass" || kind === "lightbulb" ? "small" : "medium",
    motion:
      kind === "coin-pile"
        ? "fall"
        : i === 0 && scene.sfx === "pop"
          ? "pop"
          : kind === "chart-board"
            ? "grow"
            : "none",
    count: kind === "coin-pile" ? 3 : kind === "column" || kind === "tree" ? 2 : 1,
  }));
}

/* ---------- Stages ---------- */

const actor = (
  cast: string,
  position: StagePosition,
  mood: Omit<Mood, "fromWords">,
  speaking: boolean,
): StageActor => ({
  cast,
  position,
  action: mood.action,
  expression: mood.expression,
  ...(mood.holding ? { holding: mood.holding } : {}),
  speaking,
});

/** Speaking roles: the narrator (the owl if there is one, else the first person) and the others. */
export function castRoles(cast: readonly CastMember[]): { narrator: string; others: string[] } {
  const narrator = (cast.find((m) => m.kind === "owl") ?? cast[0])?.id ?? "c1";
  return { narrator, others: cast.map((m) => m.id).filter((id) => id !== narrator) };
}

export interface AutoStageContext {
  index: number;
  count: number;
  cast: readonly CastMember[];
  /** The set and time of the scene before (continuity), and the topic's own set. */
  prev?: Pick<Stage, "set" | "time" | "camera"> | null;
  topicSet: CartoonSet;
}

/** Pick the set: a strong keyword switches place, otherwise stay where the previous scene was. */
function pickSet(scene: StoryScene, c: AutoStageContext): CartoonSet {
  const scores = setScores(scene);
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const stay = c.prev?.set ?? c.topicSet;
  if (!top) return stay;
  const stayScore = scores.get(stay) ?? 0;
  // Hysteresis: only move for a narration hit that clearly beats the current place.
  return top[1] >= 2 && top[1] > stayScore ? top[0] : stay;
}

function pickTime(scene: StoryScene, set: CartoonSet, c: AutoStageContext): TimeOfDay {
  const words = wordsOf(scene.narration);
  if (set === "space") return "night";
  if (keywordHits(words, NIGHT) > 0) return "night";
  if (keywordHits(words, SUNSET) > 0) return "sunset";
  return c.prev && c.prev.set === set ? c.prev.time : "day";
}

function pickCamera(
  scene: StoryScene,
  actors: StageActor[],
  overlay: boolean,
  c: AutoStageContext,
): Stage["camera"] {
  const last = c.index === c.count - 1;
  let cam: Stage["camera"];
  if (c.index === 0) cam = "zoom-in";
  else if (last) cam = "zoom-out";
  else if (overlay) cam = "static";
  else if (scene.sfx === "hit") cam = "zoom-in";
  else if (actors.some((a) => a.action === "walk-in" || a.action === "run")) cam = "pan-right";
  else if (actors.length === 1 && actors[0]!.speaking) cam = "focus";
  else cam = (["static", "pan-left", "zoom-in", "pan-right", "zoom-out"] as const)[c.index % 5]!;
  if (cam !== "static" && cam === c.prev?.camera) cam = "static";
  return cam;
}

/** One scene's stage from rules (deterministic). */
export function autoStage(scene: StoryScene, c: AutoStageContext): Stage {
  const { narrator, others } = castRoles(c.cast);
  const other = others[0];
  const third = others[1];
  const comp = scene.visual.component;
  const overlay = OVERLAY_COMPONENTS.has(comp);
  const last = c.index === c.count - 1;
  const mood = moodFor(scene);
  const question = scene.narration.trim().endsWith("?");
  let actors: StageActor[];

  if (last || comp === "Outro") {
    const ids = [narrator, ...others].slice(0, 3);
    const spots: StagePosition[][] = [
      ["center"],
      ["center-left", "center-right"],
      ["left", "center", "right"],
    ];
    actors = ids.map((id, i) => ({
      ...actor(id, spots[ids.length - 1]![i]!, { action: "wave", expression: "happy" }, id === narrator),
      facing: "front" as const,
    }));
  } else if (c.index === 0) {
    actors = [actor(narrator, "center-left", { action: "point", expression: "smug" }, true)];
    if (other)
      actors.push(
        actor(
          other,
          "center-right",
          mood.fromWords ? mood : { action: "shocked", expression: "surprised" },
          false,
        ),
      );
  } else if (overlay) {
    actors = [actor(narrator, "left", COMPONENT_MOOD[comp], true)];
    if (comp === "Comparison" && other)
      actors.push(actor(other, "right", { action: "shrug", expression: "worried" }, false));
    else if (comp === "BigNumber" && other)
      actors.push(actor(other, "right", { action: "shocked", expression: "surprised" }, false));
  } else if (comp === "QuoteCard" && other) {
    actors = [
      actor(other, "center-right", { action: "talk", expression: "neutral" }, true),
      actor(narrator, "center-left", { action: "nod", expression: "neutral" }, false),
    ];
  } else if (mood.fromWords && other) {
    // A story beat: the second character acts it out, alone or watched by the narrator.
    actors =
      c.index % 2 === 1
        ? [actor(other, "center", mood, false)]
        : [
            actor(
              narrator,
              "center-left",
              { action: question ? "think" : "explain", expression: "neutral" },
              true,
            ),
            actor(other, "center-right", mood, false),
          ];
    if (third && c.index % 3 === 0 && actors.length === 1)
      actors.push(actor(third, "left", { action: "nod", expression: mood.expression }, false));
  } else {
    actors = [actor(narrator, "center", mood.fromWords ? mood : COMPONENT_MOOD[comp], true)];
  }

  const set = pickSet(scene, c);
  const taken = new Set(actors.map((a) => a.position));
  const props = autoProps(scene, taken, overlay ? 1 : 2);
  const bubbleText = question ? "?" : mood.action === "shocked" && scene.sfx === "hit" ? "!" : null;
  if (bubbleText) {
    const target = actors.find((a) => !a.speaking) ?? actors[0];
    if (target) target.bubble = { kind: bubbleText === "?" ? "think" : "say", text: bubbleText };
  }
  return {
    set,
    time: pickTime(scene, set, c),
    camera: pickCamera(scene, actors, overlay, c),
    actors,
    props,
    overlay,
  };
}

/** A whole storyboard from rules: a 2-person cast for the topic's era, one stage per scene. */
export function autoStoryboard(
  scenes: readonly StoryScene[],
  opts: { topic: string; host?: "owl" | "none" },
): Storyboard {
  const cast = autoCast(opts.topic, scenes.map((s) => s.narration).join(" "), opts.host ?? "none");
  const topicSet =
    setForText(opts.topic) ?? setForText(scenes.map((s) => s.narration).join(" ")) ?? "modern-city";
  const out: Storyboard["scenes"] = [];
  scenes.forEach((scene, index) => {
    const prev = out[index - 1]?.stage ?? null;
    out.push({
      id: scene.id,
      stage: autoStage(scene, { index, count: scenes.length, cast, prev, topicSet }),
    });
  });
  return { cast, scenes: out };
}

/* ---------- Variants (regen without an LLM) ---------- */

const ALT_ACTION: Record<CartoonAction, CartoonAction> = {
  idle: "nod",
  talk: "explain",
  explain: "point",
  point: "explain",
  wave: "cheer",
  cheer: "wave",
  shocked: "think",
  sad: "shrug",
  angry: "shocked",
  think: "shrug",
  shrug: "think",
  nod: "talk",
  "walk-in": "wave",
  "walk-out": "wave",
  run: "shocked",
  give: "count-money",
  fight: "angry",
  bow: "nod",
  sit: "think",
  "count-money": "give",
  // Everyday actions (product stories): a variant keeps the same activity in another form.
  "use-phone": "type",
  type: "use-phone",
  listen: "dance",
  dance: "cheer",
  carry: "give",
  drink: "relax",
  eat: "relax",
  stressed: "think",
  search: "think",
  photo: "use-phone",
  relax: "listen",
  exercise: "cheer",
  write: "type",
  sleep: "relax",
  cook: "eat",
};

const ALT_EXPRESSION: Record<Expression, Expression> = {
  neutral: "happy",
  happy: "smug",
  sad: "worried",
  angry: "surprised",
  surprised: "worried",
  worried: "surprised",
  smug: "happy",
};

const VARIANT_CAMERAS: readonly Stage["camera"][] = [
  "zoom-in",
  "pan-right",
  "zoom-out",
  "pan-left",
  "focus",
  "static",
];

/**
 * A clearly different staging of the same scene, deterministic per attempt: the actors swap sides and
 * change action and expression, the props move, the camera changes. Same set and cast (continuity).
 */
export function stageVariant(stage: Stage, cast: readonly CastMember[], attempt: number): Stage {
  const actors: StageActor[] = stage.actors.length
    ? stage.actors.map((a) => {
        const { facing: _facing, ...rest } = a;
        const action = attempt % 2 === 1 ? ALT_ACTION[a.action] : ALT_ACTION[ALT_ACTION[a.action]];
        return { ...rest, position: MIRROR[a.position], action, expression: ALT_EXPRESSION[a.expression] };
      })
    : [actor(castRoles(cast).narrator, "center", { action: "explain", expression: "happy" }, true)];
  // A lone actor at centre would stay put: move it to one side.
  if (actors.length === 1 && actors[0]!.position === "center")
    actors[0]!.position = attempt % 2 ? "center-left" : "center-right";
  const taken = new Set(actors.map((a) => a.position));
  const props = stage.props
    .map((p) => ({ ...p, position: MIRROR[p.position] }))
    .filter((p, i, all) => !taken.has(p.position) && all.findIndex((q) => q.position === p.position) === i);
  const start = Math.max(0, VARIANT_CAMERAS.indexOf(stage.camera));
  let camera = VARIANT_CAMERAS[(start + attempt) % VARIANT_CAMERAS.length]!;
  if (camera === stage.camera) camera = VARIANT_CAMERAS[(start + attempt + 1) % VARIANT_CAMERAS.length]!;
  return { ...stage, camera, actors, props };
}
