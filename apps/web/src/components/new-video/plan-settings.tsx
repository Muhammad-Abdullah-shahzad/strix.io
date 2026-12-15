"use client";

/**
 * Calendar mode's settings (the settings column, or the bar's sheet on narrower screens): when the videos
 * go out, and the plan's quieter choices (days, how often the product, an angle, replacing planned days).
 * The calendar's own settings open in a dialog, as on the Calendar page.
 */
import { useId } from "react";
import { PlanOptions } from "@/components/calendar/product-planner";
import { timeWords, zoneWords } from "@/components/calendar/calendar-model";
import { SettingsCard } from "@/components/calendar/settings-card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Setting } from "./settings-column";
import type { PlannerSession } from "./use-planner-session";

export function PlanSettings({ session }: { session: PlannerSession }) {
  const postingId = useId();
  const { view, flow, choices } = session;
  if (!view) {
    return session.calendar.isError ? (
      <p className="text-[12.5px] text-muted-foreground">The calendar&apos;s settings show once it loads.</p>
    ) : (
      <div aria-busy="true" aria-label="Loading the calendar's settings" className="flex flex-col gap-5">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <Skeleton className="h-3 w-16 rounded-full" />
            <Skeleton className="mt-2.5 h-10 rounded-[12px]" />
          </div>
        ))}
      </div>
    );
  }
  const s = view.settings;
  return (
    <div className="flex flex-col gap-5">
      <Setting label="Posting" labelId={postingId}>
        <p className="text-[13px] leading-snug text-foreground">
          {s
            ? `One video a day at ${timeWords(s.postTime)}, ${zoneWords(s.timezone)} time.`
            : "Set the time zone and post time once."}
        </p>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => session.setSettingsOpen(true)}
          className="mt-2 flex h-10 w-full items-center rounded-[12px] bg-white px-3 text-[13.5px] font-semibold text-foreground ring-1 ring-border outline-none transition-shadow hover:ring-orange/40 focus-visible:ring-2 focus-visible:ring-orange"
        >
          {s ? "Calendar settings" : "Set up the calendar"}
        </button>
      </Setting>
      <PlanOptions flow={flow} choices={choices} stacked idPrefix="nv-plan" />
    </div>
  );
}

/** The calendar's settings, as the Calendar page shows them. */
export function CalendarSettingsDialog({ session }: { session: PlannerSession }) {
  const view = session.view;
  if (!view) return null;
  const s = view.settings;
  return (
    <Dialog open={session.settingsOpen} onOpenChange={session.setSettingsOpen}>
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
        <SettingsCard view={view} onSaved={() => session.setSettingsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
