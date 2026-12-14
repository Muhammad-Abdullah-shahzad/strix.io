"use client";

/**
 * "Plan 30 days": a theme (or the channel preset's niche), an optional product link, and whether to
 * replace days already planned. While the AI writes, a calm line says what it's doing and how long it
 * has been; the open days in the month shimmer (the grid does that).
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CalendarView } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SwapText } from "@/components/motion/swap-text";
import { Field, inputClass } from "./fields";
import { problemOf } from "./use-calendar";
import type { useCalendarChanges } from "./use-calendar";

const EASE = [0.22, 1, 0.36, 1] as const;

export function PlanMonth({
  view,
  plan,
  openDays,
  today,
  onDone,
}: {
  view: CalendarView;
  plan: ReturnType<typeof useCalendarChanges>["plan"];
  /** Days in the next 30 with nothing planned. */
  openDays: number;
  /** The first day to plan: today in the calendar's zone. */
  today: string;
  onDone: (ids: string[]) => void;
}) {
  const [theme, setTheme] = useState("");
  const [product, setProduct] = useState("");
  const [replace, setReplace] = useState(false);
  const running = plan.isPending;
  const noSettings = !view.settings;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (running || noSettings) return;
    plan.mutate(
      {
        startDate: today,
        days: 30,
        theme: theme.trim() || undefined,
        productUrl: product.trim() || undefined,
        replace,
      },
      { onSuccess: (days) => onDone(days.map((d) => d.id)) },
    );
  };

  const error = plan.isError ? problemOf(plan.error) : null;
  const nothingToDo = !replace && openDays === 0;

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-5" aria-busy={running}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Field
          label="Theme"
          hint={
            view.settings?.channelProfileId
              ? "Leave it empty to use the channel preset's niche."
              : "What the month is about. A channel preset's niche works too."
          }
        >
          {({ id, describedBy }) => (
            <input
              id={id}
              aria-describedby={describedBy}
              value={theme}
              disabled={running}
              onChange={(e) => setTheme(e.target.value)}
              maxLength={200}
              placeholder="Strange history of everyday things"
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Product link (optional)" hint="About one day in five becomes a video about it.">
          {({ id, describedBy }) => (
            <input
              id={id}
              aria-describedby={describedBy}
              type="url"
              inputMode="url"
              value={product}
              disabled={running}
              onChange={(e) => setProduct(e.target.value)}
              placeholder="https://"
              className={inputClass}
            />
          )}
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <label className="flex cursor-pointer items-start gap-3">
          <Switch
            checked={replace}
            onCheckedChange={setReplace}
            disabled={running}
            className="mt-0.5 data-[state=checked]:bg-orange"
          />
          <span>
            <span className="block text-[14px] font-semibold text-foreground">
              Replace days already planned
            </span>
            <span className="block text-[12.5px] text-muted-foreground">
              {replace
                ? "Planned days get new topics. Days being made or posted stay."
                : openDays === 0
                  ? "Off: every day already has a video planned."
                  : `Off: only the ${openDays} open ${openDays === 1 ? "day is" : "days are"} filled.`}
            </span>
          </span>
        </label>
        <Button
          type="submit"
          disabled={running || noSettings || nothingToDo}
          className="h-11 min-w-[168px] rounded-[12px] px-6 text-[15px]"
        >
          <SwapText value={running ? "Planning" : "Plan 30 days"} />
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {running && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            <Progress />
          </motion.div>
        )}
        {!running && (error || noSettings || nothingToDo) && (
          <motion.p
            role={error ? "alert" : undefined}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className={cn("text-[13px] font-medium", error ? "text-destructive" : "text-muted-foreground")}
          >
            {error ??
              (noSettings
                ? "Save the settings below first: the calendar needs your time zone and post time."
                : "Every day is planned. Turn on Replace to plan the month again.")}
          </motion.p>
        )}
      </AnimatePresence>
    </form>
  );
}

/** The calm progress line: what the AI is doing, a slow light along a thin rail, and the time so far. */
function Progress() {
  const reduce = useReducedMotion();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const step =
    seconds < 40
      ? "Writing a topic for each open day"
      : seconds < 120
        ? "Still writing, and checking no topic repeats"
        : "Almost there: the AI is taking its time";
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-2.5 rounded-[14px] border border-orange/25 bg-orange-soft/35 px-4 py-3.5"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[14px] font-medium text-foreground">
          <SwapText value={step} />
        </p>
        <p className="shrink-0 text-[12.5px] text-muted-foreground tabular-nums" aria-hidden>
          {seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${pad(seconds % 60)}s`}
        </p>
      </div>
      <div aria-hidden className="relative h-[3px] overflow-hidden rounded-full bg-orange/15">
        {reduce ? (
          <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-orange/70" />
        ) : (
          <motion.span
            className="absolute inset-y-0 w-1/3 rounded-full bg-[linear-gradient(90deg,transparent,var(--orange),transparent)]"
            initial={{ x: "-100%" }}
            animate={{ x: "300%" }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>
      <p className="text-[12.5px] text-muted-foreground">
        This can take a minute. Topics avoid your past videos and banned topics.
      </p>
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
