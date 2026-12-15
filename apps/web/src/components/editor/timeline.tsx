"use client";

/**
 * The scene timeline under the stage: a filmstrip with one frame per scene, each as wide as the scene
 * is long. A glowing playhead moves with playback; press and drag anywhere to scrub; the arrow keys
 * step from scene to scene. The scene at the playhead lights up, and a scene being redone glows.
 */
import { useCallback, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { SceneDetail } from "@strix/shared";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SwapText } from "@/components/motion/swap-text";
import type { Player } from "./use-player";
import { sceneAt, withVersion } from "./video-utils";

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

export function Timeline({
  player,
  scenes,
  redoing,
  thumbVersion,
  className,
}: {
  player: Player;
  scenes: SceneDetail[];
  /** The scene a running change is redoing, if any. */
  redoing: number | null;
  thumbVersion: string;
  className?: string;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const segRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const scrubbing = useRef(false);
  const active = Math.min(player.active, Math.max(0, scenes.length - 1));
  const total = scenes.at(-1)?.endSec ?? 0;

  // Place the playhead inside the scene it is in (frames have gaps, so map per frame).
  const place = useCallback(
    (t: number) => {
      const i = sceneAt(scenes, t);
      const seg = segRefs.current[i];
      const s = scenes[i];
      const head = headRef.current;
      if (seg && s && head) {
        const frac = Math.min(1, Math.max(0, (t - s.startSec) / Math.max(0.001, s.endSec - s.startSec)));
        head.style.transform = `translateX(${seg.offsetLeft + frac * seg.offsetWidth}px)`;
      }
      if (timeRef.current) timeRef.current.textContent = formatDuration(t);
    },
    [scenes],
  );

  const { subscribe, time } = player;
  useEffect(() => subscribe(place), [subscribe, place]);
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    place(time());
    const ro = new ResizeObserver(() => place(time()));
    ro.observe(strip);
    return () => ro.disconnect();
  }, [time, place]);

  /** The time under a pointer: inside a frame, its share of that scene; in a gap, the nearer edge. */
  const timeAt = (clientX: number): number | null => {
    const strip = stripRef.current;
    if (!strip) return null;
    const x = clientX - strip.getBoundingClientRect().left;
    let bestT: number | null = null;
    let bestD = Infinity;
    for (let i = 0; i < scenes.length; i++) {
      const s = scenes[i];
      const seg = segRefs.current[i];
      if (!s || !seg) continue;
      const left = seg.offsetLeft;
      const right = left + seg.offsetWidth;
      const d = x < left ? left - x : x > right ? x - right : 0;
      if (d >= bestD) continue;
      const frac = Math.min(1, Math.max(0, (x - left) / Math.max(1, seg.offsetWidth)));
      bestT = s.startSec + frac * (s.endSec - s.startSec);
      bestD = d;
    }
    return bestT;
  };

  const scrubTo = (clientX: number) => {
    const t = timeAt(clientX);
    if (t !== null) player.seek(Math.min(t, Math.max(0, total - 0.05)));
  };

  const step = (i: number) => {
    const next = Math.max(0, Math.min(scenes.length - 1, i));
    const s = scenes[next];
    if (!s) return;
    segRefs.current[next]?.focus();
    player.seek(s.startSec);
  };

  if (!scenes.length) return null;

  return (
    <section aria-label="Scene timeline" className={className}>
      <div className="flex items-baseline justify-between px-1 pb-2.5 text-[13px] text-muted-foreground">
        <span>
          Scene <SwapText value={String(active + 1)} className="text-foreground tabular-nums" /> of{" "}
          {scenes.length}
          {redoing !== null && <span className="ml-4 text-orange-ink">Redoing scene {redoing + 1}</span>}
        </span>
        <span className="tabular-nums">
          <span ref={timeRef} className="text-foreground">
            0:00
          </span>{" "}
          of {formatDuration(total)}
        </span>
      </div>

      <div
        ref={stripRef}
        role="toolbar"
        aria-label="Scenes. Use the arrow keys to move between scenes."
        className="relative flex h-[68px] cursor-pointer touch-none gap-1.5 select-none"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          scrubbing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubTo(e.clientX);
        }}
        onPointerMove={(e) => {
          if (scrubbing.current) scrubTo(e.clientX);
        }}
        onPointerUp={() => {
          scrubbing.current = false;
        }}
        onPointerCancel={() => {
          scrubbing.current = false;
        }}
      >
        {scenes.map((s, i) => {
          const isActive = i === active;
          const isRedoing = redoing === i;
          const thumb = s.thumbUrl ? withVersion(s.thumbUrl, thumbVersion) : null;
          return (
            <button
              key={s.id}
              ref={(el) => {
                segRefs.current[i] = el;
              }}
              type="button"
              tabIndex={isActive ? 0 : -1}
              aria-label={`Scene ${i + 1}, ${formatDuration(s.startSec)} to ${formatDuration(s.endSec)}${isRedoing ? ", being redone" : ""}`}
              aria-current={isActive ? "true" : undefined}
              // Pointer presses scrub (above); this is the keyboard's Enter and Space.
              onClick={(e) => {
                if (e.detail === 0) player.seek(s.startSec);
              }}
              onKeyDown={(e) => {
                const next =
                  e.key === "ArrowRight"
                    ? i + 1
                    : e.key === "ArrowLeft"
                      ? i - 1
                      : e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? scenes.length - 1
                          : null;
                if (next === null) return;
                e.preventDefault();
                step(next);
              }}
              style={{ flexGrow: Math.max(0.25, s.endSec - s.startSec) }}
              className="group relative min-w-3 basis-0 rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <span className="absolute inset-0 overflow-hidden rounded-[10px] bg-sand ring-1 ring-border">
                <AnimatePresence initial={false}>
                  {thumb && (
                    <motion.img
                      key={thumb}
                      src={thumb}
                      alt=""
                      draggable={false}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: isRedoing ? 0.3 : isActive ? 1 : 0.42 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className={cn(
                        "absolute inset-0 size-full object-cover",
                        !isActive && "group-hover:opacity-80!",
                      )}
                    />
                  )}
                </AnimatePresence>
                {isRedoing && (
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 bg-[radial-gradient(90%_90%_at_50%_100%,rgb(35_80_255/60%),rgb(35_80_255/18%)_60%,transparent)]"
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
                <span
                  className={cn(
                    "absolute bottom-1 left-1 rounded-[5px] bg-card/90 px-1 py-[3px] text-[11px] leading-none tabular-nums transition-colors duration-200",
                    isActive ? "text-foreground" : "text-foreground/70",
                  )}
                >
                  {i + 1}
                </span>
              </span>
              {isRedoing && (
                <span
                  aria-hidden
                  className="ember-halo pointer-events-none absolute inset-0 rounded-[10px]"
                />
              )}
              {isActive && (
                <motion.span
                  layoutId="timeline-current"
                  aria-hidden
                  className="pointer-events-none absolute -inset-[3px] rounded-[13px] ring-2 ring-orange-deep"
                  transition={SPRING}
                />
              )}
            </button>
          );
        })}

        <div
          ref={headRef}
          aria-hidden
          className="pointer-events-none absolute -top-2.5 -bottom-2.5 left-0 z-10 w-[2px] -translate-x-px rounded-full bg-ink shadow-[0_0_0_1px_rgb(255_255_255/75%)]"
        >
          <span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-orange ring-2 ring-card" />
        </div>
      </div>
    </section>
  );
}
