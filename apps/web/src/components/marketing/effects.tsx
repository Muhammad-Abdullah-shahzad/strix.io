"use client";

/**
 * The page's scroll reveals in one small island, so the sections themselves stay server-rendered:
 * - `[data-reveal]`: gets `data-in` the first time it comes on screen (marketing.css animates it in);
 * - `[data-count]`: counts up to its number when revealed.
 * The sections below the fold hydrate in their own Suspense boundaries, a little after this island, so
 * nothing here touches the page until it has gone idle (by then React has hydrated it all); otherwise a
 * written attribute would show up as a hydration mismatch. Words that light up as they cross the screen
 * (`[data-lit]`) need no script: marketing.css runs them on a scroll timeline.
 * Reduced motion: everything is shown at once and nothing counts.
 */
import { useEffect } from "react";
import { pageIdle } from "./clip";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function countUp(el: HTMLElement) {
  const to = Number(el.dataset.count);
  if (!Number.isFinite(to) || reduced()) return;
  const start = performance.now();
  const dur = 1100;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = String(Math.round(to * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(tick);
  };
  el.textContent = "0";
  requestAnimationFrame(tick);
}

export function PageEffects() {
  useEffect(() => {
    let reveal: IntersectionObserver | null = null;
    let alive = true;
    void pageIdle().then(() => {
      if (!alive) return;
      reveal = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const el = e.target as HTMLElement;
            el.dataset.in = "";
            reveal?.unobserve(el);
            el.querySelectorAll<HTMLElement>("[data-count]").forEach(countUp);
          }
        },
        { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
      );
      document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => reveal?.observe(el));
    });
    return () => {
      alive = false;
      reveal?.disconnect();
    };
  }, []);
  return null;
}
