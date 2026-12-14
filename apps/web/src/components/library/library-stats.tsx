"use client";

/**
 * The library's headline: one display sentence with numbers that count up and roll to new values.
 * "26 finished videos, 22 minutes of film, 7 styles." Only finished videos count.
 */
import { useEffect, useMemo } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { VideoSummary } from "@strix/shared";

const nf = new Intl.NumberFormat("en");

function Count({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const spring = useSpring(0, { stiffness: 70, damping: 20 });
  useEffect(() => {
    if (reduced) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduced]);
  const text = useTransform(spring, (v) => nf.format(Math.round(v)));
  return <motion.span className="tabular-nums">{text}</motion.span>;
}

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

export function librarySummary(videos: VideoSummary[]) {
  const done = videos.filter((v) => v.status === "ready" || v.status === "needs-review");
  const seconds = done.reduce((sum, v) => sum + (v.durationSec ?? 0), 0);
  return { made: done.length, seconds, minutes: Math.round(seconds / 60), styles: new Set(done.map((v) => v.style)).size };
}

/** The sentence as a heading (h1, with "Library:" for screen readers) or as the page header's line (p). */
export function LibrarySentence({ videos, className, as: Tag = "p" }: { videos: VideoSummary[]; className?: string; as?: "h1" | "p" }) {
  const s = useMemo(() => librarySummary(videos), [videos]);
  const film = s.minutes >= 1 ? { n: s.minutes, unit: plural(s.minutes, "minute") } : { n: Math.round(s.seconds), unit: plural(Math.round(s.seconds), "second") };
  const spoken = s.made
    ? `${s.made} finished ${plural(s.made, "video")}, ${film.n} ${film.unit} of film, ${s.styles} ${plural(s.styles, "style")}.`
    : "Nothing finished yet.";

  return (
    <Tag className={className}>
      <span className="sr-only">{Tag === "h1" ? `Library: ${spoken}` : spoken}</span>
      <span aria-hidden>
        {s.made ? (
          <>
            <Count value={s.made} /> finished {plural(s.made, "video")}, <Count value={film.n} /> {film.unit} of film,{" "}
            <Count value={s.styles} /> {plural(s.styles, "style")}.
          </>
        ) : (
          "Nothing finished yet."
        )}
      </span>
    </Tag>
  );
}
