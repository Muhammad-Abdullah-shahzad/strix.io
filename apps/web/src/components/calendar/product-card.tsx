"use client";

/**
 * What Strix read on the product's page: its picture, name and price, the tagline, and up to four things
 * it does. While the page is being read the card is a skeleton of exactly that; before a link is pasted it
 * says what Strix will look for; a page that can't be used says why, with the way to try again.
 */
import { AnimatePresence, motion } from "motion/react";
import type { ProductBrief } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { Panel, PillButton } from "@/components/shell/panel";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProductPreview } from "@/components/new-video/product-source";

const EASE = [0.22, 1, 0.36, 1] as const;
const LOOKS_FOR = [
  ["What it is", "Name, tagline and the page's own summary."],
  ["What it does", "Up to eight features, in the page's words."],
  ["What it costs", "The price exactly as the page shows it."],
  ["How it looks", "The product's pictures, for the videos."],
] as const;

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

export function ProductCard({ preview }: { preview: ProductPreview }) {
  const title =
    preview.status === "ready" ? (preview.brief.siteName ?? hostOf(preview.brief.finalUrl)) : "The product";
  return (
    <Panel
      title={title}
      titleId="cal-product"
      aside={
        preview.status === "ready" ? (
          <span className="rounded-full bg-success/12 px-2.5 py-1 text-[11.5px] font-semibold text-success">Read</span>
        ) : null
      }
      action={
        preview.status === "error" && preview.retry ? <PillButton onClick={preview.retry}>Try again</PillButton> : undefined
      }
      className="h-full"
      bodyClassName="pb-4"
      aria-busy={preview.status === "reading"}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={preview.status === "ready" ? `ready-${preview.url}` : preview.status}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.28, ease: EASE }}
          className="flex min-h-0 flex-1 flex-col"
        >
          {preview.status === "reading" ? (
            <Reading />
          ) : preview.status === "ready" ? (
            <Brief brief={preview.brief} />
          ) : (
            <>
              <p
                role={preview.status === "error" ? "alert" : undefined}
                className={preview.status === "error" ? "text-[13.5px] leading-snug font-medium text-destructive" : "text-[13.5px] leading-snug text-muted-foreground"}
              >
                {preview.status === "error"
                  ? preview.message
                  : "Paste the product's link and Strix reads the page. Every video is written only from what it finds there."}
              </p>
              <ul className="mt-3 grid min-h-0 flex-1 grid-cols-2 gap-2">
                {LOOKS_FOR.map(([head, body]) => (
                  <li key={head} className="flex flex-col justify-center rounded-[12px] bg-[#f3f7ff] px-3 py-2">
                    <span className="text-[12.5px] font-semibold text-foreground">{head}</span>
                    <span className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-muted-foreground">{body}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </Panel>
  );
}

function Brief({ brief }: { brief: ProductBrief }) {
  const picture = brief.images[0];
  const features = brief.features.slice(0, 4);
  return (
    <>
      <div className="flex min-w-0 items-center gap-3">
        {picture ? (
          <img
            src={assetUrl(picture.src) ?? ""}
            alt={picture.alt ?? ""}
            className="size-[52px] shrink-0 rounded-[12px] border border-border bg-white object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="grid size-[52px] shrink-0 place-items-center rounded-[12px] text-[20px] font-bold text-white"
            style={{ background: brief.brandColor ?? "var(--orange)" }}
          >
            {brief.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="flex items-baseline gap-2">
            <span className="display truncate text-[18px] leading-tight text-foreground">{brief.name}</span>
            {brief.price && <span className="shrink-0 text-[13px] font-semibold text-orange-ink tabular-nums">{brief.price}</span>}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">{brief.tagline ?? brief.summary}</p>
        </div>
      </div>
      <ol aria-label="What it does" className="mt-3 grid min-h-0 flex-1 grid-cols-2 gap-2">
        {features.map((f, i) => (
          <motion.li
            key={`${i}-${f.title}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.08 + i * 0.05, ease: EASE }}
            className="flex min-h-0 flex-col justify-center overflow-hidden rounded-[12px] bg-[#f3f7ff] px-3 py-2"
          >
            <span className="truncate text-[12.5px] font-semibold text-foreground">{f.title}</span>
            {f.detail && <span className="mt-0.5 truncate text-[11.5px] leading-snug text-muted-foreground">{f.detail}</span>}
          </motion.li>
        ))}
      </ol>
      <p className="mt-2.5 truncate text-[11.5px] text-muted-foreground tabular-nums">
        {brief.features.length} {brief.features.length === 1 ? "feature" : "features"}
        {brief.images.length ? `, ${brief.images.length} ${brief.images.length === 1 ? "picture" : "pictures"}` : ""}
        {brief.audience ? `. For ${brief.audience.replace(/\.$/, "")}.` : "."}
      </p>
    </>
  );
}

/** The brief's own shape while the page is read. */
function Reading() {
  return (
    <div role="status" aria-label="Reading the product's page" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3">
        <Skeleton className="size-[52px] shrink-0 rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <Skeleton className="h-[18px] w-[62%] rounded-full" />
          <Skeleton className="mt-2 h-3 w-[92%] rounded-full" />
          <Skeleton className="mt-1.5 h-3 w-[70%] rounded-full" />
        </div>
      </div>
      <div className="mt-3 grid min-h-0 flex-1 grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="min-h-[44px] rounded-[12px]" />
        ))}
      </div>
      <Skeleton className="mt-2.5 h-3 w-[46%] rounded-full" />
    </div>
  );
}
