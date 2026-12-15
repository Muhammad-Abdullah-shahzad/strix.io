import type { z } from "zod";

export interface LLMUsage {
  provider: string;
  model: string;
  step?: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** As reported by the provider (CLI: API-equivalent cost; API: computed from usage when known). */
  costUsd: number;
  durationMs: number;
  attempt: number;
}

export interface GenerateTextOpts {
  system: string;
  prompt: string;
  /** Pipeline step, for logs, usage and fixtures. */
  step?: string;
  /** Per-call model override. */
  model?: string;
  /** Selects an entry inside a fixture file (fixture provider only). */
  fixtureKey?: string;
  onUsage?: (usage: LLMUsage) => void;
}

export interface GenerateJSONOpts<T> extends GenerateTextOpts {
  schema: z.ZodType<T>;
  /** Retries after the first attempt when parsing/validation fails (default 2). */
  maxRetries?: number;
  /** Extra semantic checks; return human-readable problems (fed back to the model on retry). */
  validate?: (value: T) => string[];
}

/** Spec 4.3. Every provider sits behind this interface. */
export interface LLMProvider {
  readonly name: string;
  /** Fixture providers pin the narrative template their canned script was written for. */
  readonly pinnedTemplate?: {
    templateId: string;
    hookType?: "question" | "shocking-fact" | "story" | "contrarian";
  };
  generateJSON<T>(opts: GenerateJSONOpts<T>): Promise<T>;
  generateText(opts: GenerateTextOpts): Promise<string>;
}

/** What went wrong with a harness call, for callers that react differently (Settings, retries, tests). */
export type LLMErrorKind =
  | "not-installed"
  | "not-logged-in"
  | "usage-limit"
  | "timeout"
  | "outdated-cli"
  | "bad-model"
  | "transient"
  | "cli-error";

export class LLMError extends Error {
  constructor(
    message: string,
    public readonly hint?: string,
    public readonly kind?: LLMErrorKind,
  ) {
    super(hint ? `${message}\n  → ${hint}` : message);
    this.name = "LLMError";
  }
}
