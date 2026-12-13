"use client";

/** Small controls of the New Video stage: sentence tokens, segmented choices, animated numbers, text lines. */
import { useEffect, useId, useRef } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import { EASE, SPRING } from "./motion";

/** An underlined word in the settings sentence; it opens its picker in place. */
export function Token({
  id,
  open,
  invalid,
  shake = 0,
  onToggle,
  label,
  controls,
  describedBy,
  children,
}: {
  id?: string;
  open: boolean;
  describedBy?: string;
  invalid?: boolean;
  /** Bumped to shake the token when its setting needs fixing. */
  shake?: number;
  onToggle: () => void;
  /** What the token sets, for screen readers ("Style"). */
  label: string;
  controls: string;
  children: string;
}) {
  return (
    <motion.button
      id={id}
      type="button"
      layout
      transition={SPRING}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`${label}: ${children}`}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onClick={onToggle}
      className="relative mx-[3px] inline-flex rounded-[10px] px-[7px] font-medium text-foreground outline-none transition-colors duration-200 hover:bg-raised/80 focus-visible:ring-2 focus-visible:ring-glow"
    >
      <motion.span
        key={shake}
        className="inline-grid"
        animate={shake ? { x: [0, -8, 7, -5, 3, 0] } : undefined}
        transition={{ duration: 0.4 }}
      >
        <SwapText value={children} />
      </motion.span>
      <motion.span
        aria-hidden
        className="absolute inset-x-[7px] bottom-[5px] h-[2px] origin-left rounded-full"
        initial={false}
        animate={{
          backgroundColor: invalid ? "#FF3B5C" : open ? "#FF4D1A" : "rgba(255,138,43,.6)",
          scaleX: open || invalid ? 1 : 0.86,
          boxShadow: open
            ? "0 0 12px 1px rgba(255,77,26,.8)"
            : invalid
              ? "0 0 10px 0px rgba(255,59,92,.6)"
              : "0 0 6px 0px rgba(255,100,30,.25)",
        }}
        transition={{ duration: 0.25, ease: EASE }}
      />
    </motion.button>
  );
}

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
        "inline-flex max-w-full flex-wrap gap-1 rounded-[14px] bg-card/85 p-1 ring-1 ring-border backdrop-blur-sm",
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
              "group relative rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-glow",
              size === "lg" ? "h-11 px-4 text-[15px]" : "h-9 px-3.5 text-[14px]",
            )}
          >
            {on && (
              <motion.span
                layoutId={`${layoutId}-on`}
                className="absolute inset-0 rounded-[10px] bg-raised ring-1 ring-flame/40 shadow-[0_0_20px_-8px_rgba(255,77,26,.75)]"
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
        "h-11 w-full rounded-[12px] bg-card/85 px-3.5 text-[15px] text-foreground ring-1 ring-border backdrop-blur-sm outline-none",
        "transition-[box-shadow,background-color] duration-200 placeholder:text-muted-foreground/55",
        "hover:ring-[rgba(255,180,140,.24)] focus:bg-card focus:ring-2 focus:ring-flame/60",
        "aria-invalid:ring-2 aria-invalid:ring-destructive/70",
        className,
      )}
    />
  );
}
