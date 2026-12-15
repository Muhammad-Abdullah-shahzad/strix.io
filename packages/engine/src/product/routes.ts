/**
 * Product routes (packages/shared/src/product.ts), scoped to the signed-in user like every keyed route:
 *   POST /api/product/preview        → 200 ProductBrief, or 422 { error, reason } when the page can't be used
 *   GET  /files/product/<key>/<file> → a picture the reader saved, for users who read that page
 *   GET  /files/<runId>/product/<file> → a product video's own copy of a picture, for the video's owner
 */
import fs from "node:fs";
import path from "node:path";
import type { Hono } from "hono";
import { recordEvent, type DB } from "@strix/db";
import { ProductPreviewRequestSchema, type ProductReadError } from "@strix/shared";
import { Cache } from "../cache";
import type { EngineConfig } from "../config";
import { createLLMProvider, LLMError } from "../providers/llm";
import { fileResponse } from "../server/files";
import { HttpError, isSafeId, readBody } from "../server/http";
import type { SettingsStore } from "../server/settings";
import { productBrief } from "./brief";
import { ProductReadFailure } from "./net";
import { isProductFile, isProductKey } from "./reader";
import { PRODUCT_DIR, productReader } from "./steps";

/** What the form says for each reason (the reason itself is sent too). */
export const PRODUCT_ERROR_TEXT: Record<ProductReadError, string> = {
  blocked: "This site doesn't allow Strix to read it.",
  "not-found": "That page doesn't exist.",
  "not-html": "That link isn't a web page.",
  "too-large": "That page is too large to read.",
  timeout: "The site took too long to answer.",
  unreachable: "Strix couldn't reach that site.",
  "no-product": "Strix couldn't find a product on that page.",
};

export interface ProductRouteDeps {
  cfg: EngineConfig;
  db: DB;
  settings: SettingsStore;
  /** The video service: run pictures are served to the video's owner only, like every run file. */
  videos: { ownedRow(id: string, userId: string): Promise<unknown> };
}

type AppEnv = { Variables: { userId: string } };

export function registerProductRoutes<E extends AppEnv>(app: Hono<E>, deps: ProductRouteDeps): void {
  const { cfg, db, settings, videos } = deps;
  const cache = new Cache(cfg.cacheDir);
  const reader = productReader(cfg);

  app.post("/api/product/preview", async (c) => {
    const userId = c.get("userId");
    const { url } = await readBody(c, ProductPreviewRequestSchema);
    const host = new URL(url).hostname;
    const s = settings.get();
    const llm = createLLMProvider(
      cfg,
      { scriptMode: "ai-product" },
      { harness: s.harness, ...(s.model ? { model: s.model } : {}) },
    );
    try {
      // No abort on disconnect: a read the user moved on from still fills the cache for the next try.
      const page = await reader.read(url);
      reader.addReader(page.key, userId);
      const brief = await productBrief(page, {
        llm,
        model: s.model || cfg.env.LLM_MODEL,
        cache,
        imageSrc: (file) => `/files/product/${page.key}/${file}`,
      });
      await recordEvent(db, userId, "product_read", {
        host,
        ok: true,
        pictures: brief.images.length,
        features: brief.features.length,
        price: Boolean(brief.price),
      });
      return c.json(brief);
    } catch (e) {
      if (e instanceof ProductReadFailure) {
        await recordEvent(db, userId, "product_read", { host, ok: false, reason: e.reason });
        return c.json({ error: PRODUCT_ERROR_TEXT[e.reason], reason: e.reason, detail: e.message }, 422);
      }
      if (e instanceof LLMError)
        throw new HttpError(
          502,
          `Strix read the page but couldn't write the summary: ${e.message.split("\n")[0]}`,
        );
      throw e;
    }
  });

  app.get("/files/product/:key/:file", (c) => {
    const key = c.req.param("key");
    const file = c.req.param("file");
    if (!isProductKey(key) || !isProductFile(file) || !reader.canRead(key, c.get("userId")))
      throw new HttpError(404, "File not found");
    const abs = path.join(reader.pageDir(key), file);
    if (!fs.existsSync(abs)) throw new HttpError(404, "File not found");
    return fileResponse(abs, {
      type: pictureType(file),
      range: c.req.header("range"),
      method: c.req.method,
      cache: "private, max-age=3600",
    });
  });

  app.get("/files/:id/product/:file", async (c) => {
    const id = c.req.param("id");
    const file = c.req.param("file");
    if (
      !isSafeId(id) ||
      id.startsWith(".") ||
      !isProductFile(file) ||
      !(await videos.ownedRow(id, c.get("userId")))
    )
      throw new HttpError(404, "File not found");
    const abs = path.join(cfg.runsDir, id, PRODUCT_DIR, file);
    if (!fs.existsSync(abs)) throw new HttpError(404, "File not found");
    return fileResponse(abs, { type: pictureType(file), range: c.req.header("range"), method: c.req.method });
  });
}

const pictureType = (file: string) =>
  file.endsWith(".png") ? "image/png" : file.endsWith(".webp") ? "image/webp" : "image/jpeg";
