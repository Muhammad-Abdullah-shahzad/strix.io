import type { HarnessId, HarnessStatus } from "@strix/shared";
import type { EngineConfig } from "../../config";
import { ClaudeCodeCLIProvider } from "./claude-code";
import {
  cleanDetail,
  cliEnv,
  cliHarness,
  defaultRunner,
  installLine,
  resolveCli,
  type CliHarnessId,
  type CliRunner,
} from "./cli-common";
import { findJsonObjects } from "./json";
import { GeminiCLIProvider } from "./gemini";
import { LLMError, type LLMProvider } from "./types";

/** Every check (version, login) is capped at this; detection never waits longer per harness. */
const CHECK_TIMEOUT_MS = 20_000;
const VERSION_TIMEOUT_MS = 10_000;

const BLURBS: Record<HarnessId, string> = {
  "claude-code": "Uses your own Claude plan, on this computer",
  codex: "Uses your own ChatGPT plan, on this computer",
  // Since 2026-06-18 Gemini CLI no longer serves free or Google AI Pro/Ultra accounts (README of gemini-cli).
  gemini: "Uses your Gemini Code Assist license or Gemini API key, on this computer",
  "anthropic-api": "Pay per use with an API key (Phase 6)",
  fixture: "Canned scripts for the sample topics; no AI needed",
};

export interface DetectOptions {
  /** Also check each installed CLI's login (a status command, or one tiny prompt where there is none). */
  checkLogin?: boolean;
  /** Test hook for the version and status commands. */
  runner?: CliRunner;
}

/**
 * What the Settings screen shows for each AI harness. Detection only asks each CLI about itself (`--version`,
 * its own status command, or one tiny prompt when `checkLogin` is set); it never reads a login, token or key
 * file, and never prints a key. The three CLIs are checked in parallel, each check capped at 20 s; never throws.
 */
export async function detectHarnesses(cfg: EngineConfig, opts: DetectOptions = {}): Promise<HarnessStatus[]> {
  const ids: CliHarnessId[] = ["claude-code", "codex", "gemini"];
  const clis = await Promise.all(ids.map((id) => detectCli(cfg, id, opts)));
  return [...clis, anthropicApi(cfg), fixture()];
}

function base(id: HarnessId, label: string): HarnessStatus {
  return {
    id,
    label,
    blurb: BLURBS[id],
    installed: false,
    version: null,
    loggedIn: null,
    setupHint: null,
    available: true,
  };
}

function anthropicApi(cfg: EngineConfig): HarnessStatus {
  // Only whether a key is set: its value is never read into the status, logged or printed.
  const hasKey = Boolean(cfg.env.ANTHROPIC_API_KEY);
  return {
    ...base("anthropic-api", "Anthropic API key"),
    installed: hasKey,
    available: false,
    setupHint: hasKey ? null : "Set ANTHROPIC_API_KEY in .env (used from Phase 6).",
  };
}

function fixture(): HarnessStatus {
  return { ...base("fixture", "Offline demo"), installed: true, loggedIn: true };
}

const PATH_OVERRIDE: Record<CliHarnessId, (cfg: EngineConfig) => string | undefined> = {
  "claude-code": (cfg) => cfg.env.CLAUDE_CLI_PATH,
  codex: (cfg) => cfg.env.CODEX_CLI_PATH,
  gemini: (cfg) => cfg.env.GEMINI_CLI_PATH,
};

async function detectCli(cfg: EngineConfig, id: CliHarnessId, opts: DetectOptions): Promise<HarnessStatus> {
  const info = cliHarness(id);
  const status = base(id, info.label);
  const override = PATH_OVERRIDE[id](cfg);
  try {
    const bin = resolveCli(info.command, override);
    if (!bin) {
      status.setupHint = override
        ? `${info.pathEnv} is set to "${override}", which was not found. Fix the path, or clear it to use \`${info.command}\` from PATH.`
        : `${installLine(info)}. Then log in: ${info.login}.`;
      return status;
    }
    status.installed = true;
    const runner = opts.runner ?? defaultRunner;
    const [version, login] = await Promise.all([
      cliVersion(runner, bin),
      opts.checkLogin
        ? capped(checkLogin(id, bin, runner), { loggedIn: null, note: "the login check took too long" })
        : null,
    ]);
    status.version = version;
    status.loggedIn = login?.loggedIn ?? null;
    if (!login) status.setupHint = `If you haven't logged in yet: ${info.login}.`;
    else if (login.loggedIn === false) status.setupHint = `Log in with ${info.login}.`;
    else if (login.loggedIn === null)
      status.setupHint = `Couldn't confirm the login (${login.note ?? "no answer"}). Log in with ${info.login}.`;
  } catch (err) {
    // Detection never throws: report what we know.
    status.setupHint = `Couldn't check ${info.label}: ${cleanDetail((err as Error).message, 200)}`;
  }
  return status;
}

/** First line the CLI prints for `--version` ("codex-cli 0.98.0", "2.1.346 (Claude Code)", "0.30.0"). */
async function cliVersion(runner: CliRunner, bin: string): Promise<string | null> {
  try {
    const res = await runner(bin, ["--version"], {
      timeoutMs: VERSION_TIMEOUT_MS,
      check: false,
      env: cliEnv(),
    });
    const line = cleanDetail(res.stdout || res.stderr, 200)
      .split("\n")[0]
      ?.trim();
    return res.code === 0 && line ? line : null;
  } catch {
    return null;
  }
}

interface LoginResult {
  loggedIn: boolean | null;
  /** Why it is unknown, for the setup hint. */
  note?: string;
}

function capped<T>(p: Promise<T>, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), CHECK_TIMEOUT_MS + 2_000);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

async function checkLogin(id: CliHarnessId, bin: string, runner: CliRunner): Promise<LoginResult> {
  switch (id) {
    case "claude-code": {
      // `claude auth status --json` prints {"loggedIn": boolean, ...}; only that boolean is read.
      const res = await runner(bin, ["auth", "status", "--json"], {
        timeoutMs: CHECK_TIMEOUT_MS,
        check: false,
      }).catch(() => null);
      const loggedIn = res
        ? findJsonObjects(res.stdout).find((o) => typeof o.loggedIn === "boolean")?.loggedIn
        : undefined;
      if (typeof loggedIn === "boolean") return { loggedIn };
      // Older CLI without `auth status`: one tiny prompt, as `strix doctor --llm` always did.
      return tinyPrompt(
        new ClaudeCodeCLIProvider({ cliPath: bin, model: "haiku", timeoutMs: CHECK_TIMEOUT_MS }),
      );
    }
    case "codex": {
      // `codex login status` exits 0 when logged in and prints "Not logged in" otherwise. For API-key logins it
      // also prints a masked key, so only the exit code and that phrase are used; the text is never shown.
      const res = await runner(bin, ["login", "status"], {
        timeoutMs: CHECK_TIMEOUT_MS,
        check: false,
        env: cliEnv(),
      }).catch((err: Error) => err);
      if (res instanceof Error)
        return {
          loggedIn: null,
          note: /timed out/.test(res.message) ? "timed out" : "the status command failed",
        };
      if (res.code === 0) return { loggedIn: true };
      if (/not logged in/i.test(res.stdout + res.stderr)) return { loggedIn: false };
      return { loggedIn: null, note: "`codex login status` didn't answer; update the Codex CLI" };
    }
    case "gemini":
      // Gemini CLI has no auth status command: one tiny prompt (exit 41 = not logged in).
      return tinyPrompt(
        new GeminiCLIProvider({ cliPath: bin, timeoutMs: CHECK_TIMEOUT_MS, transientRetries: 0, runner }),
      );
  }
}

async function tinyPrompt(provider: LLMProvider): Promise<LoginResult> {
  try {
    await provider.generateText({
      system: "Reply with the single word: ready",
      prompt: "Status?",
      step: "harness-check",
    });
    return { loggedIn: true };
  } catch (err) {
    const kind = err instanceof LLMError ? err.kind : undefined;
    if (kind === "not-logged-in") return { loggedIn: false };
    // A usage limit means the request was authenticated.
    if (kind === "usage-limit") return { loggedIn: true };
    if (kind === "timeout") return { loggedIn: null, note: "timed out" };
    return { loggedIn: null, note: cleanDetail((err as Error).message, 160).split("\n")[0] };
  }
}
