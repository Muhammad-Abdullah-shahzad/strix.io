"use client";

/**
 * The orange light behind the top of every app page (phase-5.md §10; the layers are `.page-glow` and
 * `.page-glow-warm` in globals.css). It fades to white by about 360px and scrolls away with the page.
 * While a video is being made a warmer light comes in over it and breathes slowly. This replaced the
 * old EmberField behind the app.
 */
import { motion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

export function PageGlow({ busy }: { busy: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[380px] overflow-hidden">
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9, ease: EASE }}
      >
        <div className="page-glow" />
      </motion.div>
      <motion.div
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: busy ? 1 : 0 }}
        transition={{ duration: 1.4, ease: EASE }}
      >
        <div className="page-glow-warm" />
      </motion.div>
    </div>
  );
}
