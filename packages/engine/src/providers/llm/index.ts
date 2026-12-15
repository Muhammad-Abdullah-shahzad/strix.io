import fs from "node:fs";
import path from "node:path";
import type { EngineConfig } from "../../config";
import { AnthropicAPIProvider } from "./anthropic";
import { ClaudeCodeCLIProvider } from "./claude-code";
import { CodexCLIProvider } from "./codex";
import { FixtureLLMProvider } from "./fixture";
import { GeminiCLIProvider } from "./gemini";
import type { HarnessId } from "@strix/shared";
import type { LLMProvider } from "./types";

export * from "./types";
export {
  ClaudeCodeCLIProvider,
  CodexCLIProvider,
  GeminiCLIProvider,
  AnthropicAPIProvider,
  FixtureLLMProvider,
};
export { detectHarnesses } from "./harnesses";

/**
 * Offline fixture set for an input: the set whose fixture.json names the same topic (each set is written
 * for one example input), else LLM_FIXTURE_SET.
 */
export function fixtureSetFor(cfg: EngineConfig, topic?: string, scriptMode?: string): string {
  const want = topic?.trim().toLowerCase();
  // Product videos (scriptMode "ai-product") use the set whose fixture.json declares that mode.
  const mode = scriptMode === "ai-product" ? scriptMode : undefined;
  if ((want || mode) && fs.existsSync(cfg.fixturesDir)) {
    for (const entry of fs.readdirSync(cfg.fixturesDir, { withFileTypes: true })) {
      const manifest = path.join(cfg.fixturesDir, entry.name, "fixture.json");
      if (!entry.isDirectory() || !fs.existsSync(manifest)) continue;
      const declared = JSON.parse(fs.readFileSync(manifest, "utf8")) as {
        topic?: string;
        scriptMode?: string;
      };
      if (mode ? declared.scriptMode === mode : declared.topic?.trim().toLowerCase() === want)
        return entry.name;
    }
  }
  return cfg.env.LLM_FIXTURE_SET;
}

/** Per-job choice of harness and model (the web app's Settings); unset fields fall back to the env. */
export interface ProviderOverride {
  harness?: HarnessId;
  /**
   * Empty or unset = the harness's default model (or LLM_MODEL). Codex and Gemini ignore Claude model names
   * (LLM_MODEL's default is one), so they then use the model configured in their own CLI.
   */
  model?: string;
}

/** The harness the env selects (LLM_PROVIDER uses "anthropic" for the API provider). */
export function harnessFromEnv(cfg: EngineConfig): HarnessId {
  return cfg.env.LLM_PROVIDER === "anthropic" ? "anthropic-api" : cfg.env.LLM_PROVIDER;
}

export function createLLMProvider(
  cfg: EngineConfig,
  input?: { topic?: string; scriptMode?: string },
  override?: ProviderOverride,
): LLMProvider {
  const { env } = cfg;
  const harness = override?.harness ?? harnessFromEnv(cfg);
  const model = override?.model || env.LLM_MODEL;
  switch (harness) {
    case "claude-code":
      return new ClaudeCodeCLIProvider({
        cliPath: env.CLAUDE_CLI_PATH,
        model,
        effort: process.env.LLM_EFFORT || undefined,
      });
    case "anthropic-api":
      return new AnthropicAPIProvider({ apiKey: env.ANTHROPIC_API_KEY, model });
    case "fixture":
      return new FixtureLLMProvider(
        path.join(cfg.fixturesDir, fixtureSetFor(cfg, input?.topic, input?.scriptMode)),
      );
    case "codex":
      return new CodexCLIProvider({
        cliPath: env.CODEX_CLI_PATH,
        model,
        effort: process.env.LLM_EFFORT || undefined,
      });
    case "gemini":
      return new GeminiCLIProvider({ cliPath: env.GEMINI_CLI_PATH, model });
  }
}

/** Model for a given step, honouring LLM_MODEL_RESEARCH / LLM_MODEL_SCRIPT overrides. */
export function modelForStep(cfg: EngineConfig, step: string): string | undefined {
  if (step === "research") return cfg.env.LLM_MODEL_RESEARCH;
  if (step === "script") return cfg.env.LLM_MODEL_SCRIPT;
  return undefined;
}
