/**
 * Reads one product page (plus at most 3 same-site feature or pricing pages) and its pictures, through
 * the guarded fetcher and robots.txt. Results live in <cache>/product-pages/<key>/ for an hour, keyed by
 * a hash of the normalised URL, so a preview followed by "Make" reads the site once:
 *   page.json     what was read (PageRead)
 *   p1.jpg …      the pictures (jpeg, png or webp; checked by their bytes; at least 400 px on the short side)
 *   readers.json  the users who read it (they may fetch its pictures)
 */
import fs from "node:fs";
import path from "node:path";
import { ensureDir, readJson, writeJson } from "../util/fs";
import { hashOf, sha256 } from "../util/hash";
import { extractPage, looksEmpty, type ImageCandidate, type PageFacts } from "./extract";
import { IMAGE_EXT, sniffImage, type ImageKind } from "./images";
import { decodeText, ProductReadFailure, safeFetch, type Resolver } from "./net";
import { RobotsCache } from "./robots";

export const PAGE_MAX_BYTES = 3 * 1024 * 1024;
export const IMAGE_MAX_BYTES = 6 * 1024 * 1024;
export const MIN_IMAGE_SIDE = 400;
export const MAX_IMAGES = 8;
export const MAX_EXTRA_PAGES = 3;
export const PAGE_TTL_MS = 60 * 60_000;
/** Page folders older than this are removed when the next page is read. */
const PRUNE_AFTER_MS = 24 * 60 * 60_000;
const EXTRA_TEXT_CHARS = 5_000;
const MAX_IMAGE_TRIES = 20;

export interface PageImage {
  id: string;
  /** File name inside the page folder (and the run's product/ folder). */
  file: string;
  type: ImageKind;
  width: number;
  height: number;
  alt: string | null;
  sourceUrl: string;
  sha256: string;
}

export interface PageRead {
  key: string;
  url: string;
  finalUrl: string;
  readAt: string;
  /** Hash of everything a brief is written from (the text, metadata and pictures). */
  contentHash: string;
  facts: Omit<PageFacts, "images" | "links" | "text" | "url">;
  /** The main page's text, then each extra page's under "--- <url> ---". */
  text: string;
  extraPages: string[];
  images: PageImage[];
}

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_[a-z]+|ref|ref_src|_hs[a-z]+|igshid|yclid)$/i;

/** One spelling per page: lower-case host, no default port, no fragment or tracking parameters, sorted query. */
export function normalizeProductUrl(raw: string): string {
  const u = new URL(raw.trim());
  u.hash = "";
  u.hostname = u.hostname.toLowerCase();
  if ((u.protocol === "https:" && u.port === "443") || (u.protocol === "http:" && u.port === "80"))
    u.port = "";
  const params = [...u.searchParams.entries()]
    .filter(([k]) => !TRACKING.test(k))
    .sort(([a], [b]) => a.localeCompare(b));
  u.search = new URLSearchParams(params).toString();
  if (!u.pathname) u.pathname = "/";
  return u.toString();
}

export const productKey = (url: string): string =>
  hashOf("product-page", normalizeProductUrl(url)).slice(0, 24);

export const isProductKey = (s: string): boolean => /^[0-9a-f]{24}$/.test(s);
export const isProductFile = (s: string): boolean => /^p[1-8]\.(jpg|png|webp)$/.test(s);

export interface ReaderOptions {
  /** <cache>/product-pages */
  dir: string;
  resolve?: Resolver;
  /** Ignore robots.txt (never in normal runs; tests only). */
  ignoreRobots?: boolean;
}

export class ProductReader {
  readonly robots: RobotsCache;
  private readonly inFlight = new Map<string, Promise<PageRead>>();

  constructor(private readonly opts: ReaderOptions) {
    this.robots = new RobotsCache(opts.resolve);
    ensureDir(opts.dir);
  }

  pageDir(key: string): string {
    return path.join(this.opts.dir, key);
  }

  /** The page as read in the last hour, else read again now. Throws ProductReadFailure. */
  async read(url: string, opts: { signal?: AbortSignal; maxAgeMs?: number } = {}): Promise<PageRead> {
    let normalized: string;
    try {
      normalized = normalizeProductUrl(url);
    } catch {
      throw new ProductReadFailure("blocked", "That isn't a web address");
    }
    const key = productKey(normalized);
    const cached = this.cached(key, opts.maxAgeMs ?? PAGE_TTL_MS);
    if (cached) return cached;
    let p = this.inFlight.get(key);
    if (!p) {
      p = this.readFresh(url, normalized, key, opts.signal).finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, p);
    }
    return p;
  }

  /** A page folder's read if it's younger than maxAgeMs and its pictures are all there. */
  cached(key: string, maxAgeMs = PAGE_TTL_MS): PageRead | null {
    const file = path.join(this.pageDir(key), "page.json");
    if (!fs.existsSync(file)) return null;
    try {
      const page = readJson<PageRead>(file);
      if (Date.now() - Date.parse(page.readAt) > maxAgeMs) return null;
      if (!page.images.every((i) => fs.existsSync(path.join(this.pageDir(key), i.file)))) return null;
      return page;
    } catch {
      return null;
    }
  }

  /** Remember that `userId` read this page (they may then load its pictures). */
  addReader(key: string, userId: string): void {
    const file = path.join(this.pageDir(key), "readers.json");
    const list = fs.existsSync(file) ? readJson<string[]>(file) : [];
    if (!list.includes(userId)) writeJson(file, [...list, userId].slice(-200));
  }

  canRead(key: string, userId: string): boolean {
    const file = path.join(this.pageDir(key), "readers.json");
    try {
      return fs.existsSync(file) && readJson<string[]>(file).includes(userId);
    } catch {
      return false;
    }
  }

  private allow = (u: URL) => (this.opts.ignoreRobots ? Promise.resolve(true) : this.robots.allows(u));

  private async readFresh(
    url: string,
    normalized: string,
    key: string,
    signal?: AbortSignal,
  ): Promise<PageRead> {
    this.prune();
    const main = await this.fetchHtml(normalized, signal);
    const facts = extractPage(main.html, main.url);
    if (looksEmpty(facts)) {
      throw new ProductReadFailure(
        "no-product",
        "The page has almost no text, description or product data (it may only work with JavaScript)",
      );
    }

    // Up to 3 more pages on the same site that look like features or pricing; failures are skipped.
    const extra: Array<{ url: string; facts: PageFacts }> = [];
    for (const link of facts.links) {
      if (extra.length >= MAX_EXTRA_PAGES) break;
      try {
        const page = await this.fetchHtml(link, signal);
        if (
          new URL(page.url).hostname.replace(/^www\./, "") !==
          new URL(main.url).hostname.replace(/^www\./, "")
        )
          continue;
        extra.push({ url: page.url, facts: extractPage(page.html, page.url) });
      } catch (e) {
        if (signal?.aborted) throw e;
      }
    }

    const dir = ensureDir(this.pageDir(key));
    const candidates: ImageCandidate[] = [...facts.images];
    for (const e of extra) {
      for (const img of e.facts.images.filter((i) => i.source !== "content")) {
        if (!candidates.some((c) => c.url === img.url)) candidates.push(img);
      }
    }
    const images = await this.fetchImages(candidates, dir, signal);

    const text = [
      facts.text,
      ...extra.map(
        (e) =>
          `--- ${e.url} ---\n${e.facts.title ? `# ${e.facts.title}\n` : ""}${e.facts.text.slice(0, EXTRA_TEXT_CHARS)}`,
      ),
    ].join("\n\n");
    const { images: _i, links: _l, text: _t, url: _u, ...rest } = facts;
    const read: Omit<PageRead, "contentHash"> = {
      key,
      url,
      finalUrl: main.url,
      readAt: new Date().toISOString(),
      facts: rest,
      text,
      extraPages: extra.map((e) => e.url),
      images,
    };
    const page: PageRead = {
      ...read,
      contentHash: hashOf(
        "product-content",
        1,
        read.finalUrl,
        read.facts,
        read.text,
        images.map((i) => [i.id, i.sha256, i.alt]),
      ),
    };
    writeJson(path.join(dir, "page.json"), page);
    return page;
  }

  private async fetchHtml(url: string, signal?: AbortSignal): Promise<{ url: string; html: string }> {
    const res = await safeFetch(url, {
      accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.2",
      maxBytes: PAGE_MAX_BYTES,
      allow: this.allow,
      resolve: this.opts.resolve,
      signal,
    });
    if (res.status === 404 || res.status === 410)
      throw new ProductReadFailure("not-found", "The page doesn't exist (404)");
    if (res.status === 401 || res.status === 403)
      throw new ProductReadFailure("blocked", `The site refused to show the page to Strix (${res.status})`);
    if (res.status < 200 || res.status >= 300)
      throw new ProductReadFailure("unreachable", `The site answered ${res.status}`);
    const type = res.contentType.split(";")[0]!.trim();
    const sniffHtml = /^\s*(<!doctype html|<html|<head|<!--)/i.test(
      res.body.subarray(0, 512).toString("latin1"),
    );
    if (
      type
        ? !/(text\/html|application\/xhtml\+xml)/.test(type) && !(type === "text/plain" && sniffHtml)
        : !sniffHtml
    ) {
      throw new ProductReadFailure("not-html", `That link is a ${type || "file"}, not a web page`);
    }
    return { url: res.url, html: decodeText(res.body, res.contentType) };
  }

  /** Fetch candidates in order (3 at a time) until 8 usable pictures; keeps the candidates' order. */
  private async fetchImages(
    candidates: ImageCandidate[],
    dir: string,
    signal?: AbortSignal,
  ): Promise<PageImage[]> {
    const tries = candidates.slice(0, MAX_IMAGE_TRIES);
    const results: Array<{
      c: ImageCandidate;
      buf: Buffer;
      type: ImageKind;
      width: number;
      height: number;
    } | null> = new Array(tries.length).fill(null);
    let next = 0;
    let good = 0;
    const worker = async () => {
      while (next < tries.length && good < MAX_IMAGES && !signal?.aborted) {
        const i = next++;
        const c = tries[i]!;
        try {
          const res = await safeFetch(c.url, {
            accept: "image/webp,image/png,image/jpeg;q=0.9,*/*;q=0.1",
            maxBytes: IMAGE_MAX_BYTES,
            allow: this.allow,
            resolve: this.opts.resolve,
            signal,
          });
          if (res.status < 200 || res.status >= 300) continue;
          if (/^(text\/|application\/(json|xml|xhtml))/.test(res.contentType)) continue;
          const info = sniffImage(res.body);
          if (!info || Math.min(info.width, info.height) < MIN_IMAGE_SIDE) continue;
          results[i] = { c, buf: res.body, ...info };
          good++;
        } catch {
          // A picture that can't be fetched is skipped.
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    for (const f of fs.readdirSync(dir))
      if (/^p[1-8]\./.test(f)) fs.rmSync(path.join(dir, f), { force: true });
    const out: PageImage[] = [];
    const seen = new Set<string>();
    for (const r of results) {
      if (!r || out.length >= MAX_IMAGES) continue;
      const hash = sha256(r.buf);
      if (seen.has(hash)) continue;
      seen.add(hash);
      const id = `p${out.length + 1}`;
      const file = `${id}.${IMAGE_EXT[r.type]}`;
      fs.writeFileSync(path.join(dir, file), r.buf);
      out.push({
        id,
        file,
        type: r.type,
        width: r.width,
        height: r.height,
        alt: r.c.alt,
        sourceUrl: r.c.url,
        sha256: hash,
      });
    }
    return out;
  }

  private prune(): void {
    try {
      for (const name of fs.readdirSync(this.opts.dir)) {
        if (!isProductKey(name)) continue;
        const page = path.join(this.opts.dir, name, "page.json");
        const at = fs.existsSync(page)
          ? fs.statSync(page).mtimeMs
          : fs.statSync(path.join(this.opts.dir, name)).mtimeMs;
        if (Date.now() - at > PRUNE_AFTER_MS)
          fs.rmSync(path.join(this.opts.dir, name), { recursive: true, force: true });
      }
    } catch {
      // Pruning is best effort.
    }
  }
}
