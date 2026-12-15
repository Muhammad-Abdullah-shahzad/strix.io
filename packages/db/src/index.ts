import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

export * from "./schema";
export * from "./usage";
export * from "./accounts";
export * from "./secrets";
export { schema };
export { and, asc, desc, eq, gte, inArray, isNull, lt, lte, ne, notInArray, or, sql } from "drizzle-orm";

export type DB = LibSQLDatabase<typeof schema> & { $client: Client };

/** packages/db/drizzle. Bundlers (the web app) pass `migrationsDir` instead: import.meta.url may not point here. */
const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "drizzle");

/**
 * The user every video made before accounts belongs to, and the CLI (`pnpm gen`) still writes as. The first
 * real account adopts its library (accounts.ts).
 */
export const LOCAL_USER = { id: "local-dev", email: "dev@localhost" } as const;
export const LOCAL_PROJECT_ID = "local-default";

/**
 * Open the database and apply pending migrations.
 * `url` is a libsql URL; `file:./dev.db` style paths resolve against `baseDir`.
 */
export async function openDb(
  url: string,
  baseDir: string = process.cwd(),
  migrationsDir: string = MIGRATIONS_DIR,
): Promise<DB> {
  const resolved = resolveFileUrl(url, baseDir);
  const client = createClient({ url: resolved });
  const db = drizzle(client, { schema }) as DB;
  await client.execute("PRAGMA foreign_keys = ON");
  await client.execute("PRAGMA journal_mode = WAL").catch(() => undefined);
  // The engine server and a running job each hold a connection: wait for a lock instead of failing.
  await client.execute("PRAGMA busy_timeout = 5000").catch(() => undefined);
  await migrate(db, { migrationsFolder: migrationsDir });
  await ensureLocalUser(db);
  return db;
}

function resolveFileUrl(url: string, baseDir: string): string {
  if (!url.startsWith("file:")) return url;
  const p = url.slice("file:".length);
  if (p === ":memory:") return url;
  const abs = path.isAbsolute(p) ? p : path.join(baseDir, p);
  return "file:" + abs.split(path.sep).join("/");
}

async function ensureLocalUser(db: DB): Promise<void> {
  await db
    .insert(schema.users)
    .values({ ...LOCAL_USER, plan: "dev" })
    .onConflictDoNothing();
  await db
    .insert(schema.projects)
    .values({ id: LOCAL_PROJECT_ID, userId: LOCAL_USER.id, title: "Local videos" })
    .onConflictDoNothing();
}
