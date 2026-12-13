/**
 * Where the engine server listens and the internal key it trusts (docs/decisions/phase-5.md §1). The key is
 * STRIX_INTERNAL_KEY, else .strix/internal.key (created by whichever of the web server and the engine
 * starts first). Never sent to the browser. Server code only.
 */
import { INTERNAL_KEY_FILE, readOrCreateSecret } from "@strix/db";
import { API_PORT } from "@strix/shared";
import { repoRoot } from "./db";

let key: string | null = null;

export function internalKey(): string {
  if (!key) {
    const root = repoRoot(); // loads the repo's .env first
    key = readOrCreateSecret(root, INTERNAL_KEY_FILE, process.env.STRIX_INTERNAL_KEY);
  }
  return key;
}

/** The engine's base URL: STRIX_ENGINE_URL, else 127.0.0.1 on STRIX_SERVER_PORT (8787). */
export function engineBase(): string {
  repoRoot();
  const url = process.env.STRIX_ENGINE_URL?.trim();
  return (url || `http://127.0.0.1:${process.env.STRIX_SERVER_PORT || API_PORT}`).replace(/\/$/, "");
}
