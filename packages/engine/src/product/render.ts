/**
 * Product pictures in the video (docs/decisions/phase-5.md §8).
 *
 * Compose: VideoProps.product lists the run's pictures by id with a path under the render's public folder,
 * and marks scenes: kinetic videos open and close on the product hero; story styles show the product card
 * over the stage on scenes that name the product and on the last scene.
 *
 * Render: Remotion loads them with staticFile() from a per-render serve folder: the cached template
 * bundle hard-linked file by file, plus public/product/<picture>. The renderer's own local server serves
 * that folder, so rendering needs no network, no engine URL and no credentials, and the only pictures it
 * can reach are this run's.
 */
import fs from "node:fs";
import path from "node:path";
import { STYLE_INFO, type ProductBrief, type ProductVisual, type Style, type VideoProps, type WordTiming } from "@strix/shared";
import { ensureDir, linkOrCopy } from "../util/fs";
import { sha256 } from "../util/hash";
import { normalizeWord, tokenize } from "../util/text";
import { PRODUCT_DIR } from "./steps";

export function productVisual(brief: ProductBrief, runDir: string): ProductVisual {
  return {
    name: brief.name,
    price: brief.price,
    images: brief.images.flatMap((i) => {
      const file = path.basename(i.src);
      const abs = path.join(runDir, PRODUCT_DIR, file);
      if (!/^p[1-8]\.(jpg|png|webp)$/.test(file) || !fs.existsSync(abs)) return [];
      return [{ id: i.id, file: `${PRODUCT_DIR}/${file}`, width: i.width, height: i.height, hash: sha256(fs.readFileSync(abs)).slice(0, 16) }];
    }),
  };
}

/** Scenes whose narration names the product (any word of its name longer than 2 letters, or the whole name). */
export function scenesNamingProduct(name: string, words: readonly WordTiming[]): Set<number> {
  const key = tokenize(name).map(normalizeWord).filter((w) => w.length > 2);
  const out = new Set<number>();
  if (!key.length) return out;
  for (const w of words) if (key.includes(normalizeWord(w.text))) out.add(w.sceneIndex);
  return out;
}

/** Product props and per-scene shots for a composed video. Pure (besides hashing the run's picture files). */
export function withProduct(props: VideoProps, brief: ProductBrief, runDir: string, style: Style): VideoProps {
  const product = productVisual(brief, runDir);
  const last = props.scenes.length - 1;
  const story = STYLE_INFO[style].family === "story";
  const naming = story ? scenesNamingProduct(brief.name, props.words) : new Set<number>();
  return {
    ...props,
    product,
    scenes: props.scenes.map((sc, i) => {
      if (!story) return i === 0 || i === last ? { ...sc, productShot: "hero" as const } : sc;
      if (!sc.stage || !(naming.has(sc.index) || i === last)) return sc;
      // The card takes the overlay slot, so the actors make room for it as they do for a kinetic card.
      return { ...sc, productShot: "card" as const, stage: { ...sc.stage, overlay: true } };
    }),
  };
}

/**
 * The folder Remotion serves for a render that shows product pictures: every file of the cached bundle
 * hard-linked (fast, no extra disk), plus public/product/<picture>. Rebuilt when the bundle changes.
 */
export function productServeDir(bundleDir: string, runDir: string, product: ProductVisual): string {
  const serve = path.join(runDir, ".render", path.basename(bundleDir));
  if (!fs.existsSync(path.join(serve, "index.html"))) {
    fs.rmSync(path.join(runDir, ".render"), { recursive: true, force: true });
    mirror(bundleDir, serve, true);
    // index.html last: its presence marks a complete mirror.
    linkOrCopy(path.join(bundleDir, "index.html"), path.join(serve, "index.html"));
  }
  const pub = ensureDir(path.join(serve, "public", PRODUCT_DIR));
  for (const f of fs.readdirSync(pub)) fs.rmSync(path.join(pub, f), { force: true });
  for (const img of product.images) linkOrCopy(path.join(runDir, img.file), path.join(serve, "public", img.file));
  return serve;
}

/** Hard-link a folder tree (the top-level index.html is left for last). */
function mirror(from: string, to: string, top: boolean): void {
  ensureDir(to);
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (top && entry.name === "index.html") continue;
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) mirror(src, dest, false);
    else if (entry.isFile()) linkOrCopy(src, dest);
  }
}

/** Where Remotion loads the video from: the shared bundle, or a product video's own serve folder. */
export function serveUrlFor(bundle: { serveUrl: string }, runDir: string, product: ProductVisual | null | undefined): string {
  return product?.images.length ? productServeDir(bundle.serveUrl, runDir, product) : bundle.serveUrl;
}
