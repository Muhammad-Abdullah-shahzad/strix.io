import path from "node:path";
import { loadEnv, resolveFromRoot, type Env } from "@strix/shared/node";

export interface EngineConfig {
  env: Env;
  root: string;
  runsDir: string;
  cacheDir: string;
  assetsDir: string;
  promptsDir: string;
  fixturesDir: string;
  audioServiceDir: string;
}

let cfg: EngineConfig | null = null;

export function getConfig(): EngineConfig {
  if (cfg) return cfg;
  const { env, root } = loadEnv();
  const runsDir = resolveFromRoot(root, env.RUNS_DIR);
  cfg = {
    env,
    root,
    runsDir,
    cacheDir: path.join(runsDir, ".cache"),
    assetsDir: path.join(root, "assets"),
    promptsDir: path.join(root, "packages", "engine", "prompts"),
    fixturesDir: path.join(root, "examples", "fixtures"),
    audioServiceDir: path.join(root, "services", "audio"),
  };
  return cfg;
}

/** Override config values (tests). */
export function setConfigForTests(partial: Partial<EngineConfig>): void {
  cfg = { ...getConfig(), ...partial };
}
