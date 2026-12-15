"use client";

/**
 * The landing page's scroll feel (after akai.run): Lenis eases the wheel and trackpad into one smooth
 * glide, and every element marked `data-reveal` (or `.lp-reveal`) fades and rises in once it enters the screen, staggered
 * by its `--reveal-delay`. Anchor links glide too. Off under reduced motion, where everything simply shows.
 */
import { useEffect } from "react";
import Lenis from "lenis";

export function SmoothScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Reveals: hidden until they enter the screen (landing.css `.lp-reveals [data-reveal]`).
    root.classList.add("lp-reveals");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("isIn");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    const watch = () =>
      document
        .querySelectorAll("[data-reveal]:not(.isIn), .lp-reveal:not(.isIn)")
        .forEach((el) => io.observe(el));
    watch();
    // Sections that mount their content late (client islands) are picked up as they appear.
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });

    let lenis: Lenis | null = null;
    let raf = 0;
    if (!reduce) {
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: { offset: 0 } });
      const tick = (t: number) => {
        lenis?.raf(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      io.disconnect();
      mo.disconnect();
      cancelAnimationFrame(raf);
      lenis?.destroy();
      root.classList.remove("lp-reveals");
    };
  }, []);
  return null;
}
