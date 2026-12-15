"use client";

import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { STATUS, formatOf, styleLabel, styleOf, timeOf, timeWords } from "./calendar-model";
import { StatusWord } from "./status-mark";

/**
 * What a day says about its video: topic, style, format, time and status. Shared by the grid and the
 * agenda. `dense` is the month grid's form: the status sits beside the day's number (the grid draws it),
 * so here it's the topic and, when the cell is tall enough, one line with the time (and the style when
 * the cell is too narrow for the day's picture, which shows the style).
 */
export function DayBody({
  entry,
  settings,
  dense = false,
  thumb,
}: {
  entry: CalendarEntry;
  settings: CalendarSettings | null;
  dense?: boolean;
  /** Dense only: the day's small picture, at the start of the time line when the cell is too narrow to show it beside the topic. */
  thumb?: React.ReactNode;
}) {
  const quiet = entry.status === "skipped" || entry.status === "missed";
  const style = styleOf(entry, settings);
  if (dense) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
        <p
          className={cn(
            "line-clamp-2 text-[12.5px] leading-[1.35] font-medium text-foreground [@container_(min-height:112px)]:line-clamp-3",
            quiet && "text-muted-foreground line-through decoration-[1.5px]",
          )}
        >
          {entry.topic}
        </p>
        {/* The picture beside it shows the style; the line keeps the time (and the style when there's no picture). */}
        <p className="mt-auto hidden items-center gap-1.5 text-[11px] leading-tight text-muted-foreground [@container_(min-height:84px)]:flex">
          {thumb && <span className="shrink-0 [@container_(min-width:136px)]:hidden">{thumb}</span>}
          <span className="shrink-0 tabular-nums">{timeWords(timeOf(entry, settings))}</span>
          {formatOf(entry, settings) === "long" && (
            <>
              <span aria-hidden>·</span>
              <span>Long</span>
            </>
          )}
          {!thumb && (
            <>
              <span aria-hidden className="[@container_(min-width:136px)]:hidden">
                ·
              </span>
              <span className="truncate [@container_(min-width:136px)]:hidden">{styleLabel(style)}</span>
            </>
          )}
        </p>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <StatusWord status={entry.status} />
      <p
        className={cn(
          "line-clamp-2 text-[13px] leading-[1.32] font-medium text-pretty text-foreground",
          quiet && "text-muted-foreground line-through decoration-[1.5px]",
        )}
      >
        {entry.topic}
      </p>
      <p className="mt-auto flex flex-wrap items-center gap-x-1.5 text-[11.5px] leading-tight text-muted-foreground">
        <span className="tabular-nums">{timeWords(timeOf(entry, settings))}</span>
        <span aria-hidden>·</span>
        <span className="truncate">{styleLabel(style)}</span>
        {formatOf(entry, settings) === "long" && (
          <>
            <span aria-hidden>·</span>
            <span>Long</span>
          </>
        )}
        {entry.productUrl && (
          <>
            <span aria-hidden>·</span>
            <span>Product</span>
          </>
        )}
      </p>
    </div>
  );
}

/** "Monday, December 14: Why Venice…, Planned, 6:00 PM, Cartoon story" for screen readers. */
export function dayLabel(
  full: string,
  entry: CalendarEntry | undefined,
  settings: CalendarSettings | null,
): string {
  if (!entry) return `${full}: nothing planned. Add a video.`;
  return `${full}: ${entry.topic}. ${STATUS[entry.status].word}, ${timeWords(timeOf(entry, settings))}, ${styleLabel(styleOf(entry, settings))}${entry.productUrl ? ", product day" : ""}.`;
}
