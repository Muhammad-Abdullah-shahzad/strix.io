"use client";

import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { worldColor } from "@/lib/worlds";
import { STATUS, formatOf, styleLabel, styleOf, timeOf, timeWords } from "./calendar-model";
import { StatusMark } from "./status-mark";

/**
 * What a day says about its video: topic, style, format, time and status. Shared by the grid and the
 * agenda. `dense` is the month grid's form: the status sits beside the day's number (the grid draws it),
 * so here it's the topic and, when the cell is tall enough, one line with the style and time.
 */
export function DayBody({
  entry,
  settings,
  dense = false,
}: {
  entry: CalendarEntry;
  settings: CalendarSettings | null;
  dense?: boolean;
}) {
  const quiet = entry.status === "skipped" || entry.status === "missed";
  const style = styleOf(entry, settings);
  if (dense) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <p
          className={cn(
            "line-clamp-2 text-[12.5px] leading-[1.3] font-medium text-foreground [@container_(min-height:108px)]:line-clamp-3",
            quiet && "text-muted-foreground line-through decoration-[1.5px]",
          )}
        >
          {entry.topic}
        </p>
        <p className="mt-auto hidden items-center gap-1.5 text-[11px] leading-tight text-muted-foreground [@container_(min-height:74px)]:flex">
          <span aria-hidden className="size-[7px] shrink-0 rounded-full" style={{ background: worldColor(style) }} />
          <span className="truncate">{styleLabel(style)}</span>
          <span className="ml-auto shrink-0 tabular-nums">{timeWords(timeOf(entry, settings))}</span>
        </p>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <StatusMark status={entry.status} />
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
          <span className="rounded-full bg-orange-soft px-1.5 py-px text-[10.5px] font-semibold text-orange-ink">
            Product
          </span>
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
