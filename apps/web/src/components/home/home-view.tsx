"use client";

/**
 * /analytics (was /home, the signed-in start, until the owner made /new the start and renamed it
 * Analytics on 2026-12-15), as one screen (owner 2026-12-13: everything important without scrolling,
 * placed like the references in docs/references):
 *   - the greeting and one line of context;
 *   - "Your channel": the week against its goal and the library's counts, beside the library's growth on
 *     the orange card;
 *   - the next seven days of the calendar in one row;
 *   - the latest videos, the prompt for the next one with fresh ideas, and the plan as a half-dial.
 * From 1024px the page fills the panel's height exactly; smaller screens stack and scroll. While the
 * library loads, every piece is a skeleton of itself.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { DEFAULT_DURATION_SEC } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { canUseStyle, firstName, useMe } from "@/lib/account";
import { cn } from "@/lib/utils";
import { errorText } from "@/components/editor/video-utils";
import { useCalendar } from "@/components/calendar/use-calendar";
import { boardColumn } from "@/components/shell/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { greeting, homeStats } from "./home-stats";
import { LatestCard } from "./latest-card";
import { Overview } from "./overview";
import { PlanGauge } from "./plan-gauge";
import { QuickPrompt } from "./quick-prompt";
import { WeekStrip } from "./week-strip";

const EASE = [0.22, 1, 0.36, 1] as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.55, ease: EASE },
});

/** The screen: fills the page panel from 1024px (never shorter than its content needs), stacks below. */
const BOARD = cn(
  boardColumn,
  "flex flex-col gap-3.5 pt-5 pb-5 lg:h-[calc(100dvh-var(--chrome-h))] lg:min-h-[760px]",
);

/** Make's own estimate for its default video (a 45-second short): about 3.5 minutes of work a minute. */
const FIRST_VIDEO_MINUTES = Math.max(2, Math.round((DEFAULT_DURATION_SEC.short / 60) * 3.5));

export function HomeView() {
  const me = useMe();
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });
  const calendar = useCalendar();

  const stats = useMemo(
    () => homeStats(videos.data ?? [], me.data?.user.onboarding.goalPerWeek),
    [videos.data, me.data?.user.onboarding.goalPerWeek],
  );
  const made = useMemo(() => (videos.data ?? []).flatMap((v) => [v.topic, v.title]), [videos.data]);
  const recent = useMemo(() => {
    const list = (videos.data ?? [])
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const lead = stats.continueWith;
    // The one being made (or the newest) first, then the newest that have a picture worth showing.
    const rest = list.filter((v) => v.id !== lead?.id && v.status !== "failed" && v.status !== "cancelled");
    return (lead ? [lead, ...rest] : rest).slice(0, 5);
  }, [videos.data, stats.continueWith]);

  if (videos.isPending) return <HomeSkeleton />;

  const name = firstName(me.data);
  const answers = me.data?.user.onboarding;
  const style = answers?.style && canUseStyle(me.data, answers.style) ? answers.style : undefined;
  const empty = !videos.data?.length;

  const description = empty
    ? `Type a topic or pick an idea. Your first video takes about ${FIRST_VIDEO_MINUTES} minutes.`
    : stats.winBack && stats.daysAway !== null
      ? `It's been ${stats.daysAway} days. A fresh idea is a good way back in.`
      : "Here's your channel today: what's made, what's next, and what to make now.";

  return (
    <div className={BOARD}>
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-x-8 gap-y-1 px-1">
        <motion.h1
          {...rise(0)}
          className="display text-[clamp(24px,2.3vw,32px)] leading-[1.08] text-foreground"
        >
          {stats.winBack ? `Welcome back${name ? `, ${name}` : ""}.` : greeting(name)}
        </motion.h1>
        <motion.p {...rise(0.06)} className="max-w-[62ch] text-[14px] text-pretty text-muted-foreground">
          {description}
        </motion.p>
        {videos.isError && !videos.data && (
          <p role="alert" className="basis-full text-[14px] font-medium text-destructive">
            Couldn&apos;t load your videos. {errorText(videos.error)}
          </p>
        )}
      </header>

      <motion.div {...rise(0.1)} className="flex min-h-0 *:flex-1 lg:flex-[1.25]">
        <Overview videos={videos.data ?? []} stats={stats} calendar={calendar.data} />
      </motion.div>

      <motion.div {...rise(0.16)} className="shrink-0">
        <WeekStrip calendar={calendar.data} loading={calendar.isPending} />
      </motion.div>

      <div className="grid min-h-0 gap-3.5 lg:flex-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
        <motion.div {...rise(0.22)} className="min-h-[280px] lg:min-h-0">
          <LatestCard videos={recent} minutes={FIRST_VIDEO_MINUTES} />
        </motion.div>
        <motion.div {...rise(0.27)} className="min-h-[280px] lg:min-h-0">
          <QuickPrompt
            niche={answers?.niche}
            made={made}
            seed={me.data?.user.id ?? "strix"}
            style={style}
            voiceId={answers?.voiceId}
            first={empty}
          />
        </motion.div>
        <motion.div {...rise(0.32)} className="min-h-[260px] lg:min-h-0">
          <PlanGauge me={me.data} />
        </motion.div>
      </div>
    </div>
  );
}

/** Home while the library loads: the same screen, every piece a block of its own size. */
function HomeSkeleton() {
  const card = "rounded-[22px] border border-border bg-white p-5";
  return (
    <div aria-busy="true" aria-label="Loading your analytics" className={BOARD}>
      <div className="flex shrink-0 items-end justify-between gap-8 px-1">
        <Skeleton className="h-8 w-[min(340px,60%)] rounded-[10px]" />
        <Skeleton className="hidden h-4 w-[38%] rounded-full sm:block" />
      </div>
      <div
        className={cn(
          card,
          "grid min-h-[300px] gap-4 lg:flex-[1.25] lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)]",
        )}
      >
        <div className="flex flex-col justify-between gap-4">
          <div>
            <Skeleton className="h-4 w-28 rounded-full" />
            <Skeleton className="mt-5 h-3.5 w-24 rounded-full" />
            <Skeleton className="mt-2.5 h-9 w-36" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[66px] rounded-[14px]" />
            ))}
          </div>
        </div>
        <Skeleton className="min-h-[220px] rounded-[18px]" />
      </div>
      <div className={cn(card, "flex shrink-0 gap-2 py-3")}>
        <Skeleton className="h-[64px] w-[92px] shrink-0" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className={cn("h-[64px] flex-1 rounded-[12px]", i > 3 && "hidden sm:block")} />
        ))}
      </div>
      <div className="grid min-h-0 gap-3.5 lg:flex-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
        <div className={cn(card, "flex min-h-[260px] flex-col gap-3")}>
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="flex-1 rounded-[16px]" />
        </div>
        <div className={cn(card, "flex min-h-[260px] flex-col gap-2")}>
          <Skeleton className="mb-1 h-4 w-28 rounded-full" />
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-9 rounded-[11px]" />
          ))}
          <Skeleton className="mt-auto h-[92px] rounded-[16px]" />
        </div>
        <div className={cn(card, "flex min-h-[260px] flex-col items-center gap-4")}>
          <Skeleton className="h-4 w-24 self-start rounded-full" />
          <Skeleton className="h-[110px] w-[210px] rounded-t-full rounded-b-[12px]" />
          <Skeleton className="h-3.5 w-[70%] rounded-full" />
        </div>
      </div>
    </div>
  );
}
