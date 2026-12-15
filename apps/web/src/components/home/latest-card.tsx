"use client";

/**
 * Home's latest videos, one at a time: the picture at its real shape, the title over a dark fade, its
 * style and length, and the two arrows to step through the newest five. A video being made shows its
 * percentage and step live instead. Hovering a finished one plays it muted.
 */
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { formatDuration, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StyleTag } from "@/components/editor/style-tag";
import { Panel, PillLink, StepButton } from "@/components/shell/panel";
import { stepLabel } from "@/components/progress/progress-model";
import { isJobActive } from "@/components/video-status-badge";
import { beingMade } from "./home-stats";

const EASE = [0.22, 1, 0.36, 1] as const;

export function LatestCard({ videos, minutes }: { videos: readonly VideoSummary[]; minutes: number }) {
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  const [hot, setHot] = useState(false);
  const i = Math.min(at, Math.max(0, videos.length - 1));
  const video = videos[i];

  if (!video) {
    return (
      <Panel title="Latest video" titleId="home-latest" className="h-full">
        <div className="flex flex-1 flex-col justify-end rounded-[16px] bg-[linear-gradient(160deg,#eaf1ff,#d6e4ff)] p-5">
          <p className="display text-[20px] leading-tight text-foreground">Your first video shows up here.</p>
          <p className="mt-1.5 text-[13.5px] leading-snug text-muted-foreground">
            Type a topic in the box beside this one. It takes about {minutes} minutes.
          </p>
        </div>
      </Panel>
    );
  }

  const thumb = assetUrl(video.thumbnailUrl);
  const clip = assetUrl(video.videoUrl);
  const job = isJobActive(video.job) ? video.job : null;
  const live = beingMade(video) || (!!job && (job.kind === "generate" || job.kind === "duplicate"));
  const running = live && (job?.status === "running" || video.status === "generating");
  const pct = Math.round(job?.progress ?? 0);
  const done = video.status === "ready" || video.status === "needs-review";
  const kicker = live
    ? running
      ? `Being made, ${pct}%`
      : "Waiting its turn"
    : video.status === "failed"
      ? "Didn't finish"
      : video.status === "cancelled"
        ? "Stopped"
        : i === 0
          ? "Your latest"
          : formatRelative(video.createdAt);

  return (
    <Panel
      title="Latest videos"
      titleId="home-latest"
      action={<PillLink href="/library">View all</PillLink>}
      className="h-full"
      bodyClassName="pb-4"
    >
      <div
        className="relative min-h-[190px] flex-1 overflow-hidden rounded-[16px] bg-ink"
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={video.id}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="absolute inset-0"
          >
            {thumb ? (
              <>
                {/* The same picture, blurred, fills the card behind a portrait video. */}
                <img
                  src={thumb}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 size-full scale-125 object-cover opacity-55 blur-2xl"
                />
                <img
                  src={thumb}
                  alt=""
                  className={cn(
                    "absolute inset-y-0 h-full",
                    video.format === "short"
                      ? "right-0 aspect-[9/16] w-auto"
                      : "inset-x-0 w-full object-cover",
                    live && "opacity-60",
                  )}
                />
                {done && clip && hot && !reduce && (
                  <video
                    src={clip}
                    poster={thumb}
                    autoPlay
                    muted
                    loop
                    playsInline
                    aria-hidden
                    tabIndex={-1}
                    className={cn(
                      "absolute inset-y-0 h-full",
                      video.format === "short"
                        ? "right-0 aspect-[9/16] w-auto"
                        : "inset-x-0 w-full object-cover",
                    )}
                  />
                )}
              </>
            ) : (
              <div aria-hidden className="absolute inset-0 bg-[linear-gradient(160deg,#0b1a45,#0b0b0c)]" />
            )}
            <div
              aria-hidden
              className="absolute inset-0 bg-[linear-gradient(90deg,rgb(5_12_32/0.88)_0%,rgb(5_12_32/0.55)_48%,rgb(5_12_32/0.05)_82%)]"
            />
          </motion.div>
        </AnimatePresence>

        <Link
          href={`/videos/${encodeURIComponent(video.id)}`}
          className="absolute inset-0 flex flex-col justify-between p-4 text-white outline-none focus-visible:shadow-[inset_0_0_0_3px_rgb(35_80_255/0.9)]"
        >
          <span className="text-[12.5px] font-medium text-white/85">{kicker}</span>
          <span className="block max-w-[78%]">
            <motion.span
              key={video.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.05 }}
              className="display line-clamp-3 block text-[clamp(18px,1.55vw,23px)] leading-[1.12] text-pretty"
            >
              {video.title}
            </motion.span>
            <span className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
              <span className="rounded-full border border-white/35 px-2.5 py-1">
                <StyleTag style={video.style} dotClassName="ring-1 ring-white/60" />
              </span>
              {video.durationSec !== null && (
                <span className="rounded-full border border-white/35 px-2.5 py-1 tabular-nums">
                  {formatDuration(video.durationSec)}
                </span>
              )}
              {live && running && job?.currentStep && (
                <span className="rounded-full border border-white/35 px-2.5 py-1">
                  {stepLabel(job.currentStep)}
                </span>
              )}
            </span>
          </span>
        </Link>

        {live && (
          <motion.span
            aria-hidden
            className="fire-bar absolute bottom-0 left-0 h-[4px]"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(3, pct)}%` }}
            transition={{ type: "spring", stiffness: 260, damping: 30 }}
          />
        )}

        {videos.length > 1 && (
          <div className="absolute right-3 bottom-3 flex gap-1.5">
            <StepButton
              dir="prev"
              label="Newer video"
              disabled={i === 0}
              onClick={() => setAt(i - 1)}
              className="border-white/0 bg-white/90"
            />
            <StepButton
              dir="next"
              label="Older video"
              disabled={i === videos.length - 1}
              onClick={() => setAt(i + 1)}
              className="border-white/0 bg-white/90"
            />
          </div>
        )}
      </div>
    </Panel>
  );
}
