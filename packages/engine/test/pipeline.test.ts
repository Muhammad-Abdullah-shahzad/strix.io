import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MetaLLMSchema,
  ResearchSchema,
  ScenePlanSchema,
  ScriptSchema,
  VisualRegenSchema,
  parseVideoInput,
  type ScenePlan,
} from "@strix/shared";
import { Cache } from "../src/cache";
import { getConfig } from "../src/config";
import { loadPrompt, renderPrompt } from "../src/prompts";
import { FixtureLLMProvider } from "../src/providers/llm";
import { buildTimeline } from "../src/steps/align";
import { normalizeScenePlan, sceneCountRange, validateScenePlan } from "../src/steps/scenes";
import { validateScript, wordBudget } from "../src/steps/script";
import { loadTemplates, pickTemplate } from "../src/variation";

const root = getConfig().root;
const readJson = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8")) as unknown;

describe("fixture set short-history", () => {
  const dir = "examples/fixtures/short-history";
  const input = parseVideoInput(readJson("examples/short-history.json"));
  const research = ResearchSchema.parse(readJson(`${dir}/research.json`));
  const script = ScriptSchema.parse(readJson(`${dir}/script.json`));
  const plan = ScenePlanSchema.parse(readJson(`${dir}/scenes.json`));

  it("script passes the same checks as live output", () => {
    const problems = validateScript(script, {
      templateId: "cause-chain",
      hookType: "contrarian",
      budget: wordBudget(input.targetDurationSec, input.voice.speed),
      avoid: input.avoid,
      factCount: research.facts.length,
    });
    expect(problems).toEqual([]);
  });

  it("scene plan passes the same checks as live output", () => {
    expect(validateScenePlan(plan, script, input.format, sceneCountRange(input))).toEqual([]);
    expect(new Set(plan.scenes.map((s) => s.visual.component)).size).toBeGreaterThanOrEqual(6);
  });

  it("meta and every regeneration entry are valid and differ from the original", () => {
    expect(MetaLLMSchema.safeParse(readJson(`${dir}/meta.json`)).success).toBe(true);
    const regen = readJson(`${dir}/visual-regen.json`) as Record<string, unknown>;
    for (const [key, value] of Object.entries(regen)) {
      const r = VisualRegenSchema.parse(value);
      const scene = plan.scenes.find((s) => s.id === key.split("#")[0]);
      expect(scene, key).toBeDefined();
      expect(JSON.stringify(r.visual)).not.toBe(JSON.stringify(scene!.visual));
      const isLast = scene === plan.scenes.at(-1);
      expect(r.visual.component === "Outro", key).toBe(isLast);
    }
  });

  it("fixture provider pins the template its script was written for", () => {
    const llm = new FixtureLLMProvider(path.join(root, dir));
    expect(llm.pinnedTemplate).toEqual({ templateId: "cause-chain", hookType: "contrarian" });
  });
});

describe("prompts", () => {
  it("every prompt file has a system and a user section", () => {
    for (const name of ["research", "script", "scenes", "visual-regen", "meta"]) {
      const p = loadPrompt(name);
      expect(p.system.length, name).toBeGreaterThan(50);
      expect(p.user.length, name).toBeGreaterThan(20);
    }
  });

  it("renders variables, lists and conditional blocks", () => {
    const out = renderPrompt(
      "Topic: {{topic}}\n{{#if include}}Include:\n{{include}}{{/if}}{{#if avoid}}Avoid: {{avoid}}{{/if}}",
      {
        topic: "Rome",
        include: ["coins", "armies"],
        avoid: [],
      },
    );
    expect(out).toBe("Topic: Rome\nInclude:\n- coins\n- armies");
    expect(() => renderPrompt("{{missing}}", {})).toThrow(/missing/);
  });
});

describe("variation", () => {
  it("never picks one of the last 5 templates", () => {
    const templates = loadTemplates();
    expect(templates.length).toBeGreaterThanOrEqual(10);
    const recent = templates.slice(0, 5).map((t) => t.id);
    for (let seed = 0; seed < 50; seed++) {
      expect(recent).not.toContain(pickTemplate(templates, recent, seed, "auto").id);
    }
  });

  it("gives styles with their own formats only those formats, and no other style gets them", () => {
    const templates = loadTemplates();
    for (let seed = 0; seed < 20; seed++) {
      expect(pickTemplate(templates, [], seed, "auto", "blocky-3d").id).toBe("town-rule");
      expect(pickTemplate(templates, ["what-if-you"], seed, "auto", "stick-story").id).toBe("what-if-you");
      expect(["town-rule", "what-if-you"]).not.toContain(
        pickTemplate(templates, [], seed, "auto", "cartoon-story").id,
      );
      expect(["town-rule", "what-if-you"]).not.toContain(pickTemplate(templates, [], seed, "auto").id);
    }
  });
});

describe("cache", () => {
  it("round-trips JSON and shards files by hash", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-cache-"));
    const cache = new Cache(dir);
    expect(cache.getJson("script", "abc")).toBeNull();
    cache.putJson("script", "abc", { ok: true });
    expect(cache.getJson("script", "abc")).toEqual({ ok: true });
    expect(cache.filePath("ffee12", "wav")).toBe(path.join(dir, "files", "ff", "ffee12.wav"));
    expect(cache.hasFile("ffee12", "wav")).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe("timeline", () => {
  const plan: ScenePlan = normalizeScenePlan({
    scenes: ["One two.", "Three four."].map((narration, i) => ({
      id: `x${i}`,
      narration,
      durationHint: 2,
      visualType: "TitleCard",
      visualPrompt: "p",
      onScreenText: "",
      emphasisWords: i === 1 ? ["four"] : [],
      transition: "cut",
      sfx: "none",
      visual: { component: "TitleCard", props: { title: narration } },
    })),
  });
  const voice = {
    provider: "test",
    voice: "v",
    totalSpeechMs: 2000,
    scenes: [0, 1].map((i) => ({
      index: i,
      id: `s${i + 1}`,
      file: "",
      hash: "",
      durationMs: 1000,
      cached: false,
    })),
  };
  const perScene = [
    {
      words: [
        { text: "One", startMs: 0, endMs: 400, matched: true },
        { text: "two.", startMs: 450, endMs: 950, matched: true },
      ],
    },
    {
      words: [
        { text: "Three", startMs: 0, endMs: 400, matched: true },
        { text: "four.", startMs: 450, endMs: 950, matched: false },
      ],
    },
  ];

  it("lays scenes end to end and offsets words by scene start plus padding", () => {
    const t = buildTimeline(plan, voice, perScene, "fast", 30);
    expect(t.scenes[1]!.startFrame).toBe(t.scenes[0]!.durationInFrames);
    expect(t.durationInFrames).toBe(t.scenes[0]!.durationInFrames + t.scenes[1]!.durationInFrames);
    expect(t.words).toHaveLength(4);
    // Words are monotonic and stay inside their scene.
    for (let i = 1; i < t.words.length; i++)
      expect(t.words[i]!.startMs).toBeGreaterThan(t.words[i - 1]!.startMs);
    const s2 = t.scenes[1]!;
    expect(t.words[2]!.startMs).toBeGreaterThanOrEqual(s2.startMs);
    expect(t.words[3]!.endMs).toBeLessThanOrEqual(s2.endMs);
    expect(t.words[3]!.emphasis).toBe(true);
    expect(s2.matchRatio).toBe(0.5);
  });
});
