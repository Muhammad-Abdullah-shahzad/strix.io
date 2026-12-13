"use client";

/**
 * The ember light behind every screen: a warm glow rising from the bottom edge. `heat` (0–1) follows
 * what the engine is doing: the glow burns brighter while a video is being made.
 * No particles or sparks (owner's call): just the glow.
 */
import { motion } from "motion/react";

export function EmberField({ heat = 0.5 }: { heat?: number }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <motion.div
        className="absolute inset-x-0 bottom-0 h-[70vh]"
        style={{
          background:
            "radial-gradient(60% 75% at 30% 100%, rgba(255,77,26,.42), rgba(179,32,15,.16) 42%, transparent 72%), radial-gradient(45% 55% at 82% 100%, rgba(255,138,43,.22), transparent 70%)",
        }}
        animate={{ opacity: 0.6 + heat * 0.4 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-px"
        style={{ background: "linear-gradient(90deg, transparent, rgba(255,138,43,.55) 30%, rgba(255,194,75,.6) 50%, rgba(255,77,26,.5) 70%, transparent)" }}
      />
    </div>
  );
}
