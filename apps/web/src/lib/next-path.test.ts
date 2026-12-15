import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it("keeps same-site paths with their query", () => {
    expect(safeNext("/library")).toBe("/library");
    expect(safeNext("/new?mode=product&topic=cats")).toBe("/new?mode=product&topic=cats");
  });

  it("falls back for empty values", () => {
    expect(safeNext(null)).toBe("/new");
    expect(safeNext(undefined)).toBe("/new");
    expect(safeNext("", "/calendar")).toBe("/calendar");
  });

  it("refuses anything that could leave the site", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "library",
    ]) {
      expect(safeNext(bad)).toBe("/new");
    }
  });

  it("refuses header injection", () => {
    expect(safeNext("/library\r\nSet-Cookie: x=1")).toBe("/new");
  });
});
