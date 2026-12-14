"use client";

/**
 * Home's recent videos: up to four as square-cornered 9:16 tiles, like the landing's reel cards, with
 * the title and style under each and "See all" to the library. A finished one plays muted on hover.
 */
import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { assetUrl } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { StyleTag } from "@/components/editor/style-tag";
import { isJobActive } from "@/components/video-status-badge";
import { beingMade } from "./home-stats";

const EASE = [0.22, 1, 0.36, 1] as const;
const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

export function RecentVideos({ videos }: { videos: readonly VideoSummary[] }) {
  return (
    <section aria-labelledby="home-recent">
      <div className="flex items-baseline justify-between gap-6">
        <h2 id="home-recent" className="display text-[22px] leading-tight sm:text-[26px]">
          Recent videos
        </h2>
        <Link
          href="/library"
          className="rounded-[6px] text-[15px] font-medium text-foreground underline decoration-ink/30 underline-offset-[5px] outline-none transition-colors hover:decoration-ink focus-visible:ring-2 focus-visible:ring-ink"
        >
          See all
        </Link>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:mt-6 sm:grid-cols-4 sm:gap-x-6">
        {videos.map((v, i) => (
          <motion.li
            key={v.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...SPRING, delay: 0.06 * i }}
          >
            <Tile video={v} />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

function Tile({ video }: { video: VideoSummary }) {
  const reduce = useReducedMotion();
  const [hot, setHot] = useState(false);
  const href = `/videos/${encodeURIComponent(video.id)}`;
  const thumb = assetUrl(video.thumbnailUrl);
  const clip = assetUrl(video.videoUrl);
  const job = isJobActive(video.job) ? video.job : null;
  const live = beingMade(video) || (!!job && (job.kind === "generate" || job.kind === "duplicate"));
  const done = video.status === "ready" || video.status === "needs-review";
  const pct = Math.round(job?.progress ?? 0);
  const note = live
    ? job?.status === "running" || video.status === "generating"
      ? `Being made, ${pct}%`
      : "Waiting its turn"
    : video.status === "failed"
      ? "Didn't finish"
      : video.status === "cancelled"
        ? "Stopped"
        : video.durationSec !== null
          ? formatDuration(video.durationSec)
          : null;

  return (
    <Link
      href={href}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={() => setHot(false)}
      className="group block rounded-none outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-transparent"
    >
      <div className="relative aspect-[9/16] overflow-hidden rounded-none shadow-[0_30px_60px_-30px_rgb(5_22_63/60%)] transition-shadow duration-300 group-hover:shadow-[0_36px_70px_-28px_rgb(5_22_63/70%)]">
        {thumb ? (
          <motion.img
            src={thumb}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
            animate={{ scale: hot && !reduce ? 1.04 : 1, opacity: live ? 0.5 : 1 }}
            transition={{ duration: 0.5, ease: EASE }}
          />
        ) : (
          // No picture (it didn't get that far): a plain paper frame.
          <div aria-hidden className="absolute inset-0 bg-sand/60 ring-1 ring-ink/10 ring-inset" />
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
        {live && (
          <motion.span
            aria-hidden
            className="fire-bar absolute bottom-0 left-0 h-[4px]"
            initial={{ width: 0 }}
            animate={{ width: `${Math.max(3, pct)}%` }}
            transition={SPRING}
          />
        )}
      </div>
      <p className="display mt-3 line-clamp-2 text-[16px] leading-[1.15] text-pretty sm:text-[18px]">{video.title}</p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] text-foreground">
        <StyleTag style={video.style} />
        {note && <span className="shrink-0 tabular-nums">{note}</span>}
      </p>
    </Link>
  );
}
