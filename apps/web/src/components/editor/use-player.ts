"use client";

/**
 * One controller for the stage's <video> and the timeline under it. It knows which scene is at the
 * playhead (React state, changes only at scene boundaries) and tells subscribers the exact time on
 * every frame while playing, so the playhead moves by direct DOM updates without re-rendering.
 *
 * When an edit replaces the file, the new one opens where the old one was.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SceneDetail } from "@strix/shared";
import { sceneAt } from "./video-utils";

export interface Player {
  /** Callback ref for the <video>. */
  attach: (el: HTMLVideoElement | null) => void;
  /** Scene index at the playhead. */
  active: number;
  /** Current time in seconds (0 before the video exists). */
  time: () => number;
  seek: (sec: number) => void;
  pause: () => void;
  /** Called with the time on every frame while playing and after every seek; returns an unsubscribe. */
  subscribe: (fn: (t: number) => void) => () => void;
}

export function usePlayer(scenes: SceneDetail[]): Player {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const listeners = useRef(new Set<(t: number) => void>());
  // Where the player was, per file, so the playhead stays put when an edit replaces the file.
  const position = useRef<{ src: string; t: number } | null>(null);

  const tick = useCallback(() => {
    if (!video) return;
    const t = video.currentTime;
    // While a new file loads the position resets to 0; only remember positions of a loaded file.
    if (video.readyState >= 1) position.current = { src: video.currentSrc, t };
    const i = Math.max(0, sceneAt(scenes, t));
    if (i !== activeRef.current) {
      activeRef.current = i;
      setActive(i);
    }
    for (const fn of listeners.current) fn(t);
  }, [video, scenes]);

  useEffect(() => {
    if (!video) return;
    let raf = 0;
    const loop = () => {
      tick();
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      tick();
    };
    const loaded = () => {
      const prev = position.current;
      if (prev && prev.src !== video.currentSrc && prev.t > 0)
        video.currentTime = Math.min(prev.t, Math.max(0, video.duration - 0.1));
      tick();
    };
    video.addEventListener("play", start);
    video.addEventListener("pause", stop);
    video.addEventListener("ended", stop);
    video.addEventListener("seeked", tick);
    video.addEventListener("timeupdate", tick);
    video.addEventListener("loadedmetadata", loaded);
    if (!video.paused) start();
    tick();
    return () => {
      cancelAnimationFrame(raf);
      video.removeEventListener("play", start);
      video.removeEventListener("pause", stop);
      video.removeEventListener("ended", stop);
      video.removeEventListener("seeked", tick);
      video.removeEventListener("timeupdate", tick);
      video.removeEventListener("loadedmetadata", loaded);
    };
  }, [video, tick]);

  const seek = useCallback(
    (sec: number) => {
      if (!video) return;
      video.currentTime = Math.max(0, sec + 0.001);
      tick();
    },
    [video, tick],
  );
  const pause = useCallback(() => video?.pause(), [video]);
  const time = useCallback(() => video?.currentTime ?? 0, [video]);
  const subscribe = useCallback((fn: (t: number) => void) => {
    listeners.current.add(fn);
    return () => void listeners.current.delete(fn);
  }, []);

  return useMemo(
    () => ({ attach: setVideo, active, time, seek, pause, subscribe }),
    [active, time, seek, pause, subscribe],
  );
}
