/** Natural outdoor sets: countryside, forest, mountains, desert, battlefield. */
import React from "react";
import { buildSky, fireflies, flame, poleFlag, smoke } from "./anim";
import { hills, midStrip, mp, terrain } from "./common";
import { INK, mod, n1, polyD, range, ridgeD, ridgePoints, ridgeY, type Pt } from "./kit";
import { bush, cypress, fence, grassTuft, house, palm, pineTree, rock, roundTree, type Ctx } from "./shapes";
import type { Built, SetBuilder } from "./types";

/* ---------------------------------------------------------------- shared foreground */

/** Grass tufts and flowers in the bottom corners, in front of the actors' feet. */
export function cornerTufts(
  c: Ctx,
  color: string,
  o: { flowers?: string; rocks?: string; big?: number } = {},
) {
  const { g, P } = c;
  const parts: React.ReactNode[] = [];
  const base = g.H + g.pp * 0.04;
  const s = g.pp * (o.big ?? 0.22);
  for (const side of [-1, 1]) {
    const ex = side < 0 ? 0 : g.W;
    parts.push(
      grassTuft(c, `ft${side}a`, ex - side * s * 0.05, base, s * 1.1, 0, {
        color,
        ink: true,
        blades: 6,
        flip: side > 0,
      }),
    );
    parts.push(
      grassTuft(c, `ft${side}b`, ex + side * -s * 0.55, base + s * 0.05, s * 0.75, 0, {
        color,
        ink: true,
        blades: 5,
      }),
    );
    if (o.rocks)
      parts.push(
        rock(c, `fr${side}`, ex + side * -s * 0.95, base, s * 0.9, s * 0.5, 0, { color: o.rocks, ink: true }),
      );
    if (o.flowers) {
      for (let i = 0; i < 3; i++) {
        const fx = ex - side * s * (0.25 + i * 0.28);
        const fy = base - s * (0.55 + 0.18 * (i % 2));
        parts.push(
          <path
            key={`fs${side}${i}`}
            d={`M${n1(fx)},${n1(base)}Q${n1(fx - side * s * 0.05)},${n1((base + fy) / 2)} ${n1(fx)},${n1(fy)}`}
            stroke={INK}
            strokeWidth={n1(g.sw * 1.4)}
            fill="none"
          />,
        );
        parts.push(
          <circle
            key={`fl${side}${i}`}
            cx={n1(fx)}
            cy={n1(fy)}
            r={n1(s * 0.07)}
            fill={P.lit(i === 1 ? "#FFFFFF" : o.flowers, 0)}
            stroke={INK}
            strokeWidth={n1(g.sw)}
          />,
        );
        parts.push(
          <circle
            key={`fc${side}${i}`}
            cx={n1(fx)}
            cy={n1(fy)}
            r={n1(s * 0.025)}
            fill={P.lit("#FFC83D", 0)}
          />,
        );
      }
    }
  }
  return <g>{parts}</g>;
}

/* ---------------------------------------------------------------- countryside */

export const countryside: SetBuilder = (c) => {
  const { g, P, r } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: hazy range, then patchwork fields stacked as shifted ridges, dotted with small trees
  const a = hills(c, "fa", {
    base: hz + g.pp * 0.05,
    amp: g.pp * 0.42,
    step: g.W * 0.42,
    color: "#7DAA6E",
    d: 0.62,
  });
  const fieldPts = ridgePoints(
    r,
    "fb",
    g.x0 - g.W * 0.05,
    g.x1 + g.W * 0.05,
    g.W * 0.36,
    hz + g.pp * 0.24,
    g.pp * 0.26,
  );
  const fieldCols = ["#8CC466", "#D2C46C", "#79B85A", "#B5CC6A", "#86BE5E"];
  const fields = fieldCols.map((col, i) => (
    <path
      key={`fb${i}`}
      d={ridgeD(
        fieldPts.map(([x, y]) => [x + (i % 2 ? g.pp * 0.3 : 0), y + i * g.pp * 0.055] as Pt),
        g.y1,
      )}
      fill={P.lit(col, 0.36 - i * 0.03)}
    />
  ));
  const farTrees: React.ReactNode[] = [];
  for (let i = 0; i < 26; i++) {
    const x = range(r, `ft${i}`, g.x0, g.x1);
    if (r(`fts${i}`) < 0.35) continue;
    const y = ridgeY(fieldPts, x) + g.pp * 0.02;
    farTrees.push(roundTree(c, `ft${i}`, x, y, g.pp * range(r, `fth${i}`, 0.1, 0.16), 0.38));
  }
  const far = (
    <g>
      {a.node}
      {fields}
      {farTrees}
    </g>
  );

  // middle: barn + haybales on the left, windmill on the right, fence and trees
  const base = g.midBase;
  const barnW = M * 1.55;
  const barnX = g.bandL + g.pp * 0.12 - barnW;
  const wallH = M * 0.85;
  const roofH = M * 0.75;
  const barnCol = "#C2483C";
  const bx = barnX;
  const btop = base - wallH;
  const roof: Pt[] = [
    [bx - M * 0.06, btop],
    [bx + barnW * 0.12, btop - roofH * 0.6],
    [bx + barnW / 2, btop - roofH],
    [bx + barnW * 0.88, btop - roofH * 0.6],
    [bx + barnW + M * 0.06, btop],
  ];
  const barn = (
    <g key="barn">
      <rect
        x={n1(bx + barnW)}
        y={n1(btop)}
        width={n1(M * 0.16)}
        height={n1(wallH + 4)}
        fill={P.shd(barnCol, 0.15)}
      />
      <path
        d={polyD([
          [bx, base + 4],
          [bx, btop],
          [bx + barnW * 0.12, btop - roofH * 0.6],
          [bx + barnW / 2, btop - roofH],
          [bx + barnW * 0.88, btop - roofH * 0.6],
          [bx + barnW, btop],
          [bx + barnW, base + 4],
        ])}
        fill={P.lit(barnCol, 0.15)}
      />
      <path
        d={polyD(roof)}
        fill="none"
        stroke={P.lit("#F3EEE6", 0.15)}
        strokeWidth={n1(M * 0.05)}
        strokeLinejoin="round"
      />
      <rect
        x={n1(bx + barnW * 0.3)}
        y={n1(base - wallH * 0.78)}
        width={n1(barnW * 0.4)}
        height={n1(wallH * 0.78 + 4)}
        fill={P.shd(barnCol, 0.15)}
      />
      <path
        d={`M${n1(bx + barnW * 0.3)},${n1(base - wallH * 0.78)}L${n1(bx + barnW * 0.7)},${n1(base)}M${n1(bx + barnW * 0.7)},${n1(base - wallH * 0.78)}L${n1(bx + barnW * 0.3)},${n1(base)}`}
        stroke={P.lit("#F3EEE6", 0.15)}
        strokeWidth={n1(M * 0.04)}
      />
      <rect
        x={n1(bx + barnW * 0.3)}
        y={n1(base - wallH * 0.78)}
        width={n1(barnW * 0.4)}
        height={n1(wallH * 0.78 + 4)}
        fill="none"
        stroke={P.lit("#F3EEE6", 0.15)}
        strokeWidth={n1(M * 0.04)}
      />
      <rect
        x={n1(bx + barnW * 0.42)}
        y={n1(btop - roofH * 0.55)}
        width={n1(barnW * 0.16)}
        height={n1(roofH * 0.3)}
        fill={P.win(r("barnw"), 0.15)}
        stroke={P.lit("#F3EEE6", 0.15)}
        strokeWidth={n1(M * 0.03)}
      />
    </g>
  );
  const silo = (
    <g key="silo">
      <rect
        x={n1(bx - M * 0.55)}
        y={n1(base - M * 1.5)}
        width={n1(M * 0.42)}
        height={n1(M * 1.5 + 4)}
        fill={P.lit("#C9CED6", 0.18)}
      />
      <rect
        x={n1(bx - M * 0.27)}
        y={n1(base - M * 1.5)}
        width={n1(M * 0.14)}
        height={n1(M * 1.5 + 4)}
        fill={P.shd("#C9CED6", 0.18)}
      />
      <path
        d={`M${n1(bx - M * 0.55)},${n1(base - M * 1.5)}A${n1(M * 0.21)},${n1(M * 0.2)} 0 0 1 ${n1(bx - M * 0.13)},${n1(base - M * 1.5)}Z`}
        fill={P.lit("#9AA3B0", 0.18)}
      />
    </g>
  );
  const hay = [0, 1].map((i) => {
    const hx = bx + barnW + M * (0.35 + i * 0.42);
    const hr = M * 0.17;
    return (
      <g key={`hay${i}`}>
        <circle cx={n1(hx)} cy={n1(base - hr)} r={n1(hr)} fill={P.lit("#E2BE5C", 0.12)} />
        <path
          d={`M${n1(hx + hr * 0.2)},${n1(base - hr * 2 + 1)}A${n1(hr)},${n1(hr)} 0 0 1 ${n1(hx + hr * 0.2)},${n1(base - 1)}Z`}
          fill={P.shd("#E2BE5C", 0.12)}
        />
        <circle
          cx={n1(hx - hr * 0.1)}
          cy={n1(base - hr)}
          r={n1(hr * 0.45)}
          fill="none"
          stroke={P.shd("#E2BE5C", 0.12)}
          strokeWidth={n1(Math.max(1, hr * 0.1))}
        />
      </g>
    );
  });
  // windmill
  const wmX = g.bandR + g.pp * 0.02;
  const wmH = M * 1.75;
  const wmTop = base - wmH;
  const wmCol = "#EDE4D3";
  const mill = (
    <g key="mill">
      <path
        d={polyD([
          [wmX - M * 0.3, base + 4],
          [wmX - M * 0.17, wmTop],
          [wmX + M * 0.17, wmTop],
          [wmX + M * 0.3, base + 4],
        ])}
        fill={P.lit(wmCol, 0.15)}
      />
      <path
        d={polyD([
          [wmX + M * 0.05, base + 4],
          [wmX + M * 0.05, wmTop],
          [wmX + M * 0.17, wmTop],
          [wmX + M * 0.3, base + 4],
        ])}
        fill={P.shd(wmCol, 0.15)}
      />
      <path
        d={polyD([
          [wmX - M * 0.24, wmTop + 2],
          [wmX, wmTop - M * 0.32],
          [wmX + M * 0.24, wmTop + 2],
        ])}
        fill={P.lit("#8A5A44", 0.15)}
      />
      <path
        d={polyD([
          [wmX, wmTop - M * 0.32],
          [wmX + M * 0.24, wmTop + 2],
          [wmX + M * 0.08, wmTop + 2],
        ])}
        fill={P.shd("#8A5A44", 0.15)}
      />
      <path
        d={`M${n1(wmX - M * 0.09)},${n1(base + 4)}V${n1(base - M * 0.36)}A${n1(M * 0.09)},${n1(M * 0.09)} 0 0 1 ${n1(wmX + M * 0.09)},${n1(base - M * 0.36)}V${n1(base + 4)}Z`}
        fill={P.shd("#7A5236", 0.15)}
      />
      <rect
        x={n1(wmX - M * 0.06)}
        y={n1(wmTop + wmH * 0.35)}
        width={n1(M * 0.12)}
        height={n1(M * 0.14)}
        fill={P.win(r("wmw"), 0.15)}
      />
    </g>
  );
  const hubY = wmTop - M * 0.02;
  const bladeL = M * 0.85;
  const sail = (k: number) => {
    const ang = (k * Math.PI) / 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const rot = (px: number, py: number): Pt => [wmX + px * ca - py * sa, hubY + px * sa + py * ca];
    return (
      <g key={`s${k}`}>
        <path
          d={polyD([
            rot(M * 0.04, -M * 0.015),
            rot(bladeL, -M * 0.015),
            rot(bladeL, M * 0.015),
            rot(M * 0.04, M * 0.015),
          ])}
          fill={P.shd("#7A5236", 0.15)}
        />
        <path
          d={polyD([
            rot(M * 0.2, M * 0.02),
            rot(bladeL, M * 0.02),
            rot(bladeL, M * 0.2),
            rot(M * 0.2, M * 0.14),
          ])}
          fill={P.lit("#F2EBDD", 0.15)}
        />
      </g>
    );
  };
  const sails = [0, 1, 2, 3].map(sail);
  // trees and fence
  const trees = [
    roundTree(c, "t1", barnX - M * 0.9, base, M * 1.5, 0.15),
    roundTree(c, "t2", wmX + M * 0.95, base, M * 1.35, 0.15),
    roundTree(c, "t3", g.x1 - g.W * 0.12, base, M * 1.6, 0.15),
    roundTree(c, "t4", g.x0 + g.W * 0.08, base, M * 1.3, 0.15),
  ];
  const midStatic = (
    <g>
      {midStrip(c, "ms", "#7DBB58", 0.14)}
      {fence(c, "fe", g.x0, g.x1, base + g.pp * 0.01, M * 0.3, 0.14, "#C79A68")}
      {silo}
      {barn}
      {hay}
      {trees}
      {mill}
    </g>
  );
  const mid = (f: number, fps: number) => (
    <>
      {midStatic}
      <g transform={`rotate(${n1(((f / fps) * 14) % 360)} ${n1(wmX)} ${n1(hubY)})`}>{sails}</g>
      <circle cx={n1(wmX)} cy={n1(hubY)} r={n1(M * 0.05)} fill={P.shd("#7A5236", 0.15)} />
    </>
  );
  const ground = terrain(c, "gr", { color: "#79BC55", near: "#5FA843", path: "#DDBB82", tufts: "#5FA843" });
  const fore = cornerTufts(c, "#5CA544", { flowers: "#F07A8A" });
  return { sky: buildSky(c), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- forest */

export const forest: SetBuilder = (c) => {
  const { g, P, r } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: rows of conifers fading into the haze, with a soft green wall behind them
  const farRows: React.ReactNode[] = [];
  farRows.push(
    <rect
      key="wall"
      x={n1(g.x0)}
      y={n1(hz - g.pp * 0.1)}
      width={n1(g.x1 - g.x0)}
      height={n1(g.y1)}
      fill={P.lit("#5E8A72", 0.62)}
    />,
  );
  for (let row = 0; row < 3; row++) {
    const d = [0.62, 0.48, 0.34][row] ?? 0.4;
    const col = ["#5E8A72", "#4A7A5E", "#3E7052"][row] ?? "#4A7A5E";
    const gap = g.pp * (0.17 + row * 0.07);
    const n = Math.ceil((g.x1 - g.x0) / gap);
    const base = hz + g.pp * (0.02 + row * 0.13);
    farRows.push(
      <rect
        key={`fb${row}`}
        x={n1(g.x0)}
        y={n1(base - g.pp * 0.04)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1 - base)}
        fill={P.lit(col, d)}
      />,
    );
    for (let i = 0; i < n; i++) {
      const x = g.x0 + (i + 0.5) * gap + (r(`fr${row}${i}`) - 0.5) * gap * 0.5;
      const h = g.pp * (0.75 + row * 0.35) * range(r, `frh${row}${i}`, 0.75, 1.25);
      farRows.push(pineTree(c, `fp${row}${i}`, x, base, h, d, { leaf: col }));
    }
  }
  const far = <g>{farRows}</g>;
  // middle: big trunks rising out of frame, a canopy overhead, bushes at their feet
  const base = g.midBase;
  const canopyY = Math.min(g.H * 0.16, hz - g.pp * 1.4);
  const midParts: React.ReactNode[] = [midStrip(c, "ms", "#5E9A48", 0.12)];
  const trunks: { x: number; w: number }[] = [];
  for (let x = g.x0 + M * 0.2; x < g.x1; x += M * range(r, `tg${Math.round(x)}`, 0.55, 0.95)) {
    const inBand = x > g.bandL + M * 0.15 && x < g.bandR - M * 0.15;
    if (inBand && r(`tb${Math.round(x)}`) < 0.6) continue;
    trunks.push({
      x,
      w:
        M *
        (inBand ? range(r, `tw${Math.round(x)}`, 0.09, 0.13) : range(r, `tw${Math.round(x)}`, 0.14, 0.26)),
    });
  }
  const bark = "#7A5236";
  for (const [i, t] of trunks.entries()) {
    const top = canopyY - M * 0.2;
    const flare = t.w * 0.35;
    midParts.push(
      <path
        key={`tr${i}`}
        d={polyD([
          [t.x - t.w / 2 - flare, base + 4],
          [t.x - t.w / 2, base - M * 0.25],
          [t.x - t.w / 2, top],
          [t.x + t.w / 2, top],
          [t.x + t.w / 2, base - M * 0.25],
          [t.x + t.w / 2 + flare, base + 4],
        ])}
        fill={P.lit(bark, 0.12)}
      />,
    );
    midParts.push(
      <path
        key={`ts${i}`}
        d={polyD([
          [t.x + t.w * 0.12, base + 4],
          [t.x + t.w * 0.12, top],
          [t.x + t.w / 2, top],
          [t.x + t.w / 2, base - M * 0.25],
          [t.x + t.w / 2 + flare, base + 4],
        ])}
        fill={P.shd(bark, 0.12)}
      />,
    );
    const lines: string[] = [];
    for (let k = 0; k < 4; k++) {
      const ly = base - M * range(r, `bl${i}${k}`, 0.4, 2.4);
      lines.push(
        `M${n1(t.x - t.w * 0.3)},${n1(ly)}q${n1(t.w * 0.1)},${n1(-M * 0.06)} ${n1(t.w * 0.05)},${n1(-M * 0.14)}`,
      );
    }
    midParts.push(
      <path
        key={`tl${i}`}
        d={lines.join("")}
        stroke={P.shd(bark, 0.12)}
        strokeWidth={n1(Math.max(1.5, t.w * 0.08))}
        fill="none"
      />,
    );
  }
  // canopy: overlapping leaf masses along the top
  const leafCols = ["#3E8A44", "#4E9A44", "#357A40"];
  const blobs: [number, number, number, string][] = [];
  for (let x = g.x0 - M * 0.5, k = 0; x < g.x1 + M * 0.5; x += M * 0.42, k++) {
    const rad = M * range(r, `cb${k}`, 0.45, 0.8);
    blobs.push([x, canopyY - rad * 0.2 + (r(`cy${k}`) - 0.5) * M * 0.35, rad, leafCols[k % 3] ?? "#3E8A44"]);
  }
  midParts.push(
    <rect
      key="cfill"
      x={n1(g.x0)}
      y={n1(g.y0)}
      width={n1(g.x1 - g.x0)}
      height={n1(canopyY - g.y0)}
      fill={P.shd("#3E8A44", 0.1)}
    />,
  );
  for (const [i, [x, y, rad, col]] of blobs.entries())
    midParts.push(<circle key={`cs${i}`} cx={n1(x)} cy={n1(y)} r={n1(rad)} fill={P.shd(col, 0.1)} />);
  for (const [i, [x, y, rad, col]] of blobs.entries())
    midParts.push(
      <circle
        key={`cl${i}`}
        cx={n1(x - rad * 0.12)}
        cy={n1(y - rad * 0.18)}
        r={n1(rad * 0.8)}
        fill={P.lit(col, 0.1)}
      />,
    );
  for (const [i, [x, y, rad, col]] of blobs.entries())
    if (i % 2)
      midParts.push(
        <ellipse
          key={`ch${i}`}
          cx={n1(x - rad * 0.35)}
          cy={n1(y - rad * 0.45)}
          rx={n1(rad * 0.22)}
          ry={n1(rad * 0.13)}
          fill={P.hi(col, 0.1)}
        />,
      );
  for (let i = 0; i < Math.ceil((g.x1 - g.x0) / (M * 0.6)); i++) {
    const x = range(r, `mb${i}`, g.x0, g.x1);
    midParts.push(
      bush(c, `mb${i}`, x, base + g.pp * 0.02, M * range(r, `mbw${i}`, 0.5, 0.9), M * 0.3, 0.1, {
        leaf: "#4C9440",
      }),
    );
  }
  const midStatic = <g>{midParts}</g>;
  const shafts = !P.night ? (
    <g fillOpacity={P.sunset ? 0.2 : 0.13}>
      {[0.2, 0.45, 0.62, 0.85].map((k, i) => {
        const x = g.x0 + (g.x1 - g.x0) * k;
        return (
          <path
            key={i}
            d={polyD([
              [x, canopyY + M * 0.2],
              [x + g.pp * 0.18, canopyY + M * 0.2],
              [x + g.pp * 0.75, base],
              [x + g.pp * 0.4, base],
            ])}
            fill={P.sunset ? "#FFD39A" : "#FFF7D6"}
          />
        );
      })}
    </g>
  ) : null;
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    return (
      <>
        {midStatic}
        {shafts}
        {P.night ? fireflies(c, "ff", g.x0, g.x1, base - M * 1.6, base, 22, f, fps) : null}
        {/* a few leaves drifting down */}
        {!P.night
          ? Array.from({ length: 5 }, (_, i) => {
              const p = mod(t / 9 + i / 5, 1);
              const x =
                range(r, `lf${i}`, g.x0 + g.W * 0.2, g.x1 - g.W * 0.2) + Math.sin(p * 12 + i) * M * 0.25;
              const y = canopyY + p * (base - canopyY);
              return (
                <ellipse
                  key={`lf${i}`}
                  cx={n1(x)}
                  cy={n1(y)}
                  rx={n1(M * 0.035)}
                  ry={n1(M * 0.018)}
                  transform={`rotate(${n1(Math.sin(p * 10 + i) * 50)} ${n1(x)} ${n1(y)})`}
                  fill={P.lit(i % 2 ? "#E2A63A" : "#7DB84A", 0.1)}
                  opacity={Math.min(1, (1 - p) * 4)}
                />
              );
            })
          : null}
      </>
    );
  };
  // ground: forest floor with a path and mushrooms at the sides
  const groundParts: React.ReactNode[] = [
    terrain(c, "gr", { color: "#6BA34A", near: "#55903C", path: "#B58E5E", tufts: "#4F9A3C" }),
  ];
  for (const side of [-1, 1]) {
    const x = g.cx + side * g.W * 0.44;
    const y = g.back + g.pp * 0.12;
    groundParts.push(
      <g key={`mu${side}`}>
        <rect
          x={n1(x - g.u * 1.2)}
          y={n1(y)}
          width={n1(g.u * 2.4)}
          height={n1(g.u * 5)}
          fill={P.lit("#F2E8D5", 0)}
          stroke={INK}
          strokeWidth={n1(g.sw * 0.7)}
        />
        <path
          d={`M${n1(x - g.u * 5)},${n1(y + g.pp * 0.01)}Q${n1(x)},${n1(y - g.pp * 0.1)} ${n1(x + g.u * 5)},${n1(y + g.pp * 0.01)}Z`}
          fill={P.lit("#D9463A", 0)}
          stroke={INK}
          strokeWidth={n1(g.sw * 0.7)}
        />
        <circle
          cx={n1(x - g.u * 1.5)}
          cy={n1(y - g.pp * 0.03)}
          r={n1(g.u * 0.8)}
          fill={P.lit("#FFFFFF", 0)}
        />
      </g>,
    );
  }
  const ground = <g>{groundParts}</g>;
  // foreground: ferns in the bottom corners
  const foreParts: React.ReactNode[] = [];
  const s = g.pp * 0.38;
  for (const side of [-1, 1]) {
    const ex = side < 0 ? 0 : g.W;
    for (let i = 0; i < 6; i++) {
      const ang = ((side < 0 ? -95 : -85) + side * (i * 17 - 10)) * (Math.PI / 180);
      const len = s * (0.95 + 0.3 * Math.sin(i * 2.3));
      const bx = ex - side * s * 0.12;
      const by = g.H + g.pp * 0.03;
      const tx = bx + Math.cos(ang) * len;
      const ty = by + Math.sin(ang) * len;
      const mx = (bx + tx) / 2;
      const my = (by + ty) / 2;
      const wq = len * 0.14;
      foreParts.push(
        <path
          key={`fe${side}${i}`}
          d={`M${n1(bx)},${n1(by)}Q${n1(mx - wq)},${n1(my - wq)} ${n1(tx)},${n1(ty)}Q${n1(mx + wq)},${n1(my + wq)} ${n1(bx)},${n1(by)}Z`}
          fill={P.lit(i % 2 ? "#3F8A3A" : "#4E9E44", 0)}
          stroke={INK}
          strokeWidth={n1(g.sw)}
          strokeLinejoin="round"
        />,
      );
      foreParts.push(
        <path
          key={`fv${side}${i}`}
          d={`M${n1(bx)},${n1(by)}L${n1(tx)},${n1(ty)}`}
          stroke={P.shd("#3F8A3A", 0)}
          strokeWidth={n1(g.sw * 0.8)}
        />,
      );
    }
  }
  const fore = <g>{foreParts}</g>;
  return { sky: buildSky(c, { clouds: 2, birds: false }), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- mountains */

export const mountains: SetBuilder = (c) => {
  const { g, P, r } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: big snowy peaks
  const peaks: React.ReactNode[] = [];
  const peakRows = [
    {
      d: 0.55,
      base: hz + g.pp * 0.1,
      amp: Math.min(g.gy * 0.7, g.pp * 1.9),
      step: g.pp * 1.3,
      col: "#7D8DAA",
    },
    {
      d: 0.32,
      base: hz + g.pp * 0.3,
      amp: Math.min(g.gy * 0.5, g.pp * 1.2),
      step: g.pp * 1.0,
      col: "#6E7E8E",
    },
  ];
  peakRows.forEach((row, ri) => {
    const pts: Pt[] = [];
    const n = Math.ceil((g.x1 - g.x0) / row.step) * 2;
    for (let i = 0; i <= n; i++) {
      const x = g.x0 - g.W * 0.05 + ((g.x1 - g.x0 + g.W * 0.1) * i) / n;
      const up = i % 2 === 1;
      const y = up
        ? row.base - row.amp * range(r, `pk${ri}${i}`, 0.55, 1)
        : row.base - row.amp * range(r, `pv${ri}${i}`, 0.1, 0.35);
      pts.push([x + (r(`pj${ri}${i}`) - 0.5) * row.step * 0.3, y]);
    }
    peaks.push(<path key={`pr${ri}`} d={ridgeD(pts, g.y1, false)} fill={P.lit(row.col, row.d)} />);
    // shadow faces (right side of each peak) and snow caps
    for (let i = 1; i < pts.length - 1; i += 2) {
      const p = pts[i]!;
      const lft = pts[i - 1]!;
      const rgt = pts[i + 1]!;
      peaks.push(
        <path
          key={`ps${ri}${i}`}
          d={polyD([p, rgt, [rgt[0], g.y1], [p[0] + (rgt[0] - p[0]) * 0.15, g.y1]])}
          fill={P.shd(row.col, row.d)}
        />,
      );
      const cap = 0.3;
      const la: Pt = [p[0] + (lft[0] - p[0]) * cap, p[1] + (lft[1] - p[1]) * cap];
      const ra: Pt = [p[0] + (rgt[0] - p[0]) * cap, p[1] + (rgt[1] - p[1]) * cap];
      const zig: Pt[] = [
        la,
        [la[0] + (ra[0] - la[0]) * 0.25, la[1] - (la[1] - p[1]) * 0.25],
        [la[0] + (ra[0] - la[0]) * 0.45, (la[1] + ra[1]) / 2 + g.pp * 0.03],
        [la[0] + (ra[0] - la[0]) * 0.7, ra[1] - (ra[1] - p[1]) * 0.3],
        ra,
      ];
      peaks.push(
        <path key={`sn${ri}${i}`} d={polyD([p, ...zig.reverse()])} fill={P.lit("#F6F8FC", row.d * 0.8)} />,
      );
      peaks.push(
        <path
          key={`ss${ri}${i}`}
          d={polyD([p, ra, [ra[0] - (ra[0] - p[0]) * 0.45, ra[1]]])}
          fill={P.shd("#E2E8F2", row.d * 0.8)}
        />,
      );
    }
  });
  const far = <g>{peaks}</g>;
  // middle: rocky slope with pines
  const base = g.midBase;
  const slope = ridgePoints(r, "sl", g.x0, g.x1, g.pp * 1.2, base - M * 0.2, M * 0.7, 0.1);
  const midParts: React.ReactNode[] = [
    <path key="sl" d={ridgeD(slope, g.y1)} fill={P.lit("#6E9A5A", 0.15)} />,
  ];
  for (let i = 0; i < 18; i++) {
    const x = range(r, `mpx${i}`, g.x0, g.x1);
    if (x > g.bandL + M * 0.2 && x < g.bandR - M * 0.2 && r(`mpk${i}`) < 0.7) continue;
    const y = ridgeY(slope, x) + M * 0.1;
    midParts.push(pineTree(c, `mp${i}`, x, y, M * range(r, `mph${i}`, 0.9, 1.6), 0.15, { leaf: "#2F6E48" }));
  }
  for (let i = 0; i < 6; i++) {
    const x = range(r, `mrx${i}`, g.x0, g.x1);
    midParts.push(
      rock(c, `mr${i}`, x, ridgeY(slope, x) + M * 0.12, M * 0.7, M * 0.4, 0.15, { color: "#9C9A94" }),
    );
  }
  const midStatic = <g>{midParts}</g>;
  // a soaring eagle by day / sunset
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    const ex = g.cx + Math.sin(t * 0.12) * g.W * 0.45;
    const ey = hz - g.pp * 0.9 + Math.sin(t * 0.21) * g.pp * 0.15;
    const s = g.u * 3;
    const flap = Math.sin(t * 1.3) * 0.3;
    return (
      <>
        {midStatic}
        {!P.night ? (
          <path
            d={`M${n1(ex - s * 2)},${n1(ey - s * (0.3 + flap))}Q${n1(ex - s)},${n1(ey - s * 0.6)} ${n1(ex)},${n1(ey)}Q${n1(ex + s)},${n1(ey - s * 0.6)} ${n1(ex + s * 2)},${n1(ey - s * (0.3 + flap))}`}
            fill="none"
            stroke={P.sunset ? "#4A2E45" : "#3A3A4A"}
            strokeWidth={n1(g.u * 0.6)}
            strokeLinecap="round"
          />
        ) : null}
      </>
    );
  };
  const ground = terrain(c, "gr", {
    color: "#8DB06A",
    near: "#77A055",
    path: "#B9A68A",
    tufts: "#6A9A4A",
    stones: "#A39E96",
  });
  const fore = (
    <g>
      {rock(c, "fr1", -g.pp * 0.05, g.H + g.pp * 0.04, g.pp * 0.6, g.pp * 0.3, 0, {
        color: "#9A958E",
        ink: true,
      })}
      {rock(c, "fr2", g.W + g.pp * 0.08, g.H + g.pp * 0.04, g.pp * 0.7, g.pp * 0.34, 0, {
        color: "#9A958E",
        ink: true,
      })}
      {grassTuft(c, "ft1", g.pp * 0.18, g.H + g.pp * 0.03, g.pp * 0.2, 0, { color: "#6A9A4A", ink: true })}
      {grassTuft(c, "ft2", g.W - g.pp * 0.24, g.H + g.pp * 0.03, g.pp * 0.18, 0, {
        color: "#6A9A4A",
        ink: true,
      })}
    </g>
  );
  return { sky: buildSky(c, { clouds: Math.round((g.x1 - g.x0) / (g.pp * 1.6)) }), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- desert */

export const desert: SetBuilder = (c) => {
  const { g, P, r } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: pyramids on a hazy plain, mesas
  const farParts: React.ReactNode[] = [];
  farParts.push(
    <rect
      key="pl"
      x={n1(g.x0)}
      y={n1(hz + g.pp * 0.08)}
      width={n1(g.x1 - g.x0)}
      height={n1(g.y1)}
      fill={P.lit("#E9C98E", 0.5)}
    />,
  );
  const pyrs = [
    { x: g.cx + g.W * 0.32, s: 1.0 },
    { x: g.cx + g.W * 0.32 + g.pp * 0.85, s: 0.7 },
    { x: g.cx - g.W * 0.48, s: 0.55 },
  ];
  pyrs.forEach((p, i) => {
    const h = g.pp * 0.75 * p.s;
    const b = hz + g.pp * 0.1;
    farParts.push(
      <path
        key={`py${i}`}
        d={polyD([
          [p.x - h * 1.05, b],
          [p.x, b - h],
          [p.x + h * 1.05, b],
        ])}
        fill={P.lit("#E2B877", 0.42)}
      />,
    );
    farParts.push(
      <path
        key={`pys${i}`}
        d={polyD([
          [p.x, b - h],
          [p.x + h * 1.05, b],
          [p.x + h * 0.2, b],
        ])}
        fill={P.shd("#E2B877", 0.42)}
      />,
    );
  });
  const dune1 = ridgePoints(r, "d1", g.x0, g.x1, g.W * 0.5, hz + g.pp * 0.28, g.pp * 0.18);
  farParts.push(<path key="d1" d={ridgeD(dune1, g.y1)} fill={P.lit("#EBC184", 0.3)} />);
  const far = <g>{farParts}</g>;
  // middle: dunes with shadowed lee sides, palms of an oasis at one side, a camel-free calm centre
  const base = g.midBase;
  const dune2 = ridgePoints(r, "d2", g.x0, g.x1, g.pp * 1.4, base - M * 0.1, M * 0.55, 0.15);
  const lee: React.ReactNode[] = [];
  for (let i = 1; i < dune2.length - 1; i++) {
    const p = dune2[i]!;
    const n = dune2[i + 1]!;
    if (p[1] < (dune2[i - 1]![1] + n[1]) / 2)
      lee.push(
        <path
          key={`le${i}`}
          d={`M${n1(p[0])},${n1(p[1])}Q${n1(p[0] + (n[0] - p[0]) * 0.25)},${n1((p[1] + n[1]) / 2 + M * 0.15)} ${n1(n[0])},${n1(g.y1)}L${n1(n[0])},${n1(n[1])}Z`}
          fill={P.shd("#EDBE7C", 0.12)}
          opacity={0.75}
        />,
      );
  }
  const palms = [
    palm(c, "p1", g.bandR + g.pp * 0.1, base + M * 0.05, M * 1.6, 0.12, -0.35),
    palm(c, "p2", g.bandR + g.pp * 0.45, base + M * 0.08, M * 1.25, 0.12, 0.3),
    palm(c, "p3", g.x0 + g.W * 0.12, base + M * 0.05, M * 1.4, 0.12, 0.25),
  ];
  const midParts = (
    <g>
      <path d={ridgeD(dune2, g.y1)} fill={P.lit("#EDBE7C", 0.12)} />
      {lee}
      {bush(c, "ob", g.bandR + g.pp * 0.25, base + M * 0.1, M * 1.1, M * 0.3, 0.12, { leaf: "#6E9A48" })}
      {palms}
    </g>
  );
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    // vultures circling high
    const s = g.u * 2.2;
    return (
      <>
        {midParts}
        {!P.night
          ? [0, 1].map((i) => {
              const ang = t * 0.35 + i * Math.PI;
              const vx = g.cx - g.W * 0.2 + Math.cos(ang) * g.pp * 0.5;
              const vy = hz - g.pp * 1.1 + Math.sin(ang) * g.pp * 0.12;
              return (
                <path
                  key={i}
                  d={`M${n1(vx - s * 2)},${n1(vy - s * 0.4)}Q${n1(vx - s)},${n1(vy - s * 0.7)} ${n1(vx)},${n1(vy)}Q${n1(vx + s)},${n1(vy - s * 0.7)} ${n1(vx + s * 2)},${n1(vy - s * 0.4)}`}
                  fill="none"
                  stroke="#3E3040"
                  strokeWidth={n1(g.u * 0.5)}
                  strokeLinecap="round"
                  opacity={0.7}
                />
              );
            })
          : null}
      </>
    );
  };
  // ground: sand with ripple lines
  const ripples: string[] = [];
  for (let i = 0; i < 16; i++) {
    const y = g.back + g.pp * 0.05 + (g.y1 - g.back) * Math.pow(i / 16, 1.6) * 0.6;
    const x = range(r, `rp${i}`, g.x0, g.x1);
    const len = g.pp * range(r, `rl${i}`, 0.4, 1.0) * (1 + (y - g.back) / g.pp);
    if (x + len / 2 > g.bandL && x - len / 2 < g.bandR && y < g.gy + g.pp * 0.1 && y > g.gy - g.pp * 0.15)
      continue;
    ripples.push(`M${n1(x - len / 2)},${n1(y)}Q${n1(x)},${n1(y - g.u * 1.5)} ${n1(x + len / 2)},${n1(y)}`);
  }
  const ground = (
    <g>
      {terrain(c, "gr", { color: "#F0CB8C", near: "#E8BA74", specks: "#E0AE6A" })}
      <path
        d={ripples.join("")}
        stroke={P.shd("#F0CB8C", 0)}
        strokeWidth={n1(g.u * 0.5)}
        fill="none"
        opacity={0.7}
      />
    </g>
  );
  // foreground: rocks and a small cactus/succulent at the corners
  const s = g.pp * 0.3;
  const fore = (
    <g>
      {rock(c, "fr1", s * 0.2, g.H + g.pp * 0.04, s * 1.4, s * 0.55, 0, { color: "#C48A5A", ink: true })}
      {rock(c, "fr2", g.W - s * 0.1, g.H + g.pp * 0.04, s * 1.2, s * 0.65, 0, {
        color: "#C48A5A",
        ink: true,
      })}
      {grassTuft(c, "ft1", g.W - s * 0.85, g.H + g.pp * 0.04, s * 0.55, 0, { color: "#9BA84E", ink: true })}
    </g>
  );
  return { sky: buildSky(c, { clouds: 2 }), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- battlefield */

export const battlefield: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const hz = g.horizon;
  const a = hills(c, "fa", {
    base: hz + g.pp * 0.1,
    amp: g.pp * 0.45,
    step: g.W * 0.4,
    color: "#7C8F68",
    d: 0.6,
  });
  // distant fortress on a hill
  const fx = g.cx - g.W * 0.36;
  const fy = ridgeY(a.pts, fx) + g.pp * 0.04;
  const fw = g.pp * 0.9;
  const fh = g.pp * 0.28;
  const fort = (
    <g key="fort">
      <rect
        x={n1(fx - fw / 2)}
        y={n1(fy - fh)}
        width={n1(fw)}
        height={n1(fh + g.pp * 0.2)}
        fill={P.lit("#8E8A84", 0.5)}
      />
      {[-0.5, -0.1, 0.3].map((k, i) => (
        <rect
          key={i}
          x={n1(fx + fw * k - g.pp * 0.05)}
          y={n1(fy - fh - g.pp * 0.16)}
          width={n1(g.pp * 0.16)}
          height={n1(g.pp * 0.2)}
          fill={P.lit("#8E8A84", 0.5)}
        />
      ))}
      <path
        d={Array.from(
          { length: 8 },
          (_, i) =>
            `M${n1(fx - fw / 2 + (i * fw) / 7.5)},${n1(fy - fh)}h${n1(fw / 16)}v${n1(-g.pp * 0.04)}h${n1(-fw / 16)}Z`,
        ).join("")}
        fill={P.lit("#8E8A84", 0.5)}
      />
    </g>
  );
  const b = hills(c, "fb", {
    base: hz + g.pp * 0.32,
    amp: g.pp * 0.22,
    step: g.W * 0.35,
    color: "#8A9A62",
    d: 0.35,
  });
  const smokeSpots = [g.cx + g.W * 0.25, g.cx - g.W * 0.05, g.cx + g.W * 0.62].map(
    (x) => [x, ridgeY(b.pts, x) + g.pp * 0.02] as Pt,
  );
  const tx = g.cx + g.W * 0.33;
  const ty = ridgeY(b.pts, tx) + g.pp * 0.03;
  const ts = g.pp * 0.5;
  const tcol = P.lit("#6E5A48", 0.38);
  const trebuchet = (
    <g key="treb" stroke={tcol} strokeWidth={n1(ts * 0.045)} strokeLinecap="round" fill="none">
      <path
        d={`M${n1(tx - ts * 0.35)},${n1(ty)}L${n1(tx)},${n1(ty - ts * 0.6)}L${n1(tx + ts * 0.35)},${n1(ty)}M${n1(tx - ts * 0.45)},${n1(ty)}H${n1(tx + ts * 0.45)}`}
      />
      <path
        d={`M${n1(tx - ts * 0.75)},${n1(ty - ts * 1.05)}L${n1(tx + ts * 0.3)},${n1(ty - ts * 0.45)}`}
        strokeWidth={n1(ts * 0.06)}
      />
      <path d={`M${n1(tx + ts * 0.3)},${n1(ty - ts * 0.45)}V${n1(ty - ts * 0.25)}`} />
      <rect
        x={n1(tx + ts * 0.22)}
        y={n1(ty - ts * 0.27)}
        width={n1(ts * 0.16)}
        height={n1(ts * 0.14)}
        fill={tcol}
        stroke="none"
      />
    </g>
  );
  const farStatic = (
    <g>
      {a.node}
      {fort}
      {b.node}
      {trebuchet}
    </g>
  );
  const far = (f: number, fps: number) => (
    <>
      {farStatic}
      {smokeSpots.map(([x, y], i) =>
        smoke(c, `fs${i}`, x, y, g.pp * 0.09, f + i * 40, fps, 0.4, { dark: true, rise: g.pp * 1.1 }),
      )}
    </>
  );
  // middle: tents, a palisade of stakes, banners on poles
  const base = g.midBase;
  const tents = [
    { x: g.bandL - M * 0.1, s: 1.05, col: "#E6DCC6" },
    { x: g.bandL - M * 1.4, s: 0.95, col: "#D9CBB0" },
    { x: g.bandR + M * 0.3, s: 1.1, col: "#E6DCC6" },
    { x: g.bandR + M * 1.6, s: 0.9, col: "#D9CBB0" },
  ].map((t, i) => {
    const w = M * 1.1 * t.s;
    const h = M * 0.95 * t.s;
    return (
      <g key={`tent${i}`}>
        <path
          d={polyD([
            [t.x - w / 2, base + 3],
            [t.x, base - h],
            [t.x + w / 2, base + 3],
          ])}
          fill={P.lit(t.col, 0.15)}
        />
        <path
          d={polyD([
            [t.x, base - h],
            [t.x + w / 2, base + 3],
            [t.x + w * 0.12, base + 3],
          ])}
          fill={P.shd(t.col, 0.15)}
        />
        <path
          d={polyD([
            [t.x - w * 0.12, base + 3],
            [t.x, base - h * 0.55],
            [t.x + w * 0.1, base + 3],
          ])}
          fill={P.shd("#5E4A3A", 0.15)}
        />
        <rect
          x={n1(t.x - M * 0.015)}
          y={n1(base - h - M * 0.25)}
          width={n1(M * 0.03)}
          height={n1(M * 0.25)}
          fill={P.shd("#6B5A4E", 0.15)}
        />
      </g>
    );
  });
  const stakes: string[] = [];
  const stakeShade: string[] = [];
  for (let x = g.x0; x < g.x1; x += M * 0.16) {
    if (x > g.bandL - M * 0.1 && x < g.bandR + M * 0.1) continue;
    const h = M * range(r, `st${n1(x)}`, 0.45, 0.6);
    const w = M * 0.075;
    stakes.push(
      polyD([
        [x - w / 2, base + 4],
        [x - w / 2, base - h + w],
        [x, base - h],
        [x + w / 2, base - h + w],
        [x + w / 2, base + 4],
      ]),
    );
    stakeShade.push(
      polyD([
        [x + w * 0.1, base + 4],
        [x + w * 0.1, base - h + w * 0.6],
        [x + w / 2, base - h + w],
        [x + w / 2, base + 4],
      ]),
    );
  }
  const flagPoles: { x: number; col: string; h: number }[] = [
    { x: g.bandL + g.pp * 0.08, col: accent, h: M * 2.3 },
    { x: g.bandR - g.pp * 0.05, col: accent, h: M * 2.1 },
    { x: g.x0 + g.W * 0.05, col: "#B33A3A", h: M * 1.8 },
    { x: g.x1 - g.W * 0.06, col: "#3A5AB3", h: M * 1.9 },
  ];
  const midStatic = (
    <g>
      {midStrip(c, "ms", "#8E9A5E", 0.12)}
      {tents}
      <path d={stakes.join("")} fill={P.lit("#A07A52", 0.12)} />
      <path d={stakeShade.join("")} fill={P.shd("#A07A52", 0.12)} />
    </g>
  );
  const torchX = [g.bandL - M * 0.1, g.bandR + M * 0.15];
  const mid = (f: number, fps: number) => (
    <>
      {midStatic}
      {flagPoles.map((p, i) =>
        poleFlag(c, `fl${i}`, p.x, base - p.h, M * 0.55, M * 0.36, p.col, f, fps, 0.12, {
          poleH: p.h + 4,
          dir: i % 2 ? -1 : 1,
        }),
      )}
      {!P.sunset && !P.night
        ? null
        : torchX.map((x, i) => (
            <g key={`to${i}`}>
              <rect
                x={n1(x - M * 0.025)}
                y={n1(base - M * 0.75)}
                width={n1(M * 0.05)}
                height={n1(M * 0.75 + 4)}
                fill={P.shd("#6B4A33", 0.12)}
              />
              {flame(c, `tf${i}`, x, base - M * 0.75, M * 0.22, f, fps)}
            </g>
          ))}
    </>
  );
  // ground: trampled earth and grass, a few rocks, a dropped shield at one side
  const sh = g.pp * 0.11;
  const shx = g.cx + g.W * 0.5 + g.pp * 0.15;
  const shy = g.gy + g.pp * 0.12;
  const arrows: React.ReactNode[] = [];
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const ax = g.cx + side * g.W * range(r, `ax${i}`, 0.36, 0.75);
    const ay = g.back + g.pp * range(r, `ay${i}`, 0.04, 0.2);
    const len = g.pp * 0.13;
    const lean = (r(`al${i}`) - 0.5) * 0.6;
    const tx2 = ax + Math.sin(lean) * len;
    const ty2 = ay - Math.cos(lean) * len;
    arrows.push(
      <g key={`ar${i}`}>
        <path
          d={`M${n1(ax)},${n1(ay)}L${n1(tx2)},${n1(ty2)}`}
          stroke={INK}
          strokeWidth={n1(g.sw * 1.6)}
          strokeLinecap="round"
        />
        <path
          d={`M${n1(ax)},${n1(ay)}L${n1(tx2)},${n1(ty2)}`}
          stroke={P.lit("#B8905A", 0)}
          strokeWidth={n1(g.sw * 0.6)}
          strokeLinecap="round"
        />
        <path
          d={polyD([
            [tx2, ty2],
            [tx2 - g.u * 1.6, ty2 - g.u * 2.2],
            [tx2 + g.u * 0.4, ty2 + g.u * 1.2],
          ])}
          fill={P.lit("#E8E2D6", 0)}
          stroke={INK}
          strokeWidth={n1(g.sw * 0.6)}
        />
      </g>,
    );
  }
  const ground = (
    <g>
      {terrain(c, "gr", {
        color: "#8FA35A",
        near: "#7A8E4A",
        path: "#A88A62",
        tufts: "#7A9248",
        stones: "#8F8A80",
      })}
      {arrows}
      <ellipse
        cx={n1(shx)}
        cy={n1(shy)}
        rx={n1(sh)}
        ry={n1(sh * 0.38)}
        fill={P.lit(accent, 0)}
        stroke={INK}
        strokeWidth={n1(g.sw)}
      />
      <ellipse
        cx={n1(shx)}
        cy={n1(shy - sh * 0.02)}
        rx={n1(sh * 0.25)}
        ry={n1(sh * 0.1)}
        fill={P.lit("#C9A24A", 0)}
        stroke={INK}
        strokeWidth={n1(g.sw * 0.7)}
      />
    </g>
  );
  const fore = cornerTufts(c, "#7A9248", { rocks: "#8F8A80" });
  return { sky: buildSky(c, { clouds: 4 }), far, mid, ground, fore };
};

/** Placeholder until each set has its own art (should never be used once the registry is full). */
export const fallback: SetBuilder = (c): Built => countryside(c);

/* silence unused-import lint for helpers used by other sets */
void cypress;
void house;
