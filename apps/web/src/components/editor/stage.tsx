"use client";

/**
 * The player, the hero of the editor: the rendered MP4 at its real shape on an ember-edged stage.
 * Behind it the current scene's frame glows, blurred, and cross-fades as playback moves on.
 * Native controls (the engine serves the file with Range, so seeking works).
 */
import { useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Format } from "@strix/shared";
import { cn } from "@/lib/utils";
import type { Player } from "./use-player";

function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

export function Stage({
  player,
  src,
  poster,
  ambient,
  format,
  dimmed,
  className,
}: {
  player: Player;
  src: string | null;
  poster: string | null;
  /** The current scene's frame, for the glow behind the player. */
  ambient: string | null;
  format: Format;
  /** A change is re-rendering the video: the stage cools a little. */
  dimmed?: boolean;
  className?: string;
}) {
  const [error, setError] = useState(false);
  const [areaRef, area] = useSize<HTMLDivElement>();
  const aspect = format === "short" ? 9 / 16 : 16 / 9;
  // Fit the picture inside the stage at its real aspect.
  const fit = area.w && area.h ? (area.w / area.h > aspect ? { w: area.h * aspect, h: area.h } : { w: area.w, h: area.w / aspect }) : null;
  const glow = ambient ?? poster;

  return (
    <div className={cn("ember-edge relative overflow-hidden rounded-[28px] bg-card", className)}>
      <div aria-hidden className="absolute inset-0">
        <AnimatePresence initial={false}>
          {glow && (
            <motion.img
              key={glow}
              src={glow}
              alt=""
              className="absolute inset-0 size-full scale-125 object-cover blur-[64px] saturate-[1.15]"
              initial={{ opacity: 0 }}
              animate={{ opacity: dimmed ? 0.16 : 0.32 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </AnimatePresence>
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_30%,rgba(18,13,11,.75)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-[radial-gradient(70%_100%_at_50%_100%,rgba(255,77,26,.24),rgba(179,32,15,.08)_50%,transparent_75%)]" />
      </div>

      <div ref={areaRef} className="absolute inset-5 flex items-center justify-center sm:inset-6">
        {fit && (
          <motion.div
            className="relative overflow-hidden rounded-[18px] bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,.9),0_0_0_1px_rgba(255,180,140,.12)]"
            initial={false}
            animate={{ width: fit.w, height: fit.h }}
            transition={{ type: "spring", stiffness: 300, damping: 34 }}
          >
            {src && (
              <video
                ref={player.attach}
                src={src}
                poster={poster ?? undefined}
                controls
                playsInline
                preload="metadata"
                className="size-full object-contain"
                aria-label="Video preview"
                onLoadedMetadata={() => setError(false)}
                onError={() => setError(true)}
              />
            )}
            {(!src || error) && (
              <div className="absolute inset-0 grid place-items-center p-6 text-center text-[15px] text-muted-foreground">
                {error ? "The video file couldn't be loaded. Is the engine running?" : "No video file yet."}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
