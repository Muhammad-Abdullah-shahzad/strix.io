"use client";

/**
 * The calendar's data: the view (kept fresh while a video is being made or posted: the planner moves days
 * on by itself), and the changes. A 402 from any of them opens the upgrade popup (the global mutation hook).
 */
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CalendarEntry,
  CalendarSettingsInput,
  ClearCalendarRequest,
  CalendarView,
  EntryInput,
  EntryPatch,
  PlanRequest,
} from "@strix/shared";
import { api, ApiRequestError, qk } from "@/lib/api";
import { moveInView } from "./calendar-model";

/** Something is on its way: look again soon. */
function busy(view: CalendarView | undefined): boolean {
  return !!view?.entries.some(
    (e) => e.status === "making" || (e.status === "ready" && (e.publishId || view.settings?.autoPost)),
  );
}

export function useCalendar() {
  return useQuery({
    queryKey: qk.calendar,
    queryFn: api.calendar,
    refetchInterval: (q) =>
      q.state.error instanceof ApiRequestError && q.state.error.offline
        ? 20_000
        : busy(q.state.data)
          ? 6_000
          : 45_000,
    refetchOnWindowFocus: true,
  });
}

/** Put a changed day into the cached view. */
function mergeDay(view: CalendarView | undefined, day: CalendarEntry): CalendarView | undefined {
  if (!view) return view;
  const others = view.entries.filter((e) => e.id !== day.id);
  return { ...view, entries: [...others, day].sort((a, b) => a.date.localeCompare(b.date)) };
}

export function useCalendarChanges() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: qk.calendar });

  const saveSettings = useMutation({
    mutationFn: (input: CalendarSettingsInput) => api.saveCalendarSettings(input),
    onSuccess: (settings) => {
      qc.setQueryData<CalendarView>(qk.calendar, (v) => (v ? { ...v, settings } : v));
      void refresh();
    },
  });

  const plan = useMutation({
    mutationKey: PLAN_KEY,
    mutationFn: (req: PlanRequest) => api.planCalendar(req),
    onSettled: () => void refresh(),
  });

  const add = useMutation({
    mutationFn: (input: EntryInput) => api.addCalendarDay(input),
    onSuccess: (day) => qc.setQueryData<CalendarView>(qk.calendar, (v) => mergeDay(v, day)),
    onSettled: () => void refresh(),
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: EntryPatch }) => api.updateCalendarDay(id, patch),
    // A move shows at once (and swaps with a day already there); the answer settles it.
    onMutate: async ({ id, patch }) => {
      if (!patch.date) return { before: undefined };
      await qc.cancelQueries({ queryKey: qk.calendar });
      const before = qc.getQueryData<CalendarView>(qk.calendar);
      if (before) qc.setQueryData<CalendarView>(qk.calendar, moveInView(before, id, patch.date));
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(qk.calendar, ctx.before);
    },
    onSuccess: (day) => qc.setQueryData<CalendarView>(qk.calendar, (v) => mergeDay(v, day)),
    onSettled: () => void refresh(),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteCalendarDay(id),
    onSuccess: (_v, id) =>
      qc.setQueryData<CalendarView>(qk.calendar, (v) =>
        v ? { ...v, entries: v.entries.filter((e) => e.id !== id) } : v,
      ),
    onSettled: () => void refresh(),
  });

  // Delete the calendar (or one product's days): what goes leaves the view at once.
  const clear = useMutation({
    mutationFn: (req: ClearCalendarRequest) => api.clearCalendar(req),
    onSuccess: (_r, req) =>
      qc.setQueryData<CalendarView>(qk.calendar, (v) =>
        v
          ? {
              ...v,
              entries: v.entries.filter(
                (e) => !(clearable(e) && (!req.productUrl || e.productUrl === req.productUrl)),
              ),
            }
          : v,
      ),
    onSettled: () => void refresh(),
  });

  const makeNow = useMutation({
    mutationFn: (id: string) => api.makeCalendarDayNow(id),
    onSuccess: (day) => {
      qc.setQueryData<CalendarView>(qk.calendar, (v) => mergeDay(v, day));
      void qc.invalidateQueries({ queryKey: qk.videos });
    },
    onSettled: () => void refresh(),
  });

  return { saveSettings, plan, add, update, remove, clear, makeNow };
}

/**
 * A day that deleting the calendar takes away (the engine's rule, packages/engine/src/calendar/routes.ts):
 * anything not on its way to YouTube. A made video waiting for its day is let go; the video stays.
 */
export function clearable(e: CalendarEntry): boolean {
  return (
    e.status === "planned" ||
    e.status === "failed" ||
    e.status === "skipped" ||
    e.status === "missed" ||
    (e.status === "ready" && !e.publishId)
  );
}

export const PLAN_KEY = ["calendar", "plan"] as const;

export type PlanRun = {
  status: "idle" | "pending" | "success" | "error";
  request: PlanRequest | undefined;
  made: CalendarEntry[] | undefined;
  error: unknown;
};

/**
 * The latest plan request, wherever it was started: the planner tab starts it and moves to the month tab,
 * which shows the days being written while it runs and says so in place if it fails.
 */
export function useLatestPlan(): PlanRun | null {
  const runs = useMutationState({
    filters: { mutationKey: PLAN_KEY },
    select: (m): PlanRun => ({
      status: m.state.status,
      request: m.state.variables as PlanRequest | undefined,
      made: m.state.data as CalendarEntry[] | undefined,
      error: m.state.error,
    }),
  });
  return runs[runs.length - 1] ?? null;
}

/** The first field problem of a failed request, or its message. */
export function problemOf(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiRequestError) {
    if (err.paywall) return null; // the upgrade popup says it
    return err.issues?.[0]?.message ?? err.message;
  }
  return (err as Error).message ?? "Something went wrong.";
}
