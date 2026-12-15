/** Interior sets of the stick-story look: dark walls, warm window light, shelves and lamps, soft light pools. */
import React from "react";
import { ell, mix, type P, poly, rng, rrect, shade, smooth, tint } from "./draw";
import { type Builder, groundBand, lampGlow, type SC, wallTone, WALLS, windowView } from "./setkit";

const BOOKS = ["#B8473A", "#3A6EA5", "#E0A030", "#3F8E5A", "#8A5AB8", "#D8CBB0", "#2E8A8A"];

/** The back wall, its skirting and a shadowed ceiling edge (mid layer, depth 0.75). */
function wall(c: SC, col: string, trim: string): React.ReactNode {
  const { geo, g } = c;
  const w = wallTone(c, col);
  return (
    <g>
      <rect
        x={geo.x0}
        y={geo.y0}
        width={geo.x1 - geo.x0}
        height={geo.hz + geo.pp * 0.6 - geo.y0}
        fill={g.lin(
          [
            [0, shade(w, 0.35)],
            [0.45, w],
            [1, tint(w, 0.04)],
          ],
          0,
          geo.y0 + geo.H * 0.3,
          0,
          geo.hz,
          true,
        )}
      />
      <rect
        x={geo.x0}
        y={geo.hz - geo.pp * 0.07}
        width={geo.x1 - geo.x0}
        height={geo.pp * 0.07}
        fill={wallTone(c, trim)}
      />
    </g>
  );
}

/** Light pool on the floor below a window or lamp. */
function pool(c: SC, x: number, w: number, col: string, a: number): React.ReactNode {
  const { geo, g } = c;
  return (
    <path
      d={poly([
        [x - w * 0.5, geo.hz],
        [x + w * 0.5, geo.hz],
        [x + w * 1.1, geo.gy + geo.pp * 0.3],
        [x - w * 0.3, geo.gy + geo.pp * 0.3],
      ])}
      fill={g.lin(
        [
          [0, col, a],
          [1, col, 0],
        ],
        0,
        geo.hz,
        0,
        geo.gy + geo.pp * 0.3,
        true,
      )}
    />
  );
}

function bookshelf(c: SC, x: number, base: number, w: number, h: number): React.ReactNode {
  const wood = mix("#5A3A26", c.m.near, c.m.time === "night" ? 0.4 : 0.2);
  const r = rng(c.seed + Math.round(x));
  const rows = 4;
  let books = "";
  const byCol: Record<string, string> = {};
  for (let j = 0; j < rows; j++) {
    const sy = base - h + h * 0.06 + j * ((h * 0.9) / rows);
    const sh = (h * 0.9) / rows;
    for (let bx = x + w * 0.06; bx < x + w * 0.9;) {
      const bw = w * (0.04 + r() * 0.04);
      const bh = sh * (0.6 + r() * 0.3);
      if (r() < 0.12) {
        bx += bw * 2;
        continue;
      }
      const col = BOOKS[Math.floor(r() * BOOKS.length)]!;
      byCol[col] = (byCol[col] ?? "") + rrect(bx, sy + sh - bh - sh * 0.06, bw, bh, 1);
      bx += bw + 1;
    }
    books += rrect(x + w * 0.03, sy + sh - sh * 0.06, w * 0.94, sh * 0.06, 0);
  }
  return (
    <g>
      <path d={rrect(x, base - h, w, h, 3)} fill={wood} />
      <path d={rrect(x + w * 0.04, base - h + h * 0.04, w * 0.92, h * 0.92, 2)} fill={shade(wood, 0.45)} />
      {Object.entries(byCol).map(([col, d]) => (
        <path key={col} d={d} fill={mix(col, c.m.near, c.m.time === "night" ? 0.45 : 0.25)} />
      ))}
      <path d={books} fill={wood} />
    </g>
  );
}

function floorLamp(c: SC, x: number, base: number, s: number): React.ReactNode {
  const on = c.m.lampsOn;
  const metal = mix("#2A2630", c.m.near, 0.3);
  return (
    <g>
      {lampGlow(c, x, base - s * 1.55, s * 1.1, "#FFC46B", 0.55)}
      <path
        d={
          rrect(x - s * 0.015, base - s * 1.5, s * 0.03, s * 1.5, 2) +
          ell(x, base - s * 0.01, s * 0.16, s * 0.03)
        }
        fill={metal}
      />
      <path
        d={poly([
          [x - s * 0.2, base - s * 1.45],
          [x - s * 0.13, base - s * 1.75],
          [x + s * 0.13, base - s * 1.75],
          [x + s * 0.2, base - s * 1.45],
        ])}
        fill={
          on
            ? c.g.lin([
                [0, "#FFE3A3"],
                [1, "#F2A64A"],
              ])
            : mix("#D8C8A8", c.m.mid, 0.3)
        }
      />
    </g>
  );
}

function picture(c: SC, x: number, y: number, w: number, h: number, col: string): React.ReactNode {
  const k = c.m.time === "night" ? 0.45 : 0.2;
  return (
    <g>
      <path d={rrect(x, y, w, h, 3)} fill={mix("#C9A16A", c.m.near, k + 0.1)} />
      <path d={rrect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84, 2)} fill={mix(col, c.m.near, k)} />
      <path
        d={poly([
          [x + w * 0.08, y + h * 0.92],
          [x + w * 0.4, y + h * 0.45],
          [x + w * 0.6, y + h * 0.7],
          [x + w * 0.75, y + h * 0.55],
          [x + w * 0.92, y + h * 0.92],
        ])}
        fill={mix(shade(col, 0.4), c.m.near, k)}
      />
      <circle cx={x + w * 0.7} cy={y + h * 0.3} r={w * 0.08} fill={mix("#FFE3A3", c.m.near, k)} />
    </g>
  );
}

function plant(c: SC, x: number, base: number, s: number): React.ReactNode {
  const leaf = mix("#3E8E4A", c.m.near, c.m.time === "night" ? 0.5 : 0.25);
  let leaves = "";
  for (let i = 0; i < 7; i++) {
    const a = -80 + i * 27;
    const rad = (a * Math.PI) / 180;
    const tip: P = [x + Math.sin(rad) * s * 0.5, base - s * 0.35 - Math.cos(rad) * s * 0.55];
    leaves += `M${x},${base - s * 0.3}Q${(x + tip[0]) / 2 - s * 0.12},${(base - s * 0.3 + tip[1]) / 2} ${tip[0]},${tip[1]}Q${(x + tip[0]) / 2 + s * 0.12},${(base - s * 0.3 + tip[1]) / 2} ${x},${base - s * 0.3}Z`;
  }
  return (
    <g>
      <path d={leaves} fill={leaf} />
      <path
        d={poly([
          [x - s * 0.18, base - s * 0.32],
          [x + s * 0.18, base - s * 0.32],
          [x + s * 0.13, base],
          [x - s * 0.13, base],
        ])}
        fill={mix("#B8603A", c.m.near, 0.35)}
      />
    </g>
  );
}

function sofa(c: SC, x: number, base: number, w: number, col: string): React.ReactNode {
  const s = c.geo.pp;
  const k = c.m.time === "night" ? 0.45 : 0.25;
  const body = mix(col, c.m.near, k);
  return (
    <g>
      <path d={rrect(x, base - s * 0.48, w, s * 0.3, s * 0.05)} fill={shade(body, 0.15)} />
      <path d={rrect(x, base - s * 0.25, w, s * 0.2, s * 0.03)} fill={body} />
      <path
        d={
          rrect(x - s * 0.05, base - s * 0.34, s * 0.12, s * 0.3, s * 0.05) +
          rrect(x + w - s * 0.07, base - s * 0.34, s * 0.12, s * 0.3, s * 0.05)
        }
        fill={tint(body, 0.06)}
      />
      <path
        d={rrect(x + w * 0.08, base - s * 0.4, w * 0.18, s * 0.16, s * 0.04)}
        fill={mix(c.accent, c.m.near, k)}
      />
      <path
        d={
          rrect(x + s * 0.02, base - s * 0.05, s * 0.04, s * 0.05, 1) +
          rrect(x + w - s * 0.06, base - s * 0.05, s * 0.04, s * 0.05, 1)
        }
        fill={shade(body, 0.5)}
      />
    </g>
  );
}

function desk(c: SC, x: number, base: number, w: number, screen: boolean): React.ReactNode {
  const s = c.geo.pp;
  const top = mix("#6A4A36", c.m.near, c.m.time === "night" ? 0.45 : 0.25);
  return (
    <g>
      {screen ? lampGlow(c, x + w * 0.5, base - s * 0.62, s * 0.45, "#7CC8FF", 0.35) : null}
      <path
        d={
          rrect(x, base - s * 0.44, w, s * 0.05, 2) +
          rrect(x + s * 0.03, base - s * 0.4, s * 0.04, s * 0.4, 1) +
          rrect(x + w - s * 0.07, base - s * 0.4, s * 0.04, s * 0.4, 1)
        }
        fill={top}
      />
      {screen ? (
        <g>
          <path d={rrect(x + w * 0.5 - s * 0.02, base - s * 0.52, s * 0.04, s * 0.09, 1)} fill="#1E1C26" />
          <path d={rrect(x + w * 0.5 - s * 0.2, base - s * 0.74, s * 0.4, s * 0.24, 4)} fill="#1E1C26" />
          <path
            d={rrect(x + w * 0.5 - s * 0.18, base - s * 0.72, s * 0.36, s * 0.2, 2)}
            fill={c.g.lin([
              [0, c.m.time === "day" ? "#BFE4FF" : "#7CC8FF"],
              [1, "#2F6FB8"],
            ])}
          />
          <path
            d={`M${x + w * 0.5 - s * 0.14},${base - s * 0.56}L${x + w * 0.5 - s * 0.05},${base - s * 0.62}L${x + w * 0.5 + s * 0.03},${base - s * 0.6}L${x + w * 0.5 + s * 0.13},${base - s * 0.68}`}
            stroke="#FFFFFF"
            strokeWidth={s * 0.01}
            fill="none"
            strokeLinecap="round"
          />
        </g>
      ) : null}
    </g>
  );
}

/* ---------- builders ---------- */

export const home: Builder = (c) => {
  const { geo, m } = c;
  const W0 = WALLS.home!;
  const s = geo.pp;
  const hz = geo.hz;
  const wx = geo.W * 0.5 - s * 0.55;
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        {windowView(c, wx, hz - s * 1.38, s * 1.1, s * 0.86, { frame: wallTone(c, "#2A1A14"), key: "w1" })}
        {bookshelf(c, geo.W * 0.5 + s * 1.15, hz, s * 0.8, s * 1.45)}
        {bookshelf(c, geo.W * 0.5 - s * 2.6, hz, s * 0.7, s * 1.3)}
        {floorLamp(c, geo.W * 0.5 - s * 1.05, hz, s)}
        {picture(c, geo.W * 0.5 - s * 1.75, hz - s * 1.3, s * 0.4, s * 0.32, "#C0463A")}
        {picture(c, geo.W * 0.5 + s * 2.2, hz - s * 1.35, s * 0.35, s * 0.45, "#2E8A8A")}
        {sofa(c, geo.W * 0.5 - s * 0.75, hz, s * 1.5, "#3A6E8A")}
        {plant(c, geo.W * 0.5 + s * 2.3, hz, s * 0.7)}
        {bookshelf(c, geo.W * 0.5 - s * 4.2, hz, s * 0.8, s * 1.45)}
        {floorLamp(c, geo.W * 0.5 + s * 3.4, hz, s)}
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: W0.tex })}
        {pool(
          c,
          geo.W * 0.5,
          s * 1.1,
          m.time === "night" ? "#7CA0FF" : "#FFC46B",
          m.time === "night" ? 0.12 : 0.22,
        )}
        <path
          d={ell(geo.W * 0.5, geo.gy + s * 0.06, s * 1.6, s * 0.16)}
          fill={mix(c.accent2, m.near, 0.55)}
          opacity={0.85}
        />
        <path
          d={ell(geo.W * 0.5, geo.gy + s * 0.06, s * 1.35, s * 0.11)}
          fill="none"
          stroke={mix(c.accent, m.near, 0.5)}
          strokeWidth={s * 0.015}
        />
      </g>
    ),
  };
};

export const office: Builder = (c) => {
  const { geo, m } = c;
  const W0 = WALLS.office!;
  const s = geo.pp;
  const hz = geo.hz;
  const wins = [-2.6, -0.6, 1.4].map((k) => geo.W * 0.5 + k * s);
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        {wins.map((x, i) =>
          windowView(c, x - s * 0.15, hz - s * 1.42, s * 1.3, s * 1.05, {
            frame: wallTone(c, "#151A28"),
            key: `ow${i}`,
          }),
        )}
        {desk(c, geo.W * 0.5 - s * 3.6, hz, s * 1.2, true)}
        {desk(c, geo.W * 0.5 + s * 2.6, hz, s * 1.2, true)}
        {plant(c, geo.W * 0.5 - s * 1.0, hz, s * 0.75)}
        {bookshelf(c, geo.W * 0.5 + s * 4.1, hz, s * 0.7, s * 1.2)}
        {[-3, -1, 1, 3].map((k) => (
          <React.Fragment key={k}>
            {lampGlow(c, geo.W * 0.5 + k * s, geo.y0 + geo.H * 0.47, s * 0.7, "#FFE9C8", 0.18)}
          </React.Fragment>
        ))}
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: W0.tex })}
        {wins.map((x, i) => (
          <React.Fragment key={i}>
            {pool(
              c,
              x + s * 0.5,
              s * 1.2,
              m.time === "night" ? "#7CA0FF" : "#FFC46B",
              m.time === "night" ? 0.1 : 0.16,
            )}
          </React.Fragment>
        ))}
      </g>
    ),
  };
};

export const classroom: Builder = (c) => {
  const { geo, m } = c;
  const W0 = WALLS.classroom!;
  const s = geo.pp;
  const hz = geo.hz;
  const bw = Math.min(s * 3, geo.W * 0.84);
  const bx = geo.W * 0.5 - bw / 2;
  const board = mix("#24463A", m.near, m.time === "night" ? 0.3 : 0.1);
  const chalk = "#E8EEE8";
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        <path
          d={rrect(bx - s * 0.06, hz - s * 1.44, bw + s * 0.12, s * 0.9, 6)}
          fill={wallTone(c, "#6A4A30")}
        />
        <path d={rrect(bx, hz - s * 1.38, bw, s * 0.78, 3)} fill={board} />
        <path
          d={`M${bx + bw * 0.07},${hz - s * 1.25}h${bw * 0.17}M${bx + bw * 0.07},${hz - s * 1.12}h${bw * 0.27}M${bx + bw * 0.07},${hz - s * 0.99}h${bw * 0.2}M${bx + bw * 0.5},${hz - s * 0.75}L${bx + bw * 0.5},${hz - s * 1.3}M${bx + bw * 0.5},${hz - s * 0.75}L${bx + bw * 0.88},${hz - s * 0.75}M${bx + bw * 0.53},${hz - s * 0.82}Q${bx + bw * 0.67},${hz - s * 0.86} ${bx + bw * 0.84},${hz - s * 1.22}`}
          stroke={chalk}
          strokeWidth={s * 0.012}
          fill="none"
          strokeLinecap="round"
          opacity={0.8}
        />
        <path
          d={rrect(bx + s * 0.1, hz - s * 0.66, bw - s * 0.2, s * 0.04, 2)}
          fill={wallTone(c, "#6A4A30")}
        />
        {windowView(c, geo.W * 0.5 + s * 2.2, hz - s * 1.42, s * 1.0, s * 1.0, {
          frame: wallTone(c, "#E8E2D6"),
          key: "cw1",
        })}
        {windowView(c, geo.W * 0.5 + s * 3.6, hz - s * 1.42, s * 1.0, s * 1.0, {
          frame: wallTone(c, "#E8E2D6"),
          key: "cw2",
        })}
        {picture(c, geo.W * 0.5 - s * 2.75, hz - s * 1.35, s * 0.45, s * 0.58, "#E0A030")}
        <circle
          cx={geo.W * 0.5 - s * 1.85}
          cy={hz - s * 1.15}
          r={s * 0.14}
          fill={wallTone(c, "#F2EEE6")}
          stroke={wallTone(c, "#2A2A2A")}
          strokeWidth={s * 0.02}
        />
        <path
          d={`M${geo.W * 0.5 - s * 1.85},${hz - s * 1.15}l0,${-s * 0.09}M${geo.W * 0.5 - s * 1.85},${hz - s * 1.15}l${s * 0.06},0`}
          stroke="#2A2A2A"
          strokeWidth={s * 0.012}
          strokeLinecap="round"
        />
        {bookshelf(c, geo.W * 0.5 - s * 4.0, hz, s * 0.9, s * 1.1)}
        {desk(c, geo.W * 0.5 - s * 2.9, hz, s * 1.0, false)}
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: W0.tex })}
        {pool(
          c,
          geo.W * 0.5 + s * 3.2,
          s * 1.6,
          m.time === "night" ? "#7CA0FF" : "#FFC46B",
          m.time === "night" ? 0.1 : 0.18,
        )}
      </g>
    ),
  };
};

export const lab: Builder = (c) => {
  const { geo, m, g } = c;
  const W0 = WALLS.lab!;
  const s = geo.pp;
  const hz = geo.hz;
  const glowCols = ["#59D36B", "#5AB8FF", "#FF7A9A", "#FFD24A", "#A66BFF"];
  const shelf = (x: number, y: number, w: number, key: string) => {
    const r = rng(c.seed + Math.round(x));
    const items: React.ReactNode[] = [];
    for (let fx = x + s * 0.08; fx < x + w - s * 0.08; fx += s * (0.14 + r() * 0.08)) {
      const col = glowCols[Math.floor(r() * glowCols.length)]!;
      const h = s * (0.12 + r() * 0.1);
      items.push(
        <g key={fx}>
          <circle cx={fx} cy={y - h * 0.4} r={h * 0.9} fill={g.glow(col, m.time === "day" ? 0.2 : 0.35)} />
          <path
            d={
              r() < 0.5
                ? rrect(fx - s * 0.025, y - h, s * 0.05, h, s * 0.02)
                : `M${fx - s * 0.015},${y - h}V${y - h * 0.5}L${fx - s * 0.05},${y}H${fx + s * 0.05}L${fx + s * 0.015},${y - h * 0.5}V${y - h}Z`
            }
            fill={col}
            opacity={0.9}
          />
        </g>,
      );
    }
    return (
      <g key={key}>
        {items}
        <path d={rrect(x, y, w, s * 0.035, 2)} fill={wallTone(c, "#8A94A8")} />
      </g>
    );
  };
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        {windowView(c, geo.W * 0.5 - s * 0.6, hz - s * 1.42, s * 1.2, s * 1.0, {
          frame: wallTone(c, "#101628"),
          key: "lw",
        })}
        {shelf(geo.W * 0.5 - s * 2.6, hz - s * 1.3, s * 1.4, "s1")}
        {shelf(geo.W * 0.5 - s * 2.6, hz - s * 0.85, s * 1.4, "s2")}
        {shelf(geo.W * 0.5 + s * 1.3, hz - s * 1.3, s * 1.4, "s3")}
        {desk(c, geo.W * 0.5 + s * 1.3, hz, s * 1.4, true)}
        {shelf(geo.W * 0.5 - s * 4.6, hz - s * 1.1, s * 1.4, "s4")}
        {desk(c, geo.W * 0.5 + s * 3.4, hz, s * 1.2, true)}
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: W0.tex })}
        {pool(
          c,
          geo.W * 0.5,
          s * 1.2,
          m.time === "night" ? "#7CA0FF" : "#FFC46B",
          m.time === "night" ? 0.12 : 0.16,
        )}
      </g>
    ),
  };
};

export const factory: Builder = (c) => {
  const { geo, m, g } = c;
  const W0 = WALLS.factory!;
  const s = geo.pp;
  const hz = geo.hz;
  const metal = wallTone(c, "#5A5660");
  const pipe = wallTone(c, "#8A5A3A");
  const lamps = [-3.4, -1, 1.4, 3.6].map((k) => geo.W * 0.5 + k * s);
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        <path
          d={(() => {
            let d = "";
            for (let y = geo.y0; y < hz; y += s * 0.09) d += `M${geo.x0},${y}H${geo.x1}`;
            return d;
          })()}
          stroke={shade(wallTone(c, W0.wall), 0.2)}
          strokeWidth={2}
          opacity={0.5}
        />
        {[-2.2, 0.2, 2.6].map((k, i) =>
          windowView(c, geo.W * 0.5 + k * s - s * 0.6, hz - s * 1.45, s * 1.2, s * 0.95, {
            frame: wallTone(c, "#1E1C22"),
            key: `fw${i}`,
            city: false,
          }),
        )}
        <path
          d={
            rrect(geo.x0, hz - s * 0.62, geo.x1 - geo.x0, s * 0.07, s * 0.035) +
            rrect(geo.W * 0.5 - s * 3.3, hz - s * 2.4, s * 0.07, s * 1.85, s * 0.035)
          }
          fill={pipe}
        />
        <path d={rrect(geo.x0, hz - s * 1.6, geo.x1 - geo.x0, s * 0.05, s * 0.025)} fill={metal} />
        {lamps.map((x, i) => (
          <g key={i}>
            <path d={`M${x},${geo.y0}V${hz - s * 1.4}`} stroke={metal} strokeWidth={s * 0.01} />
            {m.lampsOn ? (
              <path
                d={poly([
                  [x - s * 0.1, hz - s * 1.35],
                  [x + s * 0.1, hz - s * 1.35],
                  [x + s * 0.6, hz],
                  [x - s * 0.6, hz],
                ])}
                fill={g.lin(
                  [
                    [0, "#FFD88A", 0.22],
                    [1, "#FFD88A", 0],
                  ],
                  0,
                  hz - s * 1.4,
                  0,
                  hz,
                  true,
                )}
              />
            ) : null}
            <path
              d={poly([
                [x - s * 0.12, hz - s * 1.34],
                [x - s * 0.05, hz - s * 1.42],
                [x + s * 0.05, hz - s * 1.42],
                [x + s * 0.12, hz - s * 1.34],
              ])}
              fill={metal}
            />
            <circle cx={x} cy={hz - s * 1.34} r={s * 0.04} fill={m.lampsOn ? "#FFE9B8" : "#CFCAC0"} />
          </g>
        ))}
        <path
          d={
            rrect(geo.x0, hz - s * 0.42, geo.x1 - geo.x0, s * 0.1, s * 0.05) +
            rrect(geo.x0, hz - s * 0.34, geo.x1 - geo.x0, s * 0.34, 0)
          }
          fill={shade(metal, 0.2)}
        />
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: "none" })}
        <path
          d={(() => {
            let d = "";
            for (let x = geo.x0; x < geo.x1; x += s * 0.2)
              d += poly([
                [x, hz + s * 0.02],
                [x + s * 0.1, hz + s * 0.02],
                [x + s * 0.16, hz + s * 0.07],
                [x + s * 0.06, hz + s * 0.07],
              ]);
            return d;
          })()}
          fill="#E8B83A"
          opacity={0.6}
        />
      </g>
    ),
    anim: (t) => {
      const boxes: string[] = [];
      for (let i = 0; i < 14; i++) {
        const x =
          geo.x0 +
          ((((i * s * 0.9 + t * s * 0.25) % (geo.x1 - geo.x0)) + (geo.x1 - geo.x0)) % (geo.x1 - geo.x0));
        boxes.push(rrect(x, hz - s * 0.62, s * 0.24, s * 0.2, 3));
      }
      const gear = (cx: number, cy: number, r: number, dir: number) => {
        const pts: P[] = [];
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2 + t * 0.6 * dir;
          const rr = i % 2 ? r : r * 0.82;
          pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
        }
        return poly(pts) + ell(cx, cy, r * 0.3);
      };
      return {
        mid: (
          <g>
            <path d={boxes.join("")} fill={wallTone(c, "#B8864A")} />
            <path
              d={
                gear(geo.W * 0.5 - s * 4.2, hz - s * 1.3, s * 0.45, 1) +
                gear(geo.W * 0.5 - s * 3.5, hz - s * 0.95, s * 0.28, -1.6)
              }
              fill={metal}
              fillRule="evenodd"
            />
          </g>
        ),
      };
    },
  };
};

export const palace: Builder = (c) => {
  const { geo, m, g } = c;
  const W0 = WALLS.palace!;
  const s = geo.pp;
  const hz = geo.hz;
  const gold = wallTone(c, "#D9A93A");
  const cream = wallTone(c, "#E8DCC4");
  const cols = [-3.4, -1.7, 1.7, 3.4].map((k) => geo.W * 0.5 + k * s);
  const wins = [-2.55, 0, 2.55].map((k) => geo.W * 0.5 + k * s);
  return {
    mid: (
      <g>
        {wall(c, W0.wall, W0.trim)}
        {wins.map((x, i) =>
          windowView(c, x - s * 0.4, hz - s * 1.42, s * 0.8, s * 1.27, {
            frame: gold,
            arch: true,
            key: `pw${i}`,
            city: false,
          }),
        )}
        {cols.map((x, i) => (
          <g key={i}>
            <path
              d={rrect(x - s * 0.16, hz - s * 2.8, s * 0.32, s * 2.8, 2)}
              fill={g.lin(
                [
                  [0, shade(cream, 0.25)],
                  [0.6, cream],
                  [1, tint(cream, 0.1)],
                ],
                0,
                0,
                1,
                0,
              )}
            />
            <path
              d={
                rrect(x - s * 0.24, hz - s * 0.12, s * 0.48, s * 0.12, 2) +
                rrect(x - s * 0.24, hz - s * 2.75, s * 0.48, s * 0.12, 2)
              }
              fill={cream}
            />
          </g>
        ))}
        {[-1.27, 1.27].map((k, i) => {
          const x = geo.W * 0.5 + k * s;
          const top = hz - s * 2.2;
          return (
            <path
              key={i}
              d={`M${x - s * 0.2},${top}H${x + s * 0.2}V${top + s * 1.55}L${x},${top + s * 1.42}L${x - s * 0.2},${top + s * 1.55}Z`}
              fill={mix(c.accent, m.near, m.time === "night" ? 0.4 : 0.15)}
            />
          );
        })}
        {[-3.85, 3.85].map((k, i) => {
          const x = geo.W * 0.5 + k * s;
          const y = hz - s * 1.45;
          return (
            <g key={`ch${i}`}>
              {lampGlow(c, x, y, s * 0.9, "#FFD88A", 0.45)}
              <path d={`M${x},${geo.y0}V${y - s * 0.1}`} stroke={gold} strokeWidth={s * 0.012} />
              <path
                d={
                  smooth([
                    [x - s * 0.35, y],
                    [x, y + s * 0.15],
                    [x + s * 0.35, y],
                  ]) + ell(x, y, s * 0.35, s * 0.05)
                }
                fill={gold}
              />
              <path
                d={[-0.3, -0.1, 0.1, 0.3].map((dx) => ell(x + dx * s, y - s * 0.06, s * 0.025)).join("")}
                fill={m.lampsOn ? "#FFE9B8" : "#F2EEE6"}
              />
            </g>
          );
        })}
      </g>
    ),
    depth: { mid: 0.75 },
    ground: (
      <g>
        {groundBand(c, hz, [wallTone(c, W0.floor[0]), wallTone(c, W0.floor[1])], { tex: W0.tex })}
        <path
          d={poly([
            [geo.W * 0.5 - s * 0.6, hz],
            [geo.W * 0.5 + s * 0.6, hz],
            [geo.W * 0.5 + s * 2.4, geo.y1],
            [geo.W * 0.5 - s * 2.4, geo.y1],
          ])}
          fill={mix("#9E2B3A", m.near, m.time === "night" ? 0.4 : 0.15)}
        />
        <path
          d={`M${geo.W * 0.5 - s * 0.5},${hz}L${geo.W * 0.5 - s * 2.2},${geo.y1}M${geo.W * 0.5 + s * 0.5},${hz}L${geo.W * 0.5 + s * 2.2},${geo.y1}`}
          stroke={gold}
          strokeWidth={s * 0.02}
        />
        {wins.map((x, i) => (
          <React.Fragment key={i}>
            {pool(c, x, s * 0.9, m.time === "night" ? "#7CA0FF" : "#FFC46B", m.time === "night" ? 0.1 : 0.2)}
          </React.Fragment>
        ))}
      </g>
    ),
  };
};
