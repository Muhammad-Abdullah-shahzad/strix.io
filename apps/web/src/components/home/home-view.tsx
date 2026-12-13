"use client";

/**
 * /home, the signed-in start (docs/decisions/phase-5.md §4). One composed page, not a grid of tiles:
 * a big greeting with this week's count burning along a fuse toward the weekly goal and the streak,
 * the video to continue as the stage, a row of fresh ideas, and a quiet closing line with the plan
 * and the next milestone. After 7 days away it opens with "Welcome back" and three ideas first.
 */
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { MeResponse } from "@strix/shared";
import { api, qk } from "@/lib/api";
import { canUseStyle, firstName, formatDate, useMe, videosLeft } from "@/lib/account";
import { cn } from "@/lib/utils";
import { errorText } from "@/components/editor/video-utils";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { ContinueStage } from "./continue-stage";
import { greeting, homeStats, type HomeStats, type Milestone } from "./home-stats";
import { IdeasRow } from "./ideas-row";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 18, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { delay, duration: 0.7, ease: EASE },
});

export function HomeView() {
  const me = useMe();
  const videos = useQuery({ queryKey: qk.videos, queryFn: api.videos });

  const stats = useMemo(
    () => homeStats(videos.data ?? [], me.data?.user.onboarding.goalPerWeek),
    [videos.data, me.data?.user.onboarding.goalPerWeek],
  );
  const made = useMemo(() => (videos.data ?? []).flatMap((v) => [v.topic, v.title]), [videos.data]);

  if (videos.isPending) return <HomeSkeleton />;

  const name = firstName(me.data);
  const answers = me.data?.user.onboarding;
  const style = answers?.style && canUseStyle(me.data, answers.style) ? answers.style : undefined;
  const seed = me.data?.user.id ?? "strix";
  const empty = !videos.data?.length;
  const ideaProps = { niche: answers?.niche, made, seed, style, voiceId: answers?.voiceId };

  return (
    <div className="mx-auto w-full max-w-[1280px] px-6 pb-16 sm:px-10">
      {/* ----- The greeting, the week and the streak ----- */}
      <header className="pt-16">
        <motion.h1 {...rise(0)} className="display fire-text max-w-[20ch] pb-1 text-[clamp(44px,5.6vw,84px)] leading-[1.0]">
          {stats.winBack ? `Welcome back${name ? `, ${name}` : ""}.` : empty ? `${name ? `Hi ${name}. ` : ""}Let's make your first video.` : greeting(name)}
        </motion.h1>
        {stats.winBack && stats.daysAway !== null && (
          <motion.p {...rise(0.08)} className="mt-3 text-[clamp(18px,1.5vw,21px)] text-muted-foreground">
            It&apos;s been {stats.daysAway} days. Three fresh ideas to get going again.
          </motion.p>
        )}
        <motion.div {...rise(0.15)} className="mt-8">
          <WeekLine stats={stats} />
        </motion.div>
      </header>

      {videos.isError && !videos.data && (
        <p role="alert" className="mt-10 max-w-[60ch] text-[15px] text-destructive">
          Couldn&apos;t load your videos. {errorText(videos.error)}
        </p>
      )}

      {/* ----- Continue, then ideas (ideas lead when there's nothing to continue, or after time away) ----- */}
      {empty || stats.winBack ? (
        <>
          <motion.div {...rise(0.28)} className="mt-16">
            <IdeasRow {...ideaProps} count={empty ? 5 : 3} big title={empty ? "Start with one of these" : undefined} />
          </motion.div>
          {stats.winBack && stats.continueWith && (
            <motion.section {...rise(0.4)} aria-label="Where you left off" className="mt-16 max-w-[760px]">
              <h2 className="mb-4 text-[15px] text-muted-foreground">Or pick up where you left off</h2>
              <ContinueStage video={stats.continueWith} compact />
            </motion.section>
          )}
        </>
      ) : (
        <>
          {stats.continueWith && (
            <motion.section {...rise(0.28)} aria-label="Continue" className="mt-16">
              <ContinueStage video={stats.continueWith} />
            </motion.section>
          )}
          <motion.div {...rise(0.4)} className="mt-16">
            <IdeasRow {...ideaProps} count={5} />
          </motion.div>
        </>
      )}

      {/* ----- Closing line: the plan, and the next milestone ----- */}
      <motion.footer
        {...rise(0.5)}
        className="mt-20 flex flex-wrap items-end justify-between gap-x-12 gap-y-10 border-t border-[rgba(255,180,140,.1)] pt-8"
      >
        {me.data ? <PlanUsage me={me.data} /> : <span />}
        <Milestones milestones={stats.milestones} />
      </motion.footer>
    </div>
  );
}

/* ---------- The week ---------- */

function Count({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const spring = useSpring(0, { stiffness: 70, damping: 20 });
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduce]);
  const text = useTransform(spring, (v) => String(Math.round(v)));
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

/** "2 of 3 this week", a fuse of the goal's segments burning up to the count, and the streak. */
function WeekLine({ stats }: { stats: HomeStats }) {
  const { thisWeek, goal, streak } = stats;
  const segments = Math.min(goal, 7);
  const lit = Math.min(thisWeek, segments);
  const met = thisWeek >= goal;
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
      <p className="display text-[clamp(26px,2.4vw,36px)] leading-none text-foreground">
        {met ? (
          <span className="fire-text">
            <Count value={thisWeek} /> this week
          </span>
        ) : (
          <>
            <Count value={thisWeek} /> of {goal} <span className="text-muted-foreground">this week</span>
          </>
        )}
        <span className="sr-only">. Weekly goal: {goal} videos{met ? ", met" : ""}.</span>
      </p>
      <div className="flex w-[min(360px,80vw)] gap-1.5" aria-hidden>
        {Array.from({ length: segments }, (_, i) => (
          <span key={i} className="relative h-[8px] flex-1 overflow-hidden rounded-full bg-raised">
            <motion.span
              className="fire-bar absolute inset-0 origin-left rounded-full"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: i < lit ? 1 : 0 }}
              transition={{ ...SPRING, delay: 0.45 + i * 0.12 }}
            />
          </span>
        ))}
      </div>
      <p className="text-[16px] text-muted-foreground">
        {streak > 0 ? (
          <>
            {met && thisWeek > 0 ? `Goal of ${goal} met. ` : ""}
            <span className="display text-[22px] text-flame">
              <Count value={streak} />
            </span>
            -week streak
          </>
        ) : (
          `Make ${goal - thisWeek} more to start a streak.`
        )}
      </p>
    </div>
  );
}

/* ---------- Closing line ---------- */

const LINK =
  "rounded-[6px] text-foreground/85 underline decoration-[rgba(255,138,43,.45)] underline-offset-[5px] outline-none transition-colors hover:text-foreground hover:decoration-flame focus-visible:ring-2 focus-visible:ring-glow";

function PlanUsage({ me }: { me: MeResponse }) {
  const upgrade = useUpgrade();
  const u = me.usage;
  const left = videosLeft(u);
  const sub = me.subscription;

  if (u.plan === "free") {
    return (
      <div className="max-w-[46ch] text-[16px] text-muted-foreground">
        <p>
          <span className="text-foreground">
            {left} of {u.videosLimit}
          </span>{" "}
          free videos left.
        </p>
        {left !== null && left <= 1 && (
          <p className="mt-1">
            <button type="button" className={LINK} onClick={() => upgrade.open(left === 0 ? "video-limit" : "upgrade", { from: "home" })}>
              Premium makes 60 a month
            </button>
          </p>
        )}
      </div>
    );
  }
  return (
    <div className="max-w-[46ch] text-[16px] text-muted-foreground">
      <p>
        <span className="text-foreground">
          {u.videosUsed} of {u.videosLimit ?? "unlimited"}
        </span>{" "}
        videos this month.
      </p>
      <p className="mt-1">
        {sub?.status === "cancelling" ? (
          <>
            Premium until {formatDate(sub.periodEnd)}.{" "}
            <Link href="/account" className={LINK}>
              Keep it
            </Link>
          </>
        ) : u.periodEnd ? (
          `More on ${formatDate(u.periodEnd)}.`
        ) : null}
      </p>
    </div>
  );
}

/** Three stops on a lit trail: first video, 5 videos, a 4-week streak. The next one is named. */
function Milestones({ milestones }: { milestones: Milestone[] }) {
  const next = milestones.find((m) => !m.done);
  // The light reaches the last stop reached in a row, plus the way toward the next one.
  let reach = 0;
  for (let i = 0; i < milestones.length; i++) {
    const m = milestones[i];
    if (!m) break;
    if (m.done) {
      reach = i / (milestones.length - 1);
      continue;
    }
    if (i > 0) reach += m.progress / (milestones.length - 1);
    break;
  }

  return (
    <div className="w-full max-w-[520px]">
      <p className="text-[16px] text-muted-foreground">
        {next ? (
          <>
            Next: <span className="text-foreground">{next.id === "first" ? "your first video" : next.label}</span>
            {next.id !== "first" && <>, {next.left}</>}.
          </>
        ) : (
          <span className="text-foreground">Every milestone reached.</span>
        )}
      </p>
      <ol className="relative mt-5 flex justify-between" aria-label="Milestones">
        <span aria-hidden className="absolute top-[7px] right-2 left-2 h-[2px] rounded-full bg-raised" />
        <motion.span
          aria-hidden
          className="fire-bar absolute top-[7px] right-2 left-2 h-[2px] origin-left rounded-full"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.min(1, reach) }}
          transition={{ ...SPRING, delay: 0.7 }}
        />
        {milestones.map((m, i) => (
          <li key={m.id} className={cn("relative flex flex-col", i === 0 ? "items-start" : i === milestones.length - 1 ? "items-end" : "items-center")}>
            <motion.span
              aria-hidden
              className="block size-4 rounded-full border-2"
              initial={false}
              animate={{
                backgroundColor: m.done ? "#FF8A2B" : "#1C1512",
                borderColor: m.done ? "rgba(255,194,75,.8)" : m === next ? "rgba(255,138,43,.75)" : "rgba(255,180,140,.2)",
                boxShadow: m.done ? "0 0 14px 2px rgba(255,138,43,.6)" : "0 0 0 0 rgba(0,0,0,0)",
              }}
              transition={{ delay: 0.8 + i * 0.12, duration: 0.4 }}
            />
            <span className={cn("mt-3 block text-[14px]", m.done ? "text-foreground" : m === next ? "text-foreground/80" : "text-muted-foreground")}>
              {m.label}
              <span className="sr-only">{m.done ? ", reached" : m === next ? `, next, ${m.left}` : ""}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-6 pt-16 sm:px-10" aria-busy="true" aria-label="Loading">
      <div className="h-[clamp(44px,5.6vw,84px)] w-[min(640px,80%)] animate-pulse rounded-[16px] bg-card" />
      <div className="mt-8 h-9 w-[min(520px,70%)] animate-pulse rounded-[12px] bg-card" />
      <div className="mt-16 h-[360px] animate-pulse rounded-[28px] bg-card/70" />
    </div>
  );
}
