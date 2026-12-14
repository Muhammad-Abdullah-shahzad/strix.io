"use client";

/**
 * Extra warmth on top of the page's own gradients (globals.css `body::before`, which already holds the
 * sunrise). At rest it is invisible, so the light doesn't double up; `heat` (0–1) brings in a soft orange
 * bloom from the bottom edge while something is happening (a video being made, a form sending).
 * No particles, sparks or glows: just the light.
 */
import { motion } from "motion/react";

export function EmberField({ heat = 0.5 }: { heat?: number }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <motion.div
        className="absolute inset-x-0 bottom-0 h-[55vh]"
        style={{
          background: "radial-gradient(65% 70% at 50% 100%, rgb(35 80 255 / 14%), rgb(134 180 255 / 8%) 45%, rgb(243 247 255 / 0%) 75%)",
        }}
        initial={false}
        animate={{ opacity: Math.max(0, heat - 0.45) * 1.8 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
