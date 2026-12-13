"use client";

/**
 * Home's hero: the video being made, live (big percentage, fire bar, the step in plain words), or
 * the newest video, at its real shape. Hovering a finished one plays it muted.
 */
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { formatDuration, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StyleTag } from "@/components/editor/style-tag";
import { stepLabel } from "@/components/progress/progress-model";
import { formatOrdinal, isJobActive } from "@/components/video-status-badge";
import { beingMade } from "./home-stats";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

export function ContinueStage({ video, compact }: { video: VideoSummary; compact?: boolean }) {
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(false);
  const href = `/videos/${encodeURIComponent(video.id)}`;
  const thumb = assetUrl(video.thumbnailUrl);
  const clip = assetUrl(video.videoUrl);
  const job = isJobActive(video.job) ? video.job : null;
  const live = beingMade(video) || (!!job && (job.kind === "generate" || job.kind === "duplicate"));
  const running = live && (job?.status === "running" || video.status === "generating");
  const queued = live && !running;
  const pct = Math.round(job?.progress ?? 0);
  const short = video.format === "short";
  const done = video.status === "ready" || video.status === "needs-review";

  const kicker = live
    ? queued
      ? "Waiting its turn"
      : "Being made"
    : video.status === "failed"
      ? "Didn't finish"
      : video.status === "cancelled"
        ? "Stopped"
        : video.status === "needs-review"
          ? "Ready, worth a look"
          : "Your latest";

  return (
    <Link
      href={href}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      aria-label={`${kicker}: ${video.title}. Open it.`}
      className={cn(
        "group ember-edge relative flex overflow-hidden rounded-[28px] bg-card/80 shadow-[0_30px_80px_-40px_rgba(255,77,26,.55)] outline-none backdrop-blur-sm transition-shadow duration-300 focus-visible:ring-2 focus-visible:ring-glow",
        running && "ember-halo",
        short ? "flex-row items-stretch" : "flex-col",
      )}
    >
      {/* The picture, at its real shape. */}
      <div
        className={cn("relative shrink-0 overflow-hidden bg-raised", short ? (compact ? "w-[150px]" : "w-[210px]") : "w-full")}
        style={{ aspectRatio: short ? "9 / 16" : "16 / 9", maxHeight: short ? undefined : compact ? 220 : 340 }}
      >
        {thumb ? (
          <motion.img
            src={thumb}
            alt=""
            className="absolute inset-0 size-full object-cover"
            animate={{ scale: hot && !reduce ? 1.03 : 1, opacity: live ? 0.45 : 1 }}
            transition={{ duration: 0.5, ease: EASE }}
          />
        ) : (
          <div
            aria-hidden
            className="absolute inset-0"
            style={{ background: "radial-gradient(80% 60% at 50% 100%, rgba(255,77,26,.28), transparent 70%)" }}
          />
        )}
        {done && clip && hot && !reduce && (
          <video src={clip} poster={thumb ?? undefined} autoPlay muted loop playsInline aria-hidden tabIndex={-1} className="absolute inset-0 size-full object-cover" />
        )}
        {running && (
          // The ember line burns along the bottom of the picture as it's made.
          <motion.span
            aria-hidden
            className="fire-bar absolute bottom-0 left-0 h-[3px] origin-left"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={SPRING}
          />
        )}
      </div>

      <div className={cn("relative flex min-w-0 flex-1 flex-col justify-between gap-6", compact ? "p-6" : "p-8 sm:p-10")}>
        <div className="min-w-0">
          <p className={cn("text-[14px]", live ? "text-glow" : video.status === "failed" ? "text-destructive" : "text-flame")}>{kicker}</p>
          <h2 className={cn("display mt-1.5 line-clamp-3 leading-[1.06] text-pretty text-foreground", compact ? "text-[24px]" : "text-[clamp(26px,2.6vw,38px)]")}>
            {video.title}
          </h2>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
            <StyleTag style={video.style} />
            {done && video.durationSec !== null && <span className="tabular-nums">{formatDuration(video.durationSec)}</span>}
            {!live && <span>{formatRelative(video.createdAt)}</span>}
          </p>
        </div>

        {live ? (
          <div>
            <div className="flex items-baseline gap-4">
              <span className={cn("display fire-text leading-none tabular-nums", compact ? "text-[48px]" : "text-[clamp(56px,6vw,88px)]")}>
                {queued ? (job?.queuePosition && job.queuePosition > 1 ? formatOrdinal(job.queuePosition) : "Next") : `${pct}%`}
              </span>
              <span className="min-w-0 truncate text-[15px] text-muted-foreground">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={job?.currentStep ?? (queued ? "queued" : "start")}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: EASE }}
                    className="inline-block"
                  >
                    {queued ? (job?.queuePosition && job.queuePosition > 1 ? "in line" : "in line, starting soon") : job?.currentStep ? stepLabel(job.currentStep) : "Starting"}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>
            <div className="relative mt-4 h-[8px] overflow-hidden rounded-full bg-raised">
              <motion.div
                className="fire-bar absolute inset-y-0 left-0 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${queued ? 2 : Math.max(3, pct)}%` }}
                transition={SPRING}
              />
            </div>
          </div>
        ) : (
          <span className="inline-flex h-11 w-fit items-center rounded-[14px] bg-raised px-5 text-[15px] text-foreground ring-1 ring-border transition-[box-shadow,color] duration-200 group-hover:ring-flame/50">
            {video.status === "failed" ? "Open and try again" : done ? "Open" : "Open it"}
          </span>
        )}
      </div>
    </Link>
  );
}
