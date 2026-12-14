"use client";

/**
 * The hero's aurora: React Bits Aurora in light mode, a cobalt-to-sky curtain hanging from the top
 * of the page behind the headline, faded out at the bottom so it melts into the white/blue canvas.
 * Mounts once the page is idle (on phones, on first touch or after a short wait) and fades in.
 */
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { pageIdle } from "./clip";

const Aurora = dynamic(() => import("@/components/reactbits/Aurora"), { ssr: false });

const COLORS = ["#1d50c0", "#2350ff", "#3d7bff", "#86b4ff", "#1d50c0"];

const EDGES = "linear-gradient(180deg, #000 0%, #000 60%, transparent 100%)";

const FADE: React.CSSProperties = { maskImage: EDGES, WebkitMaskImage: EDGES };

const EVENTS = ["pointerdown", "touchstart", "scroll", "keydown"] as const;

export function HeroBackdrop() {
  const [mount, setMount] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    const start = () => {
      window.clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, start));
      if (alive) setMount(true);
    };
    const phone = window.matchMedia("(max-width: 767px), (pointer: coarse)").matches;
    void pageIdle().then(() => {
      if (!alive) return;
      if (!phone) {
        timer = window.setTimeout(start, 60);
        return;
      }
      EVENTS.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }));
      timer = window.setTimeout(start, 1200);
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, start));
    };
  }, []);

  useEffect(() => {
    if (!mount) return;
    const t = window.setTimeout(() => setShown(true), 80);
    return () => window.clearTimeout(t);
  }, [mount]);

  if (!mount) return null;
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 transition-opacity duration-[1200ms] ease-out", shown ? "opacity-100" : "opacity-0")}
      style={FADE}
    >
      <Aurora colorStops={COLORS} amplitude={1.2} blend={0.5} height={0.55} speed={0.8} glow={0.9} brightness={1.5} layers={3} lightMode intro />
    </div>
  );
}
