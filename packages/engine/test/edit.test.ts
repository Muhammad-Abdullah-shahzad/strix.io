import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ScenePlan, Script, Stage } from "@strix/shared";
import { getConfig } from "../src/config";
import {
  applySceneEdit,
  applyVoiceSwap,
  cardTextFields,
  isEdited,
  loadSceneSources,
  NothingChangedError,
  planSceneEdit,
  SceneEditError,
  sceneTextFields,
  withNarration,
} from "../src/edit";

const root = getConfig().root;
const fixture = (set: string, file: string) =>
  JSON.parse(fs.readFileSync(path.join(root, "examples/fixtures", set, file), "utf8")) as unknown;

/** A run folder with a fixture's scene plan and script (and storyboard for the cartoon set). */
function runDir(set: "short-history" | "short-cartoon"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-edit-"));
  const write = (f: string, v: unknown) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 2));
  write("scenes.json", fixture(set, "scenes.json"));
  write("script.json", fixture(set, "script.json"));
  write("input.json", JSON.parse(fs.readFileSync(path.join(root, "examples", `${set}.json`), "utf8")));
  if (set === "short-cartoon")
    write("storyboard.json", {
      ...(fixture(set, "storyboard.json") as { default: object }).default,
      fallback: [],
      source: "llm",
    });
  return dir;
}
const read = <T>(dir: string, f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as T;

describe("scene text fields", () => {
  it("lists a card's on-screen strings by path, without icons, regions or numbers", () => {
    expect(
      cardTextFields({
        title: "Rome vs Byzantium",
        icon: "Crown",
        left: { label: "West", points: ["Fell 476", "Broke"], icon: "Coins" },
        bars: [{ label: "Tax", value: 3 }],
        region: "europe",
      }),
    ).toEqual({
      title: "Rome vs Byzantium",
      "left.label": "West",
      "left.points.0": "Fell 476",
      "left.points.1": "Broke",
      "bars.0.label": "Tax",
    });
  });

  it("kinetic scenes edit the card and the label chip; story scenes the chip and bubbles (the card only with an overlay)", () => {
    const k = loadSceneSources(runDir("short-history"), "kinetic-explainer", 1);
    expect(sceneTextFields(k)).toEqual({
      caption: "It fell because of its money",
      chip: k.plan.onScreenText,
    });

    const dir = runDir("short-cartoon");
    const s = loadSceneSources(dir, "cartoon-story", 0);
    const fields = sceneTextFields(s);
    expect(Object.keys(fields)).toContain("chip");
    expect(Object.keys(fields).some((f) => f.startsWith("bubble"))).toBe(
      s.stage!.actors.some((a) => a.bubble),
    );
    if (!s.stage!.overlay)
      expect(Object.keys(fields).filter((f) => f !== "chip" && !f.startsWith("bubble"))).toEqual([]);
  });
});

describe("edit planning: only what changed is redone", () => {
  it("new narration: that scene's voice and timing, then compose, render, QA and package", () => {
    const src = loadSceneSources(runDir("short-history"), "kinetic-explainer", 2);
    const plan = planSceneEdit(src, { narration: "Rome printed money until the coins were mostly copper." });
    expect(plan.redo).toEqual(["voice", "align", "compose", "render", "qa", "package"]);
    expect(plan.files.sort()).toEqual(["scenes.json", "script.json"]);
    expect(plan.text).toEqual({});
  });

  it("new card text: the scene's visual, then compose, render, QA and package (no voice)", () => {
    const src = loadSceneSources(runDir("short-history"), "kinetic-explainer", 1);
    const plan = planSceneEdit(src, {
      onScreenText: { caption: "Money broke Rome", chip: src.plan.onScreenText },
    });
    expect(plan.redo).toEqual(["visuals", "compose", "render", "qa", "package"]);
    expect(plan.text).toEqual({ caption: "Money broke Rome" });
    expect(plan.narration).toBeNull();
  });

  it("new bubble text: only the staging changes (no voice, no visual)", () => {
    const dir = runDir("short-cartoon");
    const i = loadSceneSourcesWithBubble(dir);
    const src = loadSceneSources(dir, "cartoon-story", i);
    const key = Object.keys(sceneTextFields(src)).find((k) => k.startsWith("bubble"))!;
    const plan = planSceneEdit(src, { onScreenText: { [key]: "Sold!" } });
    expect(plan.redo).toEqual(["compose", "render", "qa", "package"]);
    expect(plan.files).toEqual(["storyboard.json"]);
  });

  it("refuses unknown fields, text over the card's limits, and edits that change nothing", () => {
    const src = loadSceneSources(runDir("short-history"), "kinetic-explainer", 1);
    const issues = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        if (e instanceof NothingChangedError) return "nothing";
        if (e instanceof SceneEditError) return e.issues.map((i) => i.path);
        throw e;
      }
      return [];
    };
    expect(issues(() => planSceneEdit(src, { onScreenText: { nope: "x" } }))).toEqual(["onScreenText.nope"]);
    expect(issues(() => planSceneEdit(src, { onScreenText: { caption: "x".repeat(71) } }))).toEqual([
      "onScreenText.caption",
    ]);
    expect(issues(() => planSceneEdit(src, { onScreenText: { caption: "" } }))).toEqual([
      "onScreenText.caption",
    ]);
    expect(issues(() => planSceneEdit(src, { onScreenText: { chip: "y".repeat(41) } }))).toEqual([
      "onScreenText.chip",
    ]);
    expect(
      issues(() =>
        planSceneEdit(src, {
          narration: src.plan.narration,
          onScreenText: { caption: "It fell because of its money" },
        }),
      ),
    ).toBe("nothing");
  });
});

describe("applying edits", () => {
  it("narration: the scene and the script's fullText change together; emphasis words that left are dropped", () => {
    const dir = runDir("short-history");
    const before = read<ScenePlan>(dir, "scenes.json").scenes[2]!;
    const text = "Rome printed money until its silver coins were mostly copper.";
    const plan = applySceneEdit(dir, "kinetic-explainer", 2, { narration: text });
    expect(plan?.narration).toBe(text);
    const after = read<ScenePlan>(dir, "scenes.json").scenes;
    expect(after[2]!.narration).toBe(text);
    const script = read<Script>(dir, "script.json");
    expect(script.fullText).toContain(text);
    expect(script.fullText).not.toContain(before.narration);
    expect(script.fullText).toBe(after.map((s) => s.narration).join(" "));
    expect(isEdited(dir)).toBe(true);
    // Re-applying the same edit (a re-queued job) is a no-op.
    expect(applySceneEdit(dir, "kinetic-explainer", 2, { narration: text })).toBeNull();
  });

  it("card text goes to the regenerated visual when the scene has one", () => {
    const dir = runDir("short-history");
    const plan = read<ScenePlan>(dir, "scenes.json");
    const s = plan.scenes[1]!;
    fs.writeFileSync(
      path.join(dir, "visual-overrides.json"),
      JSON.stringify({
        [s.id]: {
          visualPrompt: "p",
          onScreenText: "Cash",
          transition: "cut",
          sfx: "none",
          count: 1,
          history: ["ImageFrame"],
          visual: { component: "TitleCard", props: { title: "Money" } },
        },
      }),
    );
    applySceneEdit(dir, "kinetic-explainer", 1, {
      onScreenText: { title: "Money broke Rome", chip: "Coins" },
    });
    const o = read<Record<string, { visual: { props: { title: string } }; onScreenText: string }>>(
      dir,
      "visual-overrides.json",
    )[s.id]!;
    expect(o.visual.props.title).toBe("Money broke Rome");
    expect(o.onScreenText).toBe("Coins");
    expect(read<ScenePlan>(dir, "scenes.json").scenes[1]).toEqual(s);
  });

  it("an emptied bubble is removed; others keep their text", () => {
    const dir = runDir("short-cartoon");
    const i = loadSceneSourcesWithBubble(dir);
    const key = Object.keys(sceneTextFields(loadSceneSources(dir, "cartoon-story", i))).find((k) =>
      k.startsWith("bubble"),
    )!;
    applySceneEdit(dir, "cartoon-story", i, { onScreenText: { [key]: "" } });
    const sb = read<{ scenes: Array<{ stage: Stage }> }>(dir, "storyboard.json");
    expect(sb.scenes[i]!.stage.actors.filter((a) => a.bubble).length).toBe(
      Math.max(0, bubbleCount(runDir("short-cartoon"), i) - 1),
    );
  });

  it("withNarration keeps hook/body in step when they contain the old words", () => {
    const script: Script = {
      templateId: "t",
      hookType: "story",
      hook: "A. B.",
      body: ["C."],
      payoff: "D.",
      cta: "E.",
      fullText: "A. B. C. D. E.",
      factRefs: [],
    };
    expect(withNarration(script, "C.", "See $& here.", ["A. B.", "See $& here.", "D. E."])).toMatchObject({
      body: ["See $& here."],
      fullText: "A. B. See $& here. D. E.",
    });
  });

  it("a voice swap rewrites only the input's voice", () => {
    const dir = runDir("short-history");
    const input = applyVoiceSwap(dir, { provider: "kokoro", voiceId: "af_heart", speed: 1.1 });
    expect(read<{ voice: unknown; topic: string }>(dir, "input.json")).toMatchObject({
      voice: { voiceId: "af_heart", speed: 1.1 },
      topic: input.topic,
    });
    expect(isEdited(dir)).toBe(true);
  });
});

function bubbleCount(dir: string, i: number): number {
  return loadSceneSources(dir, "cartoon-story", i).stage!.actors.filter((a) => a.bubble).length;
}
function loadSceneSourcesWithBubble(dir: string): number {
  const n = read<ScenePlan>(dir, "scenes.json").scenes.length;
  for (let i = 0; i < n; i++) if (bubbleCount(dir, i) > 0) return i;
  throw new Error("fixture has no bubbles");
}
