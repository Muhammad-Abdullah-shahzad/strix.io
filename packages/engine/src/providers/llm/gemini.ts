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
import { findJsonObjects, generateJSONWithRetries } from "./json";
import {
  type GenerateJSONOpts,
  type GenerateTextOpts,
  type LLMErrorKind,
  type LLMProvider,
  type LLMUsage,
} from "./types";

/*
 * Google Gemini CLI harness. Checked against the docs and source on 2026-12-13:
 *
 * - Headless mode, https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/headless.md: it runs headless
 *   when stdin/stdout aren't a TTY or with `-p`; piped stdin is the prompt (`-p` text is appended to it).
 *   `--output-format json` prints one JSON object {session_id, response, stats, error?, warnings?}.
 *   Exit codes: 0 ok, 1 general/API error, 41 authentication error, 42 input error, 52 config error, 53 turn limit.
 * - Flags, https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/cli-reference.md: `-m/--model`
 *   (aliases auto, pro, flash, flash-lite), `-o/--output-format text|json|stream-json`, `-e/--extensions`
 *   (`none` disables all), `--allowed-mcp-server-names`, `-v/--version`. Unknown flags are rejected.
 * - Tools, https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/policy-engine.md: a rule with
 *   `toolName = "*"` and `decision = "deny"` blocks every built-in and MCP tool and hides them from the model;
 *   `--admin-policy <file>` loads it at the highest (Admin) tier for this run only. (Ignored on machines whose
 *   system policy folder already holds admin policies; headless runs still deny every tool that asks for approval.)
 * - System prompt, https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/system-prompt.md:
 *   GEMINI_SYSTEM_MD=<file> fully replaces the built-in system prompt.
 * - Folder trust, https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/trusted-folders.md: headless
 *   runs in an untrusted folder exit; GEMINI_CLI_TRUST_WORKSPACE=true trusts the current folder for one session
 *   (Strix's own empty temp folder). NO_BROWSER=true makes a missing login fail fast (exit 41) instead of
 *   opening a browser from a background job.
 * - JSON shapes: packages/core/src/output/types.ts and telemetry/uiTelemetry.ts; documented sample in
 *   https://github.com/google-gemini/gemini-cli/blob/v0.20.0/docs/cli/headless.md (recorded in test/fixtures/llm).
 *   stats.models.<model>.tokens = {input, prompt, candidates, total, cached, thoughts, tool}; prompt includes cached.
 *   Errors in JSON mode go to stderr ("[ERROR] {…}").
 * - There is no auth status command, so harnesses.ts checks the login with one tiny prompt.
 * - Since 2026-06-18 Gemini CLI serves Gemini Code Assist Standard/Enterprise licenses and paid API/Vertex keys;
 *   free and Google AI Pro/Ultra accounts moved to Antigravity CLI (README of google-gemini/gemini-cli).
 *
 * How Strix calls it: the prompt goes over stdin, the system prompt and a deny-all tool policy are files, the
 * working directory is an empty temp folder, extensions and MCP servers are off. Gemini reports tokens but no
 * cost, so costUsd is 0.
 */

export const GEMINI_WARNING = "Gemini CLI provider is for local use by the account owner only.";

/** Every tool (built-in and MCP) denied, so the model can only answer with text. */
export const GEMINI_NO_TOOLS_POLICY = `# Strix: text-only run. Every tool, built-in or MCP, is denied.
[[rule]]
toolName = "*"
decision = "deny"
priority = 999

[[rule]]
toolName = "*"
mcpName = "*"
decision = "deny"
priority = 999
`;

/** An MCP server name nobody has: allow-listing only it starts none of the user's MCP servers. */
const NO_MCP = "strix-no-mcp";

export interface GeminiOptions {
  /** GEMINI_CLI_PATH; default: `gemini` found on PATH. */
  cliPath?: string;
  /** Passed as --model. Unset (or a Claude model name) = Gemini's own default. */
  model?: string;
  timeoutMs?: number;
  /** Retries for temporary failures (5xx, broken streams). Default 1. */
  transientRetries?: number;
  /** Wait before a transient retry (default 3 s). */
  retryDelayMs?: number;
  /** Test hook. */
  runner?: CliRunner;
}

/** Arguments and extra environment for one headless call. The prompt goes over stdin, never on the command line. */
export function geminiInvocation(o: { systemFile: string; policyFile: string; model?: string }): {
  args: string[];
  env: Record<string, string>;
} {
  const args = [
    "--output-format",
    "json",
    "--admin-policy",
    o.policyFile,
    "--allowed-mcp-server-names",
    NO_MCP,
    "--extensions",
    "none",
  ];
  if (o.model) args.push("--model", o.model);
  return {
    args,
    env: { GEMINI_SYSTEM_MD: o.systemFile, GEMINI_CLI_TRUST_WORKSPACE: "true", NO_BROWSER: "true" },
  };
}

interface GeminiTokens {
  input?: number;
  prompt?: number;
  candidates?: number;
  total?: number;
  cached?: number;
  thoughts?: number;
}

interface GeminiJson {
  response?: string;
  stats?: { models?: Record<string, { tokens?: GeminiTokens }> };
  error?: { type?: string; message?: string; code?: string | number };
}

export interface GeminiResult {
  response: string | null;
  error: { type?: string; message: string; code?: string | number } | null;
  /** Summed over every model the run used (auto routing can use more than one); null if no stats. */
  usage: { input: number; cached: number; output: number; model: string | null } | null;
}

/** Reads `gemini --output-format json` output: the JSON object on stdout, or an error object on stderr. */
export function parseGeminiOutput(stdout: string, stderr = ""): GeminiResult {
  const envelope = (text: string) =>
    findJsonObjects(text)
      .filter((o) => "response" in o || "error" in o || "stats" in o)
      .pop() as GeminiJson | undefined;
  const out = envelope(stdout);
  const err = envelope(stderr);
  const rawError = out?.error ?? err?.error;
  const error = rawError
    ? { ...rawError, message: rawError.message ?? rawError.type ?? "unknown error" }
    : null;

  let usage: GeminiResult["usage"] = null;
  const models = (out ?? err)?.stats?.models;
  if (models && typeof models === "object") {
    usage = { input: 0, cached: 0, output: 0, model: null };
    let top = -1;
    for (const [name, m] of Object.entries(models)) {
      const t = m?.tokens ?? {};
      const cached = t.cached ?? 0;
      usage.input += t.input ?? Math.max(0, (t.prompt ?? 0) - cached);
      usage.cached += cached;
      // Thinking tokens are billed as output but reported apart from candidates.
      usage.output += (t.candidates ?? 0) + (t.thoughts ?? 0);
      const total = t.total ?? (t.prompt ?? 0) + (t.candidates ?? 0);
      if (total > top) {
        top = total;
        usage.model = name;
      }
    }
  }
  return { response: typeof out?.response === "string" ? out.response : null, error, usage };
}

/**
 * Runs the official, unmodified `gemini` CLI in headless mode on the user's own Google login or key.
 * Never reads, copies or stores credentials: the CLI handles its own login.
 */
export class GeminiCLIProvider implements LLMProvider {
  readonly name = "gemini";
  private readonly cli: string;
  private readonly info = cliHarness("gemini");
  private readonly runner: CliRunner;

  constructor(private readonly opts: GeminiOptions = {}) {
    this.cli = resolveCli("gemini", opts.cliPath) ?? (opts.cliPath || "gemini");
    this.runner = opts.runner ?? defaultRunner;
    warnLocalUseOnce("gemini", GEMINI_WARNING);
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
    return withScratchDirs("gemini", async ({ work, ctl }) => {
      const systemFile = path.join(ctl, "system.md");
      const policyFile = path.join(ctl, "no-tools.toml");
      fs.writeFileSync(systemFile, system.trim() || "Answer the request directly, with text only.");
      fs.writeFileSync(policyFile, GEMINI_NO_TOOLS_POLICY);
      const { args, env } = geminiInvocation({ systemFile, policyFile, model });
      const started = Date.now();
      let res;
      try {
        res = await this.runner(this.cli, args, {
          input: prompt,
          cwd: work,
          env: cliEnv(env),
          timeoutMs,
          check: false,
        });
      } catch (err) {
        throw cliFailure(ctx, (err as Error).message);
      }
      const out = parseGeminiOutput(res.stdout, res.stderr);
      if (out.usage || out.response !== null) {
        const usage: LLMUsage = {
          provider: this.name,
          model: model ?? out.usage?.model ?? "gemini-default",
          step: opts.step,
          inputTokens: out.usage?.input ?? 0,
          outputTokens: out.usage?.output ?? 0,
          cacheReadTokens: out.usage?.cached ?? 0,
          cacheWriteTokens: 0,
          costUsd: 0,
          durationMs: Date.now() - started,
          attempt,
        };
        opts.onUsage?.(usage);
      }
      if (!out.error && out.response !== null && (res.code === 0 || out.response.trim())) return out.response;
      // 41 = FATAL_AUTHENTICATION_ERROR (packages/core/src/utils/exitCodes.ts).
      const kind: LLMErrorKind | undefined = res.code === 41 ? "not-logged-in" : undefined;
      // The structured error first: stderr can also hold unrelated start-up warnings.
      const detail = out.error?.message?.trim() || res.stderr.trim();
      throw cliFailure(
        ctx,
        detail || `${this.info.command} exited with code ${res.code} and no output`,
        kind,
      );
    });
  }
}
