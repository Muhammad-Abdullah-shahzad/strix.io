"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const;

/* ---------- Pieces shared by the steps ---------- */

/** A step's question in big fire-lit display type, one plain line under it, then the answer. */
export function Question({
  title,
  line,
  children,
  wide,
}: {
  title: React.ReactNode;
  line?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={cn(wide ? "max-w-[1100px]" : "max-w-[900px]")}>
      <h1 className="display fire-text pb-2 text-[clamp(40px,5.6vw,84px)] leading-[1.0]">{title}</h1>
      {line && (
        <p className="mt-4 max-w-[58ch] text-[clamp(17px,1.4vw,20px)] text-pretty text-muted-foreground">
          {line}
        </p>
      )}
      <div className="mt-12">{children}</div>
    </div>
  );
}

/** Continue (fire) and Back, under every answer. Enter in the step continues too. */
export function Actions({
  onNext,
  onBack,
  nextLabel = "Continue",
  disabled,
  note,
}: {
  onNext: () => void;
  onBack?: () => void;
  nextLabel?: string;
  disabled?: boolean;
  /** A line beside the buttons (what's missing). */
  note?: string | null;
}) {
  return (
    <div className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-3">
      <motion.button
        type="button"
        onClick={onNext}
        aria-disabled={disabled || undefined}
        whileHover={disabled ? undefined : { scale: 1.02 }}
        whileTap={disabled ? undefined : { scale: 0.97 }}
        transition={SPRING}
        className={cn(
          "fire display h-[60px] min-w-[170px] rounded-[18px] px-9 text-[20px] outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-4 focus-visible:ring-offset-background",
          disabled && "opacity-55",
        )}
      >
        <SwapText value={nextLabel} />
      </motion.button>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="rounded-[8px] text-[16px] text-muted-foreground underline decoration-ink/20 underline-offset-[6px] outline-none transition-colors hover:text-foreground hover:decoration-orange focus-visible:ring-2 focus-visible:ring-orange"
        >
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
            className="text-[15px] text-orange-ink"
          >
            {note}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
