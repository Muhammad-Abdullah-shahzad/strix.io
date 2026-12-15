/** Sets by the water: ocean (a beach) and harbor (a dock). */
import React from "react";
import { buildSky, glints, waveStrokes } from "./anim";
import { hills, mp } from "./common";
import { INK, mixHex, mod, n1, polyD, range, ridgeY, type Pt } from "./kit";
import { grassTuft, house, palm, rock, vGrad, type Ctx } from "./shapes";
import type { SetBuilder } from "./types";

const ink = (c: Ctx, w = 1) => ({
  stroke: INK,
  strokeWidth: n1(c.g.sw * w),
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
});

/** Sea colours for the time of day: [near horizon, deep]. */
function seaCols(c: Ctx): [string, string, string] {
  const { P } = c;
  if (P.night) return ["#2E4482", "#1A2A5E", "#8FA6E0"];
  if (P.sunset) return ["#E8A08A", "#5A5C9A", "#FFD7A0"];
  return ["#8FD3EC", "#2C8CC4", "#FFFFFF"];
}

/** The sea plane in the far layer: gradient + sun/moon reflection column. */
function farSea(c: Ctx, seaHz: number, o: { sunX?: number } = {}) {
  const { g, P } = c;
  const [hzCol, deep] = seaCols(c);
  const id = `${c.uid}-sea`;
  const sunX = (o.sunX ?? (P.sunset ? 0.26 : 0.2)) * g.W;
  return {
    node: (
      <g key="sea">
        <defs>
          {vGrad(id, seaHz, g.gy, [
            [0, hzCol],
            [1, deep],
          ])}
        </defs>
        <rect
          x={n1(g.x0)}
          y={n1(seaHz)}
          width={n1(g.x1 - g.x0)}
          height={n1(g.y1 - seaHz)}
          fill={`url(#${id})`}
        />
        <rect
          x={n1(g.x0)}
          y={n1(seaHz - 1)}
          width={n1(g.x1 - g.x0)}
          height={n1(Math.max(2, g.u * 0.5))}
          fill={mixHex(hzCol, "#FFFFFF", 0.35)}
          opacity={0.7}
        />
      </g>
    ),
    reflection: (f: number, fps: number) => {
      const t = f / fps;
      const col = P.night ? "#E8E6D0" : P.sunset ? "#FFD08A" : "#FFFBE6";
      const rows = 9;
      return (
        <g key="refl" fillOpacity={P.night ? 0.55 : P.sunset ? 0.8 : 0.5}>
          {Array.from({ length: rows }, (_, i) => {
            const k = i / (rows - 1);
            const y = seaHz + g.u * 1.5 + (g.gy - seaHz) * 0.55 * k * k;
            const w = g.pp * (0.25 - k * 0.12) * (1 + 0.25 * Math.sin(t * 2.2 + i * 1.7));
            const x = sunX + Math.sin(t * 1.3 + i) * g.u * 1.5;
            return (
              <rect
                key={i}
                x={n1(x - w / 2)}
                y={n1(y)}
                width={n1(w)}
                height={n1(g.u * (0.8 + k * 0.8))}
                rx={n1(g.u * 0.5)}
                fill={col}
              />
            );
          })}
        </g>
      );
    },
  };
}

/** A small sailing boat (mid layer), drawn at (x, waterline). */
function sailboat(c: Ctx, key: string, x: number, y: number, s: number, sail: string, d: number, rock = 0) {
  const { P } = c;
  return (
    <g key={key} transform={`rotate(${n1(rock)} ${n1(x)} ${n1(y)})`}>
      <path
        d={polyD([
          [x - s * 0.5, y - s * 0.14],
          [x + s * 0.55, y - s * 0.14],
          [x + s * 0.38, y + s * 0.04],
          [x - s * 0.36, y + s * 0.04],
        ])}
        fill={P.lit("#8A5A3A", d)}
      />
      <path
        d={polyD([
          [x + s * 0.1, y - s * 0.14],
          [x + s * 0.55, y - s * 0.14],
          [x + s * 0.38, y + s * 0.04],
          [x + s * 0.1, y + s * 0.04],
        ])}
        fill={P.shd("#8A5A3A", d)}
      />
      <rect
        x={n1(x - s * 0.015)}
        y={n1(y - s * 1.05)}
        width={n1(s * 0.03)}
        height={n1(s * 0.92)}
        fill={P.shd("#6B5A4E", d)}
      />
      <path
        d={polyD([
          [x - s * 0.02, y - s * 1.0],
          [x - s * 0.02, y - s * 0.2],
          [x - s * 0.45, y - s * 0.2],
        ])}
        fill={P.lit("#F6F1E6", d)}
      />
      <path
        d={polyD([
          [x + s * 0.03, y - s * 0.95],
          [x + s * 0.03, y - s * 0.22],
          [x + s * 0.42, y - s * 0.22],
        ])}
        fill={P.lit(sail, d)}
      />
    </g>
  );
}

/* ---------------------------------------------------------------- ocean (beach) */

export const ocean: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const seaHz = g.horizon + g.pp * 0.12;
  const sea = farSea(c, seaHz);
  const [, deep, foam] = seaCols(c);
  // far: island on one side
  const isX = g.cx + g.W * 0.38;
  const isW = g.pp * 1.2;
  const island = (
    <g key="island">
      <path
        d={`M${n1(isX - isW / 2)},${n1(seaHz + 2)}Q${n1(isX - isW * 0.2)},${n1(seaHz - g.pp * 0.22)} ${n1(isX)},${n1(seaHz - g.pp * 0.2)}Q${n1(isX + isW * 0.25)},${n1(seaHz - g.pp * 0.16)} ${n1(isX + isW / 2)},${n1(seaHz + 2)}Z`}
        fill={P.lit("#6E9A72", 0.55)}
      />
      {palm(c, "ip1", isX - isW * 0.08, seaHz - g.pp * 0.19, g.pp * 0.22, 0.55, -0.4)}
      {palm(c, "ip2", isX + isW * 0.06, seaHz - g.pp * 0.18, g.pp * 0.18, 0.55, 0.35)}
    </g>
  );
  const far = (f: number, fps: number) => {
    const t = f / fps;
    const shipSpan = g.x1 - g.x0;
    const shipX = g.x0 + mod(range(r, "ship", 0, shipSpan) + t * g.u * 0.6, shipSpan);
    return (
      <>
        {sea.node}
        {sea.reflection(f, fps)}
        {island}
        {sailboat(c, "dist", shipX, seaHz + g.u * 0.6, g.pp * 0.16, "#F6F1E6", 0.5)}
      </>
    );
  };
  // middle: closer water with waves, a rock outcrop and a boat with the accent sail
  const midTop = seaHz + (g.back - seaHz) * 0.25;
  const rockX = g.cx - g.W * 0.48;
  const midStatic = (
    <g>
      {rock(c, "mr1", rockX, g.back + g.pp * 0.02, M * 1.6, M * 0.7, 0.12, { color: "#8C8A86" })}
      {rock(c, "mr2", rockX + M * 1.0, g.back + g.pp * 0.02, M * 0.8, M * 0.35, 0.12, { color: "#8C8A86" })}
      {rock(c, "mr3", g.cx + g.W * 0.56, g.back + g.pp * 0.02, M * 1.2, M * 0.5, 0.12, { color: "#8C8A86" })}
    </g>
  );
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    const bob = Math.sin(t * 1.4) * M * 0.02;
    return (
      <>
        {waveStrokes(c, "wv", midTop, g.back - g.pp * 0.02, mixHex(foam, deep, 0.15), f, fps, {
          rows: 5,
          opacity: 0.55,
        })}
        {glints(c, "gl", g.x0, g.x1, midTop, g.back, 14, foam, f, fps)}
        {sailboat(
          c,
          "sb",
          g.cx + g.W * 0.27,
          midTop + (g.back - midTop) * 0.3 + bob,
          M * 0.75,
          accent,
          0.18,
          Math.sin(t * 1.1) * 2,
        )}
        {midStatic}
      </>
    );
  };
  // ground: sand with a shoreline where small waves wash in and out
  const sand = "#F1D49A";
  const sid = `${c.uid}-sand`;
  const groundStatic = (
    <g>
      <defs>
        {vGrad(sid, g.back, g.gy + g.pp * 0.6, [
          [0, P.lit("#E2C088", 0.05)],
          [0.25, P.lit(sand, 0)],
          [1, P.lit("#EBC684", 0)],
        ])}
      </defs>
      <rect
        x={n1(g.x0)}
        y={n1(g.back)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1 - g.back)}
        fill={`url(#${sid})`}
      />
      {Array.from({ length: 10 }, (_, i) => {
        const x = range(r, `sh${i}`, g.x0, g.x1);
        const k = r(`shy${i}`);
        const y = g.back + g.pp * 0.12 + (g.y1 - g.back) * k * 0.5;
        if (x > g.bandL && x < g.bandR && y < g.gy + g.pp * 0.12) return null;
        const s = g.u * (1.6 + 2.5 * k);
        return i % 3 === 0 ? (
          <path
            key={i}
            d={
              Array.from({ length: 5 }, (_, j) => {
                const a1 = (j / 5) * Math.PI * 2 - Math.PI / 2;
                const a2 = a1 + Math.PI / 5;
                return `${j ? "L" : "M"}${n1(x + Math.cos(a1) * s)},${n1(y + Math.sin(a1) * s * 0.6)}L${n1(x + Math.cos(a2) * s * 0.45)},${n1(y + Math.sin(a2) * s * 0.27)}`;
              }).join("") + "Z"
            }
            fill={P.lit("#F08A5A", 0)}
          />
        ) : (
          <ellipse key={i} cx={n1(x)} cy={n1(y)} rx={n1(s)} ry={n1(s * 0.5)} fill={P.lit("#FBEBDD", 0)} />
        );
      })}
    </g>
  );
  const ground = (f: number, fps: number) => {
    const t = f / fps;
    const ph = (Math.sin(t * 0.55) + 1) / 2;
    const reach = g.back + g.pp * (0.03 + 0.06 * ph);
    const edge: Pt[] = [];
    for (let x = g.x0; x <= g.x1 + 1; x += g.pp * 0.25)
      edge.push([x, reach + Math.sin(x / (g.pp * 0.5) + t * 0.8) * g.pp * 0.012]);
    const wet = edge.map(([x, y]) => [x, y + g.pp * 0.03] as Pt);
    const top: Pt[] = [
      [g.x1, g.back - 2],
      [g.x0, g.back - 2],
    ];
    return (
      <>
        {groundStatic}
        <path d={polyD([...wet, ...top])} fill={P.shd(sand, 0)} opacity={0.55} />
        <path
          d={polyD([...edge, ...top])}
          fill={mixHex(P.lit("#8ED6E0", 0), deep, P.night ? 0.4 : 0.15)}
          opacity={0.85}
        />
        <polyline
          points={edge.map(([x, y]) => `${n1(x)},${n1(y)}`).join(" ")}
          fill="none"
          stroke={P.lit("#FFFFFF", 0)}
          strokeWidth={n1(g.u * 1.1)}
          strokeLinecap="round"
          opacity={0.9}
        />
      </>
    );
  };
  const s = g.pp * 0.3;
  const fore = (
    <g>
      {grassTuft(c, "f1", g.pp * 0.04, g.H + g.pp * 0.04, s, 0, { color: "#A9B85A", ink: true, blades: 7 })}
      {grassTuft(c, "f2", g.pp * 0.28, g.H + g.pp * 0.05, s * 0.7, 0, { color: "#A9B85A", ink: true })}
      {grassTuft(c, "f3", g.W - g.pp * 0.06, g.H + g.pp * 0.04, s * 0.95, 0, {
        color: "#A9B85A",
        ink: true,
        blades: 6,
        flip: true,
      })}
      <ellipse
        cx={n1(g.W - g.pp * 0.32)}
        cy={n1(g.H - g.pp * 0.04)}
        rx={n1(s * 0.2)}
        ry={n1(s * 0.13)}
        fill={P.lit("#F6E2D0", 0)}
        {...ink(c)}
      />
      <path
        d={`M${n1(g.W - g.pp * 0.32)},${n1(g.H - g.pp * 0.04 - s * 0.12)}V${n1(g.H - g.pp * 0.04 + s * 0.12)}M${n1(g.W - g.pp * 0.32 - s * 0.1)},${n1(g.H - g.pp * 0.04 - s * 0.08)}L${n1(g.W - g.pp * 0.32 - s * 0.04)},${n1(g.H - g.pp * 0.04 + s * 0.12)}M${n1(g.W - g.pp * 0.32 + s * 0.1)},${n1(g.H - g.pp * 0.04 - s * 0.08)}L${n1(g.W - g.pp * 0.32 + s * 0.04)},${n1(g.H - g.pp * 0.04 + s * 0.12)}`}
        stroke={P.shd("#E8C0A8", 0)}
        strokeWidth={n1(g.sw * 0.7)}
      />
    </g>
  );
  return { sky: buildSky(c, { horizon: seaHz }), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- harbor (dock) */

/** Sailing ship (mid layer), waterline at y. */
function ship(c: Ctx, key: string, x: number, y: number, s: number, flag: string, d: number) {
  const { P } = c;
  const hull = "#7A4A30";
  return (
    <g key={key}>
      {[-0.28, 0.12].map((mx, i) => (
        <g key={`m${i}`}>
          <rect
            x={n1(x + mx * s - s * 0.012)}
            y={n1(y - s * (1.25 - i * 0.12))}
            width={n1(s * 0.024)}
            height={n1(s * (1.15 - i * 0.12))}
            fill={P.shd("#5A4030", d)}
          />
          <path
            d={`M${n1(x + mx * s - s * 0.2)},${n1(y - s * (1.05 - i * 0.1))}Q${n1(x + mx * s)},${n1(y - s * (0.98 - i * 0.1))} ${n1(x + mx * s + s * 0.2)},${n1(y - s * (1.05 - i * 0.1))}L${n1(x + mx * s + s * 0.17)},${n1(y - s * (0.62 - i * 0.05))}Q${n1(x + mx * s)},${n1(y - s * (0.56 - i * 0.05))} ${n1(x + mx * s - s * 0.17)},${n1(y - s * (0.62 - i * 0.05))}Z`}
            fill={P.lit("#F2EADA", d)}
          />
          <path
            d={`M${n1(x + mx * s - s * 0.15)},${n1(y - s * (0.55 - i * 0.05))}Q${n1(x + mx * s)},${n1(y - s * (0.5 - i * 0.05))} ${n1(x + mx * s + s * 0.15)},${n1(y - s * (0.55 - i * 0.05))}L${n1(x + mx * s + s * 0.13)},${n1(y - s * 0.3)}Q${n1(x + mx * s)},${n1(y - s * 0.27)} ${n1(x + mx * s - s * 0.13)},${n1(y - s * 0.3)}Z`}
            fill={P.shd("#F2EADA", d)}
          />
        </g>
      ))}
      <path
        d={polyD([
          [x - s * 0.28, y - s * 1.25],
          [x - s * 0.28 + s * 0.16, y - s * 1.2],
          [x - s * 0.28, y - s * 1.15],
        ])}
        fill={P.lit(flag, d)}
      />
      <path
        d={`M${n1(x - s * 0.62)},${n1(y - s * 0.3)}L${n1(x + s * 0.55)},${n1(y - s * 0.3)}L${n1(x + s * 0.7)},${n1(y - s * 0.42)}L${n1(x + s * 0.62)},${n1(y - s * 0.24)}Q${n1(x + s * 0.4)},${n1(y + s * 0.06)} ${n1(x)},${n1(y + s * 0.06)}Q${n1(x - s * 0.45)},${n1(y + s * 0.06)} ${n1(x - s * 0.62)},${n1(y - s * 0.3)}Z`}
        fill={P.lit(hull, d)}
      />
      <path
        d={`M${n1(x + s * 0.1)},${n1(y - s * 0.3)}L${n1(x + s * 0.55)},${n1(y - s * 0.3)}L${n1(x + s * 0.7)},${n1(y - s * 0.42)}L${n1(x + s * 0.62)},${n1(y - s * 0.24)}Q${n1(x + s * 0.4)},${n1(y + s * 0.06)} ${n1(x + s * 0.1)},${n1(y + s * 0.06)}Z`}
        fill={P.shd(hull, d)}
      />
      <rect
        x={n1(x - s * 0.55)}
        y={n1(y - s * 0.2)}
        width={n1(s * 1.12)}
        height={n1(s * 0.035)}
        fill={P.lit("#D9B45A", d)}
      />
      {[0, 1, 2, 3].map((k) => (
        <circle
          key={k}
          cx={n1(x - s * 0.35 + k * s * 0.2)}
          cy={n1(y - s * 0.12)}
          r={n1(s * 0.025)}
          fill={P.night ? P.glow("#FFD27A", d) : P.shd(hull, d)}
        />
      ))}
    </g>
  );
}

export const harbor: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const seaHz = g.horizon + g.pp * 0.05;
  const sea = farSea(c, seaHz);
  const [, deep, foam] = seaCols(c);
  // far: town on the hills across the bay, lighthouse on a point
  const a = hills(c, "fa", { base: seaHz, amp: g.pp * 0.38, step: g.W * 0.4, color: "#82A872", d: 0.55 });
  const townParts: React.ReactNode[] = [];
  for (let i = 0; i < 22; i++) {
    const x = range(r, `tx${i}`, g.cx - g.W * 0.7, g.cx + g.W * 0.25);
    const y = ridgeY(a.pts, x) + g.pp * range(r, `ty${i}`, 0.08, 0.3);
    if (y > seaHz) continue;
    const w = g.pp * range(r, `tw${i}`, 0.08, 0.14);
    const h = w * 0.8;
    const col = ["#F2E9DA", "#EFD8BA", "#E8E0D2"][i % 3] ?? "#F2E9DA";
    townParts.push(
      <rect
        key={`h${i}`}
        x={n1(x)}
        y={n1(y - h)}
        width={n1(w)}
        height={n1(h + g.pp * 0.05)}
        fill={P.lit(col, 0.5)}
      />,
    );
    townParts.push(
      <path
        key={`r${i}`}
        d={polyD([
          [x - w * 0.08, y - h],
          [x + w / 2, y - h - w * 0.4],
          [x + w * 1.08, y - h],
        ])}
        fill={P.lit("#C0583E", 0.5)}
      />,
    );
    if (P.night && r(`tl${i}`) < 0.6)
      townParts.push(
        <rect
          key={`l${i}`}
          x={n1(x + w * 0.35)}
          y={n1(y - h * 0.6)}
          width={n1(w * 0.3)}
          height={n1(h * 0.3)}
          fill="#FFD27A"
        />,
      );
  }
  const lhX = g.cx + g.W * 0.42;
  const lhB = seaHz + g.u * 0.5;
  const lhH = g.pp * 0.55;
  const lighthouse = (
    <g key="lh">
      <path
        d={`M${n1(lhX - g.pp * 0.45)},${n1(lhB)}Q${n1(lhX)},${n1(lhB - g.pp * 0.14)} ${n1(lhX + g.pp * 0.4)},${n1(lhB)}Z`}
        fill={P.lit("#8C8A86", 0.45)}
      />
      <path
        d={polyD([
          [lhX - g.pp * 0.06, lhB - g.pp * 0.08],
          [lhX - g.pp * 0.04, lhB - lhH],
          [lhX + g.pp * 0.04, lhB - lhH],
          [lhX + g.pp * 0.06, lhB - g.pp * 0.08],
        ])}
        fill={P.lit("#F4F0E8", 0.4)}
      />
      {[0.25, 0.55].map((k, i) => (
        <path
          key={i}
          d={polyD([
            [lhX - g.pp * (0.06 - k * 0.02), lhB - g.pp * 0.08 - (lhH - g.pp * 0.08) * k],
            [lhX - g.pp * (0.055 - k * 0.02), lhB - g.pp * 0.08 - (lhH - g.pp * 0.08) * (k + 0.12)],
            [lhX + g.pp * (0.055 - k * 0.02), lhB - g.pp * 0.08 - (lhH - g.pp * 0.08) * (k + 0.12)],
            [lhX + g.pp * (0.06 - k * 0.02), lhB - g.pp * 0.08 - (lhH - g.pp * 0.08) * k],
          ])}
          fill={P.lit("#D9463A", 0.4)}
        />
      ))}
      <rect
        x={n1(lhX - g.pp * 0.035)}
        y={n1(lhB - lhH - g.pp * 0.07)}
        width={n1(g.pp * 0.07)}
        height={n1(g.pp * 0.07)}
        fill={P.night || P.sunset ? "#FFE7A0" : P.lit("#9FC8DA", 0.4)}
      />
      <path
        d={polyD([
          [lhX - g.pp * 0.05, lhB - lhH - g.pp * 0.07],
          [lhX, lhB - lhH - g.pp * 0.12],
          [lhX + g.pp * 0.05, lhB - lhH - g.pp * 0.07],
        ])}
        fill={P.lit("#3E4654", 0.4)}
      />
    </g>
  );
  const farStatic = (
    <g>
      {sea.node}
      {a.node}
      {townParts}
      {lighthouse}
    </g>
  );
  const far = (f: number, fps: number) => {
    const t = f / fps;
    const beamY = lhB - lhH - g.pp * 0.035;
    const len = g.W * 0.9;
    const spread = g.pp * 0.05;
    return (
      <>
        {farStatic}
        {sea.reflection(f, fps)}
        {P.night ? (
          <g>
            <defs>
              <linearGradient id={`${c.uid}-beam`} x1="0" x2="1" y1="0" y2="0">
                <stop offset={0} stopColor="#FFF2C0" stopOpacity={0.55} />
                <stop offset={1} stopColor="#FFF2C0" stopOpacity={0} />
              </linearGradient>
            </defs>
            <g transform={`translate(${n1(lhX)} ${n1(beamY)}) scale(${n1(Math.cos(t * 0.6) * 100) / 100} 1)`}>
              <path
                d={polyD([
                  [0, -spread * 0.3],
                  [len, -spread * 2.2],
                  [len, spread * 2.2],
                  [0, spread * 0.3],
                ])}
                fill={`url(#${c.uid}-beam)`}
              />
            </g>
            <circle cx={n1(lhX)} cy={n1(beamY)} r={n1(g.pp * 0.15)} fill={`url(#${c.uid}-gw)`} />
          </g>
        ) : null}
      </>
    );
  };
  // middle: water, pilings, a moored ship and a rowing boat
  const midTop = seaHz + (g.back - seaHz) * 0.2;
  const pilings: React.ReactNode[] = [];
  const pxs = [
    g.bandL - g.pp * 0.3,
    g.bandL - g.pp * 0.6,
    g.bandR + g.pp * 0.35,
    g.bandR + g.pp * 0.65,
    g.x0 + g.W * 0.05,
    g.x1 - g.W * 0.05,
  ];
  pxs.forEach((x, i) => {
    const h = M * range(r, `ph${i}`, 0.5, 0.8);
    const y = g.back - M * 0.06;
    pilings.push(
      <rect
        key={`p${i}`}
        x={n1(x - M * 0.06)}
        y={n1(y - h)}
        width={n1(M * 0.12)}
        height={n1(h)}
        fill={P.lit("#8A6444", 0.12)}
      />,
    );
    pilings.push(
      <rect
        key={`ps${i}`}
        x={n1(x + M * 0.01)}
        y={n1(y - h)}
        width={n1(M * 0.05)}
        height={n1(h)}
        fill={P.shd("#8A6444", 0.12)}
      />,
    );
    pilings.push(
      <ellipse
        key={`pt${i}`}
        cx={n1(x)}
        cy={n1(y - h)}
        rx={n1(M * 0.06)}
        ry={n1(M * 0.02)}
        fill={P.hi("#8A6444", 0.12)}
      />,
    );
  });
  const shipX = g.bandR + M * 0.15;
  const shipY = midTop + (g.back - midTop) * 0.55;
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    return (
      <>
        {waveStrokes(c, "wv", midTop, g.back, mixHex(foam, deep, 0.2), f, fps, { rows: 5, opacity: 0.5 })}
        {glints(c, "gl", g.x0, g.x1, midTop, g.back, 12, foam, f, fps)}
        <g
          transform={`translate(0 ${n1(Math.sin(t * 1.1) * M * 0.025)}) rotate(${n1(Math.sin(t * 0.8) * 1.2)} ${n1(shipX)} ${n1(shipY)})`}
        >
          {ship(c, "ship", shipX, shipY, M * 1.35, accent, 0.15)}
        </g>
        <g transform={`translate(0 ${n1(Math.sin(t * 1.5 + 1) * M * 0.02)})`}>
          {sailboat(c, "row", g.bandL - M * 0.9, midTop + (g.back - midTop) * 0.7, M * 0.55, "#F2C94C", 0.12)}
        </g>
        {pilings}
      </>
    );
  };
  // ground: the dock (planks running sideways), its edge, bollards, crates and barrels at the sides
  const wood = "#B8875A";
  const plankLines: string[] = [];
  for (let i = 1; i < 16; i++) {
    const y = g.back + (g.y1 - g.back) * Math.pow(i / 16, 1.5) * 0.6;
    plankLines.push(`M${n1(g.x0)},${n1(y)}H${n1(g.x1)}`);
    const gap = g.pp * (0.9 + (y - g.back) / g.pp);
    for (let x = g.x0 + (i % 2) * gap * 0.5 + r(`pj${i}`) * gap; x < g.x1; x += gap) {
      const y2 = g.back + (g.y1 - g.back) * Math.pow((i + 1) / 16, 1.5) * 0.6;
      plankLines.push(`M${n1(x)},${n1(y)}V${n1(y2)}`);
    }
  }
  const crate = (x: number, base: number, s: number, key: string) => (
    <g key={key}>
      <rect
        x={n1(x - s / 2)}
        y={n1(base - s)}
        width={n1(s)}
        height={n1(s)}
        fill={P.lit("#C99A5A", 0)}
        {...ink(c)}
      />
      <rect
        x={n1(x + s * 0.2)}
        y={n1(base - s)}
        width={n1(s * 0.3)}
        height={n1(s)}
        fill={P.shd("#C99A5A", 0)}
      />
      <path
        d={`M${n1(x - s / 2)},${n1(base - s)}L${n1(x + s / 2)},${n1(base)}M${n1(x - s / 2)},${n1(base - s * 0.5)}H${n1(x + s / 2)}`}
        stroke={INK}
        strokeWidth={n1(g.sw * 0.8)}
      />
      <rect x={n1(x - s / 2)} y={n1(base - s)} width={n1(s)} height={n1(s)} fill="none" {...ink(c)} />
    </g>
  );
  const barrel = (x: number, base: number, s: number, key: string) => (
    <g key={key}>
      <path
        d={`M${n1(x - s * 0.36)},${n1(base)}Q${n1(x - s * 0.46)},${n1(base - s * 0.5)} ${n1(x - s * 0.36)},${n1(base - s)}H${n1(x + s * 0.36)}Q${n1(x + s * 0.46)},${n1(base - s * 0.5)} ${n1(x + s * 0.36)},${n1(base)}Z`}
        fill={P.lit("#A8743E", 0)}
        {...ink(c)}
      />
      <path
        d={`M${n1(x + s * 0.1)},${n1(base)}V${n1(base - s)}H${n1(x + s * 0.36)}Q${n1(x + s * 0.46)},${n1(base - s * 0.5)} ${n1(x + s * 0.36)},${n1(base)}Z`}
        fill={P.shd("#A8743E", 0)}
      />
      <path
        d={`M${n1(x - s * 0.42)},${n1(base - s * 0.28)}H${n1(x + s * 0.42)}M${n1(x - s * 0.42)},${n1(base - s * 0.72)}H${n1(x + s * 0.42)}`}
        stroke={INK}
        strokeWidth={n1(g.sw * 1.4)}
      />
    </g>
  );
  const bollard = (x: number, base: number, s: number, key: string) => (
    <g key={key}>
      <rect
        x={n1(x - s * 0.22)}
        y={n1(base - s * 0.75)}
        width={n1(s * 0.44)}
        height={n1(s * 0.75)}
        rx={n1(s * 0.06)}
        fill={P.lit("#4A5060", 0)}
        {...ink(c)}
      />
      <rect
        x={n1(x - s * 0.3)}
        y={n1(base - s * 0.85)}
        width={n1(s * 0.6)}
        height={n1(s * 0.16)}
        rx={n1(s * 0.06)}
        fill={P.lit("#5A6070", 0)}
        {...ink(c)}
      />
      <rect
        x={n1(x + s * 0.06)}
        y={n1(base - s * 0.7)}
        width={n1(s * 0.12)}
        height={n1(s * 0.68)}
        fill={P.shd("#4A5060", 0)}
      />
      <path
        d={`M${n1(x - s * 0.24)},${n1(base - s * 0.5)}Q${n1(x)},${n1(base - s * 0.36)} ${n1(x + s * 0.24)},${n1(base - s * 0.5)}`}
        fill="none"
        stroke={P.lit("#D8C08A", 0)}
        strokeWidth={n1(s * 0.08)}
      />
    </g>
  );
  const edgeY = g.back;
  const leftX = g.cx - g.W * 0.5 + g.pp * 0.12;
  const rightX = g.cx + g.W * 0.5 - g.pp * 0.12;
  const ground = (
    <g>
      <defs>
        {vGrad(`${c.uid}-dock`, edgeY, g.gy + g.pp * 0.6, [
          [0, P.lit(wood, 0.05)],
          [1, P.lit("#A87A4E", 0)],
        ])}
      </defs>
      <rect
        x={n1(g.x0)}
        y={n1(edgeY)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1 - edgeY)}
        fill={`url(#${c.uid}-dock)`}
      />
      <path
        d={plankLines.join("")}
        stroke={P.shd(wood, 0)}
        strokeWidth={n1(Math.max(1.5, g.u * 0.45))}
        opacity={0.7}
      />
      <rect x={n1(g.x0)} y={n1(edgeY)} width={n1(g.x1 - g.x0)} height={n1(g.u * 2.2)} fill={P.hi(wood, 0)} />
      <rect
        x={n1(g.x0)}
        y={n1(edgeY - g.u * 0.4)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 0.9)}
        fill={INK}
        opacity={0.8}
      />
      {bollard(leftX - g.pp * 0.05, edgeY + g.pp * 0.1, g.pp * 0.22, "bl")}
      {crate(leftX - g.pp * 0.55, edgeY + g.pp * 0.14, g.pp * 0.3, "cr1")}
      {crate(leftX - g.pp * 0.42, edgeY + g.pp * 0.14 - g.pp * 0.3, g.pp * 0.24, "cr2")}
      {barrel(rightX + g.pp * 0.3, edgeY + g.pp * 0.16, g.pp * 0.3, "br1")}
      {barrel(rightX + g.pp * 0.62, edgeY + g.pp * 0.12, g.pp * 0.28, "br2")}
      {bollard(rightX + g.pp * 0.02, edgeY + g.pp * 0.1, g.pp * 0.22, "br")}
    </g>
  );
  // foreground: coiled rope at the bottom-left, a bollard bottom-right
  const s = g.pp * 0.36;
  const fore = (
    <g>
      {[0, 1, 2].map((k) => (
        <ellipse
          key={k}
          cx={n1(g.pp * 0.1)}
          cy={n1(g.H - s * 0.05 - k * s * 0.1)}
          rx={n1(s * (0.62 - k * 0.12))}
          ry={n1(s * (0.2 - k * 0.03))}
          fill={P.lit("#D8C08A", 0)}
          {...ink(c)}
        />
      ))}
      <ellipse
        cx={n1(g.pp * 0.1)}
        cy={n1(g.H - s * 0.25)}
        rx={n1(s * 0.16)}
        ry={n1(s * 0.05)}
        fill={P.shd("#8A6A40", 0)}
      />
      {bollard(g.W - g.pp * 0.05, g.H + g.pp * 0.02, s * 0.9, "fb")}
      <path
        d={`M${n1(g.W - g.pp * 0.05 - s * 0.2)},${n1(g.H - s * 0.4)}Q${n1(g.W - g.pp * 0.35)},${n1(g.H - s * 0.1)} ${n1(g.W - g.pp * 0.45)},${n1(g.H + g.pp * 0.04)}`}
        fill="none"
        stroke={INK}
        strokeWidth={n1(s * 0.09 + g.sw * 2)}
        strokeLinecap="round"
      />
      <path
        d={`M${n1(g.W - g.pp * 0.05 - s * 0.2)},${n1(g.H - s * 0.4)}Q${n1(g.W - g.pp * 0.35)},${n1(g.H - s * 0.1)} ${n1(g.W - g.pp * 0.45)},${n1(g.H + g.pp * 0.04)}`}
        fill="none"
        stroke={P.lit("#D8C08A", 0)}
        strokeWidth={n1(s * 0.09)}
        strokeLinecap="round"
      />
    </g>
  );
  return { sky: buildSky(c, { horizon: seaHz, clouds: 3 }), far, mid, ground, fore };
};

void house;
