"use client";

/** The next seven days of the calendar in one row: each day's topic and where its video stands. */
import Link from "next/link";
import { motion } from "motion/react";
import type { CalendarView } from "@strix/shared";
import { cn } from "@/lib/utils";
import { addDays, browserZone, byDate, dayWords, todayIn } from "@/components/calendar/calendar-model";
import { StatusMark } from "@/components/calendar/status-mark";
import { Skeleton } from "@/components/ui/skeleton";

export function WeekStrip({ calendar, loading }: { calendar: CalendarView | undefined; loading: boolean }) {
  const zone = calendar?.settings?.timezone ?? browserZone();
  const today = todayIn(zone);
  const entries = byDate(calendar);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <section
      aria-labelledby="home-week"
      className="flex min-w-0 items-stretch gap-3 rounded-[22px] border border-border bg-white py-3 pr-3 pl-5 shadow-[0_1px_2px_rgb(11_20_48/3%),0_12px_32px_-22px_rgb(11_20_48/16%)]"
    >
      <div className="flex w-[104px] shrink-0 flex-col justify-center pr-3">
        <h2 id="home-week" className="display text-[15px] leading-tight whitespace-nowrap text-foreground">
          Next 7 days
        </h2>
        <p className="mt-0.5 text-[12px] text-muted-foreground tabular-nums">
          {days.filter((d) => entries.has(d)).length} planned
        </p>
      </div>
      <ol className="grid min-w-0 flex-1 grid-cols-4 gap-1.5 sm:grid-cols-7">
        {days.map((date, i) => {
          const e = entries.get(date);
          const w = dayWords(date);
          return (
            <motion.li
              key={date}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 + i * 0.04 }}
              className={cn("min-w-0", i > 3 && "hidden sm:block")}
            >
              <Link
                href="/calendar"
                aria-label={`${w.full}: ${e ? e.topic : "nothing planned"}`}
                className={cn(
                  "flex h-full min-h-[64px] flex-col justify-between gap-1 rounded-[12px] px-2.5 py-2 outline-none transition-colors duration-200 hover:bg-orange-soft/35 focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.25)]",
                  i === 0 ? "bg-orange-soft/45" : "bg-[#f3f7ff]",
                )}
              >
                <span className="flex items-baseline justify-between gap-1">
                  <span
                    className={cn(
                      "text-[11.5px] font-semibold",
                      i === 0 ? "text-orange-ink" : "text-muted-foreground",
                    )}
                  >
                    {i === 0 ? "Today" : w.short} <span className="tabular-nums">{w.number}</span>
                  </span>
                  {e && (
                    <StatusMark
                      status={e.status}
                      className="[&>span:last-child]:hidden xl:[&>span:last-child]:inline-grid"
                    />
                  )}
                </span>
                {loading ? (
                  <Skeleton className="h-3 w-[80%] rounded-full" />
                ) : (
                  <span
                    className={cn(
                      "truncate text-[12.5px] leading-snug",
                      e ? "font-medium text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {e ? e.topic : "Open"}
                  </span>
                )}
              </Link>
            </motion.li>
          );
        })}
      </ol>
      <Link
        href="/calendar"
        aria-label="Open the calendar"
        className="inline-grid size-9 shrink-0 place-items-center self-center rounded-full border border-border bg-white text-foreground outline-none transition-[border-color,background-color,box-shadow] duration-200 hover:border-orange/45 hover:bg-orange-soft/30 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.22)]"
      >
        <svg
          aria-hidden
          viewBox="0 0 12 12"
          className="size-[11px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4.5 2.5 8 6 4.5 9.5" />
        </svg>
      </Link>
    </section>
  );
}
