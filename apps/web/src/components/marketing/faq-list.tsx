"use client";

/**
 * The questions as an accordion: each answer opens in place under its question (CSS animates its
 * height); the plus turns into a minus. Closed answers are inert, so they're skipped by keyboard and
 * screen readers.
 */
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export function FaqList({ items }: { items: ReadonlyArray<{ q: string; a: string }> }) {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <ul className="divide-y divide-[rgb(35_80_255/12%)] border-y border-[rgb(35_80_255/12%)]">
      {items.map((item, i) => {
        const on = open === i;
        const btn = `${base}-q${i}`;
        const panel = `${base}-a${i}`;
        return (
          <li key={item.q}>
            <h3>
              <button
                id={btn}
                type="button"
                aria-expanded={on}
                aria-controls={panel}
                onClick={() => setOpen(on ? null : i)}
                className="group flex w-full items-center justify-between gap-6 py-6 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange"
              >
                <span className={cn("display text-[clamp(20px,2vw,26px)] leading-snug transition-colors duration-300", on ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
                  {item.q}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "relative grid size-10 shrink-0 place-items-center rounded-full transition-[background-color,transform] duration-300",
                    on ? "rotate-180 bg-primary text-white" : "bg-muted text-foreground group-hover:bg-orange-soft",
                  )}
                >
                  <span className="absolute h-[2px] w-3.5 rounded-full bg-current" />
                  <span className={cn("absolute h-3.5 w-[2px] rounded-full bg-current transition-transform duration-300", on && "scale-y-0")} />
                </span>
              </button>
            </h3>
            <div id={panel} role="region" aria-labelledby={btn} data-open={on ? "" : undefined} inert={!on} className="mk-answer">
              <div>
                <p className="max-w-[60ch] pb-7 text-[16.5px] leading-relaxed text-pretty text-muted-foreground">{item.a}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
