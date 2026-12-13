"use client";

/**
 * One badge for a video's state, used by the library cards and the editor header.
 * Queued shows its place in line, generating its percentage; a ready video with an edit running shows "Updating".
 * Plain words and a small colour mark (owner's rule: no decorative icons); the label slides when the state changes.
 */
import { AnimatePresence, motion } from "motion/react";
import type { JobState, VideoStatus } from "@strix/shared";
import { cn } from "@/lib/utils";

export interface VideoStatusBadgeProps {
  status: VideoStatus;
  /** The latest job, for queue position and live percentage. */
  job?: JobState | null;
  /** Show a badge for "ready" too (the library hides it to keep cards quiet). Default true. */
  showReady?: boolean;
  className?: string;
}

const ordinal = new Intl.PluralRules("en", { type: "ordinal" });
const SUFFIX: Record<string, string> = { one: "st", two: "nd", few: "rd", other: "th" };
export const formatOrdinal = (n: number): string => `${n}${SUFFIX[ordinal.select(n)] ?? "th"}`;

export type ActiveJob = JobState & { status: "queued" | "running" };

export function isJobActive(job: JobState | null | undefined): job is ActiveJob {
  return !!job && (job.status === "queued" || job.status === "running");
}

/** A change to a finished video (an edit, a re-stage, a new voice), as opposed to making it. */
export const isUpdate = (job: JobState | null | undefined): boolean =>
  !!job && (job.kind === "edit-scene" || job.kind === "regen-scene" || job.kind === "swap-voice");

type Tone = "live" | "neutral" | "success" | "warning" | "danger" | "muted";

/** What the badge says and how it looks. */
export function statusInfo(status: VideoStatus, job?: JobState | null): { label: string; tone: Tone } {
  const updating = isJobActive(job) && (isUpdate(job) || (status !== "queued" && status !== "generating"));
  if (updating) {
    return job.status === "queued"
      ? { label: job.queuePosition ? `Update queued, ${formatOrdinal(job.queuePosition)} in line` : "Update queued", tone: "neutral" }
      : { label: `Updating ${Math.round(job.progress)}%`, tone: "live" };
  }
  switch (status) {
    case "queued":
      return { label: job?.queuePosition ? `Queued, ${formatOrdinal(job.queuePosition)} in line` : "Queued", tone: "neutral" };
    case "generating":
      return { label: `Generating ${Math.round(job?.progress ?? 0)}%`, tone: "live" };
    case "ready":
      return { label: "Ready", tone: "success" };
    case "needs-review":
      return { label: "Needs review", tone: "warning" };
    case "failed":
      return { label: "Failed", tone: "danger" };
    case "cancelled":
      return { label: "Cancelled", tone: "muted" };
  }
}

/** Plain sentence for aria-labels. */
export const describeStatus = (status: VideoStatus, job?: JobState | null): string => statusInfo(status, job).label;

/** The small colour mark beside the words. */
export const TONE_COLOR: Record<Tone, string> = {
  live: "var(--flame)",
  neutral: "var(--muted-foreground)",
  success: "var(--success)",
  warning: "var(--glow)",
  danger: "var(--destructive)",
  muted: "rgb(184 167 156 / 55%)",
};

const TEXT: Record<Tone, string> = {
  live: "text-foreground",
  neutral: "text-foreground",
  success: "text-foreground",
  warning: "text-foreground",
  danger: "text-foreground",
  muted: "text-muted-foreground",
};

const EASE = [0.22, 1, 0.36, 1] as const;

/** The colour mark alone; a live job's mark breathes. */
export function ToneMark({ tone, className }: { tone: Tone; className?: string }) {
  return (
    <motion.span
      aria-hidden
      className={cn("size-[7px] shrink-0 rounded-full", className)}
      initial={false}
      animate={{
        backgroundColor: TONE_COLOR[tone],
        boxShadow:
          tone === "live"
            ? ["0 0 0 0 rgba(255,138,43,.65)", "0 0 0 6px rgba(255,138,43,0)"]
            : tone === "warning" || tone === "danger"
              ? `0 0 8px 0 ${tone === "warning" ? "rgba(255,194,75,.55)" : "rgba(255,59,92,.5)"}`
              : "0 0 0 0 rgba(0,0,0,0)",
      }}
      transition={{ duration: tone === "live" ? 1.3 : 0.25, repeat: tone === "live" ? Infinity : 0 }}
    />
  );
}

export type { Tone as StatusTone };

/**
 * A video's state in plain words with a small colour mark (no pill, no icon).
 * `surface` puts it on a soft soot backing, for use over a picture.
 */
export function VideoStatusBadge({ status, job, showReady = true, surface = false, className }: VideoStatusBadgeProps & { surface?: boolean }) {
  const { label, tone } = statusInfo(status, job);
  if (status === "ready" && !showReady && !isJobActive(job)) return null;
  // Tone and words (not the number) key the animation, so a ticking percentage doesn't re-animate.
  const key = `${tone}:${label.replace(/\d+%$/, "")}`;
  return (
    <motion.span
      layout
      transition={{ duration: 0.2, ease: EASE }}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-2 overflow-hidden text-[13px] whitespace-nowrap tabular-nums",
        surface && "rounded-full bg-[rgba(18,13,11,.72)] pr-2.5 pl-2 backdrop-blur-md",
        TEXT[tone],
        className,
      )}
    >
      <ToneMark tone={tone} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={key}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: EASE }}
        >
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}
