"use client";

/**
 * A real Strix clip, light on the network: its still shows first (next/image), and the video only
 * downloads once the page has loaded and the clip comes near the screen. It plays while it is on screen
 * (and `active`, when the caller decides), and pauses when it leaves, when the tab is hidden, or always
 * under reduced motion, where the still stays.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface ClipData {
  /** Served path of the short clip. */
  src: string;
  /** Its first frame, as a still. */
  still: string;
}

let idle: Promise<void> | null = null;

/** Resolves once the page has loaded and the browser is idle, so media never competes with first paint. */
export function pageIdle(): Promise<void> {
  if (typeof window === "undefined") return new Promise<void>(() => {});
  idle ??= new Promise<void>((resolve) => {
    const go = () => {
      if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout: 2500 });
      else globalThis.setTimeout(resolve, 400);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  });
  return idle;
}

/** True while the element is within `margin` of the screen. */
export function useNear(ref: RefObject<Element | null>, margin = "0px", threshold = 0): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(!!e?.isIntersecting), {
      rootMargin: margin,
      threshold,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, threshold]);
  return near;
}

export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduce;
}

export function Clip({
  clip,
  sizes,
  active = true,
  label,
  className,
  imgClassName,
  fit = "cover",
  preload = false,
}: {
  clip: ClipData;
  /** next/image sizes for the still. */
  sizes: string;
  /** Load the still early (it shows above the fold). */
  preload?: boolean;
  /** Whether the caller wants it playing (hover, selection); it still only plays on screen. */
  active?: boolean;
  /** Announced as an image; leave out when the clip sits beside its own label. */
  label?: string;
  className?: string;
  imgClassName?: string;
  fit?: "cover" | "contain";
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const near = useNear(box, "240px");
  const onScreen = useNear(box, "0px", 0.25);
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let alive = true;
    void pageIdle().then(() => alive && setReady(true));
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (ready && near && active && !reduce) setLoad(true);
  }, [ready, near, active, reduce]);

  useEffect(() => {
    const v = video.current;
    if (!v || !load) return;
    if (active && onScreen && visible && !reduce) void v.play().catch(() => {});
    else if (!v.paused) v.pause();
  }, [load, active, onScreen, visible, reduce]);

  const fitClass = fit === "cover" ? "object-cover" : "object-contain";
  return (
    <div
      ref={box}
      className={cn("relative overflow-hidden", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <Image
        src={clip.still}
        alt=""
        fill
        sizes={sizes}
        preload={preload}
        fetchPriority={preload ? "high" : undefined}
        draggable={false}
        className={cn(fitClass, imgClassName)}
      />
      {load && (
        <video
          ref={video}
          src={clip.src}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          tabIndex={-1}
          onPlaying={() => setPlaying(true)}
          className={cn(
            "absolute inset-0 size-full transition-opacity duration-500",
            fitClass,
            imgClassName,
            playing ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
