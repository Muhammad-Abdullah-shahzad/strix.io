"use client";

import { motion } from "motion/react";
import type { CalendarEntryStatus } from "@strix/shared";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { STATUS } from "./calendar-model";

/** A day's status: a colour mark and its word (never colour alone). "Making" breathes while it works. */
export function StatusMark({
  status,
  className,
  size = "sm",
}: {
  status: CalendarEntryStatus;
  className?: string;
  size?: "sm" | "md";
}) {
  const look = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-medium whitespace-nowrap",
        size === "sm" ? "text-[11.5px]" : "text-[13px]",
        className,
      )}
      style={{ color: look.text }}
    >
      <span className="relative inline-grid size-[9px] place-items-center" aria-hidden>
        {status === "making" && (
          <motion.span
            className="absolute inset-0 rounded-full"
            style={{ background: look.color }}
            initial={{ opacity: 0.5, scale: 1 }}
            animate={{ opacity: [0.5, 0, 0.5], scale: [1, 2.2, 1] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
        <span
          className="relative size-[9px] rounded-full"
          style={look.solid ? { background: look.color } : { boxShadow: `inset 0 0 0 1.75px ${look.color}` }}
        />
      </span>
      <SwapText value={look.word} />
    </span>
  );
}

/**
 * The calendar's quiet form (owner, 2026-12-15: no coloured lines or dots in the calendar): a grey word,
 * shown only when there is news; a planned day says nothing. Failed is the one red word.
 */
export function StatusWord({ status, className }: { status: CalendarEntryStatus; className?: string }) {
  if (status === "planned") return null;
  const failed = status === "failed";
  return (
    <motion.span
      className={cn(
        "inline-flex w-fit rounded-full px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap",
        failed ? "bg-destructive/10 text-destructive" : "bg-[#eff1f6] text-foreground/70",
        className,
      )}
      animate={status === "making" ? { opacity: [1, 0.45, 1] } : { opacity: 1 }}
      transition={
        status === "making" ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }
      }
    >
      {STATUS[status].word}
    </motion.span>
  );
}
