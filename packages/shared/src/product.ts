/**
 * Product videos contract (docs/decisions/phase-5.md §8). The user pastes a product page's link; the
 * engine reads that page (and at most 3 more pages on the same site), pulls out the product's facts
 * and pictures, and a video is written only from them, in one of Strix's styles.
 *
 * Engine routes (scoped to the user in x-strix-user; the browser calls them as /api/engine/<route>):
 *   POST /api/product/preview        → 200 ProductBrief   (body: ProductPreviewRequest)
 *                                    → 422 { error, reason: ProductReadError }  when the page can't be used
 *   GET  /files/product/<key>/<file> → a product picture the reader saved (same auth as run files)
 *
 * Making the video: POST /api/videos with input.scriptMode "ai-product" and input.productUrl. The run's
 * product step reads the page again through the same cache (one hour, by normalised URL), so a
 * preview followed by "Make" reads the site once. The step writes runs/<id>/product.json (a
 * ProductBrief) and copies the pictures into the run, so the video never depends on the live site.
 */
import { z } from "zod";

export const ProductPreviewRequestSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
});
export type ProductPreviewRequest = z.infer<typeof ProductPreviewRequestSchema>;

/**
 * Why a page can't be used, so the form can say it plainly:
 * blocked: robots.txt disallows it, or the address is private (localhost, LAN, cloud metadata);
 * not-found: 404/410; not-html: not a web page; too-large: over the size limit;
 * timeout / unreachable: the site didn't answer; no-product: no product facts on the page.
 */
export const ProductReadErrorSchema = z.enum([
  "blocked",
  "not-found",
  "not-html",
  "too-large",
  "timeout",
  "unreachable",
  "no-product",
]);
export type ProductReadError = z.infer<typeof ProductReadErrorSchema>;

export const ProductImageSchema = z.object({
  /** Stable within one brief: "p1" … "p8". Scenes refer to pictures by this id, never by URL. */
  id: z.string().regex(/^p[1-8]$/),
  /** Engine path, same form as VideoSummary.thumbnailUrl (the web resolves it with assetUrl). */
  src: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** The page's own alt text or caption, if any. */
  alt: z.string().max(200).nullable(),
});
export type ProductImage = z.infer<typeof ProductImageSchema>;

/**
 * What the product physically looks like in a story video's 3D world, so characters can hold it and the
 * set can show it: "app" (software, a website or an online service: drawn as a phone or laptop showing its
 * picture), "bottle" (drinks, cosmetics, supplements, liquids: a bottle with its picture as the label),
 * "box" (any other physical product: a box with its picture on the front).
 */
/** What the product physically is in a story: a phone app, software used on a computer, a box, a bottle. */
export const ProductFormSchema = z.enum(["app", "software", "box", "bottle"]);
export type ProductForm = z.infer<typeof ProductFormSchema>;

export const ProductFeatureSchema = z.object({
  title: z.string().min(1).max(60),
  detail: z.string().max(200),
});
export type ProductFeature = z.infer<typeof ProductFeatureSchema>;

/** What Strix found on the product page. Every claim in a product video must come from here. */
export const ProductBriefSchema = z.object({
  /** The link as given, and where it ended up after redirects. */
  url: z.string(),
  finalUrl: z.string(),
  siteName: z.string().max(80).nullable(),
  name: z.string().min(1).max(100),
  tagline: z.string().max(140).nullable(),
  summary: z.string().max(500),
  features: z.array(ProductFeatureSchema).min(1).max(8),
  /** The price exactly as the page shows it ("$29/month", "From £12"), or null when there is none. */
  price: z.string().max(40).nullable(),
  /** Who it's for, when the page says so. */
  audience: z.string().max(140).nullable(),
  /** The page's own call to action ("Start free trial"), when there is one. */
  cta: z.string().max(60).nullable(),
  /** The site's theme colour (meta theme-color or the logo's main colour), as #rrggbb, or null. */
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .nullable(),
  /** How the product is drawn in story videos; null on briefs read before this existed (guessed from the words). */
  form: ProductFormSchema.nullable().default(null),
  images: z.array(ProductImageSchema).max(8),
  readAt: z.string(),
});
export type ProductBrief = z.infer<typeof ProductBriefSchema>;
