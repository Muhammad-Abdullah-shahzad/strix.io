/**
 * Product stories (src/product/story.ts) and the script-grounded storyboard: the planned title reaches the
 * product prompts, the product's form, product stories show the product and stay in its world, and the
 * product vocabulary never leaks into other videos. Uses the product-demo fixture set (Brightloop).
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  baseHandheld,
  ProductBriefSchema,
  ScenePlanSchema,
  StageSchema,
  StoryboardSchema,
  type ProductBrief,
  type Stage,
  type Storyboard,
  type VideoProps,
} from "@strix/shared";
import { buildVideoProps } from "@strix/video";
import { getConfig } from "../src/config";
import { loadPrompt, renderPrompt } from "../src/prompts";
import { guessForm, ProductDraftSchema } from "../src/product/brief";
import { withProduct } from "../src/product/render";
import { productAngle } from "../src/product/steps";
import {
  asProductStory,
  cleanProductStage,
  fallbackProductStoryboard,
  productCastProblems,
  productStory,
  productStoryProblems,
  showsProduct,
  withProductShown,
} from "../src/product/story";
import {
  libraryVars,
  normalizeStage,
  planProblems,
  StoryboardLLMSchema,
  validateStoryboard,
} from "../src/steps/storyboard";

const root = getConfig().root;
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8")) as unknown;
const draft = ProductDraftSchema.parse(readJson("examples/fixtures/product-demo/product.json"));
const BRIEF: ProductBrief = ProductBriefSchema.parse({
  url: "https://brightloop.example/",
  finalUrl: "https://brightloop.example/",
  siteName: "Brightloop",
  name: draft.name,
  tagline: draft.tagline,
  summary: draft.summary,
  features: draft.features,
  price: draft.price,
  audience: draft.audience,
  cta: draft.cta,
  brandColor: null,
  form: draft.form ?? null,
  images: [{ id: "p1", src: "/files/run/product/p1.png", width: 1200, height: 630, alt: null }],
  readAt: new Date().toISOString(),
});
const PLAN = ScenePlanSchema.parse(readJson("examples/fixtures/product-demo/scenes.json"));
const STORY = productStory(BRIEF, "How one-tap check-ins save a habit on a busy morning", "Start free trial");

const person = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Person ${id}`,
  kind: "person",
  ...extra,
});
const stage = (s: Record<string, unknown> = {}): Stage =>
  StageSchema.parse({ set: "home", actors: [], ...s });

describe("the planned title", () => {
  it("is the product video's angle when the input has a topic", () => {
    expect(productAngle({ topic: "  How one-tap check-ins save a habit " })).toBe(
      "How one-tap check-ins save a habit",
    );
    expect(productAngle({})).toBeNull();
  });

  it("reaches the product script, scenes, meta and storyboard prompts", () => {
    const angle = "Before and after: a noisy bedroom recording cleaned up";
    for (const name of ["script.product", "scenes.product", "meta.product", "storyboard.product"]) {
      const p = loadPrompt(name);
      const vars: Record<string, string | number | boolean | null> = { angle };
      for (const m of p.user.matchAll(/\{\{(\w+)\}\}/g)) if (!(m[1]! in vars)) vars[m[1]!] = "x";
      expect(renderPrompt(p.user, vars)).toContain(angle);
    }
  });
});

describe("product form", () => {
  it("is guessed from the words when the model names none", () => {
    expect(guessForm(BRIEF)).toBe("app");
    expect(
      guessForm({
        name: "Glow Serum",
        tagline: null,
        summary: "A 30 ml vitamin C serum for tired skin.",
        features: [{ title: "Light", detail: "Absorbs in seconds" }],
      }),
    ).toBe("bottle");
    expect(
      guessForm({
        name: "Trail Pack",
        tagline: null,
        summary: "A 20 litre hiking backpack.",
        features: [{ title: "Pockets", detail: "Seven of them" }],
      }),
    ).toBe("box");
    expect(STORY.form).toBe("app");
  });

  it("tells computer software from a phone app", () => {
    const audacity = {
      name: "Audacity",
      tagline: "Free, open source audio software",
      summary: "Record and edit audio on Windows, macOS and Linux. Export to MP3, FLAC and more.",
      features: [{ title: "Noise Reduction", detail: "Remove hiss and hum from any recording" }],
    };
    expect(guessForm(audacity)).toBe("software");
    expect(
      guessForm({
        name: "Steps",
        tagline: "A habit app",
        summary: "Check in from your phone with one tap.",
        features: [],
      }),
    ).toBe("app");
  });

  it("software is a laptop: never on a phone screen, never waved about", () => {
    const sw = productStory({ ...BRIEF, form: "software" }, null, "Download");
    const cleaned = cleanProductStage(
      stage({
        actors: [{ cast: "c1", position: "center", action: "wave", holding: "product" }],
        screen: { device: "phone", title: "Brightloop", lines: [] },
      }),
      sw,
    );
    expect(cleaned.screen?.device).toBe("laptop");
    expect(cleaned.actors[0]!.holding).toBeUndefined();
    const shown = withProductShown(
      stage({
        actors: [
          { cast: "c1", position: "center", action: "cheer" },
          { cast: "c2", position: "left", action: "explain" },
        ],
      }),
      { form: "software" },
    );
    expect(shown.actors.map((a) => a.holding)).toEqual([undefined, "product"]);
  });
});

describe("product story checks", () => {
  const n = PLAN.scenes.length;
  const plain = (cast = [person("c1"), person("c2")]): Storyboard =>
    StoryboardSchema.parse({
      cast,
      scenes: PLAN.scenes.map((s) => ({
        id: s.id,
        stage: stage({ actors: [{ cast: "c1", position: "center", action: "explain" }] }),
      })),
    });

  it("asks for the product on stage and in the last scene", () => {
    const problems = productStoryProblems(plain(), PLAN, STORY).join(" ");
    expect(problems).toMatch(/show the product/);
    expect(problems).toMatch(/call to action\) must show the product/);
  });

  it("refuses mascots, pets and costumes the product has nothing to do with", () => {
    expect(
      productCastProblems(
        StoryboardSchema.parse({
          cast: [person("c1"), { id: "c2", name: "Brightloop owl", kind: "owl" }],
          scenes: [{ id: "s1", stage: stage() }],
        }).cast,
        STORY,
      ).join(" "),
    ).toMatch(/owl mascot/);
    expect(
      productCastProblems(
        StoryboardSchema.parse({
          cast: [person("c1", { outfit: "toga" })],
          scenes: [{ id: "s1", stage: stage() }],
        }).cast,
        STORY,
      ).join(" "),
    ).toMatch(/toga/);
    expect(
      productCastProblems(
        StoryboardSchema.parse({
          cast: [{ id: "c1", name: "A cat", kind: "cat" }],
          scenes: [{ id: "s1", stage: stage() }],
        }).cast,
        STORY,
      ).join(" "),
    ).toMatch(/pets/);
    expect(productCastProblems(plain().cast, STORY)).toEqual([]);
  });

  it("refuses off-world things and screen prices the page doesn't show", () => {
    const sb = plain();
    sb.scenes[1]!.stage = stage({
      set: "palace",
      props: [{ kind: "treasure-chest", position: "left", size: "medium", motion: "none", count: 1 }],
    });
    sb.scenes[2]!.stage = stage({
      screen: { device: "phone", title: "Brightloop", lines: [], badge: "$9/month" },
    });
    const text = productStoryProblems(sb, PLAN, STORY).join(" ");
    expect(text).toMatch(/set "palace"/);
    expect(text).toMatch(/treasure-chest/);
    expect(text).toMatch(/must be the price exactly/);
  });

  it("passes a storyboard that shows the product in half the scenes and at the end", () => {
    const sb = plain();
    sb.scenes.forEach((s, i) => {
      if (i % 2 === 0 || i === n - 1)
        s.stage = stage({
          actors: [
            {
              cast: "c1",
              position: "center",
              action: "use-phone",
              holding: "product",
              expression: "happy",
              speaking: false,
            },
          ],
        });
    });
    expect(productStoryProblems(sb, PLAN, STORY)).toEqual([]);
  });
});

describe("product story clean-up and fallback", () => {
  it("puts the product in a free hand, else on its stand", () => {
    const held = withProductShown(
      stage({
        actors: [
          { cast: "c1", position: "center", action: "explain", expression: "neutral", speaking: false },
        ],
      }),
    );
    expect(held.actors[0]!.holding).toBe("product");
    const stand = withProductShown(
      stage({
        actors: [{ cast: "c1", position: "center", action: "fight", expression: "neutral", speaking: false }],
      }),
    );
    expect(stand.props.some((p) => p.kind === "product")).toBe(true);
  });

  it("patched scenes and the last scene show the product; the share is met; off-world things go", () => {
    const sb = StoryboardSchema.parse({
      cast: [person("c1")],
      scenes: PLAN.scenes.map((s) => ({
        id: s.id,
        stage: stage({
          set: "battlefield",
          actors: [{ cast: "c1", position: "center", action: "explain", holding: "sword" }],
          props: [{ kind: "coin-pile", position: "left" }],
        }),
      })),
    });
    const out = asProductStory(sb, PLAN, STORY, ["s2"]);
    const shown = out.scenes.filter((s) => showsProduct(s.stage)).length;
    expect(shown).toBeGreaterThanOrEqual(Math.ceil(PLAN.scenes.length * 0.4));
    expect(showsProduct(out.scenes[1]!.stage)).toBe(true);
    expect(showsProduct(out.scenes[PLAN.scenes.length - 1]!.stage)).toBe(true);
    expect(
      out.scenes.every(
        (s) => s.stage.set !== "battlefield" && !s.stage.props.some((p) => p.kind === "coin-pile"),
      ),
    ).toBe(true);
    expect(out.scenes.every((s) => s.stage.actors.every((a) => a.holding !== "sword"))).toBe(true);
  });

  it("the rule-based product story is the customers with the product, and passes the checks", () => {
    const sb = fallbackProductStoryboard(PLAN, STORY);
    expect(sb.cast.every((m) => m.kind === "person" && m.outfit === "casual")).toBe(true);
    expect(validateStoryboard(sb, PLAN, { host: "none", product: true })).toEqual([]);
    expect(productStoryProblems(sb, PLAN, STORY).filter((p) => !p.startsWith("Only"))).toEqual([]);
  });
});

describe("every storyboard is planned from the script", () => {
  it("real models must write the world and what each scene shows", () => {
    const sb = StoryboardLLMSchema.parse({ cast: [person("c1")], scenes: [{ id: "s1", stage: stage() }] });
    expect(planProblems(sb).join(" ")).toMatch(/world/);
    expect(planProblems(sb).join(" ")).toMatch(/shows/);
    const ok = StoryboardLLMSchema.parse({
      cast: [person("c1")],
      world: { hero: "Rae, a podcaster", setting: "Her bedroom at night", objects: ["microphone", "laptop"] },
      scenes: [{ id: "s1", shows: "Rae records while the fan hums", stage: stage() }],
    });
    expect(planProblems(ok)).toEqual([]);
  });

  it("other videos never get the product, its stand or a screen", () => {
    expect(String(libraryVars(10).heldProps)).not.toMatch(/\bproduct\b/);
    expect(String(libraryVars(10, true).sceneProps)).toMatch(/\bproduct\b/);
    const cast = StoryboardSchema.parse({
      cast: [person("c1")],
      scenes: [{ id: "s1", stage: stage() }],
    }).cast;
    const st = stage({
      actors: [
        {
          cast: "c1",
          position: "center",
          action: "explain",
          expression: "neutral",
          holding: "product",
          speaking: false,
        },
      ],
      props: [{ kind: "product", position: "left", size: "medium", motion: "none", count: 1 }],
      screen: { device: "phone", title: "x", lines: [] },
    });
    const out = normalizeStage(st, cast, "", false);
    expect(showsProduct(out)).toBe(false);
    expect(showsProduct(normalizeStage(st, cast, "", true))).toBe(true);
  });
});

describe("the product per style", () => {
  const product = { ...BRIEF, images: [] };
  const props = (): VideoProps =>
    buildVideoProps({
      cast: [{ id: "c1", name: "Rae", kind: "person" }],
      scenes: [
        {
          narration: "Mornings are a rush.",
          seconds: 3,
          visual: { component: "TitleCard", props: { title: "Rush" } },
          stage: {
            set: "home",
            actors: [{ cast: "c1", position: "center", action: "use-phone", holding: "product" }],
            props: [{ kind: "product", position: "right" }],
          },
        },
        {
          narration: "One tap and it's done.",
          seconds: 3,
          visual: { component: "TitleCard", props: { title: "Tap" } },
          stage: {
            set: "home",
            actors: [],
            screen: { device: "phone", title: "Brightloop", lines: ["One tap"] },
          },
        },
        {
          narration: "Start your trial.",
          seconds: 3,
          visual: { component: "Outro", props: { cta: "Start free trial" } },
          stage: { set: "home", actors: [{ cast: "c1", position: "center", action: "wave" }] },
        },
      ],
    });

  it("3D looks keep the product on stage, a card only where it isn't shown and at the end", () => {
    const out = withProduct(props(), product, "/nonexistent", "toon-3d");
    expect(out.product?.form).toBe("app");
    expect(out.scenes[0]!.productShot).toBeUndefined();
    expect(out.scenes[1]!.productShot).toBeUndefined();
    expect(out.scenes[1]!.stage?.screen).toBeDefined();
    expect(out.scenes[2]!.productShot).toBe("card");
  });

  it("2D packs draw an item they have no art for as an empty hand, never a coin", () => {
    expect(baseHandheld("microphone")).toBeUndefined();
    expect(baseHandheld("product")).toBeUndefined();
    expect(baseHandheld("laptop")).toBe("book");
    expect(baseHandheld("sword")).toBe("sword");
  });

  it("2D looks show the card wherever the product is, an app stays in the hand as a phone", () => {
    const out = withProduct(props(), product, "/nonexistent", "cartoon-story");
    expect(out.scenes.map((s) => s.productShot)).toEqual(["card", "card", "card"]);
    expect(out.scenes[0]!.stage?.actors[0]!.holding).toBe("phone");
    expect(out.scenes[0]!.stage?.props.some((p) => p.kind === "product")).toBe(false);
    expect(out.scenes[1]!.stage?.screen).toBeUndefined();
  });
});
