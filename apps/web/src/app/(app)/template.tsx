"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Each screen arrives out of a soft blur, rising a little inside the panel (reduced motion: a plain fade).
 * The blur is cleared at the end (`filter: none`), so the screen's own fixed and sticky parts behave.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14, filter: "blur(10px)" }}
      animate={
        reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }
      }
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
