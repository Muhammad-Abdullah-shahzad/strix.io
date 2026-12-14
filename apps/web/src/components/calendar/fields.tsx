"use client";

/** The calendar's small form pieces: a labelled field, a native select, a two-way choice. */
import { useId } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-10 w-full min-w-0 rounded-[10px] border border-input bg-white px-3 text-[14px] text-foreground outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/80 hover:border-orange/40 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(237_114_7/0.18)] aria-invalid:border-destructive disabled:opacity-60";

export function Field({
  label,
  hint,
  error,
  children,
  className,
  aside,
}: {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  /** Receives the id to put on the control and the ids that describe it. */
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => React.ReactNode;
  className?: string;
  aside?: React.ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold text-foreground">
          {label}
        </label>
        {aside}
      </div>
      {children({ id, describedBy, invalid: !!error })}
      {hint && (
        <p id={hintId} className="text-[12.5px] leading-snug text-muted-foreground">
          {hint}
        </p>
      )}
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={errId}
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-[12.5px] font-medium text-destructive"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A native select (keyboard and screen readers for free), dressed like the inputs. */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={cn(inputClass, "appearance-none pr-9", className)}>
        {children}
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-2 -translate-y-[70%] rotate-45 border-r-[1.75px] border-b-[1.75px] border-muted-foreground"
      />
    </span>
  );
}

/** Two or three options in a row; the chosen one carries an orange-lit pill that slides between them. */
export function Choice<T extends string>({
  value,
  options,
  onChange,
  name,
  label,
  invalid,
  describedBy,
}: {
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  name: string;
  label: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={cn(
        "relative inline-flex h-10 self-start rounded-[11px] border bg-sand/45 p-[3px]",
        invalid ? "border-destructive" : "border-border",
      )}
    >
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const i = options.findIndex((x) => x.value === o.value);
              const next =
                e.key === "ArrowRight" || e.key === "ArrowDown"
                  ? options[(i + 1) % options.length]
                  : e.key === "ArrowLeft" || e.key === "ArrowUp"
                    ? options[(i - 1 + options.length) % options.length]
                    : null;
              if (next) {
                e.preventDefault();
                onChange(next.value);
                (
                  e.currentTarget.parentElement?.querySelector(
                    `[data-v="${next.value}"]`,
                  ) as HTMLButtonElement | null
                )?.focus();
              }
            }}
            tabIndex={on || (value === null && o === options[0]) ? 0 : -1}
            data-v={o.value}
            className={cn(
              "relative min-w-[64px] rounded-[8px] px-3.5 text-[13.5px] font-medium outline-none transition-colors duration-200 focus-visible:shadow-[0_0_0_3px_rgb(237_114_7/0.3)]",
              on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId={`choice-${name}`}
                className="absolute inset-0 rounded-[8px] bg-white shadow-[0_1px_2px_rgb(27_18_12/0.08),0_0_0_1px_rgb(237_114_7/0.35)]"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
