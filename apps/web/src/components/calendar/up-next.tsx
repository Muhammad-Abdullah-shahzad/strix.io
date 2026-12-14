"use client";

/**
 * The next videos on the calendar as a short list: the first one lit, each with its time, day, style and
 * status. A row opens its day. While the AI plans, the rows that are coming are skeletons.
 */
import { motion } from "motion/react";
import type { CalendarEntry, CalendarView } from "@strix/shared";
import { cn } from "@/lib/utils";
import { StyleTag } from "@/components/editor/style-tag";
import { Panel } from "@/components/shell/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { dayWords, styleOf, timeOf, timeWords } from "./calendar-model";
import { StatusMark } from "./status-mark";

const EASE = [0.22, 1, 0.36, 1] as const;
const CHIP = "inline-flex h-7 items-center rounded-[8px] px-2 text-[11.5px] font-medium whitespace-nowrap tabular-nums";

export function UpNext({
  view,
  today,
  planning,
  onOpen,
}: {
  view: CalendarView;
  today: string;
  planning: boolean;
  onOpen: (date: string) => void;
}) {
  const coming = view.entries
    .filter((e) => e.date >= today && e.status !== "skipped" && e.status !== "missed" && e.status !== "published")
    .slice(0, 3);
  return (
    <Panel
      title="Up next"
      titleId="cal-next"
      aside={
        coming.length ? (
          <span className="text-[12.5px] text-muted-foreground tabular-nums">
            {view.entries.filter((e) => e.date >= today).length} planned
          </span>
        ) : null
      }
      className="h-full"
      bodyClassName="gap-2 pb-4"
    >
      {planning && !coming.length ? (
        [0, 1, 2].map((i) => <Skeleton key={i} className="min-h-[54px] flex-1 rounded-[14px]" />)
      ) : coming.length ? (
        <ol className="flex min-h-0 flex-1 flex-col gap-2">
          {coming.map((e, i) => (
            <Row key={e.id} entry={e} view={view} lead={i === 0} today={today} delay={i * 0.05} onOpen={onOpen} />
          ))}
        </ol>
      ) : (
        <div className="flex flex-1 flex-col justify-center rounded-[14px] bg-[#fbf6f0] px-4">
          <p className="text-[14px] font-semibold text-foreground">Nothing planned yet.</p>
          <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">
            Paste a product link on the right and Strix fills the days, or click any day above to add one.
          </p>
        </div>
      )}
    </Panel>
  );
}

function Row({
  entry,
  view,
  lead,
  today,
  delay,
  onOpen,
}: {
  entry: CalendarEntry;
  view: CalendarView;
  lead: boolean;
  today: string;
  delay: number;
  onOpen: (date: string) => void;
}) {
  const w = dayWords(entry.date);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE, delay }}
      className="min-h-0 flex-1"
    >
      <button
        type="button"
        onClick={() => onOpen(entry.date)}
        className={cn(
          "flex h-full w-full flex-col justify-center gap-1.5 rounded-[14px] border px-3.5 py-2 text-left outline-none transition-[border-color,box-shadow,background-color] duration-200 focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(237_114_7/0.22)]",
          lead
            ? "border-orange/35 bg-[linear-gradient(120deg,#ffe6cc,#ffd9b0)] hover:border-orange/60"
            : "border-border bg-white hover:border-orange/40",
        )}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-[13.5px] font-semibold text-foreground">{entry.topic}</span>
          <StatusMark status={entry.status} className={cn("shrink-0", lead && "rounded-full bg-white/80 px-2 py-0.5")} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-foreground">
          <span className={cn(CHIP, lead ? "bg-white/65" : "bg-[#f6efe7]")}>
            {entry.date === today ? "Today" : `${w.short} ${w.number}`}, {timeWords(timeOf(entry, view.settings))}
          </span>
          <span className={cn(CHIP, "min-w-0", lead ? "bg-white/65" : "bg-[#f6efe7]")}>
            <StyleTag style={styleOf(entry, view.settings)} />
          </span>
          {entry.productUrl && <span className={cn(CHIP, "bg-orange text-ink")}>Product</span>}
        </span>
      </button>
    </motion.li>
  );
}
