import fs from "node:fs";
import path from "node:path";
import {
  cliEnv,
  cliFailure,
  cliHarness,
  defaultRunner,
  modelForCli,
  resolveCli,
  warnLocalUseOnce,
  withScratchDirs,
  withTransientRetry,
  type CliRunner,
  type FailureContext,
} from "./cli-common";
import { generateJSONWithRetries } from "./json";
import {
  LLMError,
  type GenerateJSONOpts,
  type GenerateTextOpts,
  type LLMProvider,
  type LLMUsage,
} from "./types";

/*
 * OpenAI Codex CLI harness. Checked against the docs on 2026-12-13:
 *
 * - Non-interactive mode, https://developers.openai.com/codex/noninteractive
 *   (now served at https://learn.chatgpt.com/docs/non-interactive-mode): `codex exec` reads the prompt from
 *   stdin when the prompt argument is `-`; `--json` prints JSON Lines events on stdout; `--ephemeral` writes
 *   no session files; `--skip-git-repo-check` allows a folder that isn't a Git repo. Progress goes to stderr.
 * - Command reference, https://developers.openai.com/codex/cli/reference (learn.chatgpt.com/docs/developer-commands):
 *   `codex exec` takes `-m/--model`, `-s/--sandbox read-only|workspace-write|danger-full-access`, `-C/--cd`,
 *   `--color never`, `-c key=value` (parsed as TOML when possible, else used as a plain string).
 *   `codex login status` exits 0 when logged in (it prints a masked API key for key logins, so harnesses.ts
 *   uses only its exit code and never shows its output). `codex --version` prints "codex-cli <version>".
 * - Config keys, https://developers.openai.com/codex/config-reference: `model_instructions_file` replaces the
 *   built-in instructions; `approval_policy = "never"`; `web_search = "disabled"` removes the web tool;
 *   `features.shell_tool = false` removes command execution; `features.view_image`, `features.apps`,
 *   `features.multi_agent`; `skills.include_instructions`; `project_doc_max_bytes`; `hide_agent_reasoning`;
 *   `model_reasoning_effort`.
 * - JSONL event shapes: codex-rs/exec/src/exec_events.rs in https://github.com/openai/codex
 *   (thread.started, turn.started, item.started|updated|completed {item: {id, type, ...}},
 *   turn.completed {usage: {input_tokens, cached_input_tokens, cache_write_input_tokens?, output_tokens,
 *   reasoning_output_tokens}}, turn.failed {error: {message}}, error {message}); sample output in
 *   https://github.com/openai/codex/blob/rust-v0.50.0/docs/exec.md (recorded in test/fixtures/llm).
 * - When not logged in, `codex exec` stops with "Not logged in. Run `codex login` or set CODEX_API_KEY."
 *
 * How Strix calls it: the prompt goes over stdin, the system prompt replaces Codex's own instructions through a
 * file, the working directory is an empty temp folder, the sandbox is read-only, and the shell, web search,
 * image viewer, apps, sub-agents and MCP servers are switched off, so the model can only answer with text.
 * `--output-schema` is not used: it needs OpenAI strict-mode schemas (every field required, no open records),
 * which the engine's Zod schemas aren't. The JSON Schema goes in the prompt instead (json.ts) and replies are
 * validated and retried like every other harness. Codex reports tokens but no cost, so costUsd is 0.
 */

export const CODEX_WARNING = "Codex CLI provider is for local use by the account owner only.";

export interface CodexOptions {
  /** CODEX_CLI_PATH; default: `codex` found on PATH. */
  cliPath?: string;
  /** Passed as --model. Unset (or a Claude model name) = the model in the user's Codex config. */
  model?: string;
  /** model_reasoning_effort (LLM_EFFORT), e.g. "high". */
  effort?: string;
  timeoutMs?: number;
  /** Retries for temporary failures (5xx, dropped streams). Default 1. */
  transientRetries?: number;
  /** Wait before a transient retry (default 3 s). */
  retryDelayMs?: number;
  /** Test hook. */
  runner?: CliRunner;
}

/** Arguments for one `codex exec` call. The prompt goes over stdin (the final `-`), never on the command line. */
export function codexArgs(o: {
  workDir: string;
  systemFile: string;
  model?: string;
  effort?: string;
}): string[] {
  const config = [
    "approval_policy=never",
    "web_search=disabled",
    "features.shell_tool=false",
    "features.view_image=false",
    "features.apps=false",
    "features.multi_agent=false",
    "mcp_servers={}",
    "skills.include_instructions=false",
    "project_doc_max_bytes=0",
    "hide_agent_reasoning=true",
    // Plain (unquoted) value: Codex falls back to the raw string, and no quote characters have to survive
    // Windows' cmd.exe when `codex` is an npm .cmd shim.
    `model_instructions_file=${o.systemFile}`,
  ];
  if (o.effort) config.push(`model_reasoning_effort=${o.effort}`);
  const args = [
    "exec",
    "--json",
    "--ephemeral",
    "--skip-git-repo-check",
    "--color",
    "never",
    "--sandbox",
    "read-only",
    "--cd",
    o.workDir,
    ...config.flatMap((c) => ["-c", c]),
  ];
  if (o.model) args.push("--model", o.model);
  args.push("-");
  return args;
}

export interface CodexTurn {
  /** The final agent message, or null if none was produced. */
  text: string | null;
  usage: { input: number; cached: number; cacheWrite: number; output: number } | null;
  /** turn.failed / error messages, in order. */
  errors: string[];
  failed: boolean;
  /** Any JSONL event was seen (the CLI started a turn). */
  sawEvents: boolean;
}

interface CodexEvent {
  type?: string;
  message?: string;
  error?: { message?: string };
  item?: { type?: string; text?: string; phase?: string; message?: string };
  usage?: {
    input_tokens?: number;
    cached_input_tokens?: number;
    cache_write_input_tokens?: number;
    output_tokens?: number;
  };
}

/** Reads `codex exec --json` output (JSON Lines on stdout). */
export function parseCodexEvents(stdout: string): CodexTurn {
  const out: CodexTurn = { text: null, usage: null, errors: [], failed: false, sawEvents: false };
  let finalAnswer: string | null = null;
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    let ev: CodexEvent;
    try {
      ev = JSON.parse(trimmed) as CodexEvent;
    } catch {
      continue;
    }
    if (typeof ev.type !== "string") continue;
    out.sawEvents = true;
    switch (ev.type) {
      case "item.completed":
        if (ev.item?.type === "agent_message" && typeof ev.item.text === "string") {
          out.text = ev.item.text;
          if (ev.item.phase === "final_answer") finalAnswer = ev.item.text;
        }
        break;
      case "turn.completed": {
        const u = ev.usage ?? {};
        const prev = out.usage ?? { input: 0, cached: 0, cacheWrite: 0, output: 0 };
        out.usage = {
          input: prev.input + (u.input_tokens ?? 0),
          cached: prev.cached + (u.cached_input_tokens ?? 0),
          cacheWrite: prev.cacheWrite + (u.cache_write_input_tokens ?? 0),
          output: prev.output + (u.output_tokens ?? 0),
        };
        break;
      }
      case "turn.failed":
        out.failed = true;
        if (ev.error?.message) out.errors.push(ev.error.message);
        break;
      case "error":
        if (ev.message) out.errors.push(ev.message);
        break;
    }
  }
  if (finalAnswer !== null) out.text = finalAnswer;
  return out;
}

/**
 * Runs the official, unmodified `codex` CLI (`codex exec`) on the user's own ChatGPT/OpenAI login.
 * Never reads, copies or stores credentials: the CLI handles its own login.
 */
export class CodexCLIProvider implements LLMProvider {
  readonly name = "codex";
  private readonly cli: string;
  private readonly info = cliHarness("codex");
  private readonly runner: CliRunner;

  constructor(private readonly opts: CodexOptions = {}) {
    this.cli = resolveCli("codex", opts.cliPath) ?? (opts.cliPath || "codex");
    this.runner = opts.runner ?? defaultRunner;
    warnLocalUseOnce("codex", CODEX_WARNING);
  }

  async generateText(opts: GenerateTextOpts): Promise<string> {
    return this.call(opts.system, opts.prompt, opts, 1);
  }

  async generateJSON<T>(opts: GenerateJSONOpts<T>): Promise<T> {
    return generateJSONWithRetries(opts, (prompt, attempt) => this.call(opts.system, prompt, opts, attempt));
  }

  private call(system: string, prompt: string, opts: GenerateTextOpts, attempt: number): Promise<string> {
    return withTransientRetry(
      () => this.once(system, prompt, opts, attempt),
      this.opts.transientRetries ?? 1,
      this.opts.retryDelayMs,
    );
  }

  private async once(
    system: string,
    prompt: string,
    opts: GenerateTextOpts,
    attempt: number,
  ): Promise<string> {
    const model = modelForCli(opts.model) ?? modelForCli(this.opts.model);
    const timeoutMs = this.opts.timeoutMs ?? 8 * 60_000;
    const ctx: FailureContext = { info: this.info, cli: this.cli, model, timeoutMs };
    return withScratchDirs("codex", async ({ work, ctl }) => {
      const systemFile = path.join(ctl, "system.md");
      fs.writeFileSync(systemFile, system.trim() || "Answer the request directly, with text only.");
      const args = codexArgs({ workDir: work, systemFile, model, effort: this.opts.effort });
      const started = Date.now();
      let res;
      try {
        res = await this.runner(this.cli, args, {
          input: prompt,
          cwd: work,
          env: cliEnv(),
          timeoutMs,
          check: false,
        });
      } catch (err) {
        throw cliFailure(ctx, (err as Error).message);
      }
      const turn = parseCodexEvents(res.stdout);
      if (turn.sawEvents) {
        const u = turn.usage;
        const usage: LLMUsage = {
          provider: this.name,
          model: model ?? "codex-default",
          step: opts.step,
          // OpenAI counts cached tokens inside input_tokens; LLMUsage keeps them apart (like Anthropic's usage).
          inputTokens: u ? Math.max(0, u.input - u.cached) : 0,
          outputTokens: u?.output ?? 0,
          cacheReadTokens: u?.cached ?? 0,
          cacheWriteTokens: u?.cacheWrite ?? 0,
          costUsd: 0,
          durationMs: Date.now() - started,
          attempt,
        };
        opts.onUsage?.(usage);
      }
      if (!turn.failed && turn.text !== null && (res.code === 0 || turn.errors.length === 0))
        return turn.text;
      // The structured error events first: stderr can also hold unrelated log lines.
      const detail = turn.errors.join("\n").trim() || res.stderr.trim();
      if (!detail && turn.text === null && res.code === 0) {
        throw new LLMError(`${this.info.label} finished without a reply.`, undefined, "cli-error");
      }
      throw cliFailure(ctx, detail || `${this.info.command} exited with code ${res.code} and no output`);
    });
  }
}
