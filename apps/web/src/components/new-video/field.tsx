"use client";

import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { EASE } from "./motion";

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
    <div className={cn("grid gap-x-6 gap-y-1.5 sm:grid-cols-[128px_minmax(0,1fr)]", className)}>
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
              className="overflow-clip text-[13.5px] text-muted-foreground"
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

/** The More options sections, in order (advanced-dialog.tsx lists them beside the settings). */
export const OPTION_GROUPS = [
  "Story",
  "Captions",
  "Music",
  "Ending and research",
  "Keywords",
  "Brand",
] as const;

/** The anchor id of a section, for the dialog's list. */
export const groupId = (title: string) => `adv-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;

/** A titled group of options: a soft tinted card, its title above the rows. */
export function OptionGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section
      id={groupId(title)}
      data-group={title}
      aria-label={title}
      className="grid scroll-mt-2 gap-5 rounded-[20px] bg-sand/45 p-5 sm:p-6"
    >
      <h3 className="text-[16px] font-semibold text-foreground">{title}</h3>
      <div className="grid gap-5">{children}</div>
    </section>
  );
}
