/**
 * Product videos (docs/decisions/phase-5.md §8): the product's name, price and the run's own pictures,
 * available to every scene. Pictures are named by id ("p1"…"p8") and loaded with staticFile() from the
 * render's own public folder, which the engine fills with this run's copies. Anything else (a web
 * address, a path) resolves to nothing, so a render never reaches the network.
 */
import { createContext, useContext } from "react";
import { staticFile } from "remotion";
import type { ProductVisual } from "@strix/shared";

export const ProductContext = createContext<ProductVisual | null>(null);

export const useProduct = (): ProductVisual | null => useContext(ProductContext);

export type ProductPicture = ProductVisual["images"][number] & { url: string };

const ID = /^p[1-8]$/;
const FILE = /^product\/[a-z0-9-]+\.(jpg|png|webp)$/;

/** The picture with this id (with its local URL), or null for an unknown id or anything that isn't an id. */
export function pictureById(
  product: ProductVisual | null | undefined,
  id: string | null | undefined,
): ProductPicture | null {
  if (!product || !id || !ID.test(id)) return null;
  const img = product.images.find((i) => i.id === id);
  if (!img || !FILE.test(img.file)) return null;
  return { ...img, url: staticFile(img.file) };
}

/** The n-th picture (wrapping), or null when the product has none. */
export function pictureAt(product: ProductVisual | null | undefined, n: number): ProductPicture | null {
  if (!product?.images.length) return null;
  const img = product.images[((n % product.images.length) + product.images.length) % product.images.length]!;
  return pictureById(product, img.id);
}
