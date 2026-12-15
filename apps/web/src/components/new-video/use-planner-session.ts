"use client";

/**
 * Make's Calendar mode: the calendar's data, what the planner has been told so far, and the product page
 * being read. Kept by the page, so the chat and the settings column (or sheet) show the same plan.
 * The planner's own logic and its one real call (starting the plan) are in calendar/product-planner.tsx.
 */
import { useState } from "react";
import type { CalendarView } from "@strix/shared";
import { ApiRequestError } from "@/lib/api";
import { usePlanChoices, usePlanDays, usePlannerFlow } from "@/components/calendar/product-planner";
import { useCalendar, useCalendarChanges } from "@/components/calendar/use-calendar";
import { useProductPreview } from "./product-source";

/** What the chat was started with: a product's link, or a theme for the month. */
export type ChatSource =
  { id: number; kind: "link"; url: string } | { id: number; kind: "theme"; text: string };

/** Until the calendar has loaded: nothing planned, no settings. */
const EMPTY: CalendarView = { settings: null, entries: [], canAutomate: false, paused: null };

export function usePlannerSession(active: boolean) {
  const calendar = useCalendar();
  const changes = useCalendarChanges();
  const choices = usePlanChoices();
  const [source, setSource] = useState<ChatSource | null>(null);
  const [pastedAt, setPastedAt] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const offline = calendar.error instanceof ApiRequestError && calendar.error.offline;
  const view = calendar.data
    ? offline
      ? { ...calendar.data, paused: "engine-only" as const }
      : calendar.data
    : undefined;
  const days = usePlanDays(view ?? EMPTY);
  const link = source?.kind === "link" ? source.url : "";
  const preview = useProductPreview(link, active, pastedAt);
  const flow = usePlannerFlow({
    view: view ?? EMPTY,
    changes,
    ...days,
    link,
    preview,
    onSettings: () => setSettingsOpen(true),
    choices,
  });

  /** A new message in Calendar mode: the chat starts over from it. */
  const start = (next: { kind: "link"; url: string } | { kind: "theme"; text: string }) => {
    const id = (source?.id ?? 0) + 1;
    choices.setMode(next.kind === "link" ? "product" : "theme");
    choices.setTheme(next.kind === "theme" ? next.text : "");
    setPastedAt(Date.now());
    setSource(
      next.kind === "link" ? { id, kind: "link", url: next.url } : { id, kind: "theme", text: next.text },
    );
  };

  return {
    calendar,
    view,
    offline,
    choices,
    flow,
    preview,
    ...days,
    source,
    start,
    reset: () => setSource(null),
    settingsOpen,
    setSettingsOpen,
  };
}
export type PlannerSession = ReturnType<typeof usePlannerSession>;
