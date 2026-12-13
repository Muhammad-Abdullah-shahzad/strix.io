"use client";

/**
 * The library wall: videos grouped by the day they were made, each day a contact sheet of justified
 * rows. Tiles are placed absolutely, so filtering moves every tile to its new place (and size) with a
 * spring, leaving tiles fade out where they stood, and a day with nothing left folds away.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { VideoSummary } from "@strix/shared";
import { aspectOf, justify, targetRowHeight, WALL_GAP } from "./justify";
import { VideoTile } from "./video-tile";

const EASE = [0.22, 1, 0.36, 1] as const;
const MOVE = { type: "spring", stiffness: 260, damping: 32, mass: 0.9 } as const;

export interface DayGroup {
  key: string;
  label: string;
  videos: VideoSummary[];
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Newest day first: "Today", "Yesterday", then "December 11" (with the year if it isn't this year). */
export function groupByDay(videos: VideoSummary[], now = new Date()): DayGroup[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const groups = new Map<string, DayGroup>();
  for (const v of videos) {
    const d = new Date(v.createdAt);
    const key = dayKey(d);
    let g = groups.get(key);
    if (!g) {
      const label =
        key === today
          ? "Today"
          : key === yesterday
            ? "Yesterday"
            : d.toLocaleDateString("en", { month: "long", day: "numeric", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
      g = { key, label, videos: [] };
      groups.set(key, g);
    }
    g.videos.push(v);
  }
  return [...groups.values()];
}

/** Width of an element, measured before paint and kept current. */
export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export function Wall({ groups }: { groups: DayGroup[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  return (
    <div ref={ref}>
      <AnimatePresence initial={false}>
        {width > 0 && groups.map((g, i) => <DaySection key={g.key} group={g} width={width} first={i === 0} />)}
      </AnimatePresence>
    </div>
  );
}

function DaySection({ group, width, first }: { group: DayGroup; width: number; first: boolean }) {
  const reduced = useReducedMotion();
  const { boxes, height } = useMemo(
    () => justify(group.videos.map((v) => aspectOf(v.format)), width, targetRowHeight(width), WALL_GAP),
    [group.videos, width],
  );
  const n = group.videos.length;
  const headingId = `day-${group.key}`;

  return (
    <motion.section
      aria-labelledby={headingId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, height: 0, overflow: "hidden", transition: { duration: 0.28, ease: EASE } }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <div className={first ? "pt-2" : "pt-14"}>
        <h2 id={headingId} className="mb-5 flex items-baseline gap-4">
          <span className="display text-[clamp(28px,2.8vw,40px)] leading-none text-foreground">{group.label}</span>
          <span className="text-[15px] text-muted-foreground tabular-nums">
            {n} {n === 1 ? "video" : "videos"}
          </span>
        </h2>
        <motion.ul
          className="relative"
          aria-label={`Videos made ${group.label === "Today" || group.label === "Yesterday" ? group.label.toLowerCase() : `on ${group.label}`}`}
          initial={false}
          animate={{ height }}
          transition={reduced ? { duration: 0 } : MOVE}
        >
          <AnimatePresence initial={true}>
            {group.videos.map((v, i) => {
              const box = boxes[i];
              return box ? <VideoTile key={v.id} video={v} box={box} delay={Math.min(i * 0.025, 0.35)} /> : null;
            })}
          </AnimatePresence>
        </motion.ul>
      </div>
    </motion.section>
  );
}

/** Loading: a wall of blank frames in the same rhythm. */
export function WallSkeleton() {
  const [ref, width] = useWidth<HTMLDivElement>();
  const aspects = [9 / 16, 9 / 16, 16 / 9, 9 / 16, 9 / 16, 9 / 16, 9 / 16, 16 / 9, 9 / 16, 9 / 16, 9 / 16, 9 / 16];
  const { boxes, height } = width ? justify(aspects, width, targetRowHeight(width), WALL_GAP) : { boxes: [], height: 0 };
  return (
    <div ref={ref} aria-busy="true" aria-label="Loading your videos" className="pt-2">
      <div className="mb-5 h-9 w-40 animate-pulse rounded-[10px] bg-card" />
      <div className="relative" style={{ height }}>
        {boxes.map((b, i) => (
          <motion.div
            key={i}
            className="absolute animate-pulse rounded-[14px] bg-card"
            style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.03, duration: 0.3 }}
          />
        ))}
      </div>
    </div>
  );
}
