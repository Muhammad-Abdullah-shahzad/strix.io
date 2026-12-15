import fs from "node:fs";
import path from "node:path";
import { formatIssues } from "@strix/shared";
import { LLMError, type GenerateJSONOpts, type GenerateTextOpts, type LLMProvider } from "./types";

/**
 * Offline provider for tests, CI and demos without an LLM: returns hand-written JSON from
 * examples/fixtures/<set>/<step>.json (optionally keyed by `fixtureKey`). Fixtures are validated
 * with the same schema and checks as live output, so they can't drift from the contract silently.
 */
export class FixtureLLMProvider implements LLMProvider {
  readonly name = "fixture";
  readonly pinnedTemplate?: LLMProvider["pinnedTemplate"];
  constructor(private readonly dir: string) {
    if (!fs.existsSync(dir))
      throw new LLMError(
        `Fixture folder not found: ${dir}`,
        "Set LLM_FIXTURE_SET to a folder under examples/fixtures.",
      );
    const manifest = path.join(dir, "fixture.json");
    if (fs.existsSync(manifest)) {
      this.pinnedTemplate = (
        JSON.parse(fs.readFileSync(manifest, "utf8")) as { pinnedTemplate?: LLMProvider["pinnedTemplate"] }
      ).pinnedTemplate;
    }
  }

  private load(step: string | undefined, ext: string, key?: string): unknown {
    if (!step) throw new LLMError("Fixture provider needs opts.step");
    const file = path.join(this.dir, `${step}.${ext}`);
    if (!fs.existsSync(file)) throw new LLMError(`No fixture for step "${step}" (${file})`);
    const raw = fs.readFileSync(file, "utf8");
    if (ext !== "json") return raw;
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (key === undefined) return data;
    // "s3#2" (second regeneration of scene s3) falls back to "s3".
    const found = [key, key.split("#")[0]!].find((k) => k in data);
    if (found === undefined) throw new LLMError(`Fixture ${file} has no entry "${key}"`);
    return data[found];
  }

  async generateText(opts: GenerateTextOpts): Promise<string> {
    opts.onUsage?.(this.zeroUsage(opts));
    return String(this.load(opts.step, "txt"));
  }

  async generateJSON<T>(opts: GenerateJSONOpts<T>): Promise<T> {
    opts.onUsage?.(this.zeroUsage(opts));
    const parsed = opts.schema.safeParse(this.load(opts.step, "json", opts.fixtureKey));
    if (!parsed.success)
      throw new LLMError(
        `Fixture for "${opts.step}" is invalid:\n  ${formatIssues(parsed.error).join("\n  ")}`,
      );
    const problems = opts.validate?.(parsed.data) ?? [];
    if (problems.length)
      throw new LLMError(`Fixture for "${opts.step}" fails checks:\n  ${problems.join("\n  ")}`);
    return parsed.data;
  }

  private zeroUsage(opts: GenerateTextOpts) {
    return {
      provider: this.name,
      model: "fixture",
      step: opts.step,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costUsd: 0,
      durationMs: 0,
      attempt: 1,
    };
  }
}
