"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

export const PRIMARY =
  "fire inline-flex h-12 min-w-[148px] shrink-0 items-center justify-center rounded-full px-7 text-[15px] font-semibold outline-none transition-[filter,opacity] duration-200 hover:brightness-105 focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 focus-visible:ring-offset-white";
export const SECONDARY =
  "inline-flex h-12 shrink-0 items-center justify-center rounded-full border border-input bg-white px-5 text-[14.5px] font-semibold text-foreground outline-none transition-colors hover:border-orange/45 hover:bg-accent focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-50";
export const QUIET =
  "inline-flex h-12 shrink-0 items-center rounded-full px-4 text-[14.5px] font-medium text-muted-foreground outline-none transition-colors hover:bg-sand hover:text-foreground focus-visible:ring-2 focus-visible:ring-orange disabled:opacity-50";

/* ---------- Pieces shared by the steps ---------- */

/** A step's question: a plain title and one line under it, then the answer. */
export function Question({
  title,
  line,
  children,
}: {
  title: React.ReactNode;
  line?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <h1 className="display text-[clamp(26px,3vw,36px)] leading-[1.1] text-balance text-foreground">
        {title}
      </h1>
      {line && (
        <p className="mt-2.5 max-w-[60ch] text-[15.5px] leading-snug text-pretty text-muted-foreground">
          {line}
        </p>
      )}
      <div className="mt-8 flex flex-1 flex-col">{children}</div>
    </div>
  );
}

/**
 * The foot of every step: Back on the left, Continue on the right, on a thin rule. Enter in the step
 * continues too. `extra` sits beside Continue (another way on).
 */
export function Actions({
  onNext,
  onBack,
  nextLabel = "Continue",
  disabled,
  note,
  extra,
}: {
  onNext?: () => void;
  onBack?: () => void;
  nextLabel?: string;
  disabled?: boolean;
  /** A line beside the buttons (what's missing). */
  note?: string | null;
  extra?: React.ReactNode;
}) {
  return (
    <div className="mt-auto pt-10">
      <div className="flex flex-wrap items-center gap-3 pt-2">
        {onBack && (
          <button type="button" onClick={onBack} className={QUIET}>
            Back
          </button>
        )}
        <AnimatePresence initial={false}>
          {note && (
            <motion.span
              key={note}
              role="status"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="text-[14px] text-orange-ink"
            >
              {note}
            </motion.span>
          )}
        </AnimatePresence>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
          {extra}
          {onNext && (
            <motion.button
              type="button"
              onClick={onNext}
              aria-disabled={disabled || undefined}
              whileTap={disabled ? undefined : { scale: 0.97 }}
              transition={SPRING}
              className={cn(PRIMARY, disabled && "opacity-55")}
            >
              <SwapText value={nextLabel} />
            </motion.button>
          )}
        </div>
      </div>
    </div>
  );
}
