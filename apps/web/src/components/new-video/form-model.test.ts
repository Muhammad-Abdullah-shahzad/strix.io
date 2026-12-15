import { describe, expect, it } from "vitest";
import {
  composerFields,
  countWords,
  estimateScriptSec,
  isReadableProductUrl,
  normalizeProductUrl,
  readComposer,
} from "./form-model";

describe("product links", () => {
  it("adds https:// to bare addresses and trims", () => {
    expect(normalizeProductUrl("  audacityteam.org/download ")).toBe("https://audacityteam.org/download");
    expect(normalizeProductUrl("http://shop.example/item")).toBe("http://shop.example/item");
    expect(normalizeProductUrl("   ")).toBe("");
  });

  it("only reads real web pages", () => {
    expect(isReadableProductUrl("kaleidly.com")).toBe(true);
    expect(isReadableProductUrl("https://shop.example/item?id=3")).toBe(true);
    for (const bad of [
      "",
      "localhost",
      "ftp://files.example/x",
      "https://example.",
      `https://a.co/${"x".repeat(2001)}`,
    ]) {
      expect(isReadableProductUrl(bad)).toBe(false);
    }
  });
});

describe("script length", () => {
  it("counts words however they're spaced", () => {
    expect(countWords("  one two\n\nthree\tfour ")).toBe(4);
    expect(countWords("   ")).toBe(0);
  });

  it("reads 160 words in about a minute at normal speed", () => {
    expect(estimateScriptSec(160, 1)).toBeCloseTo(60, 0);
    expect(estimateScriptSec(160, 2)).toBeCloseTo(30, 0);
    expect(estimateScriptSec(160, 0)).toBeCloseTo(60, 0); // no speed set: normal
  });
});

describe("the composer bar", () => {
  it("tells a product link from a prompt", () => {
    expect(readComposer("  kaleidly.com ")).toEqual({ kind: "link", url: "https://kaleidly.com" });
    expect(readComposer("https://shop.example/item?id=3")).toEqual({
      kind: "link",
      url: "https://shop.example/item?id=3",
    });
    expect(readComposer("Why kaleidly.com saves hours")).toEqual({
      kind: "prompt",
      text: "Why kaleidly.com saves hours",
    });
    expect(readComposer("sleep")).toEqual({ kind: "prompt", text: "sleep" });
    expect(readComposer("   ")).toEqual({ kind: "empty" });
  });

  it("fills the One video form from the bar", () => {
    expect(composerFields("audacityteam.org", false)).toMatchObject({
      source: "product",
      productUrl: "audacityteam.org",
      topic: "",
    });
    expect(composerFields("What if you never slept", false)).toMatchObject({
      source: "topic",
      topic: "What if you never slept",
      productUrl: "",
    });
    // In script mode even a lone link is the script.
    expect(composerFields("kaleidly.com", true)).toMatchObject({ source: "script", script: "kaleidly.com" });
  });
});
