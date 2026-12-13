"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { SOFT } from "@/components/settings/feedback";

/**
 * Follows its content's height with a spring, so anything that grows or shrinks inside (a banner
 * opening into a form, an error line, a confirm strip) moves instead of jumping. Reduced motion: instant.
 */
export function AutoHeight({ children, className }: { children: React.ReactNode; className?: string }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={reduce ? { duration: 0 } : SOFT}
      style={{ overflow: "clip", overflowClipMargin: 8 }}
      className={className}
    >
      <div ref={inner} className={cn("relative")}>
        {children}
      </div>
    </motion.div>
  );
}
