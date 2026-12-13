"use client";

/**
 * Real Strix clips on the landing page, light on the network: each shows its still first (next/image),
 * and its video only downloads and plays once the page has loaded, while it is on screen. It pauses
 * when it leaves the screen or the tab is hidden. With reduced motion nothing plays by itself.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import type { Clip } from "./content";

let idle: Promise<void> | null = null;

/** Resolves once the page has loaded and the browser is idle, so clips never compete with first paint. */
export function pageIdle(): Promise<void> {
  if (typeof window === "undefined") return new Promise<void>(() => {});
  idle ??= new Promise<void>((resolve) => {
    const go = () => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 1600 });
      else globalThis.setTimeout(resolve, 300);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  });
  return idle;
}

/** True while at least `threshold` of the element is on screen. */
export function useOnScreen(ref: RefObject<Element | null>, threshold = 0.35, rootMargin = "0px"): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setOn(!!entry && entry.isIntersecting && entry.intersectionRatio >= threshold),
      { threshold: [0, threshold], rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, rootMargin]);
  return on;
}

/** Plays the video while `want` holds, the page is idle and the tab is visible; pauses otherwise. */
function usePlayback(ref: RefObject<HTMLVideoElement | null>, want: boolean) {
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let alive = true;
    void pageIdle().then(() => alive && setReady(true));
    const onVis = () => setVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (want && ready && visible) void v.play().catch(() => {});
    else if (!v.paused) v.pause();
  }, [ref, want, ready, visible]);
}

export function ClipView({
  clip,
  play = "auto",
  sizes,
  label,
  className,
  stillPreload = false,
  fit = "cover",
}: {
  clip: Clip;
  /** "auto": plays while on screen. true/false: the caller decides (hover, focus, selection). */
  play?: "auto" | boolean;
  /** next/image sizes for the still. */
  sizes: string;
  /** Announced as an image; leave out when the clip is decoration beside its own label. */
  label?: string;
  className?: string;
  stillPreload?: boolean;
  fit?: "cover" | "contain";
}) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const onScreen = useOnScreen(box, 0.3);
  const [shown, setShown] = useState(false);
  const want = play === "auto" ? onScreen && !reduce : play && onScreen;
  usePlayback(video, want);

  return (
    <div
      ref={box}
      className={cn("relative overflow-hidden bg-raised", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <Image
        src={clip.still}
        alt=""
        fill
        sizes={sizes}
        preload={stillPreload}
        draggable={false}
        className={cn(fit === "cover" ? "object-cover" : "object-contain")}
      />
      <video
        ref={video}
        src={clip.src}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden
        tabIndex={-1}
        onPlaying={() => setShown(true)}
        className={cn(
          "absolute inset-0 size-full transition-opacity duration-500",
          fit === "cover" ? "object-cover" : "object-contain",
          shown ? "opacity-100" : "opacity-0",
        )}
      />
    </div>
  );
}
