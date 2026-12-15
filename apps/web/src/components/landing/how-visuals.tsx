"use client";
/**
 * The three small mock-ups on "How it works", built in code: a link being read, a video being made, a week
 * of posts going out. Each plays on a loop while it is on screen; with reduced motion each shows its end
 * state.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Seconds since mount, looping every `loop` seconds; a large constant when motion is reduced. */
function useClock(loop: number, still: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (still) return;
    const start = performance.now();
    const id = window.setInterval(() => setT(((performance.now() - start) / 1000) % loop), 80);
    return () => window.clearInterval(id);
  }, [loop, still]);
  return still ? 99 : t;
}

const Check = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden className={className}>
    <path
      d="M3.5 8.4 6.6 11.4 12.5 4.8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ---------- 1. Paste a product link ---------- */
const LINK_URL = "https://www.kaleidly.com";
const POINTS = ["Long videos into vertical clips", "Every clip scored for you", "Posts in your own voice"];

export function LinkVisual({ still }: { still: boolean }) {
  const t = useClock(10, still);
  const typed = LINK_URL.slice(0, Math.max(0, Math.floor((t - 0.3) / 0.055)));
  const done = typed.length === LINK_URL.length;
  const card = t > 1.9;
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="how-input">
        <span className="how-input-label lp-mono">LINK</span>
        <span className="truncate text-[var(--lp-paper)]">
          {typed}
          {!done && <span className="how-caret" />}
        </span>
        <span className={cn("how-input-go", done && "how-input-go-on")}>Make video</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <AnimatePresence>
          {card && (
            <motion.div
              className="how-product"
              initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <div className="how-product-img">
                <img src={withBase("/marketing/samples/kaleidly-start.jpg")} alt="" />
              </div>
              <div className="flex min-w-0 flex-col justify-center gap-3 p-1">
                <p className="lp-mono">READ FROM THE PAGE</p>
                <p className="text-[clamp(20px,2vw,26px)] leading-none text-[var(--lp-paper)]">Kaleidly</p>
                <ul className="flex flex-col gap-2">
                  {POINTS.map((p, i) => (
                    <motion.li
                      key={p}
                      className="flex items-center gap-2 text-[14px] text-[var(--lp-ink-72)]"
                      initial={{ opacity: 0, x: -8 }}
                      animate={t > 2.5 + i * 0.5 ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
                      transition={{ duration: 0.4, ease: EASE }}
                    >
                      <Check className="size-4 shrink-0 text-[var(--lp-accent-ink)]" />
                      {p}
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------- 2. Strix makes the video ---------- */
const TASKS = ["Script", "Voice", "Scenes", "Captions", "Render"];

export function MakeVisual({ still }: { still: boolean }) {
  const t = useClock(9, still);
  const at = (i: number) => 0.5 + i * 0.75;
  const doneCount = TASKS.filter((_, i) => t > at(i) + 0.7).length;
  const progress = Math.min(1, Math.max(0, (t - 0.5) / (at(4) + 0.7 - 0.5)));
  return (
    <div className="how-make">
      <div className="flex min-w-0 flex-col justify-center gap-5">
        <ul className="flex flex-col gap-3">
          {TASKS.map((task, i) => {
            const state = i < doneCount ? "done" : t > at(i) ? "run" : "wait";
            return (
              <li key={task} className="how-task" data-state={state}>
                <span className="how-task-mark">
                  {state === "done" ? (
                    <Check className="size-3.5" />
                  ) : state === "run" ? (
                    <span className="how-spin" />
                  ) : null}
                </span>
                <span>{task}</span>
                <span className="lp-mono ml-auto">
                  {state === "done" ? "DONE" : state === "run" ? "WORKING" : ""}
                </span>
              </li>
            );
          })}
        </ul>
        <div>
          <div className="flex justify-between">
            <span className="lp-mono">{progress >= 1 ? "READY" : "MAKING"}</span>
            <span className="lp-mono tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
          <div className="how-bar mt-2">
            <div className="how-bar-fill" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      </div>
      <div className="how-phone">
        <video
          src={withBase("/marketing/samples/kaleidly-start.mp4")}
          poster={withBase("/marketing/samples/kaleidly-start.jpg")}
          muted
          loop
          autoPlay
          playsInline
          aria-hidden
          style={{
            filter: `blur(${(1 - progress) * 14}px) saturate(${0.4 + progress * 0.6})`,
            opacity: 0.35 + progress * 0.65,
          }}
        />
      </div>
    </div>
  );
}

/* ---------- 3. It posts on schedule ---------- */
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const THUMBS = [
  withBase("/marketing/samples/kaleidly-blocky-3d.jpg"),
  withBase("/marketing/samples/kaleidly-start.jpg"),
  withBase("/marketing/samples/kaleidly-start.jpg"),
  null,
  withBase("/marketing/samples/kaleidly-blocky-3d.jpg"),
  withBase("/marketing/samples/kaleidly-start.jpg"),
  null,
];
const POSTED = 2;

export function PostVisual({ still }: { still: boolean }) {
  const t = useClock(10, still);
  const posted = t > 3;
  return (
    <div className="flex h-full flex-col justify-center gap-5">
      <div className="flex items-baseline justify-between">
        <span className="text-[15px] text-[var(--lp-paper)]">This week</span>
        <span className="lp-mono">DEC 14 – 20</span>
      </div>
      <div className="how-week">
        {DAYS.map((d, i) => {
          const src = THUMBS[i];
          const show = !!src && t > 0.4 + i * 0.25;
          return (
            <div key={d} className={cn("how-day", i === POSTED && posted && "how-day-posted")}>
              <span className="lp-mono">{d}</span>
              <span className="text-[13px] text-[var(--lp-ink-72)]">{14 + i}</span>
              <div className="how-day-slot">
                <AnimatePresence>
                  {show && (
                    <motion.img
                      src={src}
                      alt=""
                      initial={{ opacity: 0, scale: 0.9, filter: "blur(6px)" }}
                      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE }}
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>
      <div className="how-post-row">
        <AnimatePresence mode="wait">
          {posted ? (
            <motion.span
              key="posted"
              className="how-pill how-pill-on"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <span className="how-pill-dot" />
              Posted
            </motion.span>
          ) : (
            <motion.span key="sched" className="how-pill" exit={{ opacity: 0 }}>
              Scheduled
            </motion.span>
          )}
        </AnimatePresence>
        <span className="lp-mono">YOUTUBE · 10:00 AM</span>
        <span className="ml-auto truncate text-[13px] text-[var(--lp-ink-55)]">
          How to start with Kaleidly
        </span>
      </div>
    </div>
  );
}
