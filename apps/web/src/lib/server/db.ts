/**
 * The web server's connection to Strix's database (the same SQLite file the engine uses, DATABASE_URL in
 * .env). Server code only. Opened once per process, kept across hot reloads.
 */
import path from "node:path";
import { openDb, type DB } from "@strix/db";
import { loadEnv } from "@strix/shared/node";

const g = globalThis as typeof globalThis & { __strixDb?: Promise<DB> };

/** The repo root (where .env, dev.db and .strix/ live). */
export function repoRoot(): string {
  return loadEnv().root;
}

export function getDb(): Promise<DB> {
  g.__strixDb ??= (async () => {
    const { env, root } = loadEnv();
    // Bundled server code can't find packages/db/drizzle from its own URL: name it from the repo root.
    return openDb(env.DATABASE_URL, root, path.join(root, "packages", "db", "drizzle"));
  })().catch((e: unknown) => {
    g.__strixDb = undefined;
    throw e;
  });
  return g.__strixDb;
}
