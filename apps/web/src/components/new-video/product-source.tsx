"use client";

/**
 * Reading a product page (POST /api/product/preview) while its link sits in Make's Product link box
 * (calendar/product-planner.tsx shows what it found). The videos are written only from that
 * (packages/shared/src/product.ts).
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ProductBrief, ProductReadError } from "@strix/shared";
import { api, ApiRequestError } from "@/lib/api";
import { isReadableProductUrl, normalizeProductUrl } from "./form-model";

/** What the form says when a page can't be used, by the reader's reason. */
export const PRODUCT_ERRORS: Record<ProductReadError, string> = {
  blocked: "Strix isn't allowed to read that page. Try the product's public page.",
  "not-found": "That page doesn't exist. Check the link.",
  "not-html": "That link isn't a web page. Paste the product's page, not a file.",
  "too-large": "That page is too big to read. Try the product's main page.",
  timeout: "The site took too long to answer. Try again in a moment.",
  unreachable: "Strix couldn't reach that site. Check the link and try again.",
  "no-product": "Strix couldn't find a product on that page. Try the product's own page.",
};
const RETRYABLE = new Set<string>(["timeout", "unreachable"]);

export type ProductPreview =
  | { status: "idle" }
  | { status: "reading"; url: string }
  | { status: "ready"; url: string; brief: ProductBrief }
  | { status: "error"; url: string; message: string; retry: (() => void) | null };

/** Reads the pasted page once the link stops changing (at once on paste). One query per address, kept an hour. */
export function useProductPreview(raw: string, active: boolean, pastedAt: number): ProductPreview {
  const url = normalizeProductUrl(raw);
  const readable = active && isReadableProductUrl(raw);
  const [settled, setSettled] = useState<string>("");
  useEffect(() => {
    if (!readable) return;
    // A paste reads right away; typing waits until the link stops changing.
    const wait = Date.now() - pastedAt < 400 ? 0 : 700;
    const t = window.setTimeout(() => setSettled(url), wait);
    return () => window.clearTimeout(t);
  }, [url, readable, pastedAt]);
  const target = readable && settled === url ? url : "";
  const q = useQuery({
    queryKey: ["product-preview", target],
    queryFn: ({ signal }) => api.productPreview(target, signal),
    enabled: Boolean(target),
    retry: false,
    staleTime: 60 * 60_000,
    gcTime: 60 * 60_000,
    refetchOnWindowFocus: false,
  });
  if (!readable) return { status: "idle" };
  if (!target || q.isFetching || q.isPending) return { status: "reading", url };
  if (q.data) return { status: "ready", url, brief: q.data };
  const err = q.error;
  const reason = err instanceof ApiRequestError ? err.reason : undefined;
  const message =
    reason && reason in PRODUCT_ERRORS
      ? PRODUCT_ERRORS[reason as ProductReadError]
      : err instanceof ApiRequestError && err.offline
        ? "Can't reach the Strix engine. Start it with pnpm dev, then try again."
        : `Strix couldn't read that page: ${err?.message ?? "something went wrong"}`;
  const canRetry = !reason || RETRYABLE.has(reason);
  return { status: "error", url, message, retry: canRetry ? () => void q.refetch() : null };
}
