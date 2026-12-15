"use client";

/**
 * Make before anything is sent (owner, 2026-12-15, Gemini's layout): the greeting at the top, and real
 * sample Shorts in the middle that each came from one product link. A card plays while the pointer rests
 * on it (or it has the keyboard), and "Try this" puts its link in the bar.
 */
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { firstName, useMe } from "@/lib/account";
import { SAMPLE_SHORTS } from "@/lib/samples";
import { Clip } from "@/components/samples/clip";
import { EASE } from "./motion";
import type { MakeMode } from "./mode-switch";

const ASK: Record<MakeMode, string> = {
  video: "What should we make today?",
  calendar: "Which product gets a month of videos?",
};

export function Greeting({ mode }: { mode: MakeMode }) {
  const me = useMe();
  const reduced = useReducedMotion();
  const name = firstName(me.data);
  const blur = (delay: number) =>
    reduced
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay } }
      : {
          initial: { opacity: 0, y: 14, filter: "blur(10px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } },
          transition: { duration: 0.8, delay, ease: EASE },
        };
  return (
    <header className="px-1">
      <motion.p {...blur(0.05)} className="make-greet display text-[clamp(26px,3vw,40px)] leading-[1.1]">
        {name ? `Hi ${name}` : "Hi there"}
      </motion.p>
      <motion.h1
        {...blur(0.2)}
        className="display mt-1 text-[clamp(30px,3.8vw,52px)] leading-[1.05] text-balance text-foreground/80"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={mode}
            initial={{ opacity: 0, y: reduced ? 0 : 10, filter: reduced ? "none" : "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
            exit={{ opacity: 0, y: reduced ? 0 : -8, filter: reduced ? "none" : "blur(4px)" }}
            transition={{ duration: 0.3, ease: EASE }}
            className="block"
          >
            {ASK[mode]}
          </motion.span>
        </AnimatePresence>
      </motion.h1>
    </header>
  );
}

export function SampleCards({ onTry }: { onTry: (url: string) => void }) {
  const reduced = useReducedMotion();
  const [hot, setHot] = useState<string | null>(null);
  return (
    <section aria-labelledby="make-samples" className="w-full">
      <motion.h2
        id="make-samples"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.35 }}
        className="px-1 text-[13px] font-semibold text-muted-foreground"
      >
        Made from one link
      </motion.h2>
      <ul className="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {SAMPLE_SHORTS.map((s, i) => (
          <motion.li
            key={s.id}
            initial={{ opacity: 0, y: reduced ? 0 : 22, scale: reduced ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.4 + i * 0.08, ease: EASE }}
            className="w-[44vw] max-w-[200px] shrink-0 snap-center sm:w-auto sm:max-w-none"
            onPointerEnter={(e) => e.pointerType === "mouse" && setHot(s.id)}
            onPointerLeave={() => setHot((h) => (h === s.id ? null : h))}
            onFocus={() => setHot(s.id)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHot(null)}
          >
            <div className="group relative aspect-[9/16] overflow-hidden rounded-[18px] bg-[#0b1a45] shadow-[0_20px_44px_-26px_rgb(11_26_69/60%)] ring-1 ring-black/5 transition-transform duration-300 hover:-translate-y-1">
              <Clip
                clip={s.clip}
                sizes="(min-width: 1280px) 220px, (min-width: 640px) 30vw, 44vw"
                active={hot === s.id}
                label={`A ${s.style} Short about ${s.product}: ${s.title}`}
                className="absolute inset-0"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-12 pb-3">
                <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-white">{s.title}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-white/75">
                  {s.site} · {s.style}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onTry(s.url)}
              aria-label={`Try ${s.site}`}
              className="mt-2 h-8 rounded-full px-3 text-[13px] font-semibold text-orange-ink outline-none transition-colors hover:bg-orange/10 focus-visible:ring-2 focus-visible:ring-orange"
            >
              Try this
            </button>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
