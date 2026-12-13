import path from "node:path";
import { pathToFileURL } from "node:url";
import { linkOrCopy } from "../../util/fs";

/** Where finished outputs live. Local disk now; Cloudflare R2 in Phase 6. */
export interface StorageProvider {
  readonly name: string;
  /** Store a local file under `key` and return its URL. */
  put(localPath: string, key: string): Promise<string>;
}

export class LocalStorageProvider implements StorageProvider {
  readonly name = "local";
  constructor(private readonly root: string) {}
  async put(localPath: string, key: string): Promise<string> {
    const dest = path.join(this.root, key);
    if (path.resolve(dest) !== path.resolve(localPath)) linkOrCopy(localPath, dest);
    return pathToFileURL(dest).href;
  }
}
