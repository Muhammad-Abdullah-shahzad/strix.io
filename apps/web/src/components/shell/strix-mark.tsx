"use client";

import { motion } from "motion/react";

/** The Strix owl: a dark head with two ember eyes that blink now and then. */
export function StrixMark({ className, blink = true }: { className?: string; blink?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path
        d="M6 9.5 9.5 4.5 13 8.5h6l3.5-4 3.5 5V20c0 5.2-4.5 9-10 9s-10-3.8-10-9V9.5Z"
        fill="#2A1F1A"
        stroke="rgba(255,160,100,.38)"
        strokeWidth="1"
      />
      <motion.g
        animate={blink ? { scaleY: [1, 1, 0.12, 1] } : undefined}
        transition={{ duration: 0.34, times: [0, 0.35, 0.6, 1], repeat: Infinity, repeatDelay: 6.5 }}
      >
        <circle cx="12" cy="15.5" r="3.4" fill="#FF8A2B" />
        <circle cx="20" cy="15.5" r="3.4" fill="#FF8A2B" />
        <circle cx="12.6" cy="14.8" r="1" fill="#FFE2B0" />
        <circle cx="20.6" cy="14.8" r="1" fill="#FFE2B0" />
      </motion.g>
    </svg>
  );
}
