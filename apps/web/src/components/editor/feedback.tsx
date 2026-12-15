"use client";

/**
 * In-place feedback (owner's rule: no toasts). A button's label changes ("Copied"), an error
 * appears next to the control that caused it, and every change moves.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { copyText } from "./video-utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Text that slides when it changes (a button label, a status line). */
export function SwapText({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn("relative inline-grid overflow-hidden", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={children}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE }}
          className="whitespace-nowrap"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** A line that animates in and out: errors and short confirmations next to a control. */
export function InlineMessage({
  message,
  tone = "error",
  className,
}: {
  message: string | null;
  tone?: "error" | "muted";
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          key={message}
          role={tone === "error" ? "alert" : "status"}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className={cn(
            "overflow-hidden text-sm text-pretty",
            tone === "error" ? "text-destructive" : "text-muted-foreground",
            className,
          )}
        >
          <span className="block pt-1.5">{message}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/** A label that says something for a moment, then goes back ("Copied" → "Copy"). */
export function useFlash(ms = 1500): [string | null, (text: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return [
    text,
    (next: string) => {
      setText(next);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setText(null), ms);
    },
  ];
}

/** "Copy" that turns into "Copied" for 1.5 s (or "Couldn't copy"). */
export function CopyButton({
  text,
  label = "Copy",
  what,
  className,
  variant = "outline",
}: {
  text: string;
  label?: string;
  /** For the accessible name: "Copy title". */
  what: string;
  className?: string;
  variant?: "outline" | "ghost" | "secondary";
}) {
  const [flash, setFlash] = useFlash();
  return (
    <Button
      variant={variant}
      size="sm"
      className={className}
      aria-label={flash ?? `Copy ${what}`}
      onClick={async () => setFlash((await copyText(text)) ? "Copied" : "Couldn't copy")}
    >
      <SwapText>{flash ?? label}</SwapText>
    </Button>
  );
}
