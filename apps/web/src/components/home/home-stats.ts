/**
 * Home's numbers, all derived from the person's own library (docs/decisions/phase-5.md §4):
 * this week's count against the weekly goal, the streak, the video to continue, milestones, win-back.
 *
 * A week runs Monday to Sunday in local time. Failed and cancelled videos don't count (as with the
 * plan limits). A week is part of the streak when it met the goal; the week in progress only joins
 * once it does, so the streak never drops just because it's Monday.
 */
import type { VideoSummary } from "@strix/shared";
import { isJobActive } from "@/components/video-status-badge";

const DAY = 86_400_000;

export function weekStart(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  const sinceMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - sinceMonday);
  return d.getTime();
}

const counts = (v: VideoSummary) => v.status !== "failed" && v.status !== "cancelled";
const finished = (v: VideoSummary) => v.status === "ready" || v.status === "needs-review";
/** Being made for the first time (not an edit of a finished video). */
export const beingMade = (v: VideoSummary) => v.status === "queued" || v.status === "generating";

export interface HomeStats {
  thisWeek: number;
  goal: number;
  streak: number;
  finished: number;
  total: number;
  /** Days since the newest video was started; null with no videos. */
  daysAway: number | null;
  winBack: boolean;
  /** The video to continue: the one being made, else the newest. */
  continueWith: VideoSummary | null;
  milestones: Milestone[];
}

export interface Milestone {
  id: "first" | "five" | "streak";
  label: string;
  done: boolean;
  /** 0–1 toward it. */
  progress: number;
  /** What's left, in words ("2 to go"). */
  left: string;
}

export function homeStats(videos: readonly VideoSummary[], goalPerWeek: number | undefined, now = Date.now()): HomeStats {
  const goal = Math.max(1, goalPerWeek ?? 3);
  const counted = videos.filter(counts);
  const byWeek = new Map<number, number>();
  for (const v of counted) {
    const w = weekStart(Date.parse(v.createdAt));
    byWeek.set(w, (byWeek.get(w) ?? 0) + 1);
  }
  const current = weekStart(now);
  const thisWeek = byWeek.get(current) ?? 0;

  let streak = 0;
  // Step back a week at a time (7 days back from a Monday, then snap: DST shifts stay on Mondays).
  let w = thisWeek >= goal ? current : weekStart(current - DAY);
  while ((byWeek.get(w) ?? 0) >= goal) {
    streak += 1;
    w = weekStart(w - DAY);
  }

  const newest = videos.reduce<number | null>((m, v) => {
    const t = Date.parse(v.createdAt);
    return Number.isNaN(t) ? m : m === null ? t : Math.max(m, t);
  }, null);
  const daysAway = newest === null ? null : Math.floor((now - newest) / DAY);

  const sorted = videos.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const making = (v: VideoSummary) => beingMade(v) || (isJobActive(v.job) && (v.job.kind === "generate" || v.job.kind === "duplicate"));
  // The one running now beats ones waiting in line.
  const active = sorted.find((v) => making(v) && (v.job?.status === "running" || (v.status === "generating" && !isJobActive(v.job)))) ?? sorted.find(making);
  const continueWith = active ?? sorted[0] ?? null;

  const made = videos.filter(finished).length;
  const milestones: Milestone[] = [
    { id: "first", label: "First video", done: made >= 1, progress: Math.min(1, made), left: "your first one" },
    {
      id: "five",
      label: "5 videos",
      done: made >= 5,
      // Toward 5 from the first one (the trail's stops sit at 1 and 5).
      progress: Math.min(1, Math.max(0, (made - 1) / 4)),
      left: `${Math.max(0, 5 - made)} to go`,
    },
    {
      id: "streak",
      label: "4-week streak",
      done: streak >= 4,
      progress: Math.min(1, streak / 4),
      left: `${Math.max(0, 4 - streak)} ${4 - streak === 1 ? "week" : "weeks"} to go`,
    },
  ];

  return {
    thisWeek,
    goal,
    streak,
    finished: made,
    total: counted.length,
    daysAway,
    winBack: daysAway !== null && daysAway >= 7 && !active,
    continueWith,
    milestones,
  };
}

/** "Good morning" and friends, by the local hour. */
export function greeting(name: string | null, hour = new Date().getHours()): string {
  const who = name ? `, ${name}` : "";
  if (hour < 5) return `Up late${who}?`;
  if (hour < 12) return `Good morning${who}.`;
  if (hour < 18) return `Good afternoon${who}.`;
  return `Good evening${who}.`;
}
