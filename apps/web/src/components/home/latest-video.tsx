"use client";

/**
 * Home's latest video, sized to its content: the picture at its real shape on the left (square corners),
 * the title, its style, length and time on the right, and the actions in one row (Open, Download, Post
 * to YouTube). While a video is being made the same card shows it live instead: the percentage, the
 * step in plain words and the orange bar, with the halo. Hovering a finished one plays it muted.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { formatDuration, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StyleTag } from "@/components/editor/style-tag";
import { downloadFile, slugify } from "@/components/editor/video-utils";
import { SwapText } from "@/components/motion/swap-text";
import { stepLabel } from "@/components/progress/progress-model";
import { formatOrdinal, isJobActive } from "@/components/video-status-badge";
import { beingMade } from "./home-stats";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

const ACTION =
  "inline-flex h-11 items-center rounded-full px-4 text-[15px] font-medium whitespace-nowrap sm:px-5 outline-none transition-[background-color,box-shadow,transform] duration-200 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 focus-visible:ring-offset-card";
const QUIET = cn(ACTION, "bg-card text-foreground ring-1 ring-border hover:bg-sand/60 hover:ring-orange/40");

export function LatestVideo({ video, canPost }: { video: VideoSummary; canPost: boolean }) {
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

  const hover = {
    onPointerEnter: () => setHot(true),
    onPointerLeave: () => setHot(false),
  };

  return (
    <article
      aria-label={`${kicker}: ${video.title}`}
      className={cn(
        "paper grid gap-x-4 gap-y-4 rounded-[28px] p-3 transition-shadow duration-300 sm:gap-x-8 sm:p-4",
        running && "ember-halo",
        short
          ? "grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[240px_minmax(0,1fr)]"
          : "grid-cols-1 sm:grid-cols-[minmax(0,420px)_minmax(0,1fr)]",
      )}
    >
      {/* The picture, at its real shape. */}
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        {...hover}
        className="relative block self-start overflow-hidden bg-sand sm:row-span-2"
        style={{ aspectRatio: short ? "9 / 16" : "16 / 9" }}
      >
        {thumb ? (
          <motion.img
            src={thumb}
            alt=""
            className="absolute inset-0 size-full object-cover"
            animate={{ scale: hot && !reduce ? 1.03 : 1, opacity: live ? 0.5 : 1 }}
            transition={{ duration: 0.5, ease: EASE }}
          />
        ) : (
          <div aria-hidden className="absolute inset-0 overflow-hidden bg-sand">
            {running && (
              // A slow light passes over the empty frame while it's being made (still under reduced motion).
              <motion.div
                className="absolute inset-y-0 -left-full w-full bg-[linear-gradient(100deg,transparent_25%,rgb(255_255_255/60%)_50%,transparent_75%)]"
                animate={{ x: ["0%", "200%"] }}
                transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" }}
              />
            )}
          </div>
        )}
        {done && clip && hot && !reduce && (
          <video
            src={clip}
            poster={thumb ?? undefined}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden
            tabIndex={-1}
            className="absolute inset-0 size-full object-cover"
          />
        )}
        {running && (
          // The orange line runs along the bottom of the picture as it's made.
          <motion.span
            aria-hidden
            className="fire-bar absolute bottom-0 left-0 h-[4px] origin-left"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={SPRING}
          />
        )}
      </Link>

      <div className="min-w-0 self-start pt-1 sm:self-end sm:pt-0 sm:pr-4">
        <p className={cn("text-[14px]", video.status === "failed" ? "text-destructive" : "text-orange-ink")}>{kicker}</p>
        <h2 className="display mt-1.5 line-clamp-4 text-[21px] leading-[1.08] text-pretty sm:line-clamp-3 sm:text-[clamp(26px,2.6vw,36px)]">
          <Link
            href={href}
            {...hover}
            className="rounded-[6px] outline-none transition-colors hover:text-orange-ink focus-visible:ring-2 focus-visible:ring-orange"
          >
            {video.title}
          </Link>
        </h2>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted-foreground">
          <StyleTag style={video.style} />
          {done && video.durationSec !== null && <span className="tabular-nums">{formatDuration(video.durationSec)}</span>}
          {!live && <span>{formatRelative(video.createdAt)}</span>}
        </p>
      </div>

      <div className={cn("min-w-0 self-end sm:self-start sm:pt-7 sm:pr-4", short && "col-span-2 sm:col-span-1")}>
        <AnimatePresence mode="wait" initial={false}>
          {live ? (
            <motion.div
              key="live"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <div className="flex items-baseline gap-4">
                <span className="display text-[44px] leading-none tabular-nums sm:text-[clamp(56px,5.6vw,76px)]">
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
                      {queued
                        ? job?.queuePosition && job.queuePosition > 1
                          ? "in line"
                          : "in line, starting soon"
                        : job?.currentStep
                          ? stepLabel(job.currentStep)
                          : "Starting"}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </div>
              <div className="relative mt-4 h-[8px] overflow-hidden rounded-full bg-sand">
                <motion.div
                  className="fire-bar absolute inset-y-0 left-0 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${queued ? 2 : Math.max(3, pct)}%` }}
                  transition={SPRING}
                />
              </div>
              <div className="mt-5">
                <Link href={href} className={cn(ACTION, "ink gap-2.5")}>
                  <span aria-hidden className="size-1.5 rounded-full bg-orange" />
                  Open
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <Actions video={video} href={href} canPost={canPost && done} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </article>
  );
}

/** Open, Download and, when YouTube is set up on this computer, Post to YouTube. */
function Actions({ video, href, canPost }: { video: VideoSummary; href: string; canPost: boolean }) {
  const [state, setState] = useState<"idle" | "working" | "started">("idle");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (state !== "started") return;
    const t = setTimeout(() => setState("idle"), 2600);
    return () => clearTimeout(t);
  }, [state]);

  const download = async () => {
    if (state === "working") return;
    setState("working");
    setError(null);
    const e = await downloadFile(assetUrl(video.videoUrl), `${slugify(video.title)}.mp4`, "video");
    setError(e);
    setState(e ? "idle" : "started");
  };

  const canDownload = !!video.videoUrl;
  // On a phone the row becomes two even columns: with three actions, Open takes the full first row.
  const others = Number(canDownload) + Number(canPost);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <Link href={href} className={cn(ACTION, "ink justify-center gap-2.5", others !== 1 && "col-span-2")}>
          <span aria-hidden className="size-1.5 rounded-full bg-orange" />
          {video.status === "failed" ? "Open and try again" : "Open"}
        </Link>
        {canDownload && (
          <button type="button" onClick={download} className={cn(QUIET, "justify-center")}>
            <SwapText value={state === "working" ? "Preparing" : state === "started" ? "Downloading" : "Download"} />
          </button>
        )}
        {canPost && (
          <Link href={`${href}?tab=publish`} className={cn(QUIET, "justify-center")}>
            Post to YouTube
          </Link>
        )}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key="error"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="overflow-hidden text-[14px] text-destructive"
          >
            <span className="block pt-3">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
