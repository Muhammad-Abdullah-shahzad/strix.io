import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** JSON.stringify with sorted object keys, so equal values always hash the same. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = sortKeys(v);
    }
    return out;
  }
  return value;
}

export function sha256(data: string | Buffer): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

export function hashOf(...parts: unknown[]): string {
  return sha256(stableStringify(parts));
}

/** Hash the contents of every file under the given folders (skips node_modules). */
export function hashTree(dirs: string[], exts: string[] = [".ts", ".tsx", ".json", ".css"]): string {
  const h = crypto.createHash("sha256");
  const files: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.includes(path.extname(entry.name))) files.push(full);
    }
  };
  dirs.forEach(walk);
  files.sort();
  for (const f of files) {
    h.update(f.split(path.sep).slice(-4).join("/"));
    h.update(fs.readFileSync(f));
  }
  return h.digest("hex");
}

/** Deterministic 31-bit integer from a string. */
export function seedFrom(text: string): number {
  return parseInt(sha256(text).slice(0, 8), 16) & 0x7fffffff;
}
