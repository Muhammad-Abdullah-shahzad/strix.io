"use client";

/**
 * The month's hover preview (owner, 2026-12-15: "more attractive and interactive"): rest the pointer on
 * a planned day and a card opens beside it with the day playing (its finished video, or a clip of its
 * style before it is made), the whole topic, when it goes live, and what a click or a drag does. It
 * only shows something; the day itself still takes the click. Pointers that can hover only.
 */
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { CalendarEntry, CalendarSettings } from "@strix/shared";
import { dayWords, formatOf, styleLabel, styleOf, timeOf, timeWords } from "./calendar-model";
import type { DayMedia } from "./day-media";
import { hostOf } from "./planner-parts";
import { StatusWord } from "./status-mark";

const EASE = [0.22, 1, 0.36, 1] as const;
const WIDTH = 340;
const HEIGHT = 236;
const GAP = 12;

export interface Peek {
  entry: CalendarEntry;
  media: DayMedia;
  rect: DOMRect;
  /** It can still be dragged to another day. */
  movable: boolean;
}

export function DayPeek({ peek, settings }: { peek: Peek | null; settings: CalendarSettings | null }) {
  const reduce = useReducedMotion();
  // The month only renders in the browser (its data comes from the client's query cache).
  if (typeof document === "undefined") return null;

  let pos: { left: number; top: number; side: 1 | -1 } | null = null;
  if (peek) {
    const { rect } = peek;
    const right = rect.right + GAP + WIDTH <= window.innerWidth - 12;
    const left = right ? rect.right + GAP : Math.max(12, rect.left - GAP - WIDTH);
    const top = Math.min(
      Math.max(12, rect.top + rect.height / 2 - HEIGHT / 2),
      window.innerHeight - HEIGHT - 12,
    );
    pos = { left, top, side: right ? 1 : -1 };
  }

  return createPortal(
    <AnimatePresence>
      {peek && pos && (
        <motion.div
          key={peek.entry.id}
          role="presentation"
          aria-hidden
          initial={{ opacity: 0, scale: 0.96, x: reduce ? 0 : -8 * pos.side }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
          transition={{ duration: 0.24, ease: EASE }}
          style={{ left: pos.left, top: pos.top, width: WIDTH, height: HEIGHT }}
          className="pointer-events-none fixed z-40 flex gap-3.5 overflow-hidden rounded-[20px] border border-border bg-white p-2.5 shadow-[0_24px_60px_-24px_rgb(11_20_48/0.45),0_2px_6px_rgb(11_20_48/0.06)]"
        >
          <PeekClip media={peek.media} />
          <div className="flex min-w-0 flex-1 flex-col py-1.5 pr-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-muted-foreground">
                {dayWords(peek.entry.date).dayMonth} · {timeWords(timeOf(peek.entry, settings))}
              </span>
            </div>
            <StatusWord status={peek.entry.status} className="mt-1.5" />
            <p className="mt-1.5 line-clamp-4 text-[14px] leading-[1.35] font-semibold text-pretty text-foreground">
              {peek.entry.topic}
            </p>
            <p className="mt-1.5 truncate text-[12px] text-muted-foreground">
              {styleLabel(styleOf(peek.entry, settings))}
              {formatOf(peek.entry, settings) === "long" ? " · Long" : " · Short"}
              {peek.entry.productUrl ? ` · ${hostOf(peek.entry.productUrl)}` : ""}
            </p>
            <p className="mt-auto text-[11.5px] leading-snug text-muted-foreground/90">
              {peek.media.made ? "Your video. " : "A clip of its look; the video is made before its day. "}
              {peek.movable ? "Click to open, drag to move." : "Click to open."}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** The day playing, muted, in a 9:16 frame. */
function PeekClip({ media }: { media: DayMedia }) {
  return (
    <div className="relative h-full w-[122px] shrink-0 overflow-hidden rounded-[14px] bg-[#0b1430]">
      {media.still && (
        <img src={media.still} alt="" className="absolute inset-0 size-full object-cover" draggable={false} />
      )}
      {media.clip && (
        <video
          key={media.clip}
          src={media.clip}
          poster={media.still ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {!media.made && (
        <span className="absolute inset-x-1.5 bottom-1.5 rounded-full bg-white/85 px-2 py-0.5 text-center text-[10.5px] font-semibold text-foreground backdrop-blur-sm">
          The look
        </span>
      )}
    </div>
  );
}
