"use client";

/** What the video is made from: a topic, the user's own script, or a product link. Three words, one underline. */
import { useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import type { SourceMode } from "./form-model";
import { SPRING } from "./motion";

const OPTIONS: Array<{ id: SourceMode; label: string }> = [
  { id: "topic", label: "Topic" },
  { id: "script", label: "My script" },
  { id: "product", label: "Product link" },
];

export function SourceSwitch({ value, onChange, className }: { value: SourceMode; onChange: (v: SourceMode) => void; className?: string }) {
  const reduce = useReducedMotion();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (from: number, step: number) => {
    const next = (from + step + OPTIONS.length) % OPTIONS.length;
    onChange(OPTIONS[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Make it from" className={cn("flex items-baseline gap-5", className)}>
      {OPTIONS.map((o, i) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                move(i, 1);
              } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                move(i, -1);
              }
            }}
            className={cn(
              "relative rounded-[6px] pb-1.5 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-orange",
              on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {on ? (
              <motion.span
                layoutId="nv-source-underline"
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-orange"
                transition={reduce ? { duration: 0 } : SPRING}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
