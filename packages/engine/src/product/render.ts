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
import {
  STYLE_INFO,
  type ProductBrief,
  type ProductVisual,
  type Stage,
  type Style,
  type VideoProps,
  type WordTiming,
} from "@strix/shared";
import { ensureDir, linkOrCopy } from "../util/fs";
import { sha256 } from "../util/hash";
import { normalizeWord, tokenize } from "../util/text";
import { PRODUCT_DIR } from "./steps";
import { formOf } from "./brief";

export function productVisual(brief: ProductBrief, runDir: string): ProductVisual {
  return {
    name: brief.name,
    price: brief.price,
    tagline: brief.tagline,
    features: brief.features.slice(0, 4).map((f) => f.title),
    cta: brief.cta,
    form: formOf(brief),
    images: brief.images.flatMap((i) => {
      const file = path.basename(i.src);
      const abs = path.join(runDir, PRODUCT_DIR, file);
      if (!/^p[1-8]\.(jpg|png|webp)$/.test(file) || !fs.existsSync(abs)) return [];
      return [
        {
          id: i.id,
          file: `${PRODUCT_DIR}/${file}`,
          width: i.width,
          height: i.height,
          hash: sha256(fs.readFileSync(abs)).slice(0, 16),
        },
      ];
    }),
  };
}

/** Scenes whose narration names the product (any word of its name longer than 2 letters, or the whole name). */
export function scenesNamingProduct(name: string, words: readonly WordTiming[]): Set<number> {
  const key = tokenize(name)
    .map(normalizeWord)
    .filter((w) => w.length > 2);
  const out = new Set<number>();
  if (!key.length) return out;
  for (const w of words) if (key.includes(normalizeWord(w.text))) out.add(w.sceneIndex);
  return out;
}

const LOOKS_3D = new Set(["blocky", "lowpoly", "toon"]);

/** Does a stage show the product: in a hand, on its stand, or on a device screen? */
const showsProduct = (st: Stage): boolean =>
  Boolean(st.screen) ||
  st.props.some((p) => p.kind === "product") ||
  st.actors.some((a) => a.holding === "product");

/**
 * A product stage for the 2D packs, which draw no product object: the product goes on the card over the
 * stage instead (overlay), a phone app stays in the hand as a phone (computer software leaves the hand
 * empty), the stand and the screen leave the set.
 */
function stageFor2D(st: Stage, form: ProductVisual["form"]): Stage {
  const { screen: _screen, ...rest } = st;
  return {
    ...rest,
    overlay: true,
    props: st.props.filter((p) => p.kind !== "product"),
    actors: st.actors.map((a) => {
      if (a.holding !== "product") return a;
      if (form === "app") return { ...a, holding: "phone" as const };
      const { holding: _h, ...other } = a;
      return other;
    }),
  };
}

/**
 * Product props and per-scene shots for a composed video. Pure (besides hashing the run's picture files).
 * - kinetic-explainer: the product hero opens and closes the video.
 * - 3D story looks: the storyboard puts the product itself on stage (held, on its stand, on a screen); the
 *   card shows only where the narration names the product but the stage doesn't show it, and on the last
 *   scene (name, price, call to action). Never over a screen.
 * - 2D story looks: every scene that shows or names the product, and the last one, carries the card.
 */
export function withProduct(
  props: VideoProps,
  brief: ProductBrief,
  runDir: string,
  style: Style,
): VideoProps {
  const product = productVisual(brief, runDir);
  const last = props.scenes.length - 1;
  const info = STYLE_INFO[style];
  const story = info.family === "story";
  const is3D = story && LOOKS_3D.has(info.look ?? "flat");
  const naming = story ? scenesNamingProduct(brief.name, props.words) : new Set<number>();
  return {
    ...props,
    product,
    scenes: props.scenes.map((sc, i) => {
      if (!story) return i === 0 || i === last ? { ...sc, productShot: "hero" as const } : sc;
      if (!sc.stage) return sc;
      const shown = showsProduct(sc.stage);
      if (is3D) {
        if (sc.stage.screen) return sc;
        if (!((naming.has(sc.index) && !shown) || i === last)) return sc;
        // The card takes the overlay slot, so the actors make room for it as they do for a kinetic card.
        return { ...sc, productShot: "card" as const, stage: { ...sc.stage, overlay: true } };
      }
      if (!(shown || naming.has(sc.index) || i === last)) return sc;
      return { ...sc, productShot: "card" as const, stage: stageFor2D(sc.stage, product.form) };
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
  for (const img of product.images)
    linkOrCopy(path.join(runDir, img.file), path.join(serve, "public", img.file));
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
export function serveUrlFor(
  bundle: { serveUrl: string },
  runDir: string,
  product: ProductVisual | null | undefined,
): string {
  return product?.images.length ? productServeDir(bundle.serveUrl, runDir, product) : bundle.serveUrl;
}
