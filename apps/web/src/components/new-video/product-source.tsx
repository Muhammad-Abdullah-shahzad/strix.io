"use client";

/**
 * "Product link": paste a product page and Strix reads it (POST /api/product/preview) while you watch, then
 * shows what it found: the pictures, the name, the price if the page has one, what it does, and the site.
 * The video is written only from that (packages/shared/src/product.ts).
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ProductBrief, ProductReadError } from "@strix/shared";
import { api, ApiRequestError, assetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { describedBy, FieldError } from "./field";
import { isReadableProductUrl, normalizeProductUrl } from "./form-model";
import { EASE } from "./motion";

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

export function ProductSource({
  id,
  value,
  onChange,
  onPaste,
  error,
  shake,
  preview,
  onFocusChange,
  onBlurField,
  onSubmitShortcut,
  inputRef,
}: {
  id: string;
  value: string;
  onChange: (url: string) => void;
  onPaste: () => void;
  /** The form's own check (empty or not a web address), after a try or a blur. */
  error: string | undefined;
  shake: number;
  preview: ProductPreview;
  onFocusChange: (focused: boolean) => void;
  onBlurField: () => void;
  onSubmitShortcut: () => void;
  inputRef: React.Ref<HTMLInputElement>;
}) {
  const [focused, setFocused] = useState(false);
  const shown = error ?? (preview.status === "error" ? preview.message : undefined);
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Link to the product&apos;s page
      </label>
      <input
        id={id}
        ref={inputRef}
        type="url"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={value}
        maxLength={2000}
        placeholder="Paste a link to the product"
        aria-invalid={!!shown || undefined}
        aria-describedby={describedBy(id, { hint: true, error: shown })}
        onChange={(e) => onChange(e.target.value)}
        onPaste={onPaste}
        onFocus={() => {
          setFocused(true);
          onFocusChange(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange(false);
          onBlurField();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (e.metaKey || e.ctrlKey) onSubmitShortcut();
          }
        }}
        className={cn(
          "display block w-full truncate bg-transparent text-[clamp(28px,3vw,44px)] leading-[1.15] text-foreground caret-ember outline-none",
          "placeholder:text-muted-foreground/55",
        )}
      />

      <motion.div
        key={shake}
        className="relative mt-4 h-[2px] overflow-clip rounded-full bg-foreground/12"
        animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : undefined}
        transition={{ duration: 0.4 }}
      >
        <motion.div
          className={cn("absolute inset-0 origin-left rounded-full", !shown && "fire-bar")}
          style={shown ? { background: "var(--destructive)" } : undefined}
          initial={false}
          animate={{ scaleX: shown || focused || value ? 1 : 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        />
      </motion.div>

      <FieldError id={`${id}-error`}>
        {shown ? (
          <>
            {shown}
            {!error && preview.status === "error" && preview.retry ? (
              <button
                type="button"
                onClick={preview.retry}
                className="ml-2 rounded-[4px] text-foreground underline decoration-orange/60 underline-offset-[4px] outline-none hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
              >
                Try again
              </button>
            ) : null}
          </>
        ) : null}
      </FieldError>

      <div id={`${id}-hint`} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {preview.status === "reading" && !error ? (
            <motion.div
              key={`reading-${preview.url}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="flex items-start gap-4 pt-6"
            >
              <span className="sr-only">Reading the page</span>
              <span aria-hidden className="skeleton block size-[84px] shrink-0 rounded-[14px]" />
              <span aria-hidden className="flex min-w-0 flex-1 flex-col gap-2.5 pt-1">
                <span className="skeleton block h-5 w-[46%] rounded-md" />
                <span className="skeleton block h-3.5 w-[82%] rounded-md" />
                <span className="skeleton block h-3.5 w-[64%] rounded-md" />
              </span>
            </motion.div>
          ) : preview.status === "ready" ? (
            <motion.div
              key={`ready-${preview.url}`}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.32, ease: EASE }}
              className="overflow-clip"
            >
              <div className="pt-6">
                <ProductCard brief={preview.brief} />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        <p className="pt-3 text-[13px] text-muted-foreground">Use a product you own or have the right to promote.</p>
      </div>
    </div>
  );
}

/** What Strix found on the page: pictures, name and price, what it does, the site. */
function ProductCard({ brief }: { brief: ProductBrief }) {
  const reduce = useReducedMotion();
  const features = brief.features.slice(0, 5);
  const site = brief.siteName ?? hostOf(brief.finalUrl);
  const item = (i: number) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay: i * 0.03 } }
      : {
          initial: { opacity: 0, y: 10, filter: "blur(6px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: { duration: 0.45, delay: 0.08 + i * 0.05, ease: EASE },
        };
  return (
    <section aria-label={`What Strix found on ${site}`} className="rounded-[24px] border border-border bg-card shadow-card">
      {brief.images.length ? (
        <ul aria-label="Pictures from the page" className="flex gap-3 overflow-x-auto px-5 pt-5 pb-1 [scrollbar-width:thin]">
          {brief.images.map((img, i) => (
            <motion.li key={img.id} {...item(i)} className="shrink-0">
              <img
                src={assetUrl(img.src) ?? ""}
                alt={img.alt ?? ""}
                width={img.width}
                height={img.height}
                className="h-[112px] w-auto max-w-[220px] rounded-[12px] border border-border bg-white object-cover"
              />
            </motion.li>
          ))}
        </ul>
      ) : null}

      <div className="px-6 pt-5 pb-6">
        <motion.p {...item(1)} className="text-[13px] font-medium tracking-[0.06em] text-muted-foreground uppercase">
          {site}
        </motion.p>
        <motion.div {...item(2)} className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="display text-[clamp(26px,2.4vw,34px)] leading-[1.1] text-foreground">{brief.name}</h2>
          {brief.price ? <span className="text-[17px] font-semibold text-orange-ink tabular-nums">{brief.price}</span> : null}
        </motion.div>
        {brief.tagline ? (
          <motion.p {...item(3)} className="mt-2 max-w-[60ch] text-[16px] leading-[1.5] text-muted-foreground">
            {brief.tagline}
          </motion.p>
        ) : null}

        {features.length ? (
          <ol aria-label="What it does" className="mt-5 flex flex-col gap-3 border-t border-border pt-5">
            {features.map((f, i) => (
              <motion.li key={`${i}-${f.title}`} {...item(4 + i)} className="grid grid-cols-[2rem_1fr] gap-x-3">
                <span className="pt-[1px] text-[14px] font-semibold text-orange tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-[15px] leading-[1.5]">
                  <span className="font-semibold text-foreground">{f.title}</span>
                  {f.detail ? <span className="text-muted-foreground"> {f.detail}</span> : null}
                </span>
              </motion.li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
