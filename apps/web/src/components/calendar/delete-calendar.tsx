"use client";

/**
 * Deleting the calendar (owner, 2026-12-15). The dialog says exactly what goes and what stays before
 * anything happens: the days not yet on their way to YouTube go; videos already made stay in the Library;
 * days being made, uploading, scheduled or posted stay; the settings stay. When the calendar holds more
 * than one product, you can delete just one product's days. Problems are said in the dialog.
 */
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { CalendarView, ClearCalendarResult } from "@strix/shared";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { hostOf } from "./planner-parts";
import { clearable, problemOf, type useCalendarChanges } from "./use-calendar";

const EASE = [0.22, 1, 0.36, 1] as const;
const ALL = "all";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type Scope = {
  id: string;
  label: string;
  productUrl?: string;
  removing: number;
  made: number;
  staying: number;
};

/** Every way to delete: the whole calendar, then each product in it. */
function scopesOf(view: CalendarView, today: string): Scope[] {
  const count = (productUrl?: string) => {
    const mine = view.entries.filter((e) => !productUrl || e.productUrl === productUrl);
    const going = mine.filter(clearable);
    return {
      removing: going.length,
      made: going.filter((e) => e.status === "ready").length,
      staying: mine.filter((e) => !clearable(e) && e.date >= today).length,
    };
  };
  const products = [
    ...new Set(view.entries.filter(clearable).flatMap((e) => (e.productUrl ? [e.productUrl] : []))),
  ];
  return [
    { id: ALL, label: "The whole calendar", ...count() },
    ...products.map((url) => ({
      id: url,
      label: `Only ${hostOf(url)} days`,
      productUrl: url,
      ...count(url),
    })),
  ];
}

export function DeleteCalendarDialog({
  view,
  today,
  open,
  onOpenChange,
  clear,
  onCleared,
}: {
  view: CalendarView;
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clear: ReturnType<typeof useCalendarChanges>["clear"];
  onCleared: (result: ClearCalendarResult, label: string) => void;
}) {
  const scopes = useMemo(() => scopesOf(view, today), [view, today]);
  const [picked, setPicked] = useState(ALL);
  const scope = scopes.find((s) => s.id === picked) ?? scopes[0]!;
  // A choice only when there is one: more than one product, or a product alongside other days.
  const choose = scopes.length > 2 || (scopes.length === 2 && scopes[1]!.removing < scopes[0]!.removing);

  const close = (next: boolean) => {
    if (clear.isPending) return;
    if (!next) {
      clear.reset();
      setPicked(ALL);
    }
    onOpenChange(next);
  };

  const confirm = () =>
    clear.mutate(scope.productUrl ? { productUrl: scope.productUrl } : {}, {
      onSuccess: (result) => {
        onCleared(result, scope.productUrl ? `${hostOf(scope.productUrl)} days` : "calendar");
        close(false);
      },
    });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="rounded-[22px] sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="display text-[22px] leading-tight">
            {scope.productUrl ? `Delete the ${hostOf(scope.productUrl)} days?` : "Delete this calendar?"}
          </DialogTitle>
          <DialogDescription>This can&apos;t be undone. Your calendar settings stay.</DialogDescription>
        </DialogHeader>

        {choose && (
          <div role="radiogroup" aria-label="What to delete" className="flex flex-col gap-1.5">
            {scopes.map((s) => {
              const on = s.id === scope.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={clear.isPending}
                  onClick={() => setPicked(s.id)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-2.5 text-left text-[14px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                    on
                      ? "border-ink bg-[#f6f8fc] font-semibold text-foreground"
                      : "border-border text-foreground hover:bg-[#f7f9fd]",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-4 place-items-center rounded-full border",
                        on ? "border-ink" : "border-border",
                      )}
                    >
                      {on && (
                        <motion.span
                          layoutId="clear-scope"
                          className="size-2 rounded-full bg-ink"
                          transition={{ duration: 0.2, ease: EASE }}
                        />
                      )}
                    </span>
                    {s.label}
                  </span>
                  <span className="text-[12.5px] font-normal text-muted-foreground tabular-nums">
                    {plural(s.removing, "day")}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <ul className="flex flex-col gap-1.5 text-[14px] leading-snug text-foreground">
          <li>
            <span className="font-semibold">{plural(scope.removing, "day")}</span>{" "}
            {scope.removing === 1 ? "is" : "are"} deleted, with their topics.
          </li>
          {scope.made > 0 && (
            <li className="text-muted-foreground">
              {scope.made === 1
                ? "The 1 video already made stays"
                : `The ${scope.made} videos already made stay`}{" "}
              in your Library and won&apos;t be posted.
            </li>
          )}
          {scope.staying > 0 && (
            <li className="text-muted-foreground">
              {plural(scope.staying, "day")} already on {scope.staying === 1 ? "its" : "their"} way to YouTube{" "}
              {scope.staying === 1 ? "stays" : "stay"}.
            </li>
          )}
        </ul>

        <AnimatePresence>
          {clear.isError && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden text-[13.5px] font-medium text-destructive"
            >
              {problemOf(clear.error)}
            </motion.p>
          )}
        </AnimatePresence>

        <DialogFooter className="gap-2">
          <button
            type="button"
            onClick={() => close(false)}
            disabled={clear.isPending}
            className="inline-flex h-11 items-center justify-center rounded-full px-5 text-[14px] font-medium text-foreground outline-none transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            Keep it
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={clear.isPending || scope.removing === 0}
            className="inline-flex h-11 items-center justify-center rounded-full bg-destructive px-6 text-[14px] font-semibold text-white outline-none transition-[filter,opacity] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-destructive/40 focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {clear.isPending ? "Deleting" : `Delete ${plural(scope.removing, "day")}`}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
