"use client";

/**
 * Five short questions. Each answer opens in place under its question; the marker turns as it opens.
 */
import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PLANS } from "@strix/shared";
import { LANGUAGES } from "@/components/channels/languages";
import { cn } from "@/lib/utils";
import { SectionTitle } from "./section-title";

const EASE = [0.22, 1, 0.36, 1] as const;

const listWords = (items: readonly string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "Do I own the videos?",
    a: "Yes. What you make with Strix is yours to post, edit and monetize.",
  },
  {
    q: "Will my channel be safe?",
    a: "Each script is written for your topic and every scene is drawn new for it, with no stock footage. You can change any scene before you post.",
  },
  {
    q: "Which AI do I need?",
    a: "Claude Code, Codex CLI or Gemini CLI, signed in on your computer. Strix runs on that login, so there's no extra AI bill per video.",
  },
  {
    q: "Which languages can it speak?",
    a: `${listWords(LANGUAGES.map((l) => l.label))}. The script and the voice follow the language you pick.`,
  },
  {
    q: "Can I cancel any time?",
    a: `Yes, from your account page. ${PLANS.premium.label} stays on until the end of the period you paid for.`,
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <section aria-labelledby="faq-title" className="relative mx-auto grid max-w-[1180px] gap-10 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <SectionTitle id="faq-title" text="Good questions." />
      </div>
      <ul className="border-t border-border">
        {FAQ.map((item, i) => {
          const on = open === i;
          const id = `${base}-${i}`;
          return (
            <li key={item.q} className="border-b border-border">
              <h3>
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={id}
                  onClick={() => setOpen(on ? null : i)}
                  className="group flex w-full items-center justify-between gap-6 py-6 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow"
                >
                  <span className={cn("display text-[clamp(21px,2vw,27px)] leading-tight tracking-[-0.025em] transition-colors duration-200", on ? "text-foreground" : "text-foreground/80 group-hover:text-foreground")}>
                    {item.q}
                  </span>
                  <Marker open={on} />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    id={id}
                    key="a"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ height: { type: "spring", stiffness: 260, damping: 32 }, opacity: { duration: 0.22, ease: EASE } }}
                    className="overflow-hidden"
                  >
                    <motion.p
                      initial={{ y: -8, filter: "blur(4px)" }}
                      animate={{ y: 0, filter: "blur(0px)" }}
                      transition={{ duration: 0.35, ease: EASE }}
                      className="max-w-[56ch] pb-7 text-[17px] leading-relaxed text-pretty text-muted-foreground"
                    >
                      {item.a}
                    </motion.p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A plus that turns into a minus: the control's own state, drawn with two bars. */
function Marker({ open }: { open: boolean }) {
  return (
    <span aria-hidden className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-raised ring-1 ring-border transition-shadow duration-300 group-hover:ring-flame/40">
      <span className={cn("absolute h-[2px] w-3.5 rounded-full transition-colors duration-300", open ? "bg-flame" : "bg-foreground/80")} />
      <motion.span
        className="absolute h-3.5 w-[2px] rounded-full bg-foreground/80"
        initial={false}
        animate={{ rotate: open ? 90 : 0, opacity: open ? 0 : 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 26 }}
      />
    </span>
  );
}
