// Node-only helpers (env, paths). Never import this from packages/video: Remotion bundles for the browser.
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { APP_NAME } from "../constants";

/**
 * Walk up from `start` to the folder that holds pnpm-workspace.yaml. The ignore comment keeps Next's
 * file tracing from copying the whole repository into the web server's build output.
 */
export function findRepoRoot(start: string = process.cwd()): string {
  let dir = path.resolve(/*turbopackIgnore: true*/ start);
  for (;;) {
    if (fs.existsSync(path.join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) throw new Error(`Could not find the repo root (pnpm-workspace.yaml) above ${start}`);
    dir = parent;
  }
}

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = () => z.preprocess(emptyToUndefined, z.string().optional());

export const EnvSchema = z.object({
  APP_NAME: z.preprocess(emptyToUndefined, z.string().default(APP_NAME)),
  LLM_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(["claude-code", "codex", "gemini", "anthropic", "fixture"]).default("claude-code"),
  ),
  LLM_MODEL: z.preprocess(emptyToUndefined, z.string().default("claude-sonnet-5-5")),
  LLM_MODEL_RESEARCH: opt(),
  LLM_MODEL_SCRIPT: opt(),
  CLAUDE_CLI_PATH: opt(),
  CODEX_CLI_PATH: opt(),
  GEMINI_CLI_PATH: opt(),
  LLM_FIXTURE_SET: z.preprocess(emptyToUndefined, z.string().default("short-history")),
  ANTHROPIC_API_KEY: opt(),
  TTS_PROVIDER: z.preprocess(emptyToUndefined, z.enum(["kokoro", "elevenlabs"]).default("kokoro")),
  ELEVENLABS_API_KEY: opt(),
  PEXELS_API_KEY: opt(),
  IMAGE_PROVIDER: z.preprocess(emptyToUndefined, z.enum(["none", "replicate", "fal"]).default("none")),
  REPLICATE_API_TOKEN: opt(),
  STORAGE_PROVIDER: z.preprocess(emptyToUndefined, z.enum(["local", "r2"]).default("local")),
  DATABASE_URL: z.preprocess(emptyToUndefined, z.string().default("file:./dev.db")),
  AUDIO_SERVICE_URL: z.preprocess(emptyToUndefined, z.string().default("http://127.0.0.1:8765")),
  RUNS_DIR: z.preprocess(emptyToUndefined, z.string().default("./runs")),
  RENDER_CONCURRENCY: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional()),
  /* YouTube posting (docs/decisions/phase-5.md §7). Both YOUTUBE_CLIENT_* set: real Google. Else "fake": a local stand-in. */
  STRIX_YOUTUBE: opt(),
  YOUTUBE_CLIENT_ID: opt(),
  YOUTUBE_CLIENT_SECRET: opt(),
  /** Encrypts YouTube refresh tokens and upload sessions at rest; empty = made once into .strix/token.key. */
  STRIX_TOKEN_KEY: opt(),
  /** Where people open Strix; Google's redirect URI is `${STRIX_PUBLIC_URL}/api/engine/api/youtube/callback`. */
  STRIX_PUBLIC_URL: z.preprocess(emptyToUndefined, z.url().default("http://localhost:3200")),
});
export type Env = z.infer<typeof EnvSchema>;

let cached: { env: Env; root: string } | null = null;

/**
 * Load `.env` from the repo root (if present) into process.env, then validate.
 * Real environment variables win over the file. Relative paths resolve from the repo root.
 */
export function loadEnv(): { env: Env; root: string } {
  if (cached) return cached;
  const root = findRepoRoot();
  const file = path.join(root, ".env");
  if (fs.existsSync(file)) {
    const before = { ...process.env };
    process.loadEnvFile(file);
    for (const [k, v] of Object.entries(before)) process.env[k] = v;
  }
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${lines}`);
  }
  cached = { env: parsed.data, root };
  return cached;
}

/** Reset the cached env (tests). */
export function resetEnvCache(): void {
  cached = null;
}

export function resolveFromRoot(root: string, p: string): string {
  return path.isAbsolute(p) ? p : path.join(root, p);
}
