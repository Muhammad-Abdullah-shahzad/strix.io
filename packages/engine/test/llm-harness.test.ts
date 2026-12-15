import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { EnvSchema } from "@strix/shared/node";
import type { EngineConfig } from "../src/config";
import type { CliRunner } from "../src/providers/llm/cli-common";
import { CodexCLIProvider, codexArgs, parseCodexEvents } from "../src/providers/llm/codex";
import { GEMINI_NO_TOOLS_POLICY, GeminiCLIProvider, parseGeminiOutput } from "../src/providers/llm/gemini";
import { detectHarnesses } from "../src/providers/llm/harnesses";
import { LLMError, type LLMUsage } from "../src/providers/llm/types";
import type { RunOptions, RunResult } from "../src/util/proc";

/*
 * Recorded CLI outputs (test/fixtures/llm):
 * - codex-exec.jsonl: the sample `codex exec --json` output in openai/codex docs/exec.md (rust-v0.50.0).
 * - gemini-output.json: the sample `gemini --output-format json` output in gemini-cli docs/cli/headless.md (v0.20.0).
 * - gemini-output-current.json: the same envelope with the fields the current source adds (session_id, tokens.input).
 * - codex-turn-failed.jsonl, *.stderr.txt: event and error shapes from each CLI's source (exec_events.rs,
 *   exec/src/lib.rs, gemini-cli oauth2.ts / utils/errors.ts); the limit-message wording is illustrative.
 * Neither CLI is installed where these tests were written, so no live output is recorded.
 */
const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "llm");
const fixture = (name: string) => fs.readFileSync(path.join(FIXTURES, name), "utf8");

interface Call {
  cmd: string;
  args: string[];
  opts: RunOptions;
  cwdExisted: boolean;
  cwdEntries: string[];
  files: Record<string, string>;
}

/** A fake CLI: records each call (and the control files it was pointed at, while they exist) and answers. */
function fakeCli(answer: (call: Call, n: number) => RunResult | Error) {
  const calls: Call[] = [];
  const runner: CliRunner = async (cmd, args, opts) => {
    const files: Record<string, string> = {};
    const read = (key: string, p: string | undefined) => {
      if (p && fs.existsSync(p)) files[key] = fs.readFileSync(p, "utf8");
    };
    read(
      "codexSystem",
      args
        .find((a) => a.startsWith("model_instructions_file="))
        ?.split("=")
        .slice(1)
        .join("="),
    );
    read("geminiPolicy", args[args.indexOf("--admin-policy") + 1]);
    read("geminiSystem", opts.env?.GEMINI_SYSTEM_MD);
    const call: Call = {
      cmd,
      args,
      opts,
      cwdExisted: Boolean(opts.cwd && fs.existsSync(opts.cwd)),
      cwdEntries: opts.cwd && fs.existsSync(opts.cwd) ? fs.readdirSync(opts.cwd) : [],
      files,
    };
    calls.push(call);
    const out = answer(call, calls.length);
    if (out instanceof Error) throw out;
    return out;
  };
  return { runner, calls };
}

const ok = (stdout: string, stderr = ""): RunResult => ({ code: 0, stdout, stderr });
const codexReply = (text: string) =>
  [
    '{"type":"thread.started","thread_id":"t1"}',
    '{"type":"turn.started"}',
    JSON.stringify({ type: "item.completed", item: { id: "item_0", type: "agent_message", text } }),
    '{"type":"turn.completed","usage":{"input_tokens":100,"cached_input_tokens":40,"output_tokens":7}}',
  ].join("\n");

async function rejection(p: Promise<unknown>): Promise<LLMError> {
  try {
    await p;
  } catch (err) {
    expect(err).toBeInstanceOf(LLMError);
    return err as LLMError;
  }
  throw new Error("expected the call to fail");
}

describe("Codex CLI provider", () => {
  it("runs `codex exec` text-only: prompt on stdin, tools off, system prompt from a file, empty temp cwd", async () => {
    const { runner, calls } = fakeCli(() => ok(fixture("codex-exec.jsonl")));
    const usage: LLMUsage[] = [];
    const codex = new CodexCLIProvider({ cliPath: "codex-not-on-path", model: "gpt-test", runner });
    const text = await codex.generateText({
      system: "SYSTEM RULES",
      prompt: "Write the hook.",
      step: "script",
      onUsage: (u) => usage.push(u),
    });

    expect(text).toBe("Yep — there’s a `README.md` in the repository root.");
    const [call] = calls;
    expect(call!.cmd).toBe("codex-not-on-path");
    const { args, opts } = call!;
    expect(args.slice(0, 2)).toEqual(["exec", "--json"]);
    expect(args).toContain("--ephemeral");
    expect(args).toContain("--skip-git-repo-check");
    expect(args[args.indexOf("--sandbox") + 1]).toBe("read-only");
    expect(args[args.indexOf("--model") + 1]).toBe("gpt-test");
    for (const c of [
      "approval_policy=never",
      "web_search=disabled",
      "features.shell_tool=false",
      "mcp_servers={}",
    ]) {
      expect(args[args.indexOf(c) - 1]).toBe("-c");
    }
    expect(args.at(-1)).toBe("-");
    expect(args.join(" ")).not.toContain("Write the hook.");
    expect(opts.input).toBe("Write the hook.");
    expect(call!.files.codexSystem).toBe("SYSTEM RULES");
    expect(args[args.indexOf("--cd") + 1]).toBe(opts.cwd);
    expect(call!.cwdExisted).toBe(true);
    expect(call!.cwdEntries).toEqual([]);
    expect(fs.existsSync(opts.cwd!)).toBe(false); // cleaned up after the call

    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({
      provider: "codex",
      model: "gpt-test",
      step: "script",
      inputTokens: 24763 - 24448,
      cacheReadTokens: 24448,
      outputTokens: 122,
      costUsd: 0,
      attempt: 1,
    });
  });

  it("does not pass Claude model names (the LLM_MODEL default) to Codex", () => {
    const base = { workDir: "/w", systemFile: "/s.md" };
    expect(codexArgs(base)).not.toContain("--model");
    expect(codexArgs({ ...base, model: "o-model", effort: "high" })).toContain("model_reasoning_effort=high");
  });

  it("uses per-call models unless they are Claude models", async () => {
    const { runner, calls } = fakeCli(() => ok(codexReply("ok")));
    const codex = new CodexCLIProvider({ model: "claude-sonnet-5-5", runner });
    await codex.generateText({ system: "s", prompt: "p" });
    await codex.generateText({ system: "s", prompt: "p", model: "claude-opus-5-5" });
    await codex.generateText({ system: "s", prompt: "p", model: "gpt-step" });
    expect(
      calls.map((c) => (c.args.includes("--model") ? c.args[c.args.indexOf("--model") + 1] : null)),
    ).toEqual([null, null, "gpt-step"]);
  });

  it("generateJSON sends the JSON Schema in the prompt and retries an invalid reply", async () => {
    const { runner, calls } = fakeCli((_c, n) =>
      ok(codexReply(n === 1 ? "Sure! Here it is." : '```json\n{"word":"ready"}\n```')),
    );
    const codex = new CodexCLIProvider({ runner });
    const value = await codex.generateJSON({
      system: "s",
      prompt: "Say ready.",
      schema: z.object({ word: z.string() }),
      step: "meta",
    });
    expect(value).toEqual({ word: "ready" });
    expect(calls).toHaveLength(2);
    expect(calls[0]!.opts.input).toContain("JSON Schema");
    expect(calls[1]!.opts.input).toContain("Your previous reply had problems");
  });

  it("parses the documented JSONL sample", () => {
    const turn = parseCodexEvents(fixture("codex-exec.jsonl"));
    expect(turn.failed).toBe(false);
    expect(turn.text).toContain("README.md");
    expect(turn.usage).toEqual({ input: 24763, cached: 24448, cacheWrite: 0, output: 122 });
  });

  it("maps a missing CLI to a clear not-installed error (real spawn)", async () => {
    const missing = path.join(
      os.tmpdir(),
      "strix-no-such-folder",
      process.platform === "win32" ? "codex.exe" : "codex",
    );
    const err = await rejection(
      new CodexCLIProvider({ cliPath: missing }).generateText({ system: "s", prompt: "p" }),
    );
    expect(err.kind).toBe("not-installed");
    expect(err.message).toContain("Codex CLI was not found");
    expect(err.hint).toContain("npm install -g @openai/codex");
    expect(err.hint).toContain("CODEX_CLI_PATH");
  });

  it("maps 'Not logged in' to `codex login`", async () => {
    const { runner } = fakeCli(() => ({
      code: 1,
      stdout: "",
      stderr: fixture("codex-not-logged-in.stderr.txt"),
    }));
    const err = await rejection(new CodexCLIProvider({ runner }).generateText({ system: "s", prompt: "p" }));
    expect(err.kind).toBe("not-logged-in");
    expect(err.message.split("\n")[0]).toBe("Codex CLI is not logged in: run `codex login`");
  });

  it("maps timeouts, usage limits and outdated flags", async () => {
    const timeout = fakeCli(() => new Error("codex timed out after 1500 ms"));
    const t = await rejection(
      new CodexCLIProvider({ runner: timeout.runner, timeoutMs: 1500 }).generateText({
        system: "s",
        prompt: "p",
      }),
    );
    expect(t.kind).toBe("timeout");
    expect(t.message).toContain("timed out after 2 s");

    const limit = fakeCli(() => ({ code: 1, stdout: fixture("codex-turn-failed.jsonl"), stderr: "" }));
    const l = await rejection(
      new CodexCLIProvider({ runner: limit.runner }).generateText({ system: "s", prompt: "p" }),
    );
    expect(l.kind).toBe("usage-limit");
    expect(limit.calls).toHaveLength(1); // not retried

    const old = fakeCli(() => ({
      code: 2,
      stdout: "",
      stderr: "error: unexpected argument '--ephemeral' found\n\nUsage: codex exec [OPTIONS] [PROMPT]",
    }));
    const o = await rejection(
      new CodexCLIProvider({ runner: old.runner }).generateText({ system: "s", prompt: "p" }),
    );
    expect(o.kind).toBe("outdated-cli");
    expect(o.hint).toContain("npm install -g @openai/codex@latest");
  });

  it("retries a dropped stream once", async () => {
    const dropped = [
      '{"type":"turn.started"}',
      '{"type":"error","message":"stream disconnected before completion"}',
      '{"type":"turn.failed","error":{"message":"stream disconnected before completion"}}',
    ].join("\n");
    const { runner, calls } = fakeCli((_c, n) =>
      n === 1 ? { code: 1, stdout: dropped, stderr: "" } : ok(codexReply("second time")),
    );
    const text = await new CodexCLIProvider({ runner, retryDelayMs: 1 }).generateText({
      system: "s",
      prompt: "p",
    });
    expect(text).toBe("second time");
    expect(calls).toHaveLength(2);
  });
});

describe("Gemini CLI provider", () => {
  const savedKey = process.env.ANTHROPIC_API_KEY;
  beforeAll(() => {
    process.env.ANTHROPIC_API_KEY = "sk-test-not-a-real-key";
  });
  afterAll(() => {
    if (savedKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = savedKey;
  });

  it("runs headless with JSON output: prompt on stdin, deny-all tool policy, system prompt file, no browser", async () => {
    const { runner, calls } = fakeCli(() => ok(fixture("gemini-output.json")));
    const usage: LLMUsage[] = [];
    const gemini = new GeminiCLIProvider({ cliPath: "gemini-not-on-path", runner });
    const text = await gemini.generateText({
      system: "SYSTEM RULES",
      prompt: "What is the capital of France?",
      step: "research",
      onUsage: (u) => usage.push(u),
    });

    expect(text).toBe("The capital of France is Paris.");
    const [call] = calls;
    const { args, opts } = call!;
    expect(call!.cmd).toBe("gemini-not-on-path");
    expect(args[args.indexOf("--output-format") + 1]).toBe("json");
    expect(args[args.indexOf("--extensions") + 1]).toBe("none");
    expect(args).toContain("--allowed-mcp-server-names");
    expect(args).not.toContain("-p");
    expect(args).not.toContain("--prompt");
    expect(args).not.toContain("--model");
    expect(args.join(" ")).not.toContain("France");
    expect(opts.input).toBe("What is the capital of France?");
    expect(call!.files.geminiPolicy).toBe(GEMINI_NO_TOOLS_POLICY);
    expect(GEMINI_NO_TOOLS_POLICY).toMatch(/toolName = "\*"\r?\ndecision = "deny"/);
    expect(call!.files.geminiSystem).toBe("SYSTEM RULES");
    expect(opts.env?.GEMINI_CLI_TRUST_WORKSPACE).toBe("true");
    expect(opts.env?.NO_BROWSER).toBe("true");
    expect(opts.env?.ANTHROPIC_API_KEY).toBeUndefined(); // Strix's own secrets stay out of the child
    expect(call!.cwdExisted).toBe(true);
    expect(call!.cwdEntries).toEqual([]);
    expect(path.dirname(opts.env!.GEMINI_SYSTEM_MD!)).not.toBe(opts.cwd); // control files sit outside the workspace

    // Two models in the documented sample: tokens are summed; prompt counts include the cached ones.
    expect(usage[0]).toMatchObject({
      provider: "gemini",
      model: "gemini-2.5-pro",
      inputTokens: 24939 - 21263 + 8965,
      cacheReadTokens: 21263,
      outputTokens: 20 + 154 + 10 + 30,
      costUsd: 0,
    });
  });

  it("parses the current envelope and stray lines before the JSON", () => {
    const current = parseGeminiOutput(`Loaded cached credentials.\n${fixture("gemini-output-current.json")}`);
    expect(current.response).toBe('{"word": "ready"}');
    expect(current.error).toBeNull();
    expect(current.usage).toEqual({ input: 812, cached: 1024, output: 54, model: "gemini-2.5-flash" });
  });

  it("generateJSON validates the reply against the schema", async () => {
    const { runner } = fakeCli(() => ok(fixture("gemini-output-current.json")));
    const gemini = new GeminiCLIProvider({ model: "flash", runner });
    expect(
      await gemini.generateJSON({ system: "s", prompt: "p", schema: z.object({ word: z.literal("ready") }) }),
    ).toEqual({ word: "ready" });
  });

  it("maps exit 41 / auth messages to a login error", async () => {
    for (const stderr of [fixture("gemini-auth-error.stderr.txt"), ""]) {
      const { runner } = fakeCli(() => ({ code: 41, stdout: "", stderr }));
      const err = await rejection(
        new GeminiCLIProvider({ runner }).generateText({ system: "s", prompt: "p" }),
      );
      expect(err.kind).toBe("not-logged-in");
      expect(err.message.split("\n")[0]).toBe("Gemini CLI is not logged in: run `gemini` and sign in");
    }
  });

  it("maps quota errors (JSON on stderr), unknown flags, timeouts and a missing CLI", async () => {
    const quota = fakeCli(() => ({ code: 1, stdout: "", stderr: fixture("gemini-quota-error.stderr.txt") }));
    const q = await rejection(
      new GeminiCLIProvider({ runner: quota.runner }).generateText({ system: "s", prompt: "p" }),
    );
    expect(q.kind).toBe("usage-limit");
    expect(q.message).toContain("exhausted your capacity");

    const old = fakeCli(() => ({
      code: 1,
      stdout: "",
      stderr: "Usage: gemini [options]\n\nUnknown arguments: admin-policy, adminPolicy",
    }));
    const o = await rejection(
      new GeminiCLIProvider({ runner: old.runner }).generateText({ system: "s", prompt: "p" }),
    );
    expect(o.kind).toBe("outdated-cli");
    expect(o.hint).toContain("npm install -g @google/gemini-cli@latest");

    const slow = fakeCli(() => new Error("gemini timed out after 20000 ms"));
    const t = await rejection(
      new GeminiCLIProvider({ runner: slow.runner, timeoutMs: 20_000 }).generateText({
        system: "s",
        prompt: "p",
      }),
    );
    expect(t.kind).toBe("timeout");

    const gone = fakeCli(() => new Error("Command not found: gemini"));
    const g = await rejection(
      new GeminiCLIProvider({ runner: gone.runner }).generateText({ system: "s", prompt: "p" }),
    );
    expect(g.kind).toBe("not-installed");
    expect(g.hint).toContain("npm install -g @google/gemini-cli");
  });
});

describe("detectHarnesses", () => {
  let tmp: string;
  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "strix-harness-test-"));
  });
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const config = (env: Record<string, string>): EngineConfig => ({
    env: EnvSchema.parse(env),
    root: tmp,
    runsDir: tmp,
    cacheDir: tmp,
    assetsDir: tmp,
    promptsDir: tmp,
    fixturesDir: tmp,
    audioServiceDir: tmp,
  });

  it("lists every harness, never throws, and never prints the API key", async () => {
    const missing = (name: string) => path.join(tmp, "missing", name);
    const cfg = config({
      CLAUDE_CLI_PATH: missing("claude"),
      CODEX_CLI_PATH: missing("codex"),
      GEMINI_CLI_PATH: missing("gemini"),
      ANTHROPIC_API_KEY: "sk-test-not-a-real-key",
    });
    const statuses = await detectHarnesses(cfg, { checkLogin: true });
    expect(statuses.map((s) => s.id)).toEqual(["claude-code", "codex", "gemini", "anthropic-api", "fixture"]);
    for (const s of statuses.slice(0, 3)) {
      expect(s).toMatchObject({ installed: false, version: null, loggedIn: null, available: true });
      expect(s.setupHint).toMatch(/_CLI_PATH is set to/);
    }
    expect(statuses[3]).toMatchObject({ installed: true, available: false, setupHint: null });
    expect(statuses[4]).toMatchObject({ installed: true, loggedIn: true, available: true });
    expect(JSON.stringify(statuses)).not.toContain("sk-test-not-a-real-key");
  });

  // Fake `codex` and `gemini` executables (Node scripts): a real spawn through cross-spawn, the real args/env/stdin.
  it.skipIf(process.platform === "win32")(
    "asks each CLI for its version and login (status command, or a tiny prompt)",
    async () => {
      const write = (name: string, body: string) => {
        const p = path.join(tmp, name);
        fs.writeFileSync(p, `#!/usr/bin/env node\n${body}\n`);
        fs.chmodSync(p, 0o755);
        return p;
      };
      const codex = write(
        "codex",
        `const a = process.argv.slice(2);
if (a[0] === "--version") { console.log("codex-cli 9.9.9"); process.exit(0); }
if (a[0] === "login" && a[1] === "status") {
  if (process.env.STRIX_FAKE_LOGGED_OUT) { console.error("Not logged in"); process.exit(1); }
  console.error("Logged in using ChatGPT"); process.exit(0);
}
process.exit(3);`,
      );
      const gemini = write(
        "gemini",
        `const fs = require("fs");
const a = process.argv.slice(2);
if (a[0] === "--version") { console.log("0.99.0"); process.exit(0); }
if (process.env.STRIX_FAKE_LOGGED_OUT) { console.error("Manual authorization is required"); process.exit(41); }
const prompt = fs.readFileSync(0, "utf8");
const system = fs.readFileSync(process.env.GEMINI_SYSTEM_MD, "utf8");
const policy = fs.readFileSync(a[a.indexOf("--admin-policy") + 1], "utf8");
if (prompt !== "Status?" || !system.includes("ready") || !policy.includes('decision = "deny"')) process.exit(5);
console.log(JSON.stringify({ response: "ready", stats: { models: { "gemini-test": { tokens: { prompt: 5, candidates: 1, total: 6, cached: 0, thoughts: 0 } } } } }, null, 2));`,
      );
      const cfg = config({
        CLAUDE_CLI_PATH: path.join(tmp, "missing", "claude"),
        CODEX_CLI_PATH: codex,
        GEMINI_CLI_PATH: gemini,
      });

      const unchecked = await detectHarnesses(cfg);
      expect(unchecked[1]).toMatchObject({
        id: "codex",
        installed: true,
        version: "codex-cli 9.9.9",
        loggedIn: null,
      });
      expect(unchecked[2]).toMatchObject({
        id: "gemini",
        installed: true,
        version: "0.99.0",
        loggedIn: null,
      });

      const checked = await detectHarnesses(cfg, { checkLogin: true });
      expect(checked[1]).toMatchObject({ loggedIn: true, setupHint: null });
      expect(checked[2]).toMatchObject({ loggedIn: true, setupHint: null });

      process.env.STRIX_FAKE_LOGGED_OUT = "1";
      try {
        const out = await detectHarnesses(cfg, { checkLogin: true });
        expect(out[1]).toMatchObject({ loggedIn: false });
        expect(out[1]!.setupHint).toContain("`codex login`");
        expect(out[2]).toMatchObject({ loggedIn: false });
        expect(out[2]!.setupHint).toContain("`gemini`");
      } finally {
        delete process.env.STRIX_FAKE_LOGGED_OUT;
      }
    },
    30_000,
  );
});
