"use client";

/**
 * The top of Home: the week against its goal and the library's four counts on the left, and the library's
 * growth on the orange card on the right (its range picks how far back the line goes).
 */
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import type { CalendarView, VideoSummary } from "@strix/shared";
import { cn } from "@/lib/utils";
import { Panel, PillLink } from "@/components/shell/panel";
import { Count } from "./count";
import { GrowthChart } from "./growth-chart";
import { libraryCounts, libraryGrowth, type HomeStats } from "./home-stats";

const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

const RANGES = [
  { id: "1W", days: 7, words: "this week" },
  { id: "1M", days: 30, words: "in 30 days" },
  { id: "3M", days: 90, words: "in 90 days" },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

export function Overview({
  videos,
  stats,
  calendar,
}: {
  videos: readonly VideoSummary[];
  stats: HomeStats;
  calendar: CalendarView | undefined;
}) {
  const [range, setRange] = useState<RangeId>("1M");
  const chosen = RANGES.find((r) => r.id === range)!;
  const points = useMemo(() => libraryGrowth(videos, chosen.days), [videos, chosen.days]);
  const counts = useMemo(() => libraryCounts(videos), [videos]);
  const gained = (points.at(-1)?.total ?? 0) - ((points[0]?.total ?? 0) - (points[0]?.made ?? 0));
  const scheduled = calendar?.entries.filter((e) => e.status === "scheduled").length ?? 0;
  const live = calendar?.entries.filter((e) => e.status === "published").length ?? 0;
  const { thisWeek, goal, streak } = stats;
  const met = thisWeek >= goal;
  const segments = Math.min(goal, 7);

  return (
    <Panel
      title="Your channel"
      titleId="home-overview"
      aside={
        <span className="hidden items-center gap-2.5 rounded-full bg-sand/60 py-1.5 pr-3.5 pl-3 sm:inline-flex">
          <span aria-hidden className="flex gap-1">
            {Array.from({ length: segments }, (_, i) => (
              <motion.span
                key={i}
                className="size-2 rounded-full"
                initial={{ backgroundColor: "rgb(11 20 48 / 0.16)" }}
                animate={{ backgroundColor: i < thisWeek ? "#2350ff" : "rgb(11 20 48 / 0.16)" }}
                transition={{ delay: 0.3 + i * 0.08 }}
              />
            ))}
          </span>
          <span className="text-[12.5px] font-medium text-foreground tabular-nums">
            {thisWeek} of {goal} <span className="font-normal text-muted-foreground">weekly goal</span>
          </span>
        </span>
      }
      action={<PillLink href="/library">Library</PillLink>}
      className="min-h-[300px]"
      bodyClassName="pt-4"
    >
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1fr)]">
        {/* ----- The week and the four counts ----- */}
        <div className="flex min-h-0 flex-col justify-between gap-4">
          <div>
            <p className="text-[13px] text-muted-foreground">Videos this week</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="display text-[clamp(30px,2.6vw,40px)] leading-none text-foreground">
                <Count value={thisWeek} />
                <span className="text-foreground/35"> / {goal}</span>
              </span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px] font-semibold",
                  met || streak > 0 ? "bg-success/12 text-success" : "bg-orange-soft text-orange-ink",
                )}
              >
                {streak > 0 ? `${streak}-week streak` : met ? "Goal met" : `${goal - thisWeek} to go`}
              </span>
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-2.5">
            <Tile label="Ready" value={counts.ready} color="var(--success)" delay={0} />
            <Tile label="Being made" value={counts.making} color="var(--orange)" delay={1} />
            <Tile label="Scheduled" value={scheduled} color="var(--info)" delay={2} />
            <Tile label="Live on YouTube" value={live} color="var(--success)" delay={3} />
          </dl>
        </div>

        {/* ----- Growth, on the blue card ----- */}
        <div className="flex min-h-[220px] flex-col rounded-[18px] bg-[radial-gradient(120%_90%_at_100%_0%,rgb(134_180_255/42%),transparent_60%),linear-gradient(170deg,#3d7bff,#2350ff_55%,#1d50c0)] px-5 pt-4 pb-3 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_18px_36px_-22px_rgb(35_80_255/0.75)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-white/80">Videos in your library</p>
              <p className="mt-0.5 flex items-center gap-2.5">
                <span className="display text-[clamp(28px,2.4vw,36px)] leading-none">
                  <Count value={stats.total} />
                </span>
                <span className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-[#2350ff] tabular-nums">
                  {gained > 0 ? `+${gained} ${chosen.words}` : `None ${chosen.words}`}
                </span>
              </p>
            </div>
            <div role="group" aria-label="How far back" className="flex shrink-0 gap-0.5">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={r.id === range}
                  aria-label={`Last ${r.days} days`}
                  onClick={() => setRange(r.id)}
                  className={cn(
                    "relative h-8 rounded-[8px] px-2.5 text-[12.5px] font-semibold outline-none transition-colors focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.7)]",
                    r.id === range ? "text-white" : "text-white/60 hover:text-white",
                  )}
                >
                  {r.id}
                  {r.id === range && (
                    <motion.span
                      layoutId="home-range"
                      className="absolute inset-x-2 bottom-0.5 h-[2px] rounded-full bg-white"
                      transition={SPRING}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          <GrowthChart points={points} />
        </div>
      </div>
    </Panel>
  );
}

function Tile({
  label,
  value,
  color,
  delay,
}: {
  label: string;
  value: number;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING, delay: 0.15 + delay * 0.06 }}
      className="rounded-[14px] bg-[#f3f7ff] px-3.5 py-3"
    >
      <dt className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color }} />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="display mt-1 text-[22px] leading-none text-foreground">
        <Count value={value} />
      </dd>
    </motion.div>
  );
}
