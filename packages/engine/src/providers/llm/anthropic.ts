import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { formatIssues } from "@strix/shared";
import {
  LLMError,
  type GenerateJSONOpts,
  type GenerateTextOpts,
  type LLMProvider,
  type LLMUsage,
} from "./types";

/** USD per million tokens (snapshot 2026-11; confirm against the live pricing page before setting prices). */
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/**
 * Production provider (Phase 6): Anthropic API with an API key.
 * - Long static system prompts are cached (`cache_control`), so repeated steps pay cache-read rates.
 * - JSON steps use structured outputs (`betaZodOutputFormat`) and still run the engine's own checks.
 * - Server-side refusal fallback is enabled (`fallbacks: "default"`).
 * - Every call reports token usage, written to job_steps for real cost-per-video numbers.
 */
export class AnthropicAPIProvider implements LLMProvider {
  readonly name = "anthropic";
  private readonly client: Anthropic;

  constructor(private readonly opts: { apiKey?: string; model: string }) {
    if (!opts.apiKey) {
      throw new LLMError(
        "ANTHROPIC_API_KEY is not set.",
        "Set it in .env, or use LLM_PROVIDER=claude-code for local dev.",
      );
    }
    this.client = new Anthropic({ apiKey: opts.apiKey });
  }

  private system(text: string): Anthropic.Beta.Messages.BetaTextBlockParam[] {
    return [{ type: "text", text, cache_control: { type: "ephemeral" } }];
  }

  private report(
    opts: GenerateTextOpts,
    model: string,
    usage: Anthropic.Beta.Messages.BetaUsage,
    started: number,
    attempt: number,
  ): void {
    const p = PRICES[model];
    const input = usage.input_tokens ?? 0;
    const output = usage.output_tokens ?? 0;
    const cacheRead = usage.cache_read_input_tokens ?? 0;
    const cacheWrite = usage.cache_creation_input_tokens ?? 0;
    const cost = p
      ? (input * p.input + cacheWrite * p.input * 1.25 + cacheRead * p.cacheRead + output * p.output) / 1e6
      : 0;
    const u: LLMUsage = {
      provider: this.name,
      model,
      step: opts.step,
      inputTokens: input,
      outputTokens: output,
      cacheReadTokens: cacheRead,
      cacheWriteTokens: cacheWrite,
      costUsd: cost,
      durationMs: Date.now() - started,
      attempt,
    };
    opts.onUsage?.(u);
  }

  async generateText(opts: GenerateTextOpts): Promise<string> {
    const model = opts.model ?? this.opts.model;
    const started = Date.now();
    const message = await this.client.beta.messages
      .stream({
        model,
        max_tokens: 32000,
        system: this.system(opts.system),
        messages: [{ role: "user", content: opts.prompt }],
        betas: [FALLBACK_BETA],
        fallbacks: "default",
      })
      .finalMessage();
    this.report(opts, model, message.usage, started, 1);
    if (message.stop_reason === "refusal")
      throw new LLMError(`${opts.step ?? "LLM"}: the model declined this request.`);
    return message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  }

  async generateJSON<T>(opts: GenerateJSONOpts<T>): Promise<T> {
    const model = opts.model ?? this.opts.model;
    const maxRetries = opts.maxRetries ?? 2;
    let prompt = opts.prompt;
    let problems: string[] = [];
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      const started = Date.now();
      const message = await this.client.beta.messages.parse({
        model,
        max_tokens: 16000,
        system: this.system(opts.system),
        messages: [{ role: "user", content: prompt }],
        betas: [FALLBACK_BETA],
        fallbacks: "default",
        output_config: { format: betaZodOutputFormat(opts.schema) },
      });
      this.report(opts, model, message.usage, started, attempt);
      if (message.stop_reason === "refusal")
        throw new LLMError(`${opts.step ?? "LLM"}: the model declined this request.`);
      const parsed = opts.schema.safeParse(message.parsed_output);
      if (parsed.success) {
        problems = opts.validate ? opts.validate(parsed.data) : [];
        if (!problems.length) return parsed.data;
      } else {
        problems = formatIssues(parsed.error);
      }
      prompt = `${opts.prompt}\n\n## Your previous reply had problems\n${problems.map((p) => `- ${p}`).join("\n")}\n\nPrevious reply:\n${JSON.stringify(message.parsed_output)}\n\nReturn a corrected reply.`;
    }
    throw new LLMError(
      `${opts.step ?? "LLM"}: output still invalid after ${maxRetries + 1} attempts: ${problems.slice(0, 5).join("; ")}`,
    );
  }
}
