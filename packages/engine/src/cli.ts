#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import pc from "picocolors";
import { ActiveTestJobsError, openDb, purgeTestAccounts, TEST_EMAIL_DOMAIN } from "@strix/db";
import {
  HostCharacterSchema,
  IMPLEMENTED_STYLES,
  InputValidationError,
  STYLE_INFO,
  StyleSchema,
  type HarnessStatus,
} from "@strix/shared";
import { getConfig } from "./config";
import { generate, listRuns } from "./orchestrator";
import { AudioServiceClient } from "./providers/audio-service";
import { detectHarnesses, harnessFromEnv, LLMError } from "./providers/llm";
import { modelForCli } from "./providers/llm/cli-common";
import { attachConsolePrinter, fmtMs, ProgressBus } from "./util/log";
import { run } from "./util/proc";
import { isSafeId } from "./server/http";

/** One line per style: id, label, and whether it renders yet. */
function styleLines(indent: string): string {
  return StyleSchema.options
    .map(
      (id) =>
        `${indent}${id.padEnd(18)} ${STYLE_INFO[id].label}${IMPLEMENTED_STYLES.includes(id) ? "" : pc.dim("  (coming soon)")}`,
    )
    .join("\n");
}

const HELP = `
${pc.bold("Strix engine")}

  pnpm gen --input <file.json> [--host owl|none] [--fresh] [--watermark] [--verbose]
      Generate a video. Re-running the same input reuses every cached step.
      --host        add the animated owl host (or "none" to drop it); overrides the input.
                    In story styles (cartoon-story) the owl joins the cast as the narrator.
      --fresh       new creative variant (skip cached research/script/scenes/storyboard/meta)
      --watermark   burn in the free-tier watermark

  pnpm gen --job <id> [--regen-scene <n>[,<n>...]] [--host owl|none]
      Resume a job, or redo scene <n> (1-based) and re-render only that scene:
      a new visual (kinetic-explainer) or a new staging (story styles).

  pnpm strix doctor [--llm]    check tools, services and the AI harness (--llm: every harness and its login)
  pnpm strix jobs              list recent jobs
  pnpm strix accounts:purge-test [--force]
      Delete every ${TEST_EMAIL_DOMAIN} account with its sessions, videos (and their runs/ folders),
      channels, subscriptions, events, YouTube connections and posts. Real accounts are never touched.
      --force       also when a test video is still being made (stop pnpm dev first)

  Styles (set "style" in the input):
${styleLines("    ")}
`;

async function main(): Promise<number> {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return 0;
  }
  if (command === "gen") return gen(rest);
  if (command === "doctor") return doctor(rest);
  if (command === "accounts:purge-test") return purgeTest(rest);
  if (command === "jobs") {
    const runs = await listRuns();
    if (!runs.length) console.log("No jobs yet.");
    for (const r of runs)
      console.log(`${r.id}  ${r.status.padEnd(12)} ${r.durationSec ? `${r.durationSec.toFixed(1)} s` : ""}`);
    return 0;
  }
  console.error(`Unknown command "${command}".${HELP}`);
  return 1;
}

/** pnpm strix accounts:purge-test: remove the accounts made while testing (docs/decisions/phase-5.md §1). */
async function purgeTest(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: { force: { type: "boolean", default: false } },
    allowPositionals: false,
  });
  const cfg = getConfig();
  const db = await openDb(cfg.env.DATABASE_URL, cfg.root);
  try {
    const res = await purgeTestAccounts(db, { force: values.force });
    if (res.handedBack)
      console.log("A test account owned the library; it went back to the local library first.");
    if (!res.emails.length) {
      console.log(`No ${TEST_EMAIL_DOMAIN} accounts.`);
      return 0;
    }
    let folders = 0;
    for (const id of res.videoIds) {
      if (!isSafeId(id)) continue;
      const dir = path.join(cfg.runsDir, id);
      if (!fs.existsSync(dir)) continue;
      fs.rmSync(dir, { recursive: true, force: true });
      folders++;
    }
    console.log(`Removed ${res.emails.length} test account(s): ${res.emails.join(", ")}`);
    console.log(
      pc.dim(
        `  ${res.videoIds.length} video(s) (${folders} runs/ folder(s)), ${res.channels} channel(s), ${res.subscriptions} subscription(s), ${res.events} event(s), ${res.sessions} session(s), ${res.youtubeConnections} YouTube connection(s), ${res.publishes} post(s), ${res.calendarEntries} calendar day(s)`,
      ),
    );
    return 0;
  } catch (err) {
    if (err instanceof ActiveTestJobsError) {
      console.error(
        pc.red(`${err.message}.`) +
          "\nWait for them to finish or cancel them, or run again with --force after stopping pnpm dev.",
      );
      return 1;
    }
    throw err;
  } finally {
    db.$client.close();
  }
}

async function gen(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      input: { type: "string", short: "i" },
      job: { type: "string", short: "j" },
      "regen-scene": { type: "string" },
      fresh: { type: "boolean", default: false },
      watermark: { type: "boolean", default: false },
      host: { type: "string" },
      verbose: { type: "boolean", short: "v", default: false },
    },
    allowPositionals: false,
  });
  if (!values.input && !values.job) {
    console.error(pc.red("Give --input <file.json> or --job <id>.") + HELP);
    return 1;
  }
  if (values["regen-scene"] && !values.job) {
    console.error(pc.red("--regen-scene needs --job <id> (the run folder name under runs/)."));
    return 1;
  }
  const host = values.host === undefined ? undefined : HostCharacterSchema.safeParse(values.host);
  if (host && !host.success) {
    console.error(
      pc.red(`--host: "${values.host}" is not a host character (${HostCharacterSchema.options.join(", ")}).`),
    );
    return 1;
  }
  let input: unknown;
  if (values.input) {
    const file = path.resolve(values.input);
    if (!fs.existsSync(file)) {
      console.error(pc.red(`Input file not found: ${file}`));
      return 1;
    }
    try {
      input = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (e) {
      console.error(pc.red(`${file} is not valid JSON: ${(e as Error).message}`));
      return 1;
    }
  }
  const regenScenes = values["regen-scene"]
    ? values["regen-scene"].split(",").map((s) => {
        const n = Number(s.trim());
        if (!Number.isInteger(n) || n < 1)
          throw new InputValidationError([`--regen-scene: "${s}" is not a scene number (1, 2, 3…)`]);
        return n - 1;
      })
    : undefined;

  const bus = new ProgressBus();
  attachConsolePrinter(bus, values.verbose);
  const result = await generate({
    input,
    runId: values.job,
    regenScenes,
    fresh: values.fresh,
    watermark: values.watermark,
    host: host?.data,
    bus,
  });
  printSummary(result);
  return 0;
}

function printSummary(result: Awaited<ReturnType<typeof generate>>): void {
  const cfg = getConfig();
  const rel = (p: string) => path.relative(process.cwd(), p) || ".";
  console.log(pc.bold("\nOutputs"));
  for (const f of [
    "final.mp4",
    "captions.srt",
    "thumbnail.png",
    "meta.json",
    "script.json",
    "scenes.json",
    "storyboard.json",
    "qa-report.json",
    "steps-log.json",
  ]) {
    const p = path.join(result.dir, f);
    if (fs.existsSync(p)) console.log(`  ${rel(p)}`);
  }

  console.log(pc.bold("\nQA") + (result.qa.passed ? pc.green("  passed") : pc.yellow("  needs review")));
  for (const c of result.qa.checks) {
    console.log(
      `  ${c.passed ? pc.green("✓") : pc.red("✗")} ${c.id.padEnd(16)} ${String(c.value).padEnd(10)} ${pc.dim(c.details)}`,
    );
  }

  console.log(pc.bold("\nSteps") + pc.dim("  (time · tokens in/out · cost as reported by the provider)"));
  let tin = 0;
  let tout = 0;
  let cost = 0;
  for (const s of result.steps) {
    tin += s.tokensIn;
    tout += s.tokensOut;
    cost += s.costUsd;
    const tokens = s.llmCalls ? `${s.tokensIn.toLocaleString()} / ${s.tokensOut.toLocaleString()}` : "";
    const note = s.note && s.status !== "cached" ? pc.dim(`  ${s.note}`) : "";
    console.log(
      `  ${s.step.padEnd(10)} ${s.status.padEnd(9)} ${fmtMs(s.durationMs).padStart(8)}  ${tokens.padEnd(16)} ${s.costUsd ? `$${s.costUsd.toFixed(4)}` : ""}${note}`,
    );
  }
  const totals = `${tin.toLocaleString()} / ${tout.toLocaleString()}`;
  console.log(
    `  ${"total".padEnd(20)} ${fmtMs(result.totalMs).padStart(8)}  ${totals.padEnd(16)} ${cost ? `$${cost.toFixed(4)}` : ""}`,
  );
  console.log(
    pc.dim(`\nJob id: ${result.runId}   (redo scene 3: pnpm gen --job ${result.runId} --regen-scene 3)`),
  );
  if (cfg.env.LLM_PROVIDER === "fixture") {
    console.log(
      pc.yellow(
        "Note: LLM_PROVIDER=fixture: research, script, scenes and storyboard came from examples/fixtures, not a live model.",
      ),
    );
  }
}

async function doctor(argv: string[]): Promise<number> {
  const { values } = parseArgs({ args: argv, options: { llm: { type: "boolean", default: false } } });
  const cfg = getConfig();
  let ok = true;
  const line = (good: boolean, name: string, detail: string) => {
    if (!good) ok = false;
    console.log(`  ${good ? pc.green("✓") : pc.red("✗")} ${name.padEnd(16)} ${detail}`);
  };
  const version = async (cmd: string, args: string[]) => {
    try {
      const r = await run(cmd, args, { timeoutMs: 20_000 });
      return (r.stdout || r.stderr).split("\n")[0]!.trim();
    } catch {
      return null;
    }
  };
  console.log(pc.bold("\nStrix doctor\n"));
  const major = Number(process.versions.node.split(".")[0]);
  line(major >= 22, "Node", `v${process.versions.node}${major >= 22 ? "" : " (need 22+)"}`);
  const ff = await version("ffmpeg", ["-version"]);
  line(Boolean(ff), "FFmpeg", ff ?? "not found on PATH");
  const fp = await version("ffprobe", ["-version"]);
  line(Boolean(fp), "ffprobe", fp ?? "not found on PATH");
  const uv = await version("uv", ["--version"]);
  line(Boolean(uv), "uv", uv ?? "not found (https://docs.astral.sh/uv/)");
  const audio = new AudioServiceClient(cfg.env.AUDIO_SERVICE_URL, cfg.audioServiceDir);
  const h = await audio.health();
  line(
    true,
    "Audio service",
    h ? `running at ${cfg.env.AUDIO_SERVICE_URL}` : "not running (the engine starts it automatically)",
  );
  const models = process.env.STRIX_MODELS_DIR || path.join(cfg.audioServiceDir, ".models");
  const hasKokoro = fs.existsSync(path.join(models, "kokoro", "kokoro-v1.0.onnx"));
  line(hasKokoro, "Kokoro model", hasKokoro ? "downloaded" : "missing: run `pnpm setup`");
  const hasMusic = fs.existsSync(path.join(cfg.assetsDir, "music", "manifest.json"));
  line(hasMusic, "Music/SFX", hasMusic ? "generated" : "missing: run `pnpm setup`");
  line(true, "Styles", IMPLEMENTED_STYLES.map((id) => `${id} (${STYLE_INFO[id].label})`).join(", "));
  const harness = harnessFromEnv(cfg);
  const cliHarnessActive = harness === "codex" || harness === "gemini";
  const model = cliHarnessActive
    ? (modelForCli(cfg.env.LLM_MODEL) ?? "the CLI's own default")
    : cfg.env.LLM_MODEL;
  line(true, "LLM provider", `${harness} (model ${model})`);
  const statuses = await detectHarnesses(cfg, { checkLogin: values.llm });
  for (const s of values.llm ? statuses : statuses.filter((h) => h.id === harness)) {
    const active = s.id === harness;
    const { mark, detail, bad } = harnessLine(s, values.llm, active);
    if (active && bad) ok = false;
    console.log(
      `  ${mark} ${s.label.padEnd(16)} ${detail}${active && values.llm ? pc.dim("  (selected)") : ""}`,
    );
    if (s.setupHint && (bad || (values.llm && s.available && !(s.installed && s.loggedIn))))
      console.log(pc.dim(`      ${s.setupHint}`));
  }
  if (!values.llm)
    console.log(pc.dim("    (run `pnpm strix doctor --llm` to check every AI harness and its login)"));
  console.log(ok ? pc.green("\nAll good.\n") : pc.yellow("\nFix the items marked ✗ (see README).\n"));
  return ok ? 0 : 1;
}

/** One doctor row for an AI harness. Only the selected harness can fail the check. */
function harnessLine(
  s: HarnessStatus,
  checkedLogin: boolean,
  active: boolean,
): { mark: string; detail: string; bad: boolean } {
  const skip = pc.dim("–");
  if (s.id === "fixture")
    return { mark: pc.green("✓"), detail: "ready (canned scripts in examples/fixtures)", bad: false };
  if (s.id === "anthropic-api") {
    const detail = `${s.installed ? "ANTHROPIC_API_KEY set" : "no ANTHROPIC_API_KEY"} · ${s.available ? "available" : "planned (Phase 6)"}`;
    return active
      ? { mark: s.installed ? pc.green("✓") : pc.red("✗"), detail, bad: !s.installed }
      : { mark: skip, detail, bad: false };
  }
  if (!s.installed) return { mark: active ? pc.red("✗") : skip, detail: "not installed", bad: true };
  const version = s.version ?? "installed (version unknown)";
  if (s.loggedIn === true) return { mark: pc.green("✓"), detail: `${version} · logged in`, bad: false };
  if (s.loggedIn === false)
    return { mark: active ? pc.red("✗") : pc.yellow("!"), detail: `${version} · not logged in`, bad: true };
  if (checkedLogin)
    return {
      mark: active ? pc.red("✗") : pc.yellow("?"),
      detail: `${version} · login not confirmed`,
      bad: true,
    };
  return { mark: pc.green("✓"), detail: `${version} · login not checked`, bad: false };
}

main()
  .then((code) => process.exit(code))
  .catch((err: unknown) => {
    if (err instanceof InputValidationError || err instanceof LLMError) {
      console.error(pc.red(`\n${err.message}`));
    } else {
      console.error(pc.red(`\n${(err as Error).stack ?? String(err)}`));
    }
    process.exit(1);
  });
