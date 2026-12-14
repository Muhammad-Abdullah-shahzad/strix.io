/**
 * Strix's own local secrets (docs/decisions/phase-5.md §1, §7): the internal key the web server sends the
 * engine, Better Auth's signing secret and the YouTube token key. Taken from the environment when set; otherwise generated once
 * into <repo>/.strix/ (git-ignored) and read from there by every process. Never printed or logged.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const INTERNAL_KEY_FILE = "internal.key";
export const AUTH_SECRET_FILE = "auth.secret";
/** Encrypts YouTube refresh tokens and upload sessions at rest (docs/decisions/phase-5.md §7). */
export const TOKEN_KEY_FILE = "token.key";

/**
 * The value of `envValue` when set, else the contents of `<root>/.strix/<file>`, created with 32 random
 * bytes (hex) the first time. Two processes starting at once agree: the file is created exclusively and
 * the loser reads the winner's value.
 */
export function readOrCreateSecret(root: string, file: string, envValue?: string | null): string {
  const fromEnv = envValue?.trim();
  if (fromEnv) return fromEnv;
  const dir = path.join(root, ".strix");
  const p = path.join(dir, file);
  const read = () => fs.readFileSync(p, "utf8").trim();
  if (fs.existsSync(p)) {
    const v = read();
    if (v) return v;
  }
  fs.mkdirSync(dir, { recursive: true });
  const value = crypto.randomBytes(32).toString("hex");
  try {
    fs.writeFileSync(p, `${value}\n`, { flag: "wx", mode: 0o600 });
    return value;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  // Another process created it between our check and write (or it was empty): use what is there.
  for (let i = 0; i < 20; i++) {
    const v = read();
    if (v) return v;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  }
  // Still empty (a crashed writer): replace it.
  fs.writeFileSync(p, `${value}\n`, { mode: 0o600 });
  return value;
}

/** Compare two secrets in constant time. */
export function secretsMatch(a: string | null | undefined, b: string): boolean {
  if (!a) return false;
  const x = crypto.createHash("sha256").update(a).digest();
  const y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}
