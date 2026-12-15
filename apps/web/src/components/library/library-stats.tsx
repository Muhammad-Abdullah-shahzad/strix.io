"use client";

/** The library's numbers: they count up on arrival and roll to new values as videos finish. */
import { useEffect } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { VideoSummary } from "@strix/shared";

const nf = new Intl.NumberFormat("en");

export function Count({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const spring = useSpring(0, { stiffness: 70, damping: 20 });
  useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduced]);
  const text = useTransform(spring, (v) => nf.format(Math.round(v)));
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

/** What the channel header counts: every reel, the finished ones, the posted ones, the ones being made. */
export function libraryCounts(videos: VideoSummary[]) {
  let ready = 0;
  let posted = 0;
  let making = 0;
  for (const v of videos) {
    if (v.status === "ready" || v.status === "needs-review") ready++;
    if (v.publishedAt) posted++;
    if (
      v.status === "queued" ||
      v.status === "generating" ||
      v.job?.status === "queued" ||
      v.job?.status === "running"
    )
      making++;
  }
  return { reels: videos.length, ready, posted, making };
}
