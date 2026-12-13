"use client";

/**
 * Your own AI: Strix runs on the AI the person already uses. The three names are the whole visual,
 * set huge; scrolling through the section lights each in turn with the fire, and pointing at one
 * lights it directly.
 */
import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { cn } from "@/lib/utils";
import { HARNESSES } from "./content";
import { SectionTitle } from "./section-title";

const EASE = [0.22, 1, 0.36, 1] as const;

export function OwnAi() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 40%"] });
  const [scrolled, setScrolled] = useState(-1);
  const [pointed, setPointed] = useState<number | null>(null);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const i = p <= 0 ? -1 : Math.min(HARNESSES.length - 1, Math.floor(p * HARNESSES.length));
    setScrolled((prev) => (prev === i ? prev : i));
  });
  const lit = pointed ?? scrolled;

  return (
    <section aria-labelledby="ai-title" className="relative mx-auto max-w-[1280px] px-5 py-24 sm:px-8 sm:py-36">
      <SectionTitle id="ai-title" text="Runs on the AI you already use." className="max-w-[16ch]" />

      <div ref={ref} className="mt-12 sm:mt-16" onMouseLeave={() => setPointed(null)}>
        <ul className="grid" aria-label="Works with">
          {HARNESSES.map((name, i) => {
            const on = lit === i;
            return (
              <li key={name} className="border-t border-border last:border-b" onMouseEnter={() => setPointed(i)}>
                <div className="relative flex items-center py-3 sm:py-4">
                  <motion.span
                    className={cn(
                      "display block text-[clamp(52px,11vw,168px)] leading-[0.95] tracking-[-0.05em]",
                      on ? "fire-text" : "text-foreground",
                    )}
                    initial={false}
                    animate={{ opacity: on ? 1 : 0.22, x: on ? 0 : -6 }}
                    transition={{ duration: 0.5, ease: EASE }}
                  >
                    {name}
                  </motion.span>
                  {on && (
                    <motion.span
                      layoutId="mk-ai-glow"
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] fire-bar"
                      transition={{ type: "spring", stiffness: 300, damping: 32 }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 flex flex-wrap items-baseline gap-x-3 text-[clamp(19px,2vw,26px)] leading-snug">
          <span className="text-glow">No extra AI bill per video.</span>
          <span className="text-muted-foreground">Strix uses the login already on your computer.</span>
        </p>
      </div>
    </section>
  );
}
