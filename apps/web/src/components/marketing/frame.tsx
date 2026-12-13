"use client";

import { MotionConfig } from "motion/react";

/** Reduced motion is respected everywhere on the landing page (moves become fades). */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
