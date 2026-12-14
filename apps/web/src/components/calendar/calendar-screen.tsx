"use client";

/**
 * The content calendar as one screen (docs/decisions/phase-5.md §9; owner 2026-12-13: everything on screen,
 * placed like the references): the month on top, sized to the room it has, and three cards under it: what's
 * up next, what Strix read on the product's page, and the planner (a product link and/or a theme, the
 * styles, the days, and uploading to YouTube by itself). The settings open in a dialog; a day opens its
 * side panel. Phones get the 30 days as a list and the cards stacked.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { CalendarEntryStatus, CalendarView } from "@strix/shared";
import { ApiRequestError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductPreview } from "@/components/new-video/product-source";
import { boardColumn, PillButton } from "@/components/shell/panel";
import { AgendaList } from "./agenda-list";
import {
  DAYS_SHOWN,
  STATUS,
  addDays,
  browserZone,
  byDate,
  firstWeekday,
  gridWeeks,
  rangeLabel,
  timeNowIn,
  timeWords,
  todayIn,
  zoneWords,
} from "./calendar-model";
import { DayPanel } from "./day-panel";
import { MonthGrid } from "./month-grid";
import { PausedBanner } from "./paused-banner";
import { PlannerCard } from "./planner-card";
import { ProductCard } from "./product-card";
import { SettingsCard } from "./settings-card";
import { StatusMark } from "./status-mark";
import { UpNext } from "./up-next";
import { useCalendar, useCalendarChanges } from "./use-calendar";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The screen: fills the page panel from 1024px (never shorter than its content needs), stacks below. */
const BOARD = cn(boardColumn, "flex flex-col gap-3.5 pt-5 pb-5 lg:min-h-[max(850px,calc(100dvh-var(--chrome-h)))]");
const CARDS = "grid shrink-0 gap-3.5 lg:h-[316px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.08fr)]";

function useWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 768px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => true,
  );
}

/** Today in the calendar's zone, moving on at midnight. */
function useToday(zone: string): string {
  const [today, setToday] = useState(() => todayIn(zone));
  useEffect(() => {
    setToday(todayIn(zone));
    const t = setInterval(() => setToday(todayIn(zone)), 60_000);
    return () => clearInterval(t);
  }, [zone]);
  return today;
}

export function CalendarScreen() {
  const calendar = useCalendar();
  const offline = calendar.error instanceof ApiRequestError && calendar.error.offline;
  const view = calendar.data;

  if (view) return <Calendar view={offline ? { ...view, paused: "engine-only" } : view} />;
  if (calendar.isError) {
    return (
      <div className={cn(boardColumn, "pt-5 pb-10")}>
        <h1 className="display px-1 text-[clamp(24px,2.3vw,32px)] leading-[1.08] text-foreground">Calendar</h1>
        <div className="mt-4">
          {offline ? (
            // The engine is off: the banner says why nothing loads.
            <PausedBanner paused="engine-only" onSettings={() => {}} />
          ) : (
            <div className="rounded-[18px] border border-border bg-white px-6 py-8">
              <p className="text-[15px] font-semibold text-foreground">The calendar didn&apos;t load.</p>
              <p className="mt-1 text-[14px] text-muted-foreground">{(calendar.error as Error).message}</p>
              <PillButton className="mt-4" onClick={() => void calendar.refetch()}>
                Try again
              </PillButton>
            </div>
          )}
        </div>
      </div>
    );
  }
  return <CalendarSkeleton />;
}

function Calendar({ view }: { view: CalendarView }) {
  const zone = view.settings?.timezone ?? browserZone();
  const today = useToday(zone);
  const wide = useWide();
  const changes = useCalendarChanges();
  const [weekStart] = useState(firstWeekday);
  const weeks = useMemo(() => gridWeeks(today, weekStart), [today, weekStart]);
  const entries = useMemo(() => byDate(view), [view]);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  // The days the AI is writing right now: only those show a skeleton.
  const [writing, setWriting] = useState<ReadonlySet<string>>(new Set());
  const [link, setLink] = useState("");
  const [pastedAt, setPastedAt] = useState(0);
  const preview = useProductPreview(link, true, pastedAt);
  const planning = changes.plan.isPending;
  const s = view.settings;

  useEffect(() => {
    if (!fresh.size) return;
    const t = setTimeout(() => setFresh(new Set()), 2500);
    return () => clearTimeout(t);
  }, [fresh]);

  const last = addDays(today, DAYS_SHOWN - 1);
  const inMonth = view.entries.filter((e) => e.date >= today && e.date <= last);
  const taken = useMemo(() => new Set(view.entries.filter((e) => e.date >= today).map((e) => e.date)), [view.entries, today]);
  // Today counts as open only while its post time is still ahead (the AI doesn't plan a day already gone).
  const todayGone = timeNowIn(zone) >= (s?.postTime ?? "18:00");
  const counts = new Map<CalendarEntryStatus, number>();
  for (const e of inMonth) counts.set(e.status, (counts.get(e.status) ?? 0) + 1);
  const productDays = inMonth.filter((e) => e.productUrl).length;

  return (
    <div className={BOARD}>
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-x-6 gap-y-2 px-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="display text-[clamp(24px,2.3vw,32px)] leading-[1.08] text-foreground"
          >
            {rangeLabel(today)}
          </motion.h1>
          <p className="text-[13.5px] text-muted-foreground">
            {s
              ? `One video a day, live at ${timeWords(s.postTime)}, ${zoneWords(s.timezone)} time.`
              : "One video a day. Set the calendar up once, then plan."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ul aria-label="Days by status" className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <li className="text-[12.5px] text-muted-foreground tabular-nums">
              {inMonth.length} of {DAYS_SHOWN} planned
            </li>
            {productDays > 0 && (
              <li className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground tabular-nums">
                <span aria-hidden className="h-3 w-[3px] rounded-full bg-orange" />
                {productDays} product
              </li>
            )}
            {(Object.keys(STATUS) as CalendarEntryStatus[])
              .filter((st) => st !== "planned" && counts.get(st))
              .map((st) => (
                <li key={st} className="flex items-center gap-1 text-[12.5px] text-muted-foreground tabular-nums">
                  <StatusMark status={st} />
                  <span>{counts.get(st)}</span>
                </li>
              ))}
          </ul>
          <PillButton onClick={() => setSettingsOpen(true)}>Settings</PillButton>
        </div>
      </header>

      <PausedBanner paused={view.paused} onSettings={() => setSettingsOpen(true)} />

      <section
        aria-label="The next 30 days"
        className={cn(
          "flex flex-col rounded-[22px] border border-border bg-white p-3 shadow-[0_1px_2px_rgb(11_20_48/3%),0_12px_32px_-22px_rgb(11_20_48/16%)] lg:flex-1",
          planning && "pointer-events-none",
        )}
      >
        {wide ? (
          <MonthGrid
            weeks={weeks}
            entries={entries}
            settings={s}
            planning={planning}
            writing={writing}
            fresh={fresh}
            openDate={openDate}
            onOpen={setOpenDate}
            onMove={(id, date) => changes.update.mutate({ id, patch: { date } })}
          />
        ) : (
          <AgendaList today={today} entries={entries} settings={s} planning={planning} writing={writing} fresh={fresh} onOpen={setOpenDate} />
        )}
        <AnimatePresence>
          {changes.update.isError && !openDate && (
            <motion.p
              role="alert"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-1 pt-2 text-[13px] font-medium text-destructive"
            >
              {(changes.update.error as Error).message}
            </motion.p>
          )}
        </AnimatePresence>
      </section>

      <div className={CARDS}>
        <UpNext view={view} today={today} planning={planning} onOpen={setOpenDate} />
        <ProductCard preview={preview} />
        <PlannerCard
          view={view}
          changes={changes}
          today={today}
          taken={taken}
          todayGone={todayGone}
          link={link}
          onLink={setLink}
          onPaste={() => setPastedAt(Date.now())}
          preview={preview}
          onStart={(dates) => setWriting(new Set(dates))}
          onDone={(ids) => setFresh(new Set(ids))}
          onSettings={() => setSettingsOpen(true)}
        />
      </div>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto rounded-[22px] sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle className="display text-[22px] leading-tight">
              {s ? "How the calendar makes and posts" : "Set up your calendar"}
            </DialogTitle>
            <DialogDescription>
              {s
                ? "Changes apply to every day that isn't made yet."
                : "Set these once. Everything else stays in your hands until you turn the switches on."}
            </DialogDescription>
          </DialogHeader>
          <SettingsCard view={view} onSaved={() => setSettingsOpen(false)} />
        </DialogContent>
      </Dialog>

      <DayPanel date={openDate} view={view} today={today} onClose={() => setOpenDate(null)} onMoved={setOpenDate} />
    </div>
  );
}

/** The calendar while it loads: the same screen, every piece a block of its own size. */
function CalendarSkeleton() {
  const card = "rounded-[22px] border border-border bg-white";
  return (
    <div aria-busy="true" aria-label="Loading the calendar" className={BOARD}>
      <div className="flex shrink-0 items-end justify-between gap-6 px-1">
        <Skeleton className="h-8 w-[260px] rounded-[10px]" />
        <Skeleton className="h-9 w-[220px] rounded-full" />
      </div>
      <div className={cn(card, "flex min-h-[420px] flex-col gap-1.5 p-3 lg:flex-1")}>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-3 w-9 rounded-full" />
          ))}
        </div>
        {Array.from({ length: 5 }, (_, w) => (
          <div key={w} className="grid min-h-[64px] flex-1 grid-cols-7 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="rounded-[12px]" />
            ))}
          </div>
        ))}
      </div>
      <div className={CARDS}>
        {[0, 1, 2].map((c) => (
          <div key={c} className={cn(card, "flex min-h-[240px] flex-col gap-2 p-5")}>
            <Skeleton className="mb-1 h-4 w-28 rounded-full" />
            {c === 2 ? (
              <>
                <Skeleton className="h-10 rounded-[10px]" />
                <Skeleton className="h-10 rounded-[10px]" />
                <Skeleton className="h-9 w-[70%] rounded-[10px]" />
                <Skeleton className="mt-auto h-10 w-[58%] self-end rounded-full" />
              </>
            ) : (
              [0, 1, 2].map((i) => <Skeleton key={i} className="flex-1 rounded-[14px]" />)
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
