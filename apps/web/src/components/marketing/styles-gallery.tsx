"use client";

/**
 * The seven built styles as real clips. On wide screens they stand side by side as tall slivers: the
 * one under the pointer (or keyboard focus) opens to its full 9:16 shape and plays. On phones they
 * scroll sideways and each plays while it is on screen.
 */
import { useEffect, useState } from "react";
import { worldColor } from "@/lib/worlds";
import { cn } from "@/lib/utils";
import { BUILT_STYLES, COMING_STYLES } from "./content";
import { ClipView } from "./media";
import { SectionTitle } from "./section-title";

function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return wide;
}

export function StylesGallery() {
  const wide = useWide();
  const [open, setOpen] = useState(1);

  return (
    <section id="styles" aria-labelledby="styles-title" className="relative mx-auto max-w-[1280px] px-5 pt-24 pb-24 sm:px-8 sm:pt-36">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <SectionTitle id="styles-title" text="Seven worlds, drawn in code." />
        <p className="pb-2 text-[17px] text-muted-foreground">Every scene is drawn fresh for your script. No stock footage.</p>
      </div>

      <ul
        className="mk-no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 [--panel-h:min(620px,72vh)] md:mx-0 md:h-[var(--panel-h)] md:snap-none md:overflow-visible md:px-0"
      >
        {BUILT_STYLES.map(({ style, label, clip }, i) => {
          const isOpen = open === i;
          return (
            <li
              key={style}
              data-open={isOpen ? "" : undefined}
              className="mk-panel relative w-[64vw] max-w-[300px] shrink-0 snap-center md:w-auto md:max-w-none md:min-w-0"
            >
              <button
                type="button"
                onMouseEnter={() => setOpen(i)}
                onFocus={() => setOpen(i)}
                onClick={() => setOpen(i)}
                aria-pressed={wide ? isOpen : undefined}
                aria-label={`${label}${wide ? (isOpen ? ", playing" : ", show this style") : ""}`}
                className={cn(
                  "group relative block aspect-[9/16] w-full overflow-hidden rounded-[22px] text-left md:aspect-auto md:h-full",
                  "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-glow",
                  "shadow-[0_30px_70px_-30px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,180,140,.12)] transition-shadow duration-500",
                  wide && isOpen && "shadow-[0_40px_90px_-30px_rgba(255,77,26,.55),0_0_0_1px_rgba(255,160,100,.3)]",
                )}
              >
                <ClipView
                  clip={clip}
                  play={wide ? isOpen : "auto"}
                  sizes="(min-width: 768px) 320px, 64vw"
                  className={cn("absolute inset-0 transition-[filter] duration-500", wide && !isOpen && "brightness-[.42] saturate-[.75] group-hover:brightness-[.7]")}
                />
                <span
                  aria-hidden
                  className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[rgba(18,13,11,.92)] via-[rgba(18,13,11,.5)] to-transparent"
                />
                {/* Open (or on phones): the label across the bottom. Closed sliver: the label runs upwards. */}
                <span
                  className={cn(
                    "absolute bottom-4 left-4 flex items-center gap-2.5 transition-[opacity,transform] duration-500",
                    wide && !isOpen ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100",
                  )}
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: worldColor(style) }} />
                  <span className="display text-[clamp(20px,1.8vw,26px)] leading-none whitespace-nowrap">{label}</span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-2.5 transition-opacity duration-300 md:flex",
                    "mk-vertical",
                    isOpen ? "opacity-0" : "opacity-100",
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: worldColor(style) }} />
                  <span className="text-[15px] whitespace-nowrap text-foreground/85">{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        <p className="mr-2 text-[15px] text-foreground/85">Five more styles on the way</p>
        <ul className="flex flex-wrap gap-2" aria-label="Coming styles">
          {COMING_STYLES.map((s) => (
            <li key={s} className="rounded-full border border-dashed border-[rgba(255,180,140,.22)] px-3 py-1 text-[13.5px] text-muted-foreground">
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
