"use client";

/**
 * The last call to action, over the strongest ember light on the page. The glow rises as the section
 * scrolls in, so the page ends burning brightest.
 */
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { PLANS } from "@strix/shared";
import { FireLink } from "./fire-link";

const WORDS = ["Your", "first", "video", "is", "one", "sentence", "away."];
const EASE = [0.22, 1, 0.36, 1] as const;

export function FinalCta() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const glow = useTransform(scrollYProgress, [0, 1], [0.25, 1]);
  const lift = useTransform(scrollYProgress, [0, 1], ["18%", "0%"]);
  const videos = PLANS.free.limits.videos;

  return (
    <section ref={ref} aria-labelledby="cta-title" className="relative isolate overflow-hidden px-5 pt-36 pb-40 text-center sm:px-8 sm:pt-48 sm:pb-52">
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ opacity: glow, y: lift }}>
        <div
          className="absolute inset-x-0 bottom-0 h-full"
          style={{
            background:
              "radial-gradient(60% 70% at 50% 100%, rgba(255,77,26,.7), rgba(179,32,15,.32) 42%, transparent 74%), radial-gradient(38% 45% at 20% 100%, rgba(255,138,43,.32), transparent 70%), radial-gradient(38% 45% at 82% 100%, rgba(255,194,75,.2), transparent 70%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, rgba(255,138,43,.7) 30%, rgba(255,194,75,.8) 50%, rgba(255,77,26,.6) 70%, transparent)" }}
        />
      </motion.div>

      <h2 id="cta-title" className="display mx-auto max-w-[14ch] text-[clamp(44px,7.4vw,108px)] leading-[0.95] tracking-[-0.045em]">
        {WORDS.map((w, i) => (
          <span key={i}>
            <motion.span
              className="fire-text inline-block pb-[0.08em]"
              initial={{ opacity: 0, y: "0.35em", filter: "blur(12px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ delay: i * 0.07, duration: 0.8, ease: EASE }}
            >
              {w}
            </motion.span>
            {i < WORDS.length - 1 ? " " : null}
          </span>
        ))}
      </h2>
      <motion.div
        className="mt-12 flex flex-col items-center gap-5"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.8 }}
        transition={{ delay: 0.45, duration: 0.7, ease: EASE }}
      >
        <FireLink href="/signup" size="lg">
          Start free
        </FireLink>
        <p className="text-[15px] text-foreground/80">
          {videos} videos free. No card needed.
        </p>
      </motion.div>
    </section>
  );
}
