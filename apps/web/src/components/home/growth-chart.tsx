"use client";

/**
 * The library's growth as one line on the orange card: videos in the library at the end of each day.
 * One series, so no legend; the pointer (or the arrow keys) finds a day and the dark readout says the date,
 * the total and what was made that day. The same numbers are in a table for screen readers.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { GrowthPoint } from "./home-stats";

const M = { top: 10, right: 10, bottom: 24, left: 30 };

const dayFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const asDate = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, day!));
};

/** A round top for the axis: at least 4, so a small library doesn't draw as a wall. */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const step = v <= 10 ? 2 : v <= 20 ? 5 : v <= 50 ? 10 : v <= 100 ? 20 : 50;
  return Math.ceil(v / step) * step;
}

export function GrowthChart({ points }: { points: GrowthPoint[] }) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [at, setAt] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const top = useMemo(() => niceMax(Math.max(...points.map((p) => p.total), 0)), [points]);
  const iw = Math.max(0, size.w - M.left - M.right);
  const ih = Math.max(0, size.h - M.top - M.bottom);
  const x = (i: number) => M.left + (n <= 1 ? iw : (i / (n - 1)) * iw);
  const y = (v: number) => M.top + ih - (v / top) * ih;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join("");
  const area = n
    ? `${line}L${x(n - 1).toFixed(1)},${(M.top + ih).toFixed(1)}L${x(0).toFixed(1)},${(M.top + ih).toFixed(1)}Z`
    : "";
  const yTicks = [0, top / 2, top];
  const every = n <= 8 ? 1 : n <= 31 ? 5 : 15;
  const xTicks = points.map((_, i) => i).filter((i) => (n - 1 - i) % every === 0);

  const find = (clientX: number) => {
    const el = box.current;
    if (!el || n === 0) return;
    const px = clientX - el.getBoundingClientRect().left - M.left;
    setAt(Math.max(0, Math.min(n - 1, Math.round((px / Math.max(1, iw)) * (n - 1)))));
  };

  const hit = at === null ? null : points[at]!;
  const ready = size.w > 0 && size.h > 0;
  // The readout stays inside the plot: it flips to the left of the day near the right edge.
  const tipLeft = at !== null && x(at) > size.w - 170;

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={box}
        role="img"
        aria-label={`Videos in your library over the last ${n} days: ${points[0]?.total ?? 0} at the start, ${points.at(-1)?.total ?? 0} now.`}
        tabIndex={0}
        onPointerMove={(e) => find(e.clientX)}
        onPointerDown={(e) => find(e.clientX)}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
          e.preventDefault();
          const cur = at ?? n - 1;
          setAt(
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? n - 1
                : Math.max(0, Math.min(n - 1, cur + (e.key === "ArrowLeft" ? -1 : 1))),
          );
        }}
        className="absolute inset-0 touch-none rounded-[10px] outline-none focus-visible:shadow-[0_0_0_2px_rgb(255_255_255/0.7)]"
      >
        {ready && (
          <svg width={size.w} height={size.h} className="block">
            {yTicks.map((t) => (
              <g key={t}>
                <line
                  x1={M.left}
                  x2={size.w - M.right}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="rgb(255 255 255 / 0.26)"
                  strokeWidth={1}
                />
                <text
                  x={M.left - 8}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-white/75 text-[11px] tabular-nums"
                >
                  {Number.isInteger(t) ? t : ""}
                </text>
              </g>
            ))}
            {xTicks.map((i) => (
              <text
                key={i}
                x={x(i)}
                y={size.h - 6}
                textAnchor={i === n - 1 ? "end" : i === 0 ? "start" : "middle"}
                className="fill-white/75 text-[11px]"
              >
                {dayFmt.format(asDate(points[i]!.date))}
              </text>
            ))}
            <motion.path
              d={area}
              fill="rgb(255 255 255 / 0.16)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: reduce ? 0 : 0.35 }}
            />
            <motion.path
              d={line}
              fill="none"
              stroke="#fff"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
            {n > 0 && at === null && (
              <circle
                cx={x(n - 1)}
                cy={y(points[n - 1]!.total)}
                r={4.5}
                fill="#fff"
                stroke="var(--orange)"
                strokeWidth={2}
              />
            )}
            {hit && at !== null && (
              <g>
                <line
                  x1={x(at)}
                  x2={x(at)}
                  y1={M.top}
                  y2={M.top + ih}
                  stroke="rgb(255 255 255 / 0.7)"
                  strokeWidth={1}
                />
                <circle
                  cx={x(at)}
                  cy={y(hit.total)}
                  r={5}
                  fill="#fff"
                  stroke="var(--orange)"
                  strokeWidth={2}
                />
              </g>
            )}
          </svg>
        )}
      </div>
      {hit && at !== null && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-10 w-[152px] rounded-[12px] bg-ink px-3 py-2.5 text-on-ink shadow-[0_14px_30px_-12px_rgb(11_20_48/0.6)]"
          style={{
            left: tipLeft ? undefined : x(at) + 12,
            right: tipLeft ? size.w - x(at) + 12 : undefined,
            top: Math.max(0, Math.min(size.h - 86, y(hit.total) - 40)),
          }}
        >
          <p className="text-[11.5px] text-on-ink/70">{fullFmt.format(asDate(hit.date))}</p>
          <p className="display mt-0.5 text-[18px] leading-tight tabular-nums">
            {hit.total}{" "}
            <span className="font-sans text-[12px] font-medium tracking-normal text-on-ink/75">
              {hit.total === 1 ? "video" : "videos"}
            </span>
          </p>
          <p className="mt-1 rounded-full bg-white/12 px-2 py-0.5 text-center text-[11.5px] tabular-nums">
            {hit.made ? `+${hit.made} that day` : "None that day"}
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Videos in your library, by day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Made that day</th>
            <th scope="col">In the library</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{fullFmt.format(asDate(p.date))}</th>
              <td>{p.made}</td>
              <td>{p.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
