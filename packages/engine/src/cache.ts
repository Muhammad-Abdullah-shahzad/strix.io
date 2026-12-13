import fs from "node:fs";
import path from "node:path";
import { ensureDir, readJson, writeJson } from "./util/fs";

/** Content-addressed cache under runs/.cache: JSON per step, plus files (WAVs, segments, bundles). */
export class Cache {
  constructor(readonly dir: string) {
    ensureDir(dir);
  }

  private jsonPath(step: string, hash: string): string {
    return path.join(this.dir, step, `${hash}.json`);
  }

  getJson<T>(step: string, hash: string): T | null {
    const p = this.jsonPath(step, hash);
    return fs.existsSync(p) ? readJson<T>(p) : null;
  }

  putJson(step: string, hash: string, value: unknown): void {
    writeJson(this.jsonPath(step, hash), value);
  }

  /** Where a cached file lives; the shard folder is created so callers can write to it directly. */
  filePath(hash: string, ext: string): string {
    const shard = path.join(this.dir, "files", hash.slice(0, 2));
    ensureDir(shard);
    return path.join(shard, `${hash}.${ext}`);
  }

  hasFile(hash: string, ext: string): boolean {
    const p = this.filePath(hash, ext);
    return fs.existsSync(p) && fs.statSync(p).size > 0;
  }
}
