"use client";

/**
 * The month's filter (owner, 2026-12-15: "more interactive"): a row of chips over the month, each with
 * its count over the next 30 days. Picking one fades every day it doesn't keep, so "Ready" or "Open
 * days" stand out at a glance. Only chips with something in them show.
 */
import { motion } from "motion/react";
import type { CalendarEntry } from "@strix/shared";
import { cn } from "@/lib/utils";
import { addDays, DAYS_SHOWN } from "./calendar-model";

export type CalendarFilter = "all" | "planned" | "making" | "ready" | "live" | "problem" | "open";

const FILTERS: Array<{
  id: Exclude<CalendarFilter, "all">;
  label: string;
  keeps: (e: CalendarEntry | undefined) => boolean;
}> = [
  { id: "planned", label: "Planned", keeps: (e) => e?.status === "planned" },
  { id: "making", label: "Making", keeps: (e) => e?.status === "making" },
  { id: "ready", label: "Ready", keeps: (e) => e?.status === "ready" },
  { id: "live", label: "On YouTube", keeps: (e) => e?.status === "scheduled" || e?.status === "published" },
  { id: "problem", label: "Needs a look", keeps: (e) => e?.status === "failed" || e?.status === "missed" },
  { id: "open", label: "Open days", keeps: (e) => !e },
];

/** Each filter's days over the next 30 days, from today. */
export function filterDays(
  entries: Map<string, CalendarEntry>,
  today: string,
  todayGone: boolean,
): Record<Exclude<CalendarFilter, "all">, ReadonlySet<string>> {
  const dates = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));
  const out = {} as Record<Exclude<CalendarFilter, "all">, Set<string>>;
  for (const f of FILTERS) {
    out[f.id] = new Set(
      dates.filter((d) => {
        const e = entries.get(d);
        // Today with its post time gone can't take a new video.
        if (f.id === "open" && d === today && todayGone) return false;
        return f.keeps(e);
      }),
    );
  }
  return out;
}

export function FilterChips({
  value,
  onChange,
  days,
}: {
  value: CalendarFilter;
  onChange: (f: CalendarFilter) => void;
  days: Record<Exclude<CalendarFilter, "all">, ReadonlySet<string>>;
}) {
  const chips = [
    { id: "all" as const, label: "All days", count: null },
    ...FILTERS.filter((f) => days[f.id].size > 0).map((f) => ({
      id: f.id,
      label: f.label,
      count: days[f.id].size,
    })),
  ];
  return (
    <div role="group" aria-label="Show" className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => {
        const on = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on && c.id !== "all" ? "all" : c.id)}
            className={cn(
              "relative inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold outline-none transition-colors duration-200 focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]",
              on
                ? "border-transparent text-white"
                : "border-border bg-white text-foreground/80 hover:border-[#c5d2ee] hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId="calendar-filter"
                aria-hidden
                className="absolute inset-0 rounded-full bg-ink"
                transition={{ type: "spring", stiffness: 420, damping: 36 }}
              />
            )}
            <span className="relative">{c.label}</span>
            {c.count !== null && (
              <span
                className={cn(
                  "relative text-[12px] tabular-nums",
                  on ? "text-white/70" : "text-muted-foreground",
                )}
              >
                {c.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
