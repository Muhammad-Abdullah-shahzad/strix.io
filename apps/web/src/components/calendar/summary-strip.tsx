"use client";

/**
 * The month at a glance, over the sheet: how many of the 30 days are planned (with its slim bar), how
 * many videos are made and on YouTube, and the next post, which opens its day. Tinted tiles, no lines.
 */
import { motion, useReducedMotion } from "motion/react";
import type { CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { DAYS_SHOWN, timeOf, timeWords, whenWords, type MonthSummary } from "./calendar-model";

const EASE = [0.22, 1, 0.36, 1] as const;
const TILE = "flex min-w-0 flex-col justify-between gap-2 rounded-[16px] bg-[#f3f6fc] px-3.5 py-3 sm:px-4";

export function SummaryStrip({
  summary,
  settings,
  today,
  onNext,
}: {
  summary: MonthSummary;
  settings: CalendarSettings | null;
  today: string;
  onNext: (date: string) => void;
}) {
  const reduce = useReducedMotion();
  const { planned, made, posted, next } = summary;
  const tiles = [
    <div key="planned" className={TILE}>
      <p className="text-[12px] font-semibold text-muted-foreground">Planned</p>
      <div>
        <p className="text-[13px] text-muted-foreground sm:text-[15px]">
          <span className="display text-[24px] leading-none text-foreground tabular-nums">{planned}</span> of{" "}
          {DAYS_SHOWN}
          <span className="hidden sm:inline"> days</span>
        </p>
        <span
          role="meter"
          aria-label="Days planned"
          aria-valuemin={0}
          aria-valuemax={DAYS_SHOWN}
          aria-valuenow={planned}
          className="relative mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-[#e0e7f6]"
        >
          <motion.span
            className="fire-bar absolute inset-y-0 left-0 rounded-full"
            initial={{ width: reduce ? `${(planned / DAYS_SHOWN) * 100}%` : 0 }}
            animate={{ width: `${(planned / DAYS_SHOWN) * 100}%` }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
          />
        </span>
      </div>
    </div>,
    <Count key="made" label="Made" value={made} words={made === 1 ? "video" : "videos"} />,
    <Count key="posted" label="On YouTube" value={posted} words={posted === 1 ? "video" : "videos"} />,
    next ? (
      <button
        key="next"
        type="button"
        onClick={() => onNext(next.date)}
        className={cn(
          TILE,
          "text-left outline-none transition-colors hover:bg-[#e9eefa] focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.3)]",
        )}
      >
        <p className="text-[12px] font-semibold text-muted-foreground">
          Next post · {whenWords(next.date, today)}, {timeWords(timeOf(next, settings))}
        </p>
        <p className="line-clamp-2 text-[14px] leading-snug font-semibold text-foreground">{next.topic}</p>
      </button>
    ) : (
      <div key="next" className={TILE}>
        <p className="text-[12px] font-semibold text-muted-foreground">Next post</p>
        <p className="text-[14px] text-muted-foreground">Nothing on its way yet.</p>
      </div>
    ),
  ];
  return (
    <div className="grid grid-cols-3 gap-2 lg:grid-cols-[1.15fr_0.8fr_0.8fr_1.6fr]">
      {tiles.map((t, i) => (
        <motion.div
          key={i}
          className={cn("grid", i === 3 && "col-span-3 lg:col-span-1")}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE, delay: 0.05 + i * 0.05 }}
        >
          {t}
        </motion.div>
      ))}
    </div>
  );
}

function Count({ label, value, words }: { label: string; value: number; words: string }) {
  return (
    <div className={TILE}>
      <p className="text-[12px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-[13px] text-muted-foreground sm:text-[15px]">
        <span className="display text-[24px] leading-none text-foreground tabular-nums">{value}</span> {words}
      </p>
    </div>
  );
}
