"use client";
/**
 * Section 3, "From a link to a posted video" (after akai.run's "The work that runs itself"). On wide
 * screens the section is three screens tall with a one-screen stage pinned inside it; scrolling through it
 * walks the three steps, and the card on the right crossfades to the active step's mock-up. On phones the
 * steps stack, each with its own mock-up.
 */
import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { useMedia } from "./how-media";
import { LinkVisual, MakeVisual, PostVisual } from "./how-visuals";
import { SplitChars } from "./split-chars";
import "./how-it-works.css";

const STEPS = [
  {
    title: "Paste a product link",
    body: "Strix reads the page and finds what's worth showing: the product, its best features, who it's for.",
    Visual: LinkVisual,
  },
  {
    title: "Strix makes the video",
    body: "It writes the script, records the voice and draws every scene in the style you pick, on the AI you already use.",
    Visual: MakeVisual,
  },
  {
    title: "It posts on schedule",
    body: "Plan a month in one go. Each video goes up to YouTube on its day, with its title, description and tags written for you.",
    Visual: PostVisual,
  },
];

const EASE = [0.22, 1, 0.36, 1] as const;

export function HowItWorks() {
  const phone = useMedia("(max-width: 767px)");
  return phone ? <Stacked /> : <Pinned />;
}

function Title() {
  return (
    <h2 id="how-title" className="lp-h2 lp-title lp-reveal text-center">
      <SplitChars text="From a link to a posted video" />
    </h2>
  );
}

function Pinned() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const fill = useSpring(scrollYProgress, { stiffness: 220, damping: 40, restDelta: 0.001 });
  useMotionValueEvent(scrollYProgress, "change", (p) =>
    setActive(Math.min(2, Math.max(0, Math.floor(p * 3)))),
  );

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const room = el.offsetHeight - window.innerHeight;
    window.scrollTo({
      top: top + (i === 0 ? 0 : room * ((i + 0.08) / 3)),
      behavior: still ? "auto" : "smooth",
    });
  };

  const Visual = STEPS[active]!.Visual;
  return (
    <section ref={ref} id="how" aria-labelledby="how-title" className="how-pin">
      <div className="how-stage">
        <div aria-hidden className="lp-grid -z-10" />
        <Title />
        <div className="how-grid">
          <div className="how-steps lp-reveal" style={{ "--reveal-delay": "0.15s" } as React.CSSProperties}>
            <div aria-hidden className="how-rail">
              <motion.div className="how-rail-fill" style={{ scaleY: still ? scrollYProgress : fill }} />
            </div>
            <ol className="flex flex-col">
              {STEPS.map((s, i) => {
                const state = i === active ? "active" : i < active ? "done" : "next";
                return (
                  <li key={s.title} className="how-step" data-state={state}>
                    <button
                      type="button"
                      className="how-step-btn lp-focus"
                      aria-current={i === active ? "step" : undefined}
                      onClick={() => go(i)}
                    >
                      <span className="how-dot">{i + 1}</span>
                      <span className="how-step-title">{s.title}</span>
                    </button>
                    <motion.div
                      initial={false}
                      animate={i === active ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
                      transition={{ duration: still ? 0 : 0.45, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="lp-body how-step-body">{s.body}</p>
                    </motion.div>
                  </li>
                );
              })}
            </ol>
          </div>
          <div
            className="lp-card how-card lp-reveal"
            style={{ "--reveal-delay": "0.3s" } as React.CSSProperties}
          >
            <span className="lp-mono how-card-label" aria-hidden>
              STEP 0{active + 1} / 03
            </span>
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={active}
                className="how-visual"
                initial={still ? false : { opacity: 0, y: 14, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={
                  still
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, y: -14, filter: "blur(6px)" }
                }
                transition={{ duration: 0.45, ease: EASE }}
              >
                <Visual still={still} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stacked() {
  const still = useMedia("(prefers-reduced-motion: reduce)");
  return (
    <section id="how" aria-labelledby="how-title" className="how-stack">
      <div aria-hidden className="lp-grid -z-10" />
      <Title />
      <ol className="mt-10 flex flex-col gap-12">
        {STEPS.map((s, i) => (
          <li key={s.title} className="lp-reveal">
            <p className="lp-mono">STEP 0{i + 1} / 03</p>
            <h3 className="mt-2 text-[20px] text-[var(--lp-paper)]">{s.title}</h3>
            <p className="lp-body mt-2">{s.body}</p>
            <div className="lp-card how-card how-card-stack mt-5">
              <div className="how-visual">
                <s.Visual still={still} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
