"use client";

/**
 * The calendar's data: the view (kept fresh while a video is being made or posted: the planner moves days
 * on by itself), and the changes. A 402 from any of them opens the upgrade popup (the global mutation hook).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CalendarEntry,
  CalendarSettingsInput,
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

  const makeNow = useMutation({
    mutationFn: (id: string) => api.makeCalendarDayNow(id),
    onSuccess: (day) => {
      qc.setQueryData<CalendarView>(qk.calendar, (v) => mergeDay(v, day));
      void qc.invalidateQueries({ queryKey: qk.videos });
    },
    onSettled: () => void refresh(),
  });

  return { saveSettings, plan, add, update, remove, makeNow };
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
