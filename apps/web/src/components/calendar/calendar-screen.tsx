"use client";

/**
 * The content calendar (docs/decisions/phase-5.md §9), in two places (owner, 2026-12-15):
 *  - The planner, the prompt box that asks one thing at a time and ends with "Generate a month
 *    calendar", is the Product link half of Make (/new): PlannerScreen, under Make's switch.
 *  - Calendar (/calendar) is only the month, calm: one sheet with thin lines, the day's topic, time and
 *    style, and a status word only when there is something to say. While a plan is being written, the
 *    days it fills show their skeleton.
 * The settings open in a dialog; a day opens its side panel. Phones get the 30 days as a list.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CalendarView, ClearCalendarResult } from "@strix/shared";
import { ApiRequestError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { boardColumn, PillButton } from "@/components/shell/panel";
import { AgendaList } from "./agenda-list";
import { FilterChips, filterDays, type CalendarFilter } from "./calendar-filter";
import {
  DAYS_SHOWN,
  PLAN_HREF,
  addDays,
  browserZone,
  byDate,
  dayWords,
  firstWeekday,
  gridWeeks,
  monthSummary,
  rangeLabel,
  timeNowIn,
  timeWords,
  todayIn,
  zoneWords,
} from "./calendar-model";
import { useDayMedia } from "./day-media";
import { DayPanel } from "./day-panel";
import { DaySpotlight } from "./day-spotlight";
import { DeleteCalendarDialog } from "./delete-calendar";
import { MonthGrid } from "./month-grid";
import { PausedBanner } from "./paused-banner";
import { SettingsCard } from "./settings-card";
import { SummaryStrip } from "./summary-strip";
import { clearable, problemOf, useCalendar, useCalendarChanges, useLatestPlan } from "./use-calendar";

const EASE = [0.22, 1, 0.36, 1] as const;
const NONE: ReadonlySet<string> = new Set();
const PAGE = cn(boardColumn, "flex flex-col pt-5 pb-10");

function useMedia(query: string, server = true): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => server,
  );
}

/** The clock, a minute at a time (the next post moves on once its time passes). */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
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

/** What the planner and the month need: today, the days already taken, and whether today's post time has passed. */
function useDays(view: CalendarView) {
  const zone = view.settings?.timezone ?? browserZone();
  const today = useToday(zone);
  const taken = useMemo(
    () => new Set(view.entries.filter((e) => e.date >= today).map((e) => e.date)),
    [view.entries, today],
  );
  // Today counts as open only while its post time is still ahead (the AI doesn't plan a day already gone).
  const todayGone = timeNowIn(zone) >= (view.settings?.postTime ?? "18:00");
  return { today, taken, todayGone };
}

/* ---------- Calendar tab ---------- */

export function CalendarScreen() {
  const calendar = useCalendar();
  const offline = calendar.error instanceof ApiRequestError && calendar.error.offline;
  if (calendar.data)
    return <Month view={offline ? { ...calendar.data, paused: "engine-only" } : calendar.data} />;
  if (calendar.isError)
    return <LoadError error={calendar.error} offline={offline} onRetry={() => void calendar.refetch()} />;
  return <MonthSkeleton />;
}

function Month({ view }: { view: CalendarView }) {
  const { today, taken, todayGone } = useDays(view);
  const wide = useMedia("(min-width: 768px)");
  // Wide enough for the chosen day beside the month: a click shows the day there (a double click, or its
  // "Edit the day", opens the full panel). Narrower, a click opens the panel as before.
  const rail = useMedia("(min-width: 1400px)", false);
  const reduced = useReducedMotion();
  const changes = useCalendarChanges();
  const run = useLatestPlan();
  const [weekStart] = useState(firstWeekday);
  const weeks = useMemo(() => gridWeeks(today, weekStart), [today, weekStart]);
  const entries = useMemo(() => byDate(view), [view]);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cleared, setCleared] = useState<{ result: ClearCalendarResult; label: string } | null>(null);
  const s = view.settings;
  const canClear = view.entries.some(clearable);
  const media = useDayMedia(s);
  const now = useNow();
  const last = addDays(today, DAYS_SHOWN - 1);
  const first = weeks[0]![0]!.date;
  const summary = useMemo(
    () => monthSummary(view.entries, { today, first, last, now }),
    [view.entries, today, first, last, now],
  );
  const planned = summary.planned;
  // The chosen day beside the month: the one clicked, else the next post, else today.
  const chosen = picked && picked >= first && picked <= last ? picked : (summary.next?.date ?? today);
  const upcoming = useMemo(
    () =>
      view.entries
        .filter((e) => e.date > chosen && e.date <= last && e.status !== "skipped")
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3),
    [view.entries, chosen, last],
  );
  const show = (date: string) => (rail ? setPicked(date) : setOpenDate(date));

  // The filter over the month: a chip whose days all went (they were made, say) falls back to All.
  const [filter, setFilter] = useState<CalendarFilter>("all");
  const filterSets = useMemo(() => filterDays(entries, today, todayGone), [entries, today, todayGone]);
  const shown = filter !== "all" && filterSets[filter].size === 0 ? "all" : filter;
  const match = shown === "all" ? null : filterSets[shown];

  // What was deleted shows in place for a moment, then goes.
  useEffect(() => {
    if (!cleared) return;
    const t = window.setTimeout(() => setCleared(null), 9000);
    return () => window.clearTimeout(t);
  }, [cleared]);

  // A plan started in Make: its days show their skeleton while it is written, then rise in.
  const planning = run?.status === "pending";
  const request = run?.request;
  const writing = useMemo(() => {
    if (!planning || !request) return NONE;
    const dates = Array.from({ length: request.days ?? DAYS_SHOWN }, (_, i) => addDays(request.startDate, i));
    return new Set(dates.filter((d) => !(d === today && todayGone) && (request.replace || !taken.has(d))));
  }, [planning, request, today, todayGone, taken]);
  const made = run?.status === "success" ? run.made : undefined;
  const fresh = useMemo(() => (made ? new Set(made.map((e) => e.id)) : NONE), [made]);
  const planError = run?.status === "error" ? (problemOf(run.error) ?? null) : null;

  return (
    <div className={PAGE}>
      <header className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-1">
        <motion.div
          className="min-w-0"
          initial={{ opacity: 0, y: reduced ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          <h1 className="display text-[clamp(26px,2.6vw,36px)] leading-[1.06] text-foreground">
            {rangeLabel(today)}
          </h1>
          <p className="mt-1.5 text-[14px] text-muted-foreground">
            {dayWords(today).month} {dayWords(today).number} to {dayWords(last).month} {dayWords(last).number}
            {s ? ` · one a day at ${timeWords(s.postTime)}, ${zoneWords(s.timezone)} time` : ""}
          </p>
        </motion.div>
        <div className="flex flex-wrap items-center gap-1.5">
          <AnimatePresence initial={false}>
            {canClear && (
              <motion.button
                key="delete"
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setDeleteOpen(true)}
                disabled={planning}
                title={planning ? "Wait until the plan is written" : undefined}
                className="inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-semibold text-muted-foreground outline-none transition-colors hover:bg-destructive/8 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
              >
                Delete calendar
              </motion.button>
            )}
          </AnimatePresence>
          <PillButton onClick={() => setSettingsOpen(true)}>Settings</PillButton>
          <Link
            href={PLAN_HREF}
            className="ink inline-flex h-10 items-center rounded-full px-4 text-[13.5px] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring"
          >
            {planned === 0 ? "Plan a month" : "Plan more"}
          </Link>
        </div>
      </header>

      <div className="mt-5 px-1">
        <SummaryStrip summary={summary} settings={s} today={today} onNext={show} />
      </div>

      <div className="mt-5 px-1">
        <FilterChips value={shown} onChange={setFilter} days={filterSets} />
      </div>

      <div className="mt-4 flex flex-col gap-3">
        <PausedBanner paused={view.paused} onSettings={() => setSettingsOpen(true)} />
        <AnimatePresence initial={false}>
          {planning && (
            <motion.div
              key="writing"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden"
            >
              <div
                role="status"
                className="flex items-center gap-4 rounded-[16px] border border-border bg-white px-4 py-3"
              >
                <p className="min-w-0 flex-1 text-[13.5px] text-foreground">
                  Writing {writing.size} {writing.size === 1 ? "topic" : "topics"}. The days fill in as soon
                  as they&apos;re done.
                </p>
                <span
                  aria-hidden
                  className="relative h-[3px] w-28 shrink-0 overflow-hidden rounded-full bg-orange/12"
                >
                  <motion.span
                    className="fire-bar absolute inset-y-0 w-1/3 rounded-full"
                    animate={reduced ? { opacity: [0.5, 1, 0.5] } : { x: ["-100%", "300%"] }}
                    transition={{ duration: 1.4, ease: "easeInOut", repeat: Infinity }}
                  />
                </span>
              </div>
            </motion.div>
          )}
          {cleared && !planning && (
            <motion.p
              key="cleared"
              role="status"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden"
            >
              <span className="flex flex-wrap items-center gap-x-1 rounded-[16px] border border-border bg-white px-4 py-3 text-[13.5px] text-foreground">
                {cleared.result.removed === 0
                  ? "Nothing to delete: every day left is on its way to YouTube."
                  : `Deleted the ${cleared.label}: ${cleared.result.removed} ${cleared.result.removed === 1 ? "day" : "days"} removed.`}
                {cleared.result.kept > 0 && cleared.result.removed > 0 && (
                  <span className="text-muted-foreground">
                    {cleared.result.kept} on {cleared.result.kept === 1 ? "its" : "their"} way to YouTube
                    stayed.
                  </span>
                )}
              </span>
            </motion.p>
          )}
          {planError && (
            <motion.p
              key="error"
              role="alert"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-[16px] border border-destructive/30 bg-white px-4 py-3 text-[13.5px] text-destructive"
            >
              The plan didn&apos;t go through: {planError}{" "}
              <Link
                href={PLAN_HREF}
                className="font-semibold text-foreground underline underline-offset-[3px]"
              >
                Try again
              </Link>
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className={cn("mt-4", rail && "grid grid-cols-[minmax(0,1fr)_300px] items-start gap-4")}>
        <section
          aria-label="The next 30 days"
          className={cn(
            "flex min-h-[720px] flex-col overflow-hidden rounded-[22px] border border-border bg-white shadow-[0_1px_2px_rgb(11_20_48/3%),0_16px_40px_-28px_rgb(11_20_48/22%)]",
            !wide && "min-h-0 px-4 py-3",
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
              openDate={rail ? chosen : openDate}
              onOpen={show}
              onEdit={rail ? setOpenDate : undefined}
              onMove={(id, date) => changes.update.mutate({ id, patch: { date } })}
              media={media}
              match={match}
            />
          ) : (
            <AgendaList
              today={today}
              entries={entries}
              settings={s}
              planning={planning}
              writing={writing}
              fresh={fresh}
              onOpen={setOpenDate}
              media={media}
              match={match}
            />
          )}
          <AnimatePresence>
            {changes.update.isError && !openDate && (
              <motion.p
                role="alert"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="border-t border-border px-4 py-2.5 text-[13px] font-medium text-destructive"
              >
                {(changes.update.error as Error).message}
              </motion.p>
            )}
          </AnimatePresence>
        </section>
        {rail && wide && (
          <DaySpotlight
            date={chosen}
            view={view}
            today={today}
            todayGone={todayGone}
            writing={planning && writing.has(chosen)}
            media={media}
            upcoming={upcoming}
            onSelect={setPicked}
            onEdit={setOpenDate}
          />
        )}
      </div>

      <SettingsDialog view={view} open={settingsOpen} onOpenChange={setSettingsOpen} />
      <DeleteCalendarDialog
        view={view}
        today={today}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        clear={changes.clear}
        onCleared={(result, label) => setCleared({ result, label })}
      />
      <DayPanel
        date={openDate}
        view={view}
        today={today}
        onClose={() => setOpenDate(null)}
        onMoved={(date) => {
          setOpenDate(date);
          setPicked(date);
        }}
      />
    </div>
  );
}

/* ---------- Shared ---------- */

function SettingsDialog({
  view,
  open,
  onOpenChange,
}: {
  view: CalendarView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const s = view.settings;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
        <SettingsCard view={view} onSaved={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function LoadError({ error, offline, onRetry }: { error: unknown; offline: boolean; onRetry: () => void }) {
  return (
    <div className={PAGE}>
      <div className="mx-auto mt-8 w-full max-w-[780px]">
        <LoadProblem error={error} offline={offline} onRetry={onRetry} />
      </div>
    </div>
  );
}

function LoadProblem({ error, offline, onRetry }: { error: unknown; offline: boolean; onRetry: () => void }) {
  // The engine is off: the banner says why nothing loads.
  if (offline) return <PausedBanner paused="engine-only" onSettings={() => {}} />;
  return (
    <div className="rounded-[18px] border border-border bg-white px-6 py-8">
      <p className="text-[15px] font-semibold text-foreground">The calendar didn&apos;t load.</p>
      <p className="mt-1 text-[14px] text-muted-foreground">{(error as Error).message}</p>
      <PillButton className="mt-4" onClick={onRetry}>
        Try again
      </PillButton>
    </div>
  );
}

function MonthSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the calendar" className={PAGE}>
      <div className="mt-3 flex items-end justify-between gap-6 px-1">
        <div>
          <Skeleton className="h-9 w-[280px] rounded-[12px]" />
          <Skeleton className="mt-2 h-4 w-[320px] rounded-full" />
        </div>
        <Skeleton className="h-10 w-[180px] rounded-full" />
      </div>
      <div className="mt-4 grid min-h-[600px] grid-cols-7 grid-rows-[auto_repeat(5,1fr)] overflow-hidden rounded-[22px] border border-border bg-white">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={`h${i}`} className="border-b border-border/70 px-3 py-2.5">
            <Skeleton className="h-3 w-8 rounded-full" />
          </div>
        ))}
        {Array.from({ length: 35 }, (_, i) => (
          <div
            key={i}
            className={cn(
              "flex flex-col gap-2 border-border/70 p-2.5",
              i % 7 !== 6 && "border-r",
              i < 28 && "border-b",
            )}
          >
            <Skeleton className="h-4 w-5 rounded-full" />
            {i % 3 !== 2 && <Skeleton className="h-3 w-[85%] rounded-full" />}
          </div>
        ))}
      </div>
    </div>
  );
}
