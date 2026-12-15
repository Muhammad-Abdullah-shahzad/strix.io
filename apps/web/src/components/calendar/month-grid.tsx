"use client";

/**
 * The desktop month: today's week to the week holding the 30th day, seven columns on one white sheet
 * divided by thin lines (owner, 2026-12-15: calm, no coloured edges or lines; then "more attractive and
 * interactive"). Today's number sits in a dark circle. A day shows a small 9:16 picture (its video once
 * made, its style's look before), its topic, and its time and style when the cell is tall enough; a
 * status word appears only when there is news (making, ready, live, failed).
 *
 * Interactive: resting the pointer on a day opens a preview beside it with the day playing (day-peek.tsx);
 * an open day offers "Add a video" in a dashed slot; while a day is dragged every open day shows where it
 * can land. A filter above the month (calendar-screen.tsx) fades the days that don't match.
 *
 * Each day is a grid cell (arrow keys move between days, Home/End to the week's ends, Enter opens the
 * day). A day that can still change is dragged to another day; it swaps with a day already there that
 * can change too. The keyboard alternative is "Move to…" in the day's panel.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { cn } from "@/lib/utils";
import { addDays, dayWords, isEditable, type GridDay } from "./calendar-model";
import { DayBody, dayLabel } from "./day-card";
import { DayThumb, type DayMedia } from "./day-media";
import { DayPeek, type Peek } from "./day-peek";
import { StatusWord } from "./status-mark";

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
  /** A double click: the day's full panel (when a click only selects it). */
  onEdit?: (date: string) => void;
  /** Each day's picture and clip. */
  media: (entry: CalendarEntry) => DayMedia;
  /** The days the filter keeps; the others fade. null: no filter. */
  match: ReadonlySet<string> | null;
}

/** A mouse or trackpad: something that can rest on a day without clicking it. */
function useCanHover(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(hover: hover) and (pointer: fine)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    () => false,
  );
}

export function MonthGrid({
  weeks,
  entries,
  settings,
  planning,
  writing,
  fresh,
  openDate,
  onOpen,
  onMove,
  onEdit,
  media,
  match,
}: Props) {
  const reduce = useReducedMotion();
  const days = useMemo(() => weeks.flat(), [weeks]);
  const index = useMemo(() => new Map(days.map((d, i) => [d.date, i])), [days]);
  const today = days.find((d) => d.today)?.date ?? days[0]!.date;
  const [focus, setFocus] = useState(today);
  const cells = useRef(new Map<string, HTMLDivElement>());
  const [drag, setDrag] = useState<{ id: string; from: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dragged = useRef(false);

  /* ----- The hover preview ----- */
  const canHover = useCanHover();
  const [peek, setPeek] = useState<Peek | null>(null);
  const peekTimer = useRef<number | null>(null);
  /** When a preview last closed: moving straight on to the next day opens its preview at once. */
  const peekWarm = useRef(0);
  const clearPeekTimer = useCallback(() => {
    if (peekTimer.current) window.clearTimeout(peekTimer.current);
    peekTimer.current = null;
  }, []);
  const showPeek = (entry: CalendarEntry, el: HTMLElement, movable: boolean) => {
    if (!canHover || drag) return;
    clearPeekTimer();
    const warm = Date.now() - peekWarm.current < 400;
    peekTimer.current = window.setTimeout(
      () => {
        const cell = el.closest("[data-drop-date]");
        if (cell) setPeek({ entry, media: media(entry), rect: cell.getBoundingClientRect(), movable });
      },
      warm ? 60 : 380,
    );
  };
  const hidePeek = useCallback(() => {
    clearPeekTimer();
    setPeek((p) => {
      if (p) peekWarm.current = Date.now();
      return null;
    });
  }, [clearPeekTimer]);
  // The page scrolls under it, or a day's panel opens: the preview goes.
  useEffect(() => {
    if (!peek) return;
    const away = () => hidePeek();
    window.addEventListener("scroll", away, true);
    window.addEventListener("blur", away);
    return () => {
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("blur", away);
    };
  }, [peek, hidePeek]);
  useEffect(() => clearPeekTimer, [clearPeekTimer]);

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
      <div role="row" className="grid shrink-0 grid-cols-7 border-b border-border/70">
        {weeks[0]!.map((d) => (
          <div
            key={d.date}
            role="columnheader"
            className="px-3 py-2.5 text-[12px] font-semibold text-muted-foreground"
          >
            <abbr title={dayWords(d.date).long} className="no-underline">
              {dayWords(d.date).short}
            </abbr>
          </div>
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        {weeks.map((week, w) => (
          <div
            key={week[0]!.date}
            role="row"
            className={cn(
              "grid min-h-[148px] flex-1 grid-cols-7",
              w < weeks.length - 1 && "border-b border-border/70",
            )}
          >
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
                    hidePeek();
                    setFocus(d.date);
                    onOpen(d.date);
                  }}
                  onDoubleClick={() => {
                    if (dragged.current || !onEdit) return;
                    hidePeek();
                    onEdit(d.date);
                  }}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{
                    duration: 0.4,
                    ease: EASE,
                    delay: reduce ? 0 : Math.min(0.45, (w * 7 + k) * 0.01),
                  }}
                  style={{ zIndex: drag?.from === d.date ? 30 : undefined }}
                  className={cn(
                    "group relative flex min-h-0 cursor-pointer flex-col px-2.5 pt-2 pb-2 text-left outline-none [container-type:size]",
                    "transition-[background-color,box-shadow] duration-200",
                    "focus-visible:shadow-[inset_0_0_0_2px_var(--orange)]",
                    k < 6 && "border-r border-border/70",
                    d.past ? "bg-[#fafbfd]" : "bg-white hover:bg-[#f7f9fd]",
                    d.beyond && !entry && "bg-[#fafbfd]",
                    openDate === d.date && "bg-[#f1f4fb] hover:bg-[#f1f4fb]",
                    isOver &&
                      (dropOk ? "bg-[#eef3ff] shadow-[inset_0_0_0_2px_var(--orange)]" : "bg-destructive/5"),
                  )}
                >
                  <div
                    className={cn(
                      "mb-1.5 flex shrink-0 items-center justify-between gap-1",
                      (d.past || d.beyond) && !entry && "opacity-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "grid h-6 min-w-6 place-items-center rounded-full text-[13px] leading-none font-semibold tabular-nums",
                          d.today
                            ? "bg-ink px-1.5 text-white"
                            : d.past
                              ? "text-muted-foreground"
                              : "text-foreground",
                        )}
                      >
                        {words.number}
                      </span>
                      {d.today ? (
                        <span className="hidden text-[11.5px] font-semibold text-foreground [@container_(min-width:136px)]:inline">
                          Today
                        </span>
                      ) : (
                        (firstOfMonth || (w === 0 && k === 0)) && (
                          <span className="text-[11.5px] font-medium text-muted-foreground">
                            {words.month}
                          </span>
                        )
                      )}
                    </span>
                    {entry && <StatusWord status={entry.status} />}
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
                        scale: 1.04,
                        rotate: -1,
                        backgroundColor: "#ffffff",
                        boxShadow: "0 18px 40px -16px rgb(11 20 48 / 0.45)",
                      }}
                      onDragStart={() => {
                        dragged.current = true;
                        hidePeek();
                        setDrag({ id: entry.id, from: d.date });
                      }}
                      onPointerEnter={(e) => showPeek(entry, e.currentTarget, draggable)}
                      onPointerLeave={hidePeek}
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
                      initial={freshAt >= 0 && !reduce ? { opacity: 0, y: 10 } : false}
                      animate={{ opacity: d.past ? 0.55 : 1, y: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                        delay: freshAt >= 0 ? Math.min(1.2, freshAt * 0.04) : 0,
                      }}
                      className={cn(
                        "group/day relative -mx-1.5 flex min-h-0 flex-1 gap-2 rounded-[11px] p-1.5 transition-[background-color,box-shadow] duration-200",
                        "group-hover:bg-white group-hover:shadow-[0_10px_24px_-16px_rgb(11_20_48/0.45),0_0_0_1px_rgb(11_20_48/0.05)]",
                        draggable && "cursor-grab active:cursor-grabbing",
                      )}
                    >
                      <DayThumb
                        media={media(entry)}
                        quiet={entry.status === "skipped" || entry.status === "missed"}
                        className="hidden h-[64px] w-9 [@container_(min-width:136px)]:block"
                      />
                      <DayBody
                        entry={entry}
                        settings={settings}
                        dense
                        thumb={
                          <DayThumb
                            media={media(entry)}
                            quiet={entry.status === "skipped" || entry.status === "missed"}
                            className="h-[34px] w-[19px] rounded-[4px]"
                          />
                        }
                      />
                    </motion.div>
                  ) : planning && openSlot && writing.has(d.date) ? (
                    <Writing order={index.get(d.date)!} reduce={!!reduce} />
                  ) : openSlot ? (
                    <span
                      aria-hidden
                      className={cn(
                        "flex flex-1 items-center justify-center rounded-[11px] border-[1.5px] border-dashed text-[12px] font-semibold transition-[opacity,transform,border-color,background-color,color] duration-200",
                        drag || match?.has(d.date)
                          ? dropOk
                            ? "scale-100 border-orange bg-white text-orange-ink opacity-100"
                            : "scale-100 border-[#c5d2ee] bg-[#f7f9ff] text-muted-foreground opacity-100"
                          : "scale-[0.96] border-[#c5d2ee] bg-[#f7f9ff] text-muted-foreground opacity-0 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100",
                      )}
                    >
                      {drag ? (dropOk ? "Drop here" : "Move here") : "Add a video"}
                    </span>
                  ) : null}

                  {/* The filter fades the days it doesn't keep. */}
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-0 bg-white/70 transition-opacity duration-300",
                      match && !match.has(d.date) ? "opacity-100" : "opacity-0",
                    )}
                  />
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
      <DayPeek peek={drag ? null : peek} settings={settings} />
    </div>
  );
}

/** An open day while the AI writes: the skeleton of the topic that is coming. */
function Writing({ order }: { order: number; reduce: boolean }) {
  return (
    <div aria-hidden className="mt-0.5 flex flex-1 flex-col gap-1.5">
      <span
        className="skeleton h-2.5 w-[88%] rounded-full"
        style={{ animationDelay: `${(order % 7) * 90}ms` }}
      />
      <span className="skeleton h-2.5 w-[60%] rounded-full" />
    </div>
  );
}
