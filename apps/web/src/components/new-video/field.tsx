"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "./motion";

export const EASE_OUT = EASE;

/** ids for a control's hint and error text, joined for aria-describedby. */
export function describedBy(
  id: string,
  opts: { hint?: boolean; error?: string | undefined },
): string | undefined {
  const ids = [opts.hint ? `${id}-hint` : null, opts.error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

/** An inline error that slides open next to what's wrong and closes again when fixed. */
export function FieldError({
  id,
  children,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {children ? (
        <motion.p
          key="error"
          id={id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className={cn("overflow-clip text-[14px] text-destructive", className)}
        >
          <span className="block pt-1.5">{children}</span>
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * One setting in the More options drawer: the label on the left, the control on the right,
 * a quiet hint or the error under the control.
 */
export function OptionRow({
  id,
  label,
  labelId,
  hint,
  error,
  aside,
  children,
  className,
}: {
  /** The control's id: the label points at it, and hint/error ids hang off it. */
  id: string;
  label: string;
  /** For groups (radiogroups, sliders) labelled by id instead of a <label for>. */
  labelId?: string;
  hint?: React.ReactNode;
  error?: string | undefined;
  /** At the right of the control row (a counter, a value). */
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-x-6 gap-y-1.5 sm:grid-cols-[132px_minmax(0,1fr)]", className)}>
      {labelId ? (
        <span id={labelId} className="pt-2.5 text-[15px] text-muted-foreground">
          {label}
        </span>
      ) : (
        <label htmlFor={id} className="pt-2.5 text-[15px] text-muted-foreground">
          {label}
        </label>
      )}
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          {children}
          {aside && <span className="text-[13px] text-muted-foreground tabular-nums">{aside}</span>}
        </div>
        <AnimatePresence initial={false}>
          {hint && !error && (
            <motion.p
              key="hint"
              id={`${id}-hint`}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="overflow-clip text-[13.5px] text-muted-foreground/85"
            >
              <span className="block pt-1.5">{hint}</span>
            </motion.p>
          )}
        </AnimatePresence>
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </div>
    </div>
  );
}

/** A titled group of options in the drawer. */
export function OptionGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="grid gap-4">
      <h3 className="display text-[20px] text-foreground">{title}</h3>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}
