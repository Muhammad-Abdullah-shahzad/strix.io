import { describe, expect, it } from "vitest";
import { alignScriptToWords, buildSrt, normalizeWord, tokenize, wordErrorRate } from "../src/util/text";

describe("text utils", () => {
  it("tokenizes and normalizes", () => {
    expect(tokenize("Rome didn't fall — not in a day.")).toEqual(
      ["Rome", "didn't", "fall", "—", "not", "in", "a", "day."].filter((t) => t !== "—"),
    );
    expect(normalizeWord("Didn’t,")).toBe("didn't");
    expect(normalizeWord("Five")).toBe("5");
  });

  it("aligns script tokens to recognised words and interpolates misses", () => {
    const script = tokenize("By 270, its coins were less than five percent silver.");
    const rec = [
      { word: "By", startMs: 0, endMs: 150 },
      { word: "270,", startMs: 160, endMs: 900 },
      { word: "its", startMs: 950, endMs: 1050 },
      { word: "coin", startMs: 1060, endMs: 1300 },
      { word: "were", startMs: 1310, endMs: 1400 },
      { word: "less", startMs: 1410, endMs: 1600 },
      { word: "than", startMs: 1610, endMs: 1700 },
      { word: "5%", startMs: 1710, endMs: 2300 },
      { word: "silver.", startMs: 2310, endMs: 2700 },
    ];
    const out = alignScriptToWords(script, rec, 0, 2800);
    expect(out).toHaveLength(script.length);
    expect(out[0]!.startMs).toBe(0);
    expect(out.find((w) => w.text === "coins")!.matched).toBe(true);
    expect(out.find((w) => w.text === "silver.")!.startMs).toBe(2310);
    for (let i = 1; i < out.length; i++) expect(out[i]!.startMs).toBeGreaterThanOrEqual(out[i - 1]!.endMs);
  });

  it("computes WER", () => {
    expect(wordErrorRate(["a", "b", "c", "d"], ["a", "b", "c", "d"])).toBe(0);
    expect(wordErrorRate(["a", "b", "c", "d"], ["a", "x", "c"])).toBe(0.5);
  });

  it("builds SRT cues", () => {
    const srt = buildSrt([
      { text: "Hello", startMs: 0, endMs: 400, sceneIndex: 0 },
      { text: "world.", startMs: 400, endMs: 900, sceneIndex: 0 },
      { text: "Next", startMs: 1000, endMs: 1400, sceneIndex: 1 },
    ]);
    expect(srt).toContain("00:00:00,000 --> 00:00:00,900\nHello world.");
    expect(srt).toContain("2\n00:00:01,000 --> 00:00:01,400\nNext");
  });
});

describe("spokenWordCount", () => {
  it("counts numbers the way a voice reads them", async () => {
    const { spokenWordCount } = await import("../src/util/text");
    expect(spokenWordCount("Rome fell in 476.")).toBe(7);
    expect(spokenWordCount("1453")).toBe(3);
    expect(spokenWordCount("1900")).toBe(2);
    expect(spokenWordCount("2005")).toBe(3);
    expect(spokenWordCount("33%")).toBe(3);
    expect(spokenWordCount("$2.5")).toBe(4);
    expect(spokenWordCount("1,000,000")).toBe(2);
    expect(spokenWordCount("the 1990s")).toBe(3);
    expect(spokenWordCount("no numbers here")).toBe(3);
  });
});
