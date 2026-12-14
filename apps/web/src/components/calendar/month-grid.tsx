"use client";

/**
 * The desktop month: today's week to the week holding the 30th day, seven columns, sized to the room the
 * screen gives it (the weeks share the height; a taller cell shows the day's style and time too). A product
 * day carries an orange edge. Each day is a grid
 * cell (arrow keys move between days, Home/End to the week's ends, Enter opens the day). A day that can
 * still change is dragged to another day; it swaps with a day already there that can change too. The
 * keyboard alternative is "Move to…" in the day's panel.
 */
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { addDays, dayWords, isEditable, type GridDay } from "./calendar-model";
import { DayBody, dayLabel } from "./day-card";
import { StatusMark } from "./status-mark";

const EASE = [0.22, 1, 0.36, 1] as const;

interface Props {
  weeks: GridDay[][];
  entries: Map<string, CalendarEntry>;
  settings: CalendarSettings | null;
  /** The AI is writing: the days in `writing` show the skeleton of their topic. */
  planning: boolean;
  writing: ReadonlySet<string>;
  /** Days that just arrived (they rise in, one after another). */
  fresh: ReadonlySet<string>;
  openDate: string | null;
  onOpen: (date: string) => void;
  onMove: (id: string, date: string) => void;
}

export function MonthGrid({ weeks, entries, settings, planning, writing, fresh, openDate, onOpen, onMove }: Props) {
  const reduce = useReducedMotion();
  const days = useMemo(() => weeks.flat(), [weeks]);
  const index = useMemo(() => new Map(days.map((d, i) => [d.date, i])), [days]);
  const today = days.find((d) => d.today)?.date ?? days[0]!.date;
  const [focus, setFocus] = useState(today);
  const cells = useRef(new Map<string, HTMLDivElement>());
  const [drag, setDrag] = useState<{ id: string; from: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dragged = useRef(false);

  const canDrop = (date: string, id: string) => {
    const d = days[index.get(date) ?? -1];
    if (!d || d.past) return false;
    const there = entries.get(date);
    return !there || there.id === id || isEditable(there.status);
  };

  /** The day cell under the pointer, looking through the card being dragged. */
  const dayUnder = (x: number, y: number, id: string): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest(`[data-day-card="${id}"]`)) continue;
      const cell = el.closest("[data-drop-date]");
      if (cell) return cell.getAttribute("data-drop-date");
    }
    return null;
  };

  const go = (date: string) => {
    if (!index.has(date)) return;
    setFocus(date);
    cells.current.get(date)?.focus();
  };

  const onKey = (e: React.KeyboardEvent, date: string) => {
    const i = index.get(date)!;
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step) {
      e.preventDefault();
      go(addDays(date, step[e.key]!));
    } else if (e.key === "Home") {
      e.preventDefault();
      go(days[i - (i % 7)]!.date);
    } else if (e.key === "End") {
      e.preventDefault();
      go(days[i - (i % 7) + 6]!.date);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(date);
    }
  };

  const freshOrder = useMemo(
    () => [...days].filter((d) => fresh.has(entries.get(d.date)?.id ?? "")).map((d) => d.date),
    [days, fresh, entries],
  );

  return (
    <div
      role="grid"
      aria-label="Your next 30 days. Arrow keys move between days; Enter opens one."
      aria-rowcount={weeks.length + 1}
      className="flex flex-1 flex-col select-none"
    >
      <div role="row" className="grid shrink-0 grid-cols-7 gap-1.5 pb-1.5">
        {weeks[0]!.map((d) => (
          <div
            key={d.date}
            role="columnheader"
            className="px-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          >
            <abbr title={dayWords(d.date).long} className="no-underline">
              {dayWords(d.date).short}
            </abbr>
          </div>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5">
        {weeks.map((week, w) => (
          <div key={week[0]!.date} role="row" className="grid min-h-[66px] flex-1 grid-cols-7 gap-1.5">
            {week.map((d, k) => {
              const entry = entries.get(d.date);
              const words = dayWords(d.date);
              const draggable = !!entry && isEditable(entry.status) && !planning;
              const isOver = !!drag && over === d.date && d.date !== drag.from;
              const dropOk = isOver && canDrop(d.date, drag.id);
              const openSlot = !entry && !d.past;
              const firstOfMonth = words.number === 1;
              const freshAt = entry ? freshOrder.indexOf(d.date) : -1;
              return (
                <motion.div
                  key={d.date}
                  ref={(el) => {
                    if (el) cells.current.set(d.date, el);
                    else cells.current.delete(d.date);
                  }}
                  role="gridcell"
                  aria-selected={openDate === d.date}
                  aria-label={dayLabel(words.full, entry, settings)}
                  tabIndex={focus === d.date ? 0 : -1}
                  data-drop-date={d.date}
                  onFocus={() => setFocus(d.date)}
                  onKeyDown={(e) => onKey(e, d.date)}
                  onClick={() => {
                    if (dragged.current) return;
                    setFocus(d.date);
                    onOpen(d.date);
                  }}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.45,
                    ease: EASE,
                    delay: reduce ? 0 : Math.min(0.5, (w * 7 + k) * 0.012),
                  }}
                  style={{ zIndex: drag?.from === d.date ? 30 : undefined }}
                  className={cn(
                    "group relative flex min-h-0 cursor-pointer flex-col rounded-[12px] border bg-white px-2 pt-1.5 pb-1.5 text-left outline-none [container-type:size]",
                    "transition-[border-color,box-shadow,background-color] duration-200",
                    "focus-visible:border-orange focus-visible:shadow-[0_0_0_3px_rgb(35_80_255/0.22)]",
                    d.past
                      ? "border-border/60 bg-[#f8faff]"
                      : "border-border hover:border-orange/40 hover:shadow-[0_8px_22px_-16px_rgb(11_20_48/0.35)]",
                    d.beyond && !entry && "opacity-60",
                    openDate === d.date && "border-orange shadow-[0_0_0_3px_rgb(35_80_255/0.16)]",
                    isOver &&
                      (dropOk
                        ? "border-orange bg-orange-soft/40 shadow-[0_0_0_3px_rgb(35_80_255/0.25)]"
                        : "border-destructive/60 bg-destructive/5"),
                  )}
                >
                  {entry?.productUrl && (
                    <span aria-hidden className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-orange" />
                  )}
                  <div
                    className={cn("mb-1 flex shrink-0 items-center justify-between gap-1", d.past && "opacity-55")}
                  >
                    <span className="flex items-baseline gap-1.5">
                      <span
                        className={cn(
                          "display text-[15px] leading-none tabular-nums",
                          d.today ? "relative text-orange-ink" : "text-foreground",
                        )}
                      >
                        {words.number}
                        {d.today && (
                          <motion.span
                            layoutId={reduce ? undefined : "today-underline"}
                            className="absolute -bottom-1 left-0 h-[2.5px] w-full rounded-full bg-orange"
                          />
                        )}
                      </span>
                      {(firstOfMonth || (w === 0 && k === 0)) && (
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          {words.month}
                        </span>
                      )}
                      {d.today && <span className="text-[11px] font-semibold text-orange-ink">Today</span>}
                    </span>
                    {entry && <StatusMark status={entry.status} className="text-[11px]" />}
                  </div>

                  {entry ? (
                    <motion.div
                      data-day-card={entry.id}
                      layoutId={reduce ? undefined : `day-${entry.id}`}
                      layout={!reduce}
                      drag={draggable}
                      dragSnapToOrigin
                      dragMomentum={false}
                      whileDrag={{
                        scale: 1.05,
                        rotate: -1.2,
                        boxShadow: "0 18px 40px -16px rgb(11 20 48 / 0.45)",
                      }}
                      onDragStart={() => {
                        dragged.current = true;
                        setDrag({ id: entry.id, from: d.date });
                      }}
                      // info.point is in page coordinates; the page itself doesn't scroll (the frame's panel does).
                      onDrag={(_e, info) =>
                        setOver(dayUnder(info.point.x - scrollX, info.point.y - scrollY, entry.id))
                      }
                      onDragEnd={(_e, info) => {
                        const target = dayUnder(info.point.x - scrollX, info.point.y - scrollY, entry.id);
                        setDrag(null);
                        setOver(null);
                        if (target && target !== d.date && canDrop(target, entry.id))
                          onMove(entry.id, target);
                        setTimeout(() => (dragged.current = false), 50);
                      }}
                      initial={freshAt >= 0 && !reduce ? { opacity: 0, y: 12, scale: 0.97 } : false}
                      animate={{ opacity: d.past ? 0.6 : 1, y: 0, scale: 1 }}
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                        delay: freshAt >= 0 ? Math.min(1.2, freshAt * 0.04) : 0,
                      }}
                      className={cn(
                        "relative -mx-1 -mb-0.5 flex min-h-0 flex-1 flex-col rounded-[8px] bg-white px-1 pb-0.5",
                        draggable && "cursor-grab active:cursor-grabbing",
                      )}
                    >
                      <DayBody entry={entry} settings={settings} dense />
                    </motion.div>
                  ) : planning && openSlot && writing.has(d.date) ? (
                    <Writing order={index.get(d.date)!} reduce={!!reduce} />
                  ) : openSlot ? (
                    <span className="mt-auto text-[11.5px] font-medium text-orange-ink opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                      Add a video
                    </span>
                  ) : null}
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** An open day while the AI writes: the skeleton of the topic that is coming. */
function Writing({ order }: { order: number; reduce: boolean }) {
  return (
    <div aria-hidden className="mt-0.5 flex flex-1 flex-col gap-1.5">
      <span className="skeleton h-2.5 w-[88%] rounded-full" style={{ animationDelay: `${(order % 7) * 90}ms` }} />
      <span className="skeleton h-2.5 w-[60%] rounded-full" />
    </div>
  );
}
