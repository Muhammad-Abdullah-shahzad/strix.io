/**
 * Product stories: the storyboard of a product video in a story style (scriptMode "ai-product").
 *
 * The cast are the product's own customers and every scene acts out its part of the script with the
 * product at the centre: the product in someone's hand (holding "product"), big on its stand (prop
 * "product") or on a device close-up (stage.screen, 3D looks). Things from other eras and fantasy
 * (swords, thrones, togas…) are refused unless the product's own page names them. A storyboard the rules
 * had to patch still shows the product: the patched scenes and the last scene get it, and the video as a
 * whole shows it in at least PRODUCT_SHARE of its scenes.
 */
import {
  CastMemberSchema,
  STAGE_X,
  type CastMember,
  type CartoonAction,
  type ProductBrief,
  type ProductForm,
  type ScenePlan,
  type Stage,
  type StagePosition,
  type Storyboard,
} from "@strix/shared";
import { autoStage, setForText } from "../storyboard-auto";
import { normalizeWord, tokenize } from "../util/text";
import { formOf } from "./brief";

export interface ProductStory {
  brief: ProductBrief;
  form: ProductForm;
  /** The video's title (a calendar day's planned topic), or null. */
  angle: string | null;
  cta: string;
}

/** Share of scenes that must show the product (the prompt asks for half; the check leaves some room). */
export const PRODUCT_SHARE = 0.4;

export const FORM_LABEL: Record<ProductForm, string> = {
  app: "a phone app: in a hand it is a phone showing the app, on its stand a big phone showing it; a screen scene is a phone",
  software:
    "software used on a computer: in a hand it is a laptop showing it, on its stand a monitor showing it; a screen scene is a laptop (never a phone)",
  box: "a box with the product's picture on its front",
  bottle: "a bottle with the product's picture as its label",
};

export function productStory(brief: ProductBrief, angle: string | null, cta: string): ProductStory {
  return { brief, form: formOf(brief), angle, cta };
}

/** Does this stage show the product: in a hand, on its stand, or on a screen? */
export const showsProduct = (st: Stage): boolean =>
  Boolean(st.screen) ||
  st.props.some((p) => p.kind === "product") ||
  st.actors.some((a) => a.holding === "product");

/* ---------- What belongs in a product story ---------- */

const OFF_WORLD = {
  set: ["ancient-city", "palace", "battlefield", "desert", "space"],
  prop: [
    "treasure-chest",
    "sword",
    "shield",
    "crown",
    "throne",
    "column",
    "statue",
    "torch",
    "scroll",
    "coin-pile",
    "money-bag",
    "ship",
    "tent",
    "tower",
    "gate",
    "wall",
    "rocket",
    "planet",
  ],
  held: ["sword", "shield", "spear", "torch", "crown", "scroll", "coin", "money-bag"],
  outfit: ["toga", "armor", "robe", "royal", "tunic", "peasant", "spacesuit"],
  headwear: ["crown", "laurel", "helmet", "space-helmet"],
} as const;

const ANIMAL_WORDS: Record<string, string[]> = {
  dog: ["dog", "dogs", "puppy", "pet", "pets"],
  cat: ["cat", "cats", "kitten", "pet", "pets"],
  bird: ["bird", "birds", "parrot", "pet", "pets"],
  owl: ["owl", "owls"],
};

function briefWords(brief: ProductBrief): Set<string> {
  const text = [
    brief.name,
    brief.tagline,
    brief.summary,
    brief.audience,
    ...brief.features.flatMap((f) => [f.title, f.detail]),
  ]
    .filter(Boolean)
    .join(" ");
  return new Set(tokenize(text).map(normalizeWord));
}

/** An item the brief itself names ("treasure-chest" is fine for a treasure-hunt game). */
function named(words: ReadonlySet<string>, item: string): boolean {
  return item.split("-").some((w) => w.length > 2 && (words.has(w) || words.has(`${w}s`)));
}

/** Off-world things in a stage or cast, as "what (where)" strings. */
function offWorld(words: ReadonlySet<string>, sb: Pick<Storyboard, "cast">, stage?: Stage): string[] {
  const out: string[] = [];
  if (stage) {
    if ((OFF_WORLD.set as readonly string[]).includes(stage.set) && !named(words, stage.set))
      out.push(`set "${stage.set}"`);
    for (const p of stage.props)
      if ((OFF_WORLD.prop as readonly string[]).includes(p.kind) && !named(words, p.kind))
        out.push(`prop "${p.kind}"`);
    for (const a of stage.actors)
      if (a.holding && (OFF_WORLD.held as readonly string[]).includes(a.holding) && !named(words, a.holding))
        out.push(`${a.cast} holding "${a.holding}"`);
  } else {
    for (const m of sb.cast) {
      if (m.kind !== "person" && m.kind !== "owl" && !ANIMAL_WORDS[m.kind]!.some((w) => words.has(w)))
        out.push(`${m.id} is a ${m.kind} (the product isn't for pets)`);
      if (
        m.kind === "owl" &&
        !m.name.toLowerCase().includes("narrator") &&
        !ANIMAL_WORDS.owl!.some((w) => words.has(w))
      )
        out.push(`${m.id} is an owl mascot (the product has none)`);
      if (
        m.kind === "person" &&
        (OFF_WORLD.outfit as readonly string[]).includes(m.outfit) &&
        !named(words, m.outfit)
      )
        out.push(`${m.id} wears "${m.outfit}"`);
      if (
        m.kind === "person" &&
        (OFF_WORLD.headwear as readonly string[]).includes(m.headwear) &&
        !named(words, m.headwear)
      )
        out.push(`${m.id} wears a "${m.headwear}"`);
    }
  }
  return out;
}

const DIGITS = /\d/;
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "");

/** Screen text checks: pictures by id, the price only as the page gives it. */
function screenProblems(stage: Stage, story: ProductStory, label: string): string[] {
  const sc = stage.screen;
  if (!sc) return [];
  const problems: string[] = [];
  const ids = story.brief.images.map((i) => i.id);
  if (sc.picture && !ids.includes(sc.picture))
    problems.push(
      `${label}: screen picture "${sc.picture}" is not one of the product's pictures (${ids.join(", ") || "none: leave picture out"})`,
    );
  if (sc.badge && DIGITS.test(sc.badge)) {
    if (!story.brief.price)
      problems.push(
        `${label}: screen badge "${sc.badge}" shows a number, but the page shows no price; leave the badge out`,
      );
    else if (squash(sc.badge) !== squash(story.brief.price))
      problems.push(
        `${label}: screen badge "${sc.badge}" must be the price exactly as the page shows it ("${story.brief.price}") or be left out`,
      );
  }
  return problems;
}

/** Cast members who aren't the product's customers (mascots, pets of a product not for pets, costumes). */
export function productCastProblems(cast: readonly CastMember[], story: ProductStory): string[] {
  const off = offWorld(briefWords(story.brief), { cast: [...cast] });
  return off.length
    ? [`The cast must be the product's own customers in today's clothes: ${off.join("; ")}`]
    : [];
}

/** Everything a product story must get right, beyond the usual storyboard rules (fed back on retry). */
export function productStoryProblems(sb: Storyboard, plan: ScenePlan, story: ProductStory): string[] {
  const words = briefWords(story.brief);
  const problems: string[] = productCastProblems(sb.cast, story);
  const stages = plan.scenes.map((s) => sb.scenes.find((x) => x.id === s.id)?.stage ?? null);
  stages.forEach((st, i) => {
    if (!st) return;
    const label = plan.scenes[i]!.id;
    const off = offWorld(words, sb, st);
    if (off.length)
      problems.push(
        `${label}: ${off.join(", ")} don't belong in a story about ${story.brief.name}; use things from its users' everyday life`,
      );
    problems.push(...screenProblems(st, story, label));
  });
  const n = plan.scenes.length;
  const showing = stages.filter((st) => st && showsProduct(st)).length;
  const need = Math.ceil(n * PRODUCT_SHARE);
  if (showing < need) {
    problems.push(
      `Only ${showing} of ${n} scenes show the product; show it (holding "product", a "product" prop, or a screen) in at least ${Math.ceil(n / 2)}, wherever the narration is about it`,
    );
  }
  const last = stages[n - 1];
  if (last && !showsProduct(last))
    problems.push(
      `${plan.scenes[n - 1]!.id} (the call to action) must show the product: the hero holding "product" and the product on its stand`,
    );
  const screens = stages.map((st) => Boolean(st?.screen));
  if (screens.filter(Boolean).length > Math.ceil(n / 3))
    problems.push(
      `Too many screens (${screens.filter(Boolean).length}); use at most ${Math.ceil(n / 3)}, and act the rest out with the cast`,
    );
  for (let i = 1; i < screens.length; i++) {
    if (screens[i] && screens[i - 1]) {
      problems.push(
        `${plan.scenes[i - 1]!.id} and ${plan.scenes[i]!.id} are both screens; never two in a row`,
      );
      break;
    }
  }
  return problems;
}

/* ---------- Deterministic clean-up ---------- */

/** Actions a person can do with the product in hand (the rest need both hands, a different item, or travel off). */
const HOLDS_PRODUCT: ReadonlySet<CartoonAction> = new Set<CartoonAction>([
  "idle",
  "talk",
  "explain",
  "point",
  "wave",
  "cheer",
  "nod",
  "shrug",
  "give",
  "think",
  "walk-in",
  "use-phone",
  "photo",
  "listen",
  "drink",
  "relax",
  "carry",
  "dance",
  "exercise",
]);

/** Software is a laptop in the hand: held out while talking or showing it, not waved, cheered or danced with. */
const HOLDS_LAPTOP: ReadonlySet<CartoonAction> = new Set<CartoonAction>(
  [...HOLDS_PRODUCT].filter(
    (a) => !["wave", "cheer", "dance", "exercise", "drink", "photo", "shrug", "point"].includes(a),
  ),
);
const canHold = (action: CartoonAction, form?: ProductForm) =>
  (form === "software" ? HOLDS_LAPTOP : HOLDS_PRODUCT).has(action);

const ORDER: StagePosition[] = ["center-right", "center-left", "right", "left", "center"];

/** Off-world items removed, screen fixed (bad picture or price badge dropped). The cast is left alone. */
export function cleanProductStage(
  stage: Stage,
  story: ProductStory,
  words: ReadonlySet<string> = briefWords(story.brief),
): Stage {
  const props = stage.props.filter(
    (p) => !((OFF_WORLD.prop as readonly string[]).includes(p.kind) && !named(words, p.kind)),
  );
  const actors = stage.actors.map((a) => {
    const offWorld =
      a.holding && (OFF_WORLD.held as readonly string[]).includes(a.holding) && !named(words, a.holding);
    // A laptop can't be waved or danced with: the product goes to its stand instead (asProductStory).
    const awkward = a.holding === "product" && !canHold(a.action, story.form);
    if (offWorld || awkward) {
      const { holding: _h, ...rest } = a;
      return rest;
    }
    return a;
  });
  const set =
    (OFF_WORLD.set as readonly string[]).includes(stage.set) && !named(words, stage.set) ? "home" : stage.set;
  let screen = stage.screen;
  if (screen) {
    const ids = story.brief.images.map((i) => i.id);
    const next = { ...screen };
    if (next.picture && !ids.includes(next.picture)) delete next.picture;
    if (
      next.badge &&
      DIGITS.test(next.badge) &&
      (!story.brief.price || squash(next.badge) !== squash(story.brief.price))
    )
      delete next.badge;
    // The device is the one the product runs on: a computer program never shows on a phone.
    if (story.form === "software") next.device = "laptop";
    if (story.form === "app") next.device = "phone";
    screen = next;
  }
  return { ...stage, set, props, actors, ...(screen ? { screen } : {}) };
}

/** The stage with the product in it: in the first free hand that can hold it, else on its stand in a free spot. */
export function withProductShown(stage: Stage, opts: { stand?: boolean; form?: ProductForm } = {}): Stage {
  let st = stage;
  if (!showsProduct(st)) {
    const i = st.actors.findIndex((a) => canHold(a.action, opts.form));
    if (i >= 0)
      st = { ...st, actors: st.actors.map((a, j) => (j === i ? { ...a, holding: "product" as const } : a)) };
  }
  const wantStand = opts.stand || !showsProduct(st);
  if (wantStand && !st.screen && !st.props.some((p) => p.kind === "product")) {
    const taken = new Set<StagePosition>([
      ...st.actors.map((a) => a.position),
      ...st.props.map((p) => p.position),
    ]);
    const spot = ORDER.find((p) => !taken.has(p));
    if (spot) {
      const props = [
        ...st.props,
        {
          kind: "product" as const,
          position: spot,
          size: "medium" as const,
          motion: "pop" as const,
          count: 1,
        },
      ];
      // Keep at most 4 props: drop the furthest-from-centre other prop when full.
      while (props.length > 4) {
        const k = props
          .map((p, j) => ({ j, d: p.kind === "product" ? -1 : Math.abs(STAGE_X[p.position] - 0.5) }))
          .sort((a, b) => b.d - a.d)[0]!.j;
        props.splice(k, 1);
      }
      st = { ...st, props };
    }
  }
  return st;
}

/**
 * The storyboard as a product story: every stage cleaned; the patched (rule-staged) scenes and the last
 * scene show the product; then, if fewer than PRODUCT_SHARE of the scenes show it, the scenes whose
 * narration names it (then the others, evenly) get it too.
 */
export function asProductStory(
  sb: Storyboard,
  plan: ScenePlan,
  story: ProductStory,
  patched: readonly string[] = [],
): Storyboard {
  const words = briefWords(story.brief);
  const n = sb.scenes.length;
  const scenes = sb.scenes.map((s, i) => {
    let stage = cleanProductStage(s.stage, story, words);
    if (patched.includes(s.id) || i === n - 1)
      stage = withProductShown(stage, { stand: i === n - 1, form: story.form });
    return { id: s.id, stage };
  });
  const need = Math.ceil(n * PRODUCT_SHARE);
  let showing = scenes.filter((s) => showsProduct(s.stage)).length;
  if (showing < need) {
    const nameWords = tokenize(story.brief.name)
      .map(normalizeWord)
      .filter((w) => w.length > 2);
    const narr = new Map(plan.scenes.map((s) => [s.id, new Set(tokenize(s.narration).map(normalizeWord))]));
    const naming = (id: string) => nameWords.some((w) => narr.get(id)?.has(w));
    const order = scenes
      .map((s, i) => ({ i, s }))
      .filter(({ s }) => !showsProduct(s.stage))
      .sort((a, b) => Number(naming(b.s.id)) - Number(naming(a.s.id)) || (a.i % 2) - (b.i % 2) || a.i - b.i);
    for (const { i } of order) {
      if (showing >= need) break;
      const next = withProductShown(scenes[i]!.stage, { form: story.form });
      if (showsProduct(next)) {
        scenes[i] = { id: scenes[i]!.id, stage: next };
        showing++;
      }
    }
  }
  return { cast: sb.cast, scenes };
}

/* ---------- Rule-based product story (the model failed) ---------- */

/** The customer and a friend, in today's clothes. */
export function productCast(story: ProductStory): CastMember[] {
  const who = story.brief.audience ? `A customer: ${story.brief.audience}` : "The customer";
  return [
    CastMemberSchema.parse({
      id: "c1",
      name: who.slice(0, 40),
      kind: "person",
      build: "average",
      skin: "tan",
      hair: "ponytail",
      hairColor: "brown",
      outfit: "casual",
      outfitColor: "teal",
      accessory: "none",
    }),
    CastMemberSchema.parse({
      id: "c2",
      name: "A friend",
      kind: "person",
      build: "average",
      skin: "brown",
      hair: "short",
      hairColor: "black",
      outfit: "casual",
      outfitColor: "orange",
      accessory: "glasses",
    }),
  ];
}

/** A whole product story by rules: the customer and a friend in the product's everyday place, product shown. */
export function fallbackProductStoryboard(plan: ScenePlan, story: ProductStory): Storyboard {
  const cast = productCast(story);
  const text = [story.angle, story.brief.summary, story.brief.audience].filter(Boolean).join(" ");
  const guess = setForText(text);
  const topicSet =
    guess && !(OFF_WORLD.set as readonly string[]).includes(guess)
      ? guess
      : story.form === "app" || story.form === "software"
        ? "office"
        : "home";
  const scenes: Storyboard["scenes"] = [];
  plan.scenes.forEach((scene, index) => {
    const prev = scenes[index - 1]?.stage ?? null;
    scenes.push({
      id: scene.id,
      stage: autoStage(scene, { index, count: plan.scenes.length, cast, prev, topicSet }),
    });
  });
  return asProductStory(
    { cast, scenes },
    plan,
    story,
    plan.scenes.map((s) => s.id),
  );
}
