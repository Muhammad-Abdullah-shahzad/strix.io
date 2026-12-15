"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { SwapText as SharedSwapText } from "@/components/motion/swap-text";
import { cn } from "@/lib/utils";

/** Quick ease-out used for every small state change on these screens. */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** Selections and small moves. */
export const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;
/** Things that change size (a banner opening into a form, a row closing). */
export const SOFT = { type: "spring", stiffness: 300, damping: 34 } as const;

/** A flag that turns itself off again: `flash()` → true for `ms`, then false. For "Saved", "Copied" and the like. */
export function useFlash(ms = 1600): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback(() => {
    setOn(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [ms]);
  return [on, flash];
}

/** Text that slides out as the new text slides in (button labels: "Save" → "Saving" → "Saved"). */
export function SwapText({ children, className }: { children: string; className?: string }) {
  return <SharedSwapText value={children} className={className} />;
}

/**
 * Open and close something by its height. With reduced motion it only fades.
 * Spread onto a motion element inside <AnimatePresence>.
 */
export function useCollapse(transition: object = SOFT) {
  const reduce = useReducedMotion();
  return reduce
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.15 },
      }
    : {
        initial: { opacity: 0, height: 0 },
        animate: { opacity: 1, height: "auto" },
        exit: { opacity: 0, height: 0 },
        transition,
      };
}

/** A line of feedback that opens and closes in place (errors next to what failed, notes after an action). */
export function InlineMessage({
  id,
  children,
  tone = "error",
  className,
}: {
  id?: string;
  children: React.ReactNode;
  tone?: "error" | "info";
  className?: string;
}) {
  const collapse = useCollapse({ duration: 0.22, ease: EASE });
  return (
    <AnimatePresence initial={false}>
      {children ? (
        <motion.div key="message" {...collapse} className="overflow-clip">
          <p
            id={id}
            role={tone === "error" ? "alert" : "status"}
            className={cn(
              "pt-2 text-[14px] text-pretty",
              tone === "error" ? "text-destructive" : "text-muted-foreground",
              className,
            )}
          >
            {children}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** A thin bar with a flame sweeping along it: "working on it", for waits with no known length. */
export function WorkingBar({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-[2px] overflow-hidden rounded-full bg-sand", className)} aria-hidden>
      <motion.div
        className="fire-bar absolute inset-y-0 w-1/3 rounded-full"
        initial={{ x: "-100%" }}
        animate={{ x: "300%" }}
        transition={{ duration: 1.3, ease: "easeInOut", repeat: Infinity }}
      />
    </div>
  );
}
