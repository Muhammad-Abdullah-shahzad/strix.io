"use client";

/** Phones: the 30 days as one list, a date rail on the left and the day's video on the right. */
import { motion, useReducedMotion } from "motion/react";
import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { addDays, dayWords, DAYS_SHOWN } from "./calendar-model";
import { DayBody, dayLabel } from "./day-card";

const EASE = [0.22, 1, 0.36, 1] as const;

export function AgendaList({
  today,
  entries,
  settings,
  planning,
  writing,
  fresh,
  onOpen,
}: {
  today: string;
  entries: Map<string, CalendarEntry>;
  settings: CalendarSettings | null;
  planning: boolean;
  /** The days the AI is writing right now. */
  writing: ReadonlySet<string>;
  fresh: ReadonlySet<string>;
  onOpen: (date: string) => void;
}) {
  const reduce = useReducedMotion();
  const dates = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));
  let freshSeen = 0;
  return (
    <ol aria-label="Your next 30 days" className="flex flex-col">
      {dates.map((date, i) => {
        const entry = entries.get(date);
        const words = dayWords(date);
        const newMonth = i === 0 || words.number === 1;
        const isFresh = !!entry && fresh.has(entry.id);
        const delay = isFresh ? Math.min(1.2, freshSeen++ * 0.05) : 0;
        return (
          <li key={date}>
            {newMonth && (
              <p className="pt-5 pb-2 text-[12px] font-semibold tracking-[0.08em] text-muted-foreground uppercase first:pt-0">
                {words.monthLong}
              </p>
            )}
            <motion.button
              type="button"
              onClick={() => onOpen(date)}
              aria-label={dayLabel(words.full, entry, settings)}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                ease: EASE,
                delay: reduce ? 0 : delay || Math.min(0.4, i * 0.015),
              }}
              className="flex w-full items-stretch gap-3 border-b border-border/70 py-3 text-left outline-none focus-visible:rounded-[12px] focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]"
            >
              <span className="flex w-11 shrink-0 flex-col items-center pt-0.5">
                <span
                  className={cn(
                    "text-[11px] font-semibold uppercase",
                    i === 0 ? "text-orange-ink" : "text-muted-foreground",
                  )}
                >
                  {i === 0 ? "Today" : words.short}
                </span>
                <span
                  className={cn(
                    "display text-[22px] leading-tight tabular-nums",
                    i === 0 && "text-orange-ink",
                  )}
                >
                  {words.number}
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col rounded-[12px] border border-border bg-white px-3 py-2.5">
                {entry ? (
                  <DayBody entry={entry} settings={settings} />
                ) : planning && writing.has(date) ? (
                  <span aria-hidden className="flex flex-col gap-1.5 py-1">
                    <span className="skeleton h-2.5 w-[80%] rounded-full" />
                    <span className="skeleton h-2.5 w-[50%] rounded-full" />
                  </span>
                ) : (
                  <span className="py-1 text-[13px] font-medium text-orange-ink">Add a video</span>
                )}
              </span>
            </motion.button>
          </li>
        );
      })}
    </ol>
  );
}
