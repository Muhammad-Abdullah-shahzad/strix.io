import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  IMPLEMENTED_STYLES,
  MetaLLMSchema,
  parseVideoInput,
  ResearchSchema,
  ScenePlanSchema,
  ScriptSchema,
  StoryboardSchema,
  type ScenePlan,
  type Stage,
  type Storyboard,
  type VideoProps,
} from "@strix/shared";
import { buildVideoProps } from "@strix/video";
import { getConfig } from "../src/config";
import { loadPrompt, renderPrompt } from "../src/prompts";
import { FixtureLLMProvider, fixtureSetFor } from "../src/providers/llm";
import { autoStoryboard, stageVariant } from "../src/storyboard-auto";
import { withStoryboard } from "../src/steps/compose";
import { pickStageHero } from "../src/steps/package";
import { storyboardCheck } from "../src/steps/qa";
import { RENDER_SETTINGS, segmentHash } from "../src/steps/render";
import { sceneCountRange, validateScenePlan } from "../src/steps/scenes";
import { validateScript, wordBudget } from "../src/steps/script";
import {
  applyStageOverrides,
  bubbleRepeatsNarration,
  fallbackStoryboard,
  libraryVars,
  lookVars,
  normalizeStage,
  normalizeStoryboard,
  patchStoryboard,
  sameStaging,
  stageProblems,
  validateStoryboard,
  type StoryboardOutput,
} from "../src/steps/storyboard";
import { hashOf } from "../src/util/hash";

const root = getConfig().root;
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8")) as unknown;
const FIXTURE_SETS = ["short-history", "short-cartoon"] as const;
const planOf = (set: string) => ScenePlanSchema.parse(readJson(`examples/fixtures/${set}/scenes.json`));
const storyboardOf = (set: string, key: "default" | "owl") =>
  StoryboardSchema.parse(
    (readJson(`examples/fixtures/${set}/storyboard.json`) as Record<string, unknown>)[key],
  );

describe("fixture storyboards", () => {
  for (const set of FIXTURE_SETS) {
    for (const key of ["default", "owl"] as const) {
      it(`${set} (${key}) passes the same checks as live output`, () => {
        const plan = planOf(set);
        const sb = storyboardOf(set, key);
        expect(validateStoryboard(sb, plan, { host: key === "owl" ? "owl" : "none" })).toEqual([]);
        expect(sb.scenes.map((s) => s.id)).toEqual(plan.scenes.map((s) => s.id));
        expect(sb.cast.length).toBeGreaterThanOrEqual(2);
      });
    }
  }

  it("the fixture provider serves one storyboard per host", async () => {
    const llm = new FixtureLLMProvider(path.join(root, "examples/fixtures/short-history"));
    const plan = planOf("short-history");
    const owl = await llm.generateJSON({
      system: "",
      prompt: "",
      schema: StoryboardSchema,
      step: "storyboard",
      fixtureKey: "owl",
      validate: (s) => validateStoryboard(s, plan, { host: "owl" }),
    });
    expect(owl.cast.some((m) => m.kind === "owl")).toBe(true);
  });
});

describe("fixture set short-cartoon", () => {
  const dir = "examples/fixtures/short-cartoon";
  const input = parseVideoInput(readJson("examples/short-cartoon.json"));
  const research = ResearchSchema.parse(readJson(`${dir}/research.json`));
  const script = ScriptSchema.parse(readJson(`${dir}/script.json`));
  const plan = planOf("short-cartoon");

  it("is a cartoon-story input that runs offline", () => {
    expect(input.style).toBe("cartoon-story");
    expect(input.sources).toEqual([]);
    expect(input.sourceUrl).toBeUndefined();
  });

  it("script, scenes and meta pass the same checks as live output", () => {
    const problems = validateScript(script, {
      templateId: "character-story",
      hookType: "story",
      budget: wordBudget(input.targetDurationSec, input.voice.speed),
      avoid: input.avoid,
      factCount: research.facts.length,
    });
    expect(problems).toEqual([]);
    expect(validateScenePlan(plan, script, input.format, sceneCountRange(input))).toEqual([]);
    expect(MetaLLMSchema.safeParse(readJson(`${dir}/meta.json`)).success).toBe(true);
  });

  it("is picked by topic; other topics use LLM_FIXTURE_SET", () => {
    const cfg = getConfig();
    expect(fixtureSetFor(cfg, input.topic)).toBe("short-cartoon");
    expect(fixtureSetFor(cfg, "  why the roman empire really fell ")).toBe("short-history");
    expect(fixtureSetFor(cfg, "Something else entirely")).toBe(cfg.env.LLM_FIXTURE_SET);
    expect(fixtureSetFor(cfg, undefined)).toBe(cfg.env.LLM_FIXTURE_SET);
  });
});

describe("example inputs", () => {
  it("all parse and use a style the engine renders", () => {
    const dir = path.join(root, "examples");
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files).toEqual(expect.arrayContaining(["short-cartoon.json", "long-cartoon.json"]));
    for (const f of files) {
      const input = parseVideoInput(readJson(`examples/${f}`));
      expect(IMPLEMENTED_STYLES, f).toContain(input.style);
    }
    const long = parseVideoInput(readJson("examples/long-cartoon.json"));
    expect([long.format, long.style, long.targetDurationSec]).toEqual(["long", "cartoon-story", 180]);
  });
});

/* ---------- Validation and normalisation ---------- */

const PLAN: ScenePlan = planOf("short-history");
const GOOD: Storyboard = storyboardOf("short-history", "default");
const clone = (sb: Storyboard): Storyboard => structuredClone(sb);

describe("storyboard validation", () => {
  it("rejects unknown cast, shared positions, too many actors and an empty hook", () => {
    const sb = clone(GOOD);
    sb.scenes[0]!.stage.actors = [];
    sb.scenes[1]!.stage.actors.push({ ...sb.scenes[1]!.stage.actors[0]!, cast: "c9" });
    sb.scenes[3]!.stage.actors[1]!.position = sb.scenes[3]!.stage.actors[0]!.position;
    const a = sb.scenes[13]!.stage.actors[0]!;
    sb.scenes[13]!.stage.actors.push({ ...a, cast: "c2", position: "center-left" });
    const problems = validateStoryboard(sb, PLAN, { host: "none" }).join("\n");
    expect(problems).toMatch(/s1: the first scene \(the hook\) needs at least one actor/);
    expect(problems).toMatch(/s2: actor "c9" is not in the cast/);
    expect(problems).toMatch(/s4: two actors stand at/);
    expect(problems).toMatch(/s14: 4 actors; use at most 3/);
  });

  it("never leaves an empty room on screen", () => {
    const ids = new Set(GOOD.cast.map((m) => m.id));
    const stage = structuredClone(GOOD.scenes[1]!.stage);
    stage.actors = [];
    const opts = { castIds: ids, narration: "", label: "s5" };
    // A product story acts every scene out (or shows the screen), props or not.
    expect(stageProblems(stage, { ...opts, product: true }).join()).toMatch(/s5: nobody is on stage/);
    expect(
      stageProblems(
        { ...stage, screen: { device: "laptop", title: "Kaleidly", lines: [] } },
        { ...opts, product: true },
      ),
    ).toEqual([]);
    // Elsewhere props alone may carry a scene; nothing at all may not.
    expect(stageProblems({ ...stage, props: [], overlay: false }, opts).join()).toMatch(
      /s5: the stage is empty/,
    );
    expect(stageProblems({ ...stage, props: [], overlay: true }, opts)).toEqual([]);
  });

  it("checks bubbles: length, word count and repeating the narration", () => {
    expect(bubbleRepeatsNarration("its money", "It fell because of its money.")).toBe(true);
    expect(bubbleRepeatsNarration("Money!", "It fell because of its money.")).toBe(false);
    const stage = structuredClone(GOOD.scenes[1]!.stage);
    stage.actors[0]!.bubble = { kind: "say", text: "because of its money" };
    const ids = new Set(GOOD.cast.map((m) => m.id));
    expect(
      stageProblems(stage, { castIds: ids, narration: PLAN.scenes[1]!.narration, label: "s2" })[0],
    ).toMatch(/repeats the narration/);
    stage.actors[0]!.bubble = { kind: "say", text: "one two three four five six" };
    expect(stageProblems(stage, { castIds: ids, narration: "", label: "s2" })[0]).toMatch(
      /too long \(27 characters, 6 words\)/,
    );
  });

  it("wants one stage per scene, in order, and the owl when it hosts", () => {
    const sb = clone(GOOD);
    sb.scenes = [sb.scenes[1]!, sb.scenes[0]!, ...sb.scenes.slice(2, -1)];
    const problems = validateStoryboard(sb, PLAN, { host: "owl" }).join("\n");
    expect(problems).toMatch(/one stage per scene, in order: s1, s2.*missing s14/);
    expect(problems).toMatch(/owl host/);
  });

  it("wants action variety", () => {
    const sb = clone(GOOD);
    for (const s of sb.scenes)
      s.stage.actors = s.stage.actors.slice(0, 1).map((a) => ({ ...a, cast: "c1", action: "talk" }));
    sb.scenes[0]!.stage.actors[0]!.action = "point";
    const problems = validateStoryboard(sb, PLAN, { host: "none" }).join("\n");
    expect(problems).toMatch(/at least 6 different actions/);
    expect(problems).toMatch(/does "talk" in/);
  });
});

describe("storyboard normalisation", () => {
  const cast = GOOD.cast;
  const base: Stage = { set: "market", time: "day", camera: "focus", actors: [], props: [], overlay: false };

  it("fills facing toward the others or the centre, and walkers toward where they go", () => {
    const s = normalizeStage(
      {
        ...base,
        actors: [
          { cast: "c1", position: "left", action: "talk", expression: "neutral", speaking: true },
          { cast: "c2", position: "center", action: "nod", expression: "neutral", speaking: false },
          { cast: "c3", position: "right", action: "walk-out", expression: "sad", speaking: false },
        ],
      },
      cast,
    );
    expect(s.actors.map((a) => a.facing)).toEqual(["right", "front", "right"]);
    const alone = normalizeStage(
      {
        ...base,
        actors: [
          { cast: "c1", position: "center-right", action: "talk", expression: "neutral", speaking: false },
        ],
      },
      cast,
    );
    expect(alone.actors[0]!.facing).toBe("left");
    const middle = normalizeStage(
      {
        ...base,
        actors: [{ cast: "c1", position: "center", action: "talk", expression: "neutral", speaking: false }],
      },
      cast,
    );
    expect(middle.actors[0]!.facing).toBe("front");
    const kept = normalizeStage(
      {
        ...base,
        actors: [
          {
            cast: "c1",
            position: "left",
            facing: "left",
            action: "talk",
            expression: "neutral",
            speaking: false,
          },
        ],
      },
      cast,
    );
    expect(kept.actors[0]!.facing).toBe("left");
  });

  it("keeps one speaker, drops duplicates, colliding props and bad bubbles; no focus without a speaker", () => {
    const s = normalizeStage(
      {
        ...base,
        actors: [
          { cast: "c1", position: "left", action: "talk", expression: "neutral", speaking: true },
          { cast: "c2", position: "left", action: "nod", expression: "neutral", speaking: true },
          { cast: "c1", position: "right", action: "nod", expression: "neutral", speaking: true },
          { cast: "c9", position: "center", action: "nod", expression: "neutral", speaking: false },
          {
            cast: "c3",
            position: "right",
            action: "nod",
            expression: "neutral",
            speaking: true,
            bubble: { kind: "say", text: "  Hello   there " },
          },
          {
            cast: "c4",
            position: "center-left",
            action: "nod",
            expression: "neutral",
            speaking: false,
            bubble: { kind: "say", text: "it fell because" },
          },
        ],
        props: [
          { kind: "coin-pile", position: "center", size: "small", motion: "fall", count: 3 },
          { kind: "barrel", position: "center", size: "medium", motion: "none", count: 1 },
          { kind: "wheat", position: "right", size: "medium", motion: "none", count: 1 },
        ],
      },
      cast,
      "It fell because of its money.",
    );
    expect(s.actors.map((a) => `${a.cast}@${a.position}:${a.speaking}`)).toEqual([
      "c1@left:true",
      "c3@right:false",
      "c4@center-left:false",
    ]);
    expect(s.actors[1]!.bubble?.text).toBe("Hello there");
    expect(s.actors[2]!.bubble).toBeUndefined();
    expect(s.props.map((p) => p.kind)).toEqual(["coin-pile", "wheat"]);
    expect(s.camera).toBe("focus");
    const silent = normalizeStage(
      {
        ...base,
        actors: [{ cast: "c1", position: "left", action: "talk", expression: "neutral", speaking: false }],
      },
      cast,
    );
    expect(silent.camera).toBe("zoom-in");
  });

  it("animals hold nothing", () => {
    const dog = [...cast, { ...cast[0]!, id: "d1", kind: "dog" as const }];
    const s = normalizeStage(
      {
        ...base,
        actors: [
          {
            cast: "d1",
            position: "left",
            action: "run",
            expression: "happy",
            holding: "bread",
            speaking: false,
          },
        ],
      },
      dog,
    );
    expect(s.actors[0]!.holding).toBeUndefined();
  });

  it("orders scenes by the plan", () => {
    const sb = clone(GOOD);
    sb.scenes.reverse();
    expect(normalizeStoryboard(sb, PLAN).scenes.map((s) => s.id)).toEqual(PLAN.scenes.map((s) => s.id));
  });

  it("patches only the invalid or missing scenes with rule-based stages", () => {
    const sb = clone(GOOD);
    sb.scenes[0]!.stage.actors = [];
    sb.scenes[4]!.stage.actors[0]!.cast = "c9";
    sb.scenes.pop();
    const { storyboard, patched } = patchStoryboard(sb, PLAN, {
      host: "none",
      topic: "Why the Roman Empire really fell",
    });
    expect(patched).toEqual(["s1", "s5", "s14"]);
    expect(StoryboardSchema.safeParse(storyboard).success).toBe(true);
    expect(validateStoryboard(storyboard, PLAN, { host: "none" })).toEqual([]);
    expect(storyboard.scenes[1]).toEqual(normalizeStoryboard(GOOD, PLAN).scenes[1]);
  });
});

/* ---------- Rule-based fallback ---------- */

describe("rule-based storyboard", () => {
  for (const set of FIXTURE_SETS) {
    for (const host of ["none", "owl"] as const) {
      it(`${set} (host ${host}): schema-valid, passes validation, one stage per scene`, () => {
        const plan = planOf(set);
        const topic = (readJson(`examples/fixtures/${set}/fixture.json`) as { topic: string }).topic;
        const sb = fallbackStoryboard(plan, { host, topic });
        expect(StoryboardSchema.safeParse(sb).success).toBe(true);
        expect(validateStoryboard(sb, plan, { host })).toEqual([]);
        expect(sb.scenes.map((s) => s.id)).toEqual(plan.scenes.map((s) => s.id));
        expect(sb.cast).toHaveLength(host === "owl" ? 3 : 2);
        if (host === "owl") expect(sb.cast[0]!.kind).toBe("owl");
        // Overlay exactly where the kinetic visual is a number, chart, timeline, comparison or map.
        plan.scenes.forEach((s, i) => {
          expect(sb.scenes[i]!.stage.overlay, s.id).toBe(
            ["BigNumber", "BarChart", "Timeline", "Comparison", "MapPin"].includes(s.visual.component),
          );
        });
      });
    }
  }

  it("dresses the cast for the era and is deterministic", () => {
    const plan = planOf("short-history");
    const a = autoStoryboard(plan.scenes, { topic: "Why the Roman Empire really fell" });
    expect(a.cast.map((m) => m.outfit)).toEqual(["toga", "armor"]);
    expect(autoStoryboard(plan.scenes, { topic: "Why the Roman Empire really fell" })).toEqual(a);
    expect(a.scenes.at(-1)!.stage.actors.every((x) => x.action === "wave")).toBe(true);
  });

  it("stages a short synthetic plan too", () => {
    const plan: ScenePlan = {
      scenes: [
        "How do rockets reach orbit?",
        "They burn fuel at an incredible rate.",
        "Follow for more.",
      ].map((narration, i) => ({
        id: `s${i + 1}`,
        narration,
        durationHint: 3,
        visualType: i === 2 ? "Outro" : "TitleCard",
        visualPrompt: "p",
        onScreenText: "",
        emphasisWords: [],
        transition: "cut",
        sfx: "none",
        visual:
          i === 2
            ? { component: "Outro", props: { cta: "Follow for more" } }
            : { component: "TitleCard", props: { title: narration.slice(0, 60) } },
      })),
    };
    const sb = fallbackStoryboard(plan, { host: "none", topic: "How rockets reach orbit" });
    expect(validateStoryboard(sb, plan, { host: "none" })).toEqual([]);
    expect(sb.cast[0]!.outfit).toBe("spacesuit");
    expect(sb.scenes[0]!.stage.set).toBe("space");
  });
});

/* ---------- Regen ---------- */

describe("re-staging a scene", () => {
  for (const set of FIXTURE_SETS) {
    it(`${set}: the variant of every scene is valid and clearly different`, () => {
      const plan = planOf(set);
      const sb = normalizeStoryboard(storyboardOf(set, "default"), plan);
      const ids = new Set(sb.cast.map((m) => m.id));
      sb.scenes.forEach((s, i) => {
        for (const attempt of [1, 2, 3]) {
          const v = normalizeStage(
            stageVariant(s.stage, sb.cast, attempt),
            sb.cast,
            plan.scenes[i]!.narration,
          );
          expect(StoryboardSchema.shape.scenes.element.shape.stage.safeParse(v).success).toBe(true);
          expect(
            stageProblems(v, {
              castIds: ids,
              narration: plan.scenes[i]!.narration,
              label: s.id,
              first: i === 0,
            }),
          ).toEqual([]);
          expect(sameStaging(v, s.stage), `${s.id} #${attempt}`).toBe(false);
          expect(v.set).toBe(s.stage.set);
          expect(normalizeStage(stageVariant(s.stage, sb.cast, attempt), sb.cast)).toEqual(
            normalizeStage(stageVariant(s.stage, sb.cast, attempt), sb.cast),
          );
        }
      });
    });
  }

  it("overrides swap in the new stage and keep the fallback list honest", () => {
    const sb: StoryboardOutput = {
      ...normalizeStoryboard(GOOD, PLAN),
      fallback: ["s2", "s3"],
      source: "llm",
    };
    const stage = stageVariant(sb.scenes[1]!.stage, sb.cast, 1);
    const out = applyStageOverrides(sb, {
      s2: { stage, count: 1, history: [], source: "llm" },
      s4: { stage, count: 1, history: [], source: "fallback" },
    });
    expect(out.scenes[1]!.stage).toEqual(stage);
    expect(out.scenes[0]).toEqual(sb.scenes[0]);
    expect(out.fallback).toEqual(["s3", "s4"]);
  });
});

/* ---------- Compose, render cache keys, QA, thumbnail ---------- */

const SCENES = [
  {
    narration: "Rome went broke.",
    seconds: 2,
    visual: { component: "TitleCard" as const, props: { title: "Rome went broke" } },
  },
  {
    narration: "Coins lost their silver.",
    seconds: 2,
    visual: { component: "BigNumber" as const, props: { value: 5, suffix: "%", label: "silver" } },
  },
  {
    narration: "Then it split.",
    seconds: 2,
    visual: { component: "TitleCard" as const, props: { title: "Then it split" } },
  },
];
const STAGES: Stage[] = [
  {
    set: "market",
    time: "day",
    camera: "zoom-in",
    actors: [{ cast: "c1", position: "center", action: "point", expression: "smug", speaking: true }],
    props: [],
    overlay: false,
  },
  {
    set: "market",
    time: "day",
    camera: "static",
    actors: [{ cast: "c2", position: "left", action: "shocked", expression: "surprised", speaking: false }],
    props: [],
    overlay: true,
  },
  {
    set: "palace",
    time: "sunset",
    camera: "static",
    actors: [{ cast: "c1", position: "right", action: "sad", expression: "sad", speaking: false }],
    props: [],
    overlay: false,
  },
];
const MINI: Pick<Storyboard, "cast" | "scenes"> = {
  cast: GOOD.cast.slice(0, 2),
  scenes: STAGES.map((stage, i) => ({ id: `s${i + 1}`, stage })),
};

/** segmentHash exactly as it was before story styles (Phase 1 + host). */
function legacySegmentHash(props: VideoProps, index: number, bundleHash: string): string {
  const scene = props.scenes[index]!;
  return hashOf("segment", "v1", bundleHash, RENDER_SETTINGS, {
    scene,
    words: props.words.filter((w) => w.sceneIndex === index),
    theme: props.theme,
    captions: props.captions,
    watermark: props.watermark,
    handle: props.handle,
    seed: props.seed,
    size: [props.width, props.height, props.fps],
    ...(props.host
      ? {
          host: props.host,
          voice:
            props.voiceLevels?.slice(
              Math.max(0, scene.startFrame - 1),
              scene.startFrame + scene.durationInFrames + 1,
            ) ?? null,
          last: index === props.scenes.length - 1,
        }
      : {}),
  });
}

describe("story styles in compose and the render cache", () => {
  it("compose merges each scene's stage, the cast and the look, and adds no host", () => {
    const plain = buildVideoProps({ scenes: SCENES });
    const props = withStoryboard({ ...plain, style: "cartoon-story" }, MINI, "cartoon-story");
    expect(props.scenes.map((s) => s.stage)).toEqual(STAGES);
    expect(props.cast).toEqual(MINI.cast);
    expect(props.storyLook).toBe("flat");
    expect(props.host).toBeNull();
    expect(props.scenes.map((s) => s.visual)).toEqual(plain.scenes.map((s) => s.visual));
    // Unknown ids leave a scene unstaged.
    expect(
      withStoryboard(
        plain,
        { ...MINI, scenes: [{ id: "x", stage: STAGES[0]! }] },
        "cartoon-story",
      ).scenes.every((s) => !s.stage),
    ).toBe(true);
  });

  it("kinetic and host segments keep byte-identical cache keys", () => {
    const plain = buildVideoProps({ scenes: SCENES });
    const owl = {
      ...buildVideoProps({ scenes: SCENES, host: true }),
      voiceLevels: Array.from({ length: 180 }, (_, i) => i % 100),
    };
    for (const props of [plain, owl]) {
      for (let i = 0; i < SCENES.length; i++) {
        expect(segmentHash(props, i, "b")).toBe(legacySegmentHash(props, i, "b"));
        // Story fields on a video whose scenes have no stage don't touch the key either.
        expect(segmentHash({ ...props, cast: MINI.cast, storyLook: "pixel" }, i, "b")).toBe(
          segmentHash(props, i, "b"),
        );
      }
    }
  });

  it("a stage, the cast, the look, the lip-sync levels and the previous place change the key", () => {
    const base = withStoryboard(
      { ...buildVideoProps({ scenes: SCENES }), voiceLevels: new Array(180).fill(0) },
      MINI,
      "cartoon-story",
    );
    const h = (p: VideoProps) => p.scenes.map((_, i) => segmentHash(p, i, "b"));
    const ref = h(base);
    expect(ref[0]).not.toBe(segmentHash(buildVideoProps({ scenes: SCENES }), 0, "b"));

    const moved = withStoryboard(
      base,
      {
        ...MINI,
        scenes: MINI.scenes.map((s, i) =>
          i === 2 ? { ...s, stage: { ...s.stage, camera: "zoom-out" as const } } : s,
        ),
      },
      "cartoon-story",
    );
    expect(h(moved)).toEqual([ref[0], ref[1], expect.not.stringMatching(ref[2]!)]);

    const newSet = withStoryboard(
      base,
      {
        ...MINI,
        scenes: MINI.scenes.map((s, i) =>
          i === 1 ? { ...s, stage: { ...s.stage, set: "palace" as const } } : s,
        ),
      },
      "cartoon-story",
    );
    const hs = h(newSet);
    expect(hs[0]).toBe(ref[0]);
    expect(hs[1]).not.toBe(ref[1]);
    expect(hs[2]).not.toBe(ref[2]); // its previous set changed

    const dusk = withStoryboard(
      base,
      {
        ...MINI,
        scenes: MINI.scenes.map((s, i) =>
          i === 0 ? { ...s, stage: { ...s.stage, time: "sunset" as const } } : s,
        ),
      },
      "cartoon-story",
    );
    expect(h(dusk)).toEqual([expect.not.stringMatching(ref[0]!), expect.not.stringMatching(ref[1]!), ref[2]]);

    expect(
      h({ ...base, cast: [{ ...base.cast![0]!, outfitColor: "gold" }, base.cast![1]!] }).every(
        (x, i) => x !== ref[i],
      ),
    ).toBe(true);
    expect(h({ ...base, storyLook: "stick" }).every((x, i) => x !== ref[i])).toBe(true);
    const louder = { ...base, voiceLevels: base.voiceLevels!.map((v, f) => (f < 60 ? 50 : v)) };
    expect(h(louder)).toEqual([
      expect.not.stringMatching(ref[0]!),
      expect.not.stringMatching(ref[1]!),
      ref[2],
    ]);
  });
});

describe("storyboard QA check", () => {
  const props = withStoryboard(buildVideoProps({ scenes: SCENES }), MINI, "cartoon-story");

  it("passes a full storyboard with no fallback", () => {
    const c = storyboardCheck(props, []);
    expect(c.id).toBe("storyboard");
    expect(c.passed).toBe(true);
    expect(c.value).toBe("3/3");
  });

  it("fails at 20% fallback or more, missing stages, unknown actors and shared positions", () => {
    expect(storyboardCheck(props, ["s2"]).passed).toBe(false); // 1/3
    const big = withStoryboard(
      buildVideoProps({ scenes: [...SCENES, ...SCENES, ...SCENES] }),
      MINI,
      "cartoon-story",
    );
    expect(
      storyboardCheck({ ...big, scenes: big.scenes.map((s) => ({ ...s, stage: STAGES[0]! })) }, ["s1"])
        .passed,
    ).toBe(true); // 1/9
    const broken = structuredClone(props);
    delete broken.scenes[0]!.stage;
    broken.scenes[1]!.stage!.actors.push({
      cast: "c7",
      position: "left",
      action: "nod",
      expression: "neutral",
      speaking: false,
    });
    const c = storyboardCheck(broken, []);
    expect(c.passed).toBe(false);
    expect(c.scenes).toEqual([0, 1]);
    expect(c.details).toMatch(/s1: no stage; s2: c7 not in the cast; s2: two actors share a position/);
  });
});

describe("story thumbnail", () => {
  it("picks an early scene with 1–2 actors and a strong reaction, never someone walking on", () => {
    const props = withStoryboard(buildVideoProps({ scenes: SCENES }), MINI, "cartoon-story");
    expect(pickStageHero(props.scenes)?.id).toBe("s1");
    const walking = structuredClone(props);
    walking.scenes[0]!.stage!.actors[0]!.action = "walk-in";
    expect(pickStageHero(walking.scenes)?.id).toBe("s2");
    expect(pickStageHero(buildVideoProps({ scenes: SCENES }).scenes)).toBeNull();
  });

  it("finds a sensible hero in the fixture storyboards", () => {
    for (const set of FIXTURE_SETS) {
      const plan = planOf(set);
      const sb = normalizeStoryboard(storyboardOf(set, "default"), plan);
      const props = withStoryboard(
        buildVideoProps({
          scenes: plan.scenes.map((s) => ({ narration: s.narration, seconds: 2, visual: s.visual })),
        }),
        sb,
        "cartoon-story",
      );
      const hero = pickStageHero(props.scenes)!;
      expect(hero.index).toBeLessThan(plan.scenes.length / 2);
      expect(hero.stage!.actors.length).toBeGreaterThanOrEqual(1);
      expect(hero.stage!.actors.length).toBeLessThanOrEqual(2);
    }
  });
});

describe("storyboard prompts", () => {
  it("inject every library value and render for every story look", () => {
    const sb = loadPrompt("storyboard");
    const system = renderPrompt(sb.system, libraryVars(14));
    for (const word of [
      "ancient-city",
      "count-money",
      "space-helmet",
      "test-tubes",
      "lab-coat",
      "pan-right",
      "center-left",
      "BigNumber",
    ]) {
      expect(system).toContain(word);
    }
    for (const style of [
      "cartoon-story",
      "stick-story",
      "pixel-story",
      "blocky-3d",
      "lowpoly-3d",
      "toon-3d",
    ] as const) {
      const user = renderPrompt(sb.user, {
        ...lookVars(style),
        formatLabel: "short",
        topic: "t",
        language: "en",
        owl: false,
        sceneCount: 1,
        sceneIds: "s1",
        scenes: "s1",
      });
      expect(user).toContain("Look:");
      expect(user).not.toContain("{{");
    }
    const regen = loadPrompt("stage-regen");
    expect(regen.system).toMatch(/re-stage one scene/);
    expect(regen.user).toContain("{{currentStage}}");
  });
});
