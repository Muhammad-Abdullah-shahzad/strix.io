"use client";

/**
 * The faint icon grid across the top of the hero, placed after agentmail.to's: three rows of two icons (a
 * clapperboard and a film frame) on a 73px pitch around the centre, with gaps where theirs has them. The
 * icons hold still; the whole grid only fades in once on load (hero.css). Any icon that would sit behind
 * the headline or the text beside it is left out, checked again whenever the hero changes size.
 */
import { useEffect, useRef } from "react";

const PITCH = 73;
const ROWS_Y = [117, 188, 259];

/** Each row: [column, icon], columns in half-pitch steps from the centre (−8.5 … 8.5). */
const GRID: [number, 0 | 1][][] = [
  [
    [-8.5, 0],
    [-6.5, 1],
    [-4.5, 1],
    [-3.5, 1],
    [0.5, 0],
    [1.5, 1],
    [2.5, 0],
    [3.5, 0],
    [5.5, 0],
    [6.5, 0],
  ],
  [
    [-8.5, 1],
    [-6.5, 0],
    [-3.5, 0],
    [-1.5, 1],
    [-0.5, 1],
    [0.5, 0],
    [1.5, 0],
    [3.5, 0],
    [5.5, 1],
    [6.5, 0],
    [8.5, 1],
  ],
  [
    [-8.5, 0],
    [-6.5, 1],
    [-0.5, 1],
    [0.5, 1],
    [1.5, 0],
    [5.5, 0],
    [7.5, 1],
    [8.5, 0],
  ],
];

/** 24×24 strokes: a clapperboard and a film frame. */
const ICONS = [
  "M4 10h16v10H4Z M4 10l1.6-5h14.8L19 10 M10 5l-2 5 M15 5l-2 5",
  "M5 4h14v16H5Z M9 4v16 M15 4v16 M5 8h4 M5 12h4 M5 16h4 M15 8h4 M15 12h4 M15 16h4 M2.5 9v6 M21.5 9v6",
];

/** Room kept clear around the headline and the side text. */
const CLEAR = 18;

export function HeroIcons() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current;
    const hero = box?.closest(".hx");
    if (!box || !hero) return;
    const check = () => {
      const keep = [...hero.querySelectorAll(".hx-h1, .hx-side")].map((e) => e.getBoundingClientRect());
      for (const icon of box.children) {
        const r = icon.getBoundingClientRect();
        const hit = keep.some(
          (k) =>
            r.right > k.left - CLEAR &&
            r.left < k.right + CLEAR &&
            r.bottom > k.top - CLEAR &&
            r.top < k.bottom + CLEAR,
        );
        (icon as SVGElement).style.visibility = hit ? "hidden" : "";
      }
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(hero);
    void document.fonts.ready.then(check);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="hx-icons">
      {GRID.flatMap((row, r) =>
        row.map(([col, icon]) => (
          <svg
            key={`${r}:${col}`}
            viewBox="0 0 24 24"
            className="hx-icon"
            style={{ left: `calc(50% + ${col * PITCH}px)`, top: ROWS_Y[r] }}
          >
            <path d={ICONS[icon]} />
          </svg>
        )),
      )}
    </div>
  );
}
