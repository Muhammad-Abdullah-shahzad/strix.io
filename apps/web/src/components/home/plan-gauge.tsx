"use client";

/**
 * The plan as a half-dial: videos used against the plan's allowance, the number in the middle, and one
 * line on what's left (with the way to Premium for Free). A meter, so it has no hover layer.
 */
import { motion, useReducedMotion } from "motion/react";
import { PLANS, type MeResponse } from "@strix/shared";
import { formatDate, videosLeft } from "@/lib/account";
import { Panel, PillButton, PillLink } from "@/components/shell/panel";
import { useUpgrade } from "@/components/upgrade/upgrade-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { Count } from "./count";

const R = 84;
const CX = 110;
const CY = 104;
const ARC = Math.PI * R;
/** The point on the dial at `share` (0 = left end, 1 = right end). */
const dot = (share: number) => {
  const a = Math.PI * (1 - share);
  return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) };
};

export function PlanGauge({ me }: { me: MeResponse | undefined }) {
  const reduce = useReducedMotion();
  const upgrade = useUpgrade();
  if (!me) {
    return (
      <Panel title="Your plan" titleId="home-plan" className="h-full">
        <Skeleton className="mx-auto mt-2 h-[110px] w-[210px] rounded-t-full rounded-b-[12px]" />
        <Skeleton className="mx-auto mt-4 h-3.5 w-[70%] rounded-full" />
      </Panel>
    );
  }
  const u = me.usage;
  const premium = u.plan === "premium";
  const limit = u.videosLimit;
  const left = videosLeft(u);
  const share = limit ? Math.min(1, u.videosUsed / limit) : 0;
  const knob = dot(share);
  const note =
    left === null
      ? "No limit on videos."
      : left === 0
        ? premium
          ? `All used. Starts again ${formatDate(u.periodEnd)}.`
          : "All used. Premium keeps you making."
        : premium
          ? `${left} left. Starts again ${formatDate(u.periodEnd)}.`
          : `${left} free ${left === 1 ? "video" : "videos"} left. Premium makes ${PLANS.premium.limits.videos} a month.`;

  return (
    <Panel
      title={premium ? "Premium plan" : "Free plan"}
      titleId="home-plan"
      action={
        premium ? (
          <PillLink href="/account">Account</PillLink>
        ) : (
          <PillButton onClick={() => upgrade.open(left === 0 ? "video-limit" : "upgrade", { from: "home" })}>
            See Premium
          </PillButton>
        )
      }
      className="h-full"
      bodyClassName="items-center justify-between pb-4"
    >
      <div
        role="meter"
        aria-label="Videos used on your plan"
        aria-valuemin={0}
        aria-valuemax={limit ?? u.videosUsed}
        aria-valuenow={u.videosUsed}
        className="relative w-full max-w-[250px] flex-1"
      >
        <svg viewBox="0 0 220 122" className="block h-full max-h-[150px] w-full" aria-hidden>
          <defs>
            <linearGradient id="gauge-fill" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#86b4ff" />
              <stop offset="1" stopColor="#2350ff" />
            </linearGradient>
          </defs>
          <path
            d={`M${CX - R},${CY} A${R},${R} 0 0 1 ${CX + R},${CY}`}
            fill="none"
            stroke="var(--sand)"
            strokeWidth={18}
            strokeLinecap="round"
          />
          <motion.path
            d={`M${CX - R},${CY} A${R},${R} 0 0 1 ${CX + R},${CY}`}
            fill="none"
            stroke="url(#gauge-fill)"
            strokeWidth={18}
            strokeLinecap="round"
            strokeDasharray={ARC}
            initial={{ strokeDashoffset: ARC }}
            animate={{ strokeDashoffset: ARC * (1 - share) }}
            transition={
              reduce ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 18, delay: 0.25 }
            }
            style={{ opacity: share > 0 ? 1 : 0 }}
          />
          <motion.circle
            r={6}
            fill="#fff"
            stroke="var(--orange)"
            strokeWidth={3}
            initial={{ cx: CX - R, cy: CY }}
            animate={{ cx: knob.x, cy: knob.y }}
            transition={
              reduce ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 18, delay: 0.25 }
            }
          />
        </svg>
        <p className="absolute inset-x-0 bottom-0 text-center leading-none">
          <span className="display text-[34px] text-foreground">
            <Count value={u.videosUsed} />
          </span>
          {limit !== null && <span className="display text-[18px] text-foreground/40"> /{limit}</span>}
          <span className="mt-1 block text-[12px] text-muted-foreground">
            {u.period === "month" ? "videos this month" : "videos made"}
          </span>
        </p>
      </div>
      <p className="mt-3 text-center text-[13px] leading-snug text-pretty text-muted-foreground">{note}</p>
    </Panel>
  );
}
