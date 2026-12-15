import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { run } from "../../util/proc";
import { resolveCli, warnLocalUseOnce } from "./cli-common";
import { generateJSONWithRetries } from "./json";
import {
  LLMError,
  type GenerateJSONOpts,
  type GenerateTextOpts,
  type LLMProvider,
  type LLMUsage,
} from "./types";

export const CLAUDE_CODE_WARNING = "Claude Code provider is for local development by the account owner only.";

interface CliResult {
  type?: string;
  subtype?: string;
  is_error?: boolean;
  result?: string;
  api_error?: string | null;
  total_cost_usd?: number;
  duration_ms?: number;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
}

/**
 * Dev/demo-only provider (spec 4.3): spawns the official, unmodified `claude` CLI in print mode.
 * It relies on the developer's own logged-in CLI session and never reads, copies or stores credentials.
 * Prompts go over stdin and system prompts through a temp file, so Windows' command-line limit never bites.
 */
export class ClaudeCodeCLIProvider implements LLMProvider {
  readonly name = "claude-code";
  private readonly workDir: string;
  private readonly cli: string;

  constructor(
    private readonly opts: { cliPath?: string; model: string; timeoutMs?: number; effort?: string },
  ) {
    // Neutral cwd so no project CLAUDE.md / project settings leak into generation prompts.
    this.workDir = fs.mkdtempSync(path.join(os.tmpdir(), "strix-llm-"));
    this.cli = resolveCli("claude", opts.cliPath) ?? (opts.cliPath || "claude");
    warnLocalUseOnce("claude-code", CLAUDE_CODE_WARNING);
  }

  async generateText(opts: GenerateTextOpts): Promise<string> {
    return this.call(opts.system, opts.prompt, opts, 1);
  }

  async generateJSON<T>(opts: GenerateJSONOpts<T>): Promise<T> {
    return generateJSONWithRetries(opts, (prompt, attempt) => this.call(opts.system, prompt, opts, attempt));
  }

  private async call(
    system: string,
    prompt: string,
    opts: GenerateTextOpts,
    attempt: number,
  ): Promise<string> {
    const model = opts.model ?? this.opts.model;
    const sysFile = path.join(this.workDir, `system-${process.pid}-${Date.now()}-${attempt}.md`);
    fs.writeFileSync(sysFile, system);
    const args = [
      "-p",
      "--output-format",
      "json",
      "--model",
      model,
      "--tools",
      "",
      "--strict-mcp-config",
      "--no-session-persistence",
      "--system-prompt-file",
      sysFile,
    ];
    if (this.opts.effort) args.push("--effort", this.opts.effort);
    const started = Date.now();
    const timeoutMs = this.opts.timeoutMs ?? 8 * 60_000;
    let stdout: string;
    try {
      const res = await run(this.cli, args, { input: prompt, cwd: this.workDir, timeoutMs, check: false });
      stdout = res.stdout;
      if (!stdout.trim()) {
        throw new LLMError(
          `claude CLI returned no output (exit ${res.code}): ${res.stderr.trim().slice(0, 500)}`,
        );
      }
    } catch (err) {
      if (err instanceof LLMError) throw err;
      const msg = (err as Error).message;
      if (msg.startsWith("Command not found")) {
        throw new LLMError(
          `The claude CLI was not found ("${this.cli}").`,
          "Install Claude Code (https://claude.com/claude-code), run `claude` once and /login, or set CLAUDE_CLI_PATH. For an offline run use LLM_PROVIDER=fixture.",
          "not-installed",
        );
      }
      if (/timed out after \d+ ms/.test(msg)) {
        throw new LLMError(
          `claude CLI timed out after ${Math.round(timeoutMs / 1000)} s.`,
          undefined,
          "timeout",
        );
      }
      throw err;
    } finally {
      fs.rmSync(sysFile, { force: true });
    }

    let data: CliResult;
    try {
      data = JSON.parse(stdout.trim().split("\n").filter(Boolean).pop() ?? "{}") as CliResult;
    } catch {
      throw new LLMError(`Could not parse claude CLI output: ${stdout.slice(0, 300)}`);
    }
    const usage: LLMUsage = {
      provider: this.name,
      model,
      step: opts.step,
      inputTokens: data.usage?.input_tokens ?? 0,
      outputTokens: data.usage?.output_tokens ?? 0,
      cacheReadTokens: data.usage?.cache_read_input_tokens ?? 0,
      cacheWriteTokens: data.usage?.cache_creation_input_tokens ?? 0,
      costUsd: data.total_cost_usd ?? 0,
      durationMs: data.duration_ms ?? Date.now() - started,
      attempt,
    };
    opts.onUsage?.(usage);
    if (data.is_error) {
      const text = data.result ?? data.api_error ?? "unknown error";
      if (/not logged in|\/login|no_credential/i.test(text + (data.api_error ?? ""))) {
        throw new LLMError(
          "The claude CLI is not logged in.",
          "Run `claude` in a terminal and use /login with your own account (or set LLM_PROVIDER=fixture for an offline run).",
          "not-logged-in",
        );
      }
      throw new LLMError(`claude CLI error: ${text}`);
    }
    return data.result ?? "";
  }
}
