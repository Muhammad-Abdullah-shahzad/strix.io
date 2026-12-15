"use client";

/**
 * Sample Shorts: real Strix videos, each made from one pasted product link. A reel plays muted while it
 * is on screen (its still shows first; the clip loads only near the screen and never under reduced
 * motion). Used as a row of reels (with "Try this link") on onboarding's welcome.
 */
import { motion, useReducedMotion } from "motion/react";
import { Clip } from "./clip";
import { SAMPLE_SHORTS, type SampleShort } from "@/lib/samples";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;

/** One 9:16 reel with the product's site over its foot. */
export function SampleReel({
  sample,
  sizes,
  className,
  active = true,
}: {
  sample: SampleShort;
  sizes: string;
  className?: string;
  active?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative aspect-[9/16] overflow-hidden rounded-[18px] bg-[#0b1a45] shadow-[0_24px_48px_-26px_rgb(11_26_69/55%)] ring-1 ring-black/5",
        className,
      )}
    >
      <Clip
        clip={sample.clip}
        sizes={sizes}
        active={active}
        label={`A ${sample.style} Short about ${sample.product}: ${sample.title}`}
        className="absolute inset-0"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent px-3 pt-10 pb-3">
        <p className="truncate text-[12.5px] font-semibold text-white">{sample.product}</p>
        <p className="truncate text-[11.5px] text-white/75">{sample.site}</p>
      </div>
    </div>
  );
}

/**
 * The row under the Plan tab's link box: what one link turns into. "Try this link" puts the sample's
 * link in the box, so Strix reads it like a pasted one.
 */
export function SampleShortsRow({ onTry, className }: { onTry?: (url: string) => void; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      aria-labelledby="samples-heading"
      className={cn("w-full max-w-[780px]", className)}
      initial={{ opacity: 0, y: reduced ? 0 : 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : 10, transition: { duration: 0.18 } }}
      transition={{ duration: 0.45, delay: 0.12, ease: EASE }}
    >
      <h2 id="samples-heading" className="px-1 text-[15px] font-semibold text-foreground">
        Sample Shorts
      </h2>
      <ul className="-mx-4 mt-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0">
        {SAMPLE_SHORTS.map((s, i) => (
          <motion.li
            key={s.id}
            className="w-[58vw] max-w-[240px] shrink-0 snap-center sm:w-auto sm:max-w-none"
            initial={{ opacity: 0, y: reduced ? 0 : 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.18 + i * 0.07, ease: EASE }}
          >
            <SampleReel sample={s} sizes="(min-width: 640px) 250px, 58vw" />
            <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-snug font-medium text-foreground">
              {s.title}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate text-[12.5px] text-muted-foreground">{s.style}</span>
              {onTry && (
                <button
                  type="button"
                  onClick={() => onTry(s.url)}
                  className="shrink-0 rounded-full px-2 py-1 text-[12.5px] font-semibold text-orange-ink outline-none transition-colors hover:bg-orange-soft focus-visible:ring-2 focus-visible:ring-orange"
                  aria-label={`Try ${s.site}`}
                >
                  Try this link
                </button>
              )}
            </div>
          </motion.li>
        ))}
      </ul>
    </motion.section>
  );
}
