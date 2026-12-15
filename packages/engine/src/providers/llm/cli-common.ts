import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { run, type RunOptions, type RunResult } from "../../util/proc";
import { LLMError, type LLMErrorKind } from "./types";

/**
 * Shared plumbing for the CLI harnesses (Claude Code, Codex, Gemini): finding the binary, the one-time
 * start-up warning, scratch folders, the child environment and error mapping.
 *
 * Security (SPEC §2, phase-3 §5): Strix never reads, copies, logs or stores a login, token, OAuth file or
 * API key. Everything here only spawns the official CLI and reads what it prints about itself.
 */

/** Spawns a CLI: util/proc's `run` (cross-spawn, no shell, Windows-safe) in production, a fake in tests. */
export type CliRunner = (cmd: string, args: string[], opts: RunOptions) => Promise<RunResult>;
export const defaultRunner: CliRunner = run;

/* ---------- The one-time start-up warning ---------- */

const warned = new Set<string>();

/** Prints a provider's start-up warning once per process. */
export function warnLocalUseOnce(id: string, text: string): void {
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(`\x1b[33m⚠ ${text}\x1b[0m`);
}

/* ---------- The three CLI harnesses: names, install, login ---------- */

export type CliHarnessId = "claude-code" | "codex" | "gemini";

export interface CliHarnessInfo {
  id: CliHarnessId;
  /** "Codex CLI" */
  label: string;
  /** Default command name on PATH. */
  command: string;
  /** Env var that overrides the binary path. */
  pathEnv: "CLAUDE_CLI_PATH" | "CODEX_CLI_PATH" | "GEMINI_CLI_PATH";
  /** Install command for this OS. */
  install: string;
  /** Shell the install command is for, when it matters ("PowerShell"). */
  installShell?: string;
  /** Exact login command or steps, with commands in backticks. */
  login: string;
  /** Short form for error messages: "Codex CLI is not logged in: run `codex login`". */
  notLoggedIn: string;
  update: string;
}

/**
 * Install and login commands, from each CLI's own docs (checked 2026-12-13):
 * - Claude Code: https://code.claude.com/docs/en/setup (native installer; `claude auth login`).
 * - Codex: https://github.com/openai/codex README (`npm install -g @openai/codex`; `codex login`,
 *   `codex login --device-auth` without a browser).
 * - Gemini CLI: https://github.com/google-gemini/gemini-cli README (`npm install -g @google/gemini-cli`;
 *   sign in with Google, or GEMINI_API_KEY). Since 2026-06-18 Gemini CLI serves Gemini Code Assist
 *   Standard/Enterprise and paid API/Vertex keys; free and Google AI Pro/Ultra accounts moved to Antigravity CLI.
 */
export function cliHarness(id: CliHarnessId, platform: NodeJS.Platform = process.platform): CliHarnessInfo {
  const win = platform === "win32";
  switch (id) {
    case "claude-code":
      return {
        id,
        label: "Claude Code",
        command: "claude",
        pathEnv: "CLAUDE_CLI_PATH",
        install: win
          ? "irm https://claude.ai/install.ps1 | iex"
          : "curl -fsSL https://claude.ai/install.sh | bash",
        installShell: win ? "PowerShell" : undefined,
        login: "`claude auth login`",
        notLoggedIn: "Claude Code is not logged in: run `claude auth login`",
        update: "claude update",
      };
    case "codex":
      return {
        id,
        label: "Codex CLI",
        command: "codex",
        pathEnv: "CODEX_CLI_PATH",
        install: "npm install -g @openai/codex",
        login: "`codex login` (or `codex login --device-auth` on a computer without a browser)",
        notLoggedIn: "Codex CLI is not logged in: run `codex login`",
        update: "npm install -g @openai/codex@latest",
      };
    case "gemini":
      return {
        id,
        label: "Gemini CLI",
        command: "gemini",
        pathEnv: "GEMINI_CLI_PATH",
        install: "npm install -g @google/gemini-cli",
        login: win
          ? "run `gemini` once and choose Sign in with Google (Gemini Code Assist; set GOOGLE_CLOUD_PROJECT first), or set GEMINI_API_KEY with `setx GEMINI_API_KEY <your key>`"
          : "run `gemini` once and choose Sign in with Google (Gemini Code Assist; export GOOGLE_CLOUD_PROJECT first), or `export GEMINI_API_KEY=<your key>`",
        notLoggedIn: "Gemini CLI is not logged in: run `gemini` and sign in",
        update: "npm install -g @google/gemini-cli@latest",
      };
  }
}

/** "Install it: `npm install -g @openai/codex`" (naming the shell when the command needs a specific one). */
export function installLine(info: CliHarnessInfo): string {
  return `Install it${info.installShell ? ` in ${info.installShell}` : ""}: \`${info.install}\``;
}

/* ---------- Finding the binary ---------- */

/** Where the official installers put these CLIs; a process started from a GUI may not have them on PATH. */
function extraBinDirs(): string[] {
  const home = os.homedir();
  if (process.platform === "win32") {
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    return [path.join(home, ".local", "bin"), path.join(roaming, "npm")];
  }
  return [
    path.join(home, ".local", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    path.join(home, ".npm-global", "bin"),
  ];
}

function isRunnableFile(p: string): boolean {
  try {
    if (!fs.statSync(p).isFile()) return false;
    if (process.platform !== "win32") fs.accessSync(p, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Absolute path of a CLI, or null when it isn't installed. `override` (CODEX_CLI_PATH etc.) may be a full path
 * or a bare command name. On Windows, PATHEXT is honoured so npm's `codex.cmd` shims are found.
 */
export function resolveCli(name: string, override?: string): string | null {
  const want = override?.trim() || name;
  if (/[\\/]/.test(want)) return isRunnableFile(want) ? path.resolve(want) : null;
  const win = process.platform === "win32";
  const exts = win ? (process.env.PATHEXT || ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean) : [""];
  const suffixes = win && path.extname(want) ? ["", ...exts] : exts;
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), ...extraBinDirs()]
    .map((d) => d.trim().replace(/^"(.*)"$/, "$1"))
    .filter(Boolean);
  for (const dir of dirs) {
    for (const ext of suffixes) {
      const candidate = path.join(dir, want + ext);
      if (isRunnableFile(candidate)) return candidate;
    }
  }
  return null;
}

/* ---------- Child process environment and scratch folders ---------- */

/** Strix's own secrets: a harness CLI never needs them, so they are not handed to it. */
const STRIX_SECRETS = ["ANTHROPIC_API_KEY", "ELEVENLABS_API_KEY", "PEXELS_API_KEY", "REPLICATE_API_TOKEN"];

/** The environment for a harness CLI: the user's own (so the CLI finds its own login), minus Strix's secrets. */
export function cliEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra };
  for (const key of STRIX_SECRETS) delete env[key];
  return env;
}

/**
 * A fresh folder per call, removed afterwards. `work` is the CLI's working directory and stays empty, so
 * there is nothing to read or edit and no project instructions (AGENTS.md, GEMINI.md, CLAUDE.md) leak in;
 * `ctl` holds Strix's control files (system prompt, tool policy) outside that workspace.
 */
export async function withScratchDirs<T>(
  prefix: string,
  fn: (dirs: { work: string; ctl: string }) => Promise<T>,
): Promise<T> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `strix-${prefix}-`));
  const work = path.join(root, "work");
  const ctl = path.join(root, "ctl");
  fs.mkdirSync(work);
  fs.mkdirSync(ctl);
  try {
    return await fn({ work, ctl });
  } finally {
    try {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    } catch {
      // A CLI killed on timeout can still hold the folder open on Windows; the OS cleans temp later.
    }
  }
}

/* ---------- Errors ---------- */

const ANSI = new RegExp(String.fromCharCode(27) + "\\[[0-9;?]*[A-Za-z]", "g");

/** CLI output trimmed for an error message: no colour codes, no blank lines, at most `max` characters. */
export function cleanDetail(text: string, max = 500): string {
  const lines = text
    .replace(ANSI, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const joined = lines.join("\n");
  return joined.length > max ? `${joined.slice(0, max)}…` : joined;
}

const NOT_LOGGED_IN =
  /not logged in|not signed in|codex login|\/login\b|log ?in again|re-?authenticate|unauthori[sz]ed|\b401\b|invalid[_ ]api[_ ]key|authentication (failed|required|error)|auth method|manual authorization is required|credentials? (not found|missing|expired|invalid)|token (has )?expired|refresh token|no_credential/i;
const OUTDATED =
  /unexpected argument|unknown argument|unknown option|unrecognized (option|argument|subcommand)|wasn't expected|unknown arguments?:/i;
const USAGE_LIMIT = /usage limit|rate.?limit|quota|too many requests|\b429\b|resource.?exhausted/i;
const BAD_MODEL =
  /\bmodel\b[\s\S]{0,80}(not found|not supported|does not exist|unknown|invalid|not available|no access|unsupported)/i;
const TRANSIENT =
  /\b50[0234]\b|overloaded|service unavailable|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|stream (disconnected|error)|network error|fetch failed|internal (server )?error|INVALID_STREAM/i;

export interface FailureContext {
  info: CliHarnessInfo;
  /** The command that was spawned. */
  cli: string;
  /** The model passed to the CLI, if any. */
  model?: string;
  timeoutMs: number;
}

/** Turns a failed CLI run (spawn error, stderr, an error event) into a clear LLMError. */
export function cliFailure(ctx: FailureContext, raw: string, kind?: LLMErrorKind): LLMError {
  const { info } = ctx;
  const detail = cleanDetail(raw);
  const first = detail.split("\n")[0] ?? "";
  const k: LLMErrorKind =
    kind ??
    (raw.startsWith("Command not found")
      ? "not-installed"
      : /timed out after \d+ ms/.test(raw)
        ? "timeout"
        : NOT_LOGGED_IN.test(raw)
          ? "not-logged-in"
          : OUTDATED.test(raw)
            ? "outdated-cli"
            : USAGE_LIMIT.test(raw)
              ? "usage-limit"
              : ctx.model && BAD_MODEL.test(raw)
                ? "bad-model"
                : TRANSIENT.test(raw)
                  ? "transient"
                  : "cli-error");
  switch (k) {
    case "not-installed":
      return new LLMError(
        `${info.label} was not found ("${ctx.cli}").`,
        `${installLine(info)}, then log in: ${info.login}. Or set ${info.pathEnv} to its full path. For an offline run use LLM_PROVIDER=fixture.`,
        k,
      );
    case "not-logged-in":
      return new LLMError(info.notLoggedIn, `Log in with your own account: ${info.login}.`, k);
    case "timeout":
      return new LLMError(
        `${info.label} timed out after ${Math.round(ctx.timeoutMs / 1000)} s.`,
        "Try again; if it keeps happening, pick a faster model or another AI harness.",
        k,
      );
    case "outdated-cli":
      return new LLMError(
        `${info.label} rejected a flag Strix uses: ${first}`,
        `Update it: \`${info.update}\`.`,
        k,
      );
    case "usage-limit":
      return new LLMError(
        `${info.label} hit a usage limit: ${first}`,
        "Wait for your plan's limit to reset, or pick another AI harness in Settings.",
        k,
      );
    case "bad-model":
      return new LLMError(
        `${info.label} rejected the model "${ctx.model}": ${first}`,
        "Clear the model in Settings (or LLM_MODEL) to use the CLI's own default.",
        k,
      );
    case "transient":
      return new LLMError(`${info.label} failed with a temporary error: ${first}`, undefined, k);
    default:
      return new LLMError(`${info.label} error: ${detail || "no output"}`, undefined, k);
  }
}

/** Runs `fn`, retrying only temporary failures (5xx, dropped streams), with a short back-off. */
export async function withTransientRetry<T>(
  fn: () => Promise<T>,
  retries: number,
  delayMs = 3000,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= retries || !(err instanceof LLMError) || err.kind !== "transient") throw err;
      await new Promise((r) => setTimeout(r, delayMs * (attempt + 1)));
    }
  }
}

/** Model names written for another harness (Anthropic's) are not passed to Codex or Gemini. */
export function modelForCli(model: string | undefined): string | undefined {
  const m = model?.trim();
  return m && !/^claude/i.test(m) ? m : undefined;
}
