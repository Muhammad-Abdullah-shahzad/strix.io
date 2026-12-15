import { describe, expect, it } from "vitest";
import { aiName } from "./engine-status";

describe("aiName", () => {
  it("says the AI's own name in the sidebar", () => {
    expect(aiName("Claude Code")).toBe("Claude");
    expect(aiName("Codex CLI")).toBe("Codex");
    expect(aiName("Gemini CLI")).toBe("Gemini");
    expect(aiName("Ollama")).toBe("Ollama");
  });
});
