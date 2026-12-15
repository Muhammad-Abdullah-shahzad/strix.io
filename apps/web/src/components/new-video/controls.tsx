"use client";

/** Small controls of Make's settings: segmented choices, animated numbers, text lines. */
import { useEffect, useId, useRef } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/utils";
import { SPRING } from "./motion";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * A row of choices with one selection that slides between them. A radiogroup: arrow keys move
 * the choice, Home/End jump to the ends.
 */
export function Segmented<T extends string>({
  id,
  label,
  labelledBy,
  describedBy,
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  id?: string;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "md" | "lg";
}) {
  const layoutId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((o) => o.value === value);

  const onKey = (e: React.KeyboardEvent) => {
    const n = options.length;
    const i = Math.max(0, selected);
    const j =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? (i + 1) % n
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? (i - 1 + n) % n
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : -1;
    const next = options[j];
    if (j < 0 || !next) return;
    e.preventDefault();
    onChange(next.value);
    refs.current[j]?.focus();
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onKeyDown={onKey}
      className={cn(
        "inline-flex max-w-full flex-wrap gap-1 rounded-[14px] bg-sand/80 p-1 ring-1 ring-border backdrop-blur-sm",
        className,
      )}
    >
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (selected === -1 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "group relative rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-orange",
              size === "lg" ? "h-11 px-4 text-[15px]" : "h-9 px-3.5 text-[14px]",
            )}
          >
            {on && (
              <motion.span
                layoutId={`${layoutId}-on`}
                className="absolute inset-0 rounded-[10px] bg-card shadow-card ring-1 ring-orange/45"
                transition={SPRING}
              />
            )}
            <span
              className={cn(
                "relative whitespace-nowrap transition-colors duration-200",
                on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
              )}
            >
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A number that springs to each new value (jumps under reduced motion). */
export function AnimatedNumber({
  value,
  format = (n) => String(Math.round(n)),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 240, damping: 30 });
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduce]);
  const text = useTransform(spring, (v) => format(v));
  return <motion.span className={cn("tabular-nums", className)}>{text}</motion.span>;
}

/** A calm one-line text box for the drawer. */
export function TextLine({
  className,
  invalid,
  ...props
}: React.ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input
      {...props}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-11 w-full rounded-[12px] bg-card px-3.5 text-[15px] text-foreground shadow-[0_1px_2px_rgb(11_20_48/4%)] ring-1 ring-input outline-none",
        "transition-[box-shadow,background-color] duration-200 placeholder:text-muted-foreground/55",
        "hover:ring-foreground/25 focus:ring-2 focus:ring-orange/70",
        "aria-invalid:ring-2 aria-invalid:ring-destructive/70",
        className,
      )}
    />
  );
}
