/** Outdoor sets of the stick-story look: moody 2.5D flat-shaded places, dusk first. */
import React from "react";
import { ell, mix, type P, poly, rng, rrect, shade, smooth, tint } from "./draw";
import {
  bokeh,
  type Builder,
  groundBand,
  hazed,
  ridge,
  type SC,
  skyline,
  skyNodes,
  treeLine,
} from "./setkit";

const horizonOf = (c: SC, k = 0.3) => c.geo.hz - k * c.geo.pp;
const rimOf = (c: SC) => (c.m.time === "day" ? undefined : c.m.rim);

/* ---------- pieces ---------- */

/** Flying birds (V shapes) drifting across the sky. */
function birds(c: SC, t: number): React.ReactNode {
  if (c.m.time === "night") return null;
  const { geo } = c;
  const r = rng(c.seed + 77);
  let d = "";
  for (let i = 0; i < 5; i++) {
    const s = geo.pp * (0.02 + r() * 0.015);
    const x =
      geo.x0 +
      ((((r() * (geo.x1 - geo.x0) + t * geo.pp * (0.15 + r() * 0.1)) % (geo.x1 - geo.x0)) +
        (geo.x1 - geo.x0)) %
        (geo.x1 - geo.x0));
    const y = geo.H * (0.12 + r() * 0.25);
    const flap = Math.sin(t * 6 + i * 1.7) * s * 0.5;
    d += `M${x - s},${y - flap}Q${x - s * 0.4},${y - s * 0.3} ${x},${y}Q${x + s * 0.4},${y - s * 0.3} ${x + s},${y - flap}`;
  }
  return (
    <path
      d={d}
      fill="none"
      stroke={shade(c.m.near, 0.1)}
      strokeWidth={geo.pp * 0.006}
      strokeLinecap="round"
    />
  );
}

/** Fireflies (night/dusk) or floating dust motes (day). */
function motes(c: SC, t: number, n: number, top: number, bottom: number): React.ReactNode {
  const { geo, m } = c;
  const r = rng(c.seed + 91);
  const out: React.ReactNode[] = [];
  const col = m.time === "night" ? "#D8FF8A" : m.time === "sunset" ? "#FFD58A" : "#FFFFFF";
  for (let i = 0; i < n; i++) {
    const bx = geo.x0 + r() * (geo.x1 - geo.x0);
    const by = top + r() * (bottom - top);
    const ph = r() * 10;
    const x = bx + Math.sin(t * 0.6 + ph) * geo.pp * 0.08;
    const y = by + Math.cos(t * 0.45 + ph) * geo.pp * 0.05;
    const a = m.time === "day" ? 0.35 : 0.4 + 0.5 * Math.max(0, Math.sin(t * 2 + ph * 3));
    const s = geo.pp * (m.time === "day" ? 0.004 : 0.006);
    out.push(<circle key={`g${i}`} cx={x} cy={y} r={s * 4} fill={col} opacity={a * 0.25} />);
    out.push(<circle key={`c${i}`} cx={x} cy={y} r={s} fill={col} opacity={a} />);
  }
  return <g>{out}</g>;
}

/** Grass tufts in the bottom corners (foreground, never the middle of the frame). */
function cornerGrass(c: SC, col: string): React.ReactNode {
  const { geo } = c;
  const s = geo.pp * 0.32;
  const tuft = (x: number, dir: number) => {
    let d = "";
    for (let i = 0; i < 8; i++) {
      const bx = x + dir * i * s * 0.16;
      const h = s * (0.45 + ((i * 37) % 10) / 16);
      const lean = dir * s * (0.08 + (i % 3) * 0.06);
      d += `M${bx - s * 0.05},${geo.H + 4}Q${bx + lean * 0.4},${geo.H - h * 0.5} ${bx + lean},${geo.H - h}Q${bx + lean * 0.3 + s * 0.04},${geo.H - h * 0.45} ${bx + s * 0.05},${geo.H + 4}Z`;
    }
    return d;
  };
  return <path d={tuft(-s * 0.1, 1) + tuft(geo.W + s * 0.1, -1)} fill={col} />;
}

/** A cottage standing on `base`: walls, gable roof, lit windows, door, chimney. */
function cottage(c: SC, x: number, base: number, s: number, wall: string, roof: string): string[] {
  const w = s;
  const h = s * 0.62;
  const top = base - h;
  const body = rrect(x, top, w, h + c.geo.pp * 0.3, 2);
  const rf = poly([
    [x - w * 0.08, top + 2],
    [x + w * 0.5, top - w * 0.42],
    [x + w * 1.08, top + 2],
  ]);
  const chim = rrect(x + w * 0.68, top - w * 0.38, w * 0.1, w * 0.22, 1);
  const wins =
    rrect(x + w * 0.14, top + h * 0.28, w * 0.18, h * 0.26, 2) +
    rrect(x + w * 0.68, top + h * 0.28, w * 0.18, h * 0.26, 2);
  const door = rrect(x + w * 0.42, top + h * 0.42, w * 0.16, h * 0.58, 2);
  return [body, rf + chim, wins, door, wall, roof];
}

function cottages(c: SC, seed: number, base: number, size: number): React.ReactNode {
  const { geo, m } = c;
  const r = rng(seed);
  let walls = "";
  let roofs = "";
  let lit = "";
  let dark = "";
  let doors = "";
  for (let x = geo.x0; x < geo.x1;) {
    const s = size * (0.8 + r() * 0.45);
    const [body, rf, wins, door] = cottage(c, x, base, s, "", "");
    walls += body!;
    roofs += rf!;
    if (r() < m.litFrac + 0.15) lit += wins!;
    else dark += wins!;
    doors += door!;
    x += s * (1.25 + r() * 0.9);
  }
  const wall = mix("#B07A58", c.m.mid, c.m.time === "day" ? 0.25 : 0.55);
  return (
    <g>
      <path d={walls} fill={wall} />
      <path d={roofs} fill={mix("#6A2E2A", c.m.near, 0.5)} />
      <path d={dark} fill={mix(wall, m.winOff, 0.6)} />
      {lit ? <path d={lit} fill={m.win} /> : null}
      <path d={doors} fill={shade(wall, 0.45)} />
    </g>
  );
}

/** Lamp posts along `base` with glowing heads. */
function lampPosts(c: SC, seed: number, base: number, every: number, col: string): React.ReactNode {
  const { geo, m, g } = c;
  const r = rng(seed);
  let posts = "";
  const glows: React.ReactNode[] = [];
  const h = geo.pp * 1.15;
  for (let x = geo.x0 + r() * every; x < geo.x1; x += every) {
    posts +=
      rrect(x - geo.pp * 0.012, base - h, geo.pp * 0.024, h, 2) +
      rrect(x - geo.pp * 0.045, base - h - geo.pp * 0.06, geo.pp * 0.09, geo.pp * 0.07, 4);
    glows.push(
      <g key={x}>
        {m.lampsOn ? (
          <circle cx={x} cy={base - h - geo.pp * 0.03} r={geo.pp * 0.35} fill={g.glow(m.win, 0.45)} />
        ) : null}
        <circle
          cx={x}
          cy={base - h - geo.pp * 0.025}
          r={geo.pp * 0.03}
          fill={m.lampsOn ? "#FFE9B8" : tint(col, 0.3)}
        />
      </g>,
    );
  }
  return (
    <g>
      <path d={posts} fill={col} />
      {glows}
    </g>
  );
}

/** Mountain peaks with a lit face, a shaded face and snow caps. */
function peaks(c: SC, seed: number, base: number, hgt: number, col: string, snow: string): React.ReactNode {
  const { geo } = c;
  const r = rng(seed);
  let lit = "";
  let dark = "";
  let caps = "";
  for (let x = geo.x0 - hgt; x < geo.x1 + hgt;) {
    const h = hgt * (0.6 + r() * 0.5);
    const w = h * (1.1 + r() * 0.5);
    const top: P = [x + w * (0.45 + r() * 0.1), base - h];
    dark += poly([
      [x, base + geo.pp],
      [top[0], top[1]],
      [top[0] - w * 0.05, base + geo.pp],
    ]);
    lit += poly([
      [top[0] - w * 0.05, base + geo.pp],
      [top[0], top[1]],
      [x + w, base + geo.pp],
    ]);
    const k = 0.24;
    const L: P = [top[0] - (top[0] - x) * k, top[1] + h * k];
    const R: P = [top[0] + (x + w - top[0]) * k, top[1] + h * k];
    caps += poly([
      L,
      [L[0] + (top[0] - L[0]) * 0.35, L[1] - h * 0.02],
      [L[0] + (top[0] - L[0]) * 0.6, L[1] + h * 0.05],
      [top[0], top[1] + h * k * 0.7],
      [top[0] + (R[0] - top[0]) * 0.4, R[1] - h * 0.03],
      [top[0] + (R[0] - top[0]) * 0.7, R[1] + h * 0.04],
      R,
      top,
    ]);
    x += w * (0.55 + r() * 0.3);
  }
  return (
    <g>
      <path d={lit} fill={tint(col, 0.12)} />
      <path d={dark} fill={shade(col, 0.18)} />
      <path d={caps} fill={snow} />
    </g>
  );
}

/** Smoke puffs rising from points (animated). */
function smoke(c: SC, t: number, pts: P[], size: number, col: string, a = 0.35): React.ReactNode {
  const out: React.ReactNode[] = [];
  pts.forEach(([x, y], i) => {
    for (let j = 0; j < 6; j++) {
      const u = (t * 0.12 + j / 6 + i * 0.37) % 1;
      out.push(
        <circle
          key={`${i}-${j}`}
          cx={x + Math.sin(u * 5 + i) * size * 0.4 + u * size * 1.2}
          cy={y - u * size * 6}
          r={size * (0.35 + u * 0.9)}
          fill={col}
          opacity={a * (1 - u)}
        />,
      );
    }
  });
  return <g>{out}</g>;
}

/** Sea band: gradient water from `top` down, with a sun/moon reflection column. */
function sea(c: SC, top: number): React.ReactNode {
  const { geo, m, g } = c;
  const [w0, w1] = m.water;
  return (
    <g>
      <rect
        x={geo.x0}
        y={top}
        width={geo.x1 - geo.x0}
        height={geo.y1 - top}
        fill={g.lin(
          [
            [0, tint(w0, 0.1)],
            [1, w1],
          ],
          0,
          top,
          0,
          geo.gy,
          true,
        )}
      />
      <rect
        x={geo.x0}
        y={top}
        width={geo.x1 - geo.x0}
        height={geo.pp * 0.01}
        fill={tint(w0, 0.4)}
        opacity={0.6}
      />
    </g>
  );
}

function shimmer(c: SC, t: number, top: number, bottom: number): React.ReactNode {
  const { geo, m } = c;
  const x0 = geo.W * m.orb.x;
  let d = "";
  const r = rng(c.seed + 5);
  for (let i = 0; i < 26; i++) {
    const u = i / 26;
    const y = top + (bottom - top) * u * u + geo.pp * 0.01;
    const w = geo.pp * (0.06 + u * 0.35) * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.3) ** 2);
    const x = x0 + (r() - 0.5) * geo.pp * (0.15 + u * 0.5);
    d += rrect(x - w / 2, y, w, geo.pp * (0.006 + u * 0.01), 2);
  }
  return <path d={d} fill={m.orb.c} opacity={m.time === "day" ? 0.55 : 0.7} />;
}

function waveLines(c: SC, t: number, top: number, bottom: number, col: string): React.ReactNode {
  const { geo } = c;
  const r = rng(c.seed + 11);
  let d = "";
  for (let i = 0; i < 22; i++) {
    const u = r();
    const y = top + (bottom - top) * u * u;
    const w = geo.pp * (0.08 + u * 0.3);
    const x = geo.x0 + ((r() * (geo.x1 - geo.x0) + t * geo.pp * 0.05 * (0.5 + u)) % (geo.x1 - geo.x0));
    d += `M${x - w},${y}Q${x},${y - geo.pp * 0.015} ${x + w},${y}`;
  }
  return (
    <path d={d} stroke={col} strokeWidth={geo.pp * 0.007} fill="none" strokeLinecap="round" opacity={0.55} />
  );
}

/** A moored sailing ship silhouette (hull, masts, furled sails, rigging), base at the waterline. */
function shipSil(c: SC, x: number, base: number, s: number, col: string, lit: boolean): React.ReactNode {
  const hull = smooth(
    [
      [x - s * 0.5, base - s * 0.2],
      [x - s * 0.42, base],
      [x + s * 0.42, base],
      [x + s * 0.55, base - s * 0.24],
      [x, base - s * 0.16],
    ],
    true,
  );
  const masts =
    rrect(x - s * 0.18, base - s * 1.1, s * 0.02, s * 0.95, 1) +
    rrect(x + s * 0.16, base - s * 0.95, s * 0.02, s * 0.8, 1);
  const sails =
    rrect(x - s * 0.32, base - s * 0.95, s * 0.3, s * 0.05, 3) +
    rrect(x - s * 0.3, base - s * 0.7, s * 0.26, s * 0.05, 3) +
    rrect(x + s * 0.03, base - s * 0.8, s * 0.28, s * 0.05, 3);
  return (
    <g>
      <path
        d={`M${x - s * 0.5},${base - s * 0.2}L${x - s * 0.17},${base - s * 1.1}L${x + s * 0.17},${base - s * 0.95}L${x + s * 0.55},${base - s * 0.24}`}
        stroke={col}
        strokeWidth={s * 0.006}
        fill="none"
      />
      <path d={masts + sails} fill={col} />
      <path d={hull} fill={col} />
      {lit ? (
        <path
          d={
            ell(x - s * 0.2, base - s * 0.1, s * 0.02) +
            ell(x, base - s * 0.1, s * 0.02) +
            ell(x + s * 0.2, base - s * 0.1, s * 0.02)
          }
          fill={c.m.win}
        />
      ) : null}
    </g>
  );
}

/** A colonnaded temple silhouette standing on `base`. */
function temple(x: number, base: number, s: number): string {
  let d =
    rrect(x - s * 0.55, base - s * 0.08, s * 1.1, s * 0.08, 0) +
    rrect(x - s * 0.5, base - s * 0.62, s, s * 0.08, 0);
  d += poly([
    [x - s * 0.55, base - s * 0.62],
    [x, base - s * 0.85],
    [x + s * 0.55, base - s * 0.62],
  ]);
  for (let i = 0; i < 6; i++) d += rrect(x - s * 0.45 + i * s * 0.17, base - s * 0.55, s * 0.07, s * 0.48, 0);
  return d;
}

/* ---------- builders ---------- */

export const countryside: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  return {
    sky: skyNodes(c, { horizon: horizonOf(c), clouds: 5 }),
    far: (
      <g>
        {ridge(c, c.seed + 1, hz - geo.pp * 0.3, geo.pp * 0.55, geo.pp * 1.3, m.far)}
        {treeLine(c, c.seed + 2, hz - geo.pp * 0.12, geo.pp * 0.16, hazed(c, m.mid, 0.25), { gap: 1.4 })}
        {ridge(c, c.seed + 3, hz - geo.pp * 0.05, geo.pp * 0.22, geo.pp * 1.6, hazed(c, m.mid, 0.15))}
      </g>
    ),
    mid: (
      <g>
        {treeLine(c, c.seed + 4, hz + geo.pp * 0.03, geo.pp * 0.62, m.near, { gap: 2.2, rim: rimOf(c) })}
        <path
          d={(() => {
            let d = "";
            for (let x = geo.x0; x < geo.x1; x += geo.pp * 0.32)
              d += rrect(x, hz - geo.pp * 0.2, geo.pp * 0.025, geo.pp * 0.24, 2);
            d +=
              rrect(geo.x0, hz - geo.pp * 0.17, geo.x1 - geo.x0, geo.pp * 0.018, 0) +
              rrect(geo.x0, hz - geo.pp * 0.09, geo.x1 - geo.x0, geo.pp * 0.018, 0);
            return d;
          })()}
          fill={shade(m.near, 0.1)}
        />
      </g>
    ),
    ground: groundBand(c, hz, m.grass, { tex: "grass", path: mix(m.dirt, m.grass[0], 0.25), edge: rimOf(c) }),
    fore: cornerGrass(c, shade(m.grass[1], 0.4)),
    anim: (t) => ({
      sky: birds(c, t),
      fore: m.time === "day" ? null : motes(c, t, 10, geo.hz - geo.pp * 0.4, geo.gy),
    }),
  };
};

export const village: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const chimneys: P[] = [];
  const r = rng(c.seed + 21);
  for (let i = 0; i < 6; i++) chimneys.push([geo.x0 + r() * (geo.x1 - geo.x0), hz - geo.pp * 1.0]);
  return {
    sky: skyNodes(c, { horizon: horizonOf(c), clouds: 4 }),
    far: (
      <g>
        {ridge(c, c.seed + 1, hz - geo.pp * 0.35, geo.pp * 0.5, geo.pp * 1.4, m.far)}
        {treeLine(c, c.seed + 3, hz - geo.pp * 0.16, geo.pp * 0.2, hazed(c, m.mid, 0.3), { gap: 1.1 })}
      </g>
    ),
    mid: (
      <g>
        {treeLine(c, c.seed + 5, hz + geo.pp * 0.02, geo.pp * 0.7, shade(m.near, 0.05), {
          gap: 3,
          rim: rimOf(c),
        })}
        {cottages(c, c.seed + 6, hz + geo.pp * 0.02, geo.pp * 1.05)}
      </g>
    ),
    ground: groundBand(c, hz, [mix(m.grass[0], m.dirt, 0.3), m.grass[1]], {
      tex: "rocks",
      path: m.dirt,
      edge: rimOf(c),
    }),
    fore: cornerGrass(c, shade(m.grass[1], 0.4)),
    anim: (t) => ({
      mid: smoke(c, t, chimneys.slice(0, 3), geo.pp * 0.05, m.time === "night" ? "#6A7AA8" : "#D8C8D0", 0.3),
      sky: birds(c, t),
    }),
  };
};

export const forest: Builder = (c) => {
  const { geo, m, g } = c;
  const hz = geo.hz;
  const r = rng(c.seed + 31);
  let trunks = "";
  for (let x = geo.x0; x < geo.x1; x += geo.pp * (0.7 + r() * 0.9)) {
    const w = geo.pp * (0.08 + r() * 0.08);
    trunks += `M${x - w},${hz + geo.pp * 0.05}L${x - w * 0.6},${geo.y0}L${x + w * 0.6},${geo.y0}L${x + w},${hz + geo.pp * 0.05}Z`;
  }
  const rayCol = m.time === "night" ? "#9DB8FF" : "#FFD9A0";
  const rays: string[] = [];
  for (let i = 0; i < 4; i++) {
    const x = geo.W * (0.15 + i * 0.25 + r() * 0.1);
    rays.push(
      poly([
        [x, geo.y0],
        [x + geo.pp * 0.25, geo.y0],
        [x - geo.pp * 0.6, hz + geo.pp * 0.1],
        [x - geo.pp * 1.1, hz + geo.pp * 0.1],
      ]),
    );
  }
  return {
    sky: skyNodes(c, { horizon: horizonOf(c, 0.2), clouds: 2 }),
    far: (
      <g>
        {treeLine(c, c.seed + 1, hz - geo.pp * 0.28, geo.pp * 0.3, hazed(c, m.far, 0.35), {
          pine: true,
          gap: 0.32,
        })}
        {treeLine(c, c.seed + 2, hz - geo.pp * 0.14, geo.pp * 0.42, hazed(c, m.mid, 0.4), {
          pine: true,
          gap: 0.34,
        })}
        {treeLine(c, c.seed + 3, hz, geo.pp * 0.55, hazed(c, m.mid, 0.15), { pine: true, gap: 0.36 })}
      </g>
    ),
    mid: (
      <g>
        <path d={rays.join("")} fill={rayCol} opacity={m.time === "day" ? 0.14 : 0.1} />
        <path d={trunks} fill={m.near} />
        <path
          d={(() => {
            const rr = rng(c.seed + 33);
            const pts: P[] = [];
            for (let x = geo.x0 - geo.pp; x <= geo.x1 + geo.pp; x += geo.pp * (0.3 + rr() * 0.4))
              pts.push([x, geo.H * (0.04 + rr() * 0.12)]);
            return `${smooth(pts)}L${geo.x1 + geo.pp},${geo.y0}L${geo.x0 - geo.pp},${geo.y0}Z`;
          })()}
          fill={shade(m.near, 0.1)}
        />
      </g>
    ),
    ground: (
      <g>
        {groundBand(c, hz, [mix(m.grass[0], "#3A2A22", 0.3), m.grass[1]], {
          tex: "grass",
          path: mix(m.dirt, m.grass[1], 0.3),
        })}
        <circle cx={geo.W * 0.5} cy={hz + geo.pp * 0.2} r={geo.pp * 1.2} fill={g.glow(rayCol, 0.12)} />
      </g>
    ),
    fore: cornerGrass(c, shade(m.grass[1], 0.45)),
    anim: (t) => ({ fore: motes(c, t, m.time === "day" ? 8 : 16, hz - geo.pp * 0.8, geo.gy) }),
  };
};

export const mountains: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const snow = m.time === "day" ? "#F4F7FA" : m.time === "sunset" ? "#FFD2BE" : "#9DB0E0";
  return {
    sky: skyNodes(c, { horizon: horizonOf(c, 0.4), clouds: 4 }),
    far: (
      <g>
        {peaks(c, c.seed + 1, hz - geo.pp * 0.2, geo.pp * 1.6, m.far, snow)}
        {ridge(c, c.seed + 2, hz - geo.pp * 0.05, geo.pp * 0.35, geo.pp * 0.9, hazed(c, m.mid, 0.2), {
          sharp: true,
        })}
      </g>
    ),
    mid: (
      <g>
        {treeLine(c, c.seed + 3, hz + geo.pp * 0.03, geo.pp * 0.42, m.near, {
          pine: true,
          gap: 1.5,
          rim: rimOf(c),
        })}
      </g>
    ),
    ground: groundBand(c, hz, m.grass, { tex: "rocks", edge: rimOf(c) }),
    fore: cornerGrass(c, shade(m.grass[1], 0.4)),
    anim: (t) => ({ sky: birds(c, t) }),
  };
};

export const desert: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const [s0, s1] = m.sand;
  const pyr = (x: number, base: number, h: number) => (
    <g key={x}>
      <path
        d={poly([
          [x - h, base],
          [x, base - h],
          [x + h * 0.15, base],
        ])}
        fill={hazed(c, shade(s0, 0.25), 0.35)}
      />
      <path
        d={poly([
          [x + h * 0.15, base],
          [x, base - h],
          [x + h, base],
        ])}
        fill={hazed(c, tint(s0, 0.05), 0.35)}
      />
    </g>
  );
  const r = rng(c.seed + 41);
  const cacti: string[] = [];
  for (let x = geo.x0 + r() * geo.pp; x < geo.x1; x += geo.pp * (1.6 + r() * 2)) {
    const h = geo.pp * (0.5 + r() * 0.4);
    const w = geo.pp * 0.07;
    const base = hz + geo.pp * 0.02;
    cacti.push(
      rrect(x - w / 2, base - h, w, h, w / 2) +
        rrect(x - w * 2, base - h * 0.75, w * 0.8, h * 0.35, w * 0.4) +
        rrect(x - w * 2, base - h * 0.5, w * 2, w * 0.8, w * 0.4) +
        rrect(x + w * 1.2, base - h * 0.85, w * 0.8, h * 0.4, w * 0.4) +
        rrect(x, base - h * 0.55, w * 2, w * 0.8, w * 0.4),
    );
  }
  return {
    sky: skyNodes(c, { horizon: horizonOf(c), clouds: 2 }),
    far: (
      <g>
        {ridge(c, c.seed + 1, hz - geo.pp * 0.25, geo.pp * 0.3, geo.pp * 2.2, hazed(c, s1, 0.45))}
        {pyr(geo.W * 0.22, hz - geo.pp * 0.12, geo.pp * 0.9)}
        {pyr(geo.W * 0.42, hz - geo.pp * 0.12, geo.pp * 0.6)}
        {ridge(c, c.seed + 2, hz - geo.pp * 0.06, geo.pp * 0.22, geo.pp * 2.6, hazed(c, s1, 0.2))}
      </g>
    ),
    mid: (
      <g>
        {ridge(c, c.seed + 3, hz + geo.pp * 0.04, geo.pp * 0.18, geo.pp * 3, mix(s1, m.near, 0.3))}
        <path d={cacti.join("")} fill={mix("#2E5A3A", m.near, m.time === "day" ? 0.2 : 0.55)} />
      </g>
    ),
    ground: groundBand(c, hz, [s0, s1], { tex: "sand" }),
    anim: (t) => ({ sky: birds(c, t) }),
  };
};

export const ocean: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const sh = horizonOf(c, 0.55);
  return {
    sky: skyNodes(c, { horizon: sh, clouds: 5 }),
    far: (
      <g>
        {sea(c, sh)}
        <path
          d={smooth(
            [
              [geo.W * 0.05, sh + 1],
              [geo.W * 0.1, sh - geo.pp * 0.12],
              [geo.W * 0.18, sh - geo.pp * 0.08],
              [geo.W * 0.24, sh + 1],
            ],
            true,
          )}
          fill={hazed(c, m.mid, 0.4)}
        />
        {shipSil(c, geo.W * 0.64, sh + geo.pp * 0.02, geo.pp * 0.3, hazed(c, m.near, 0.35), m.lampsOn)}
      </g>
    ),
    ground: (
      <g>
        {groundBand(c, hz, m.sand, { tex: "sand" })}
        <rect
          x={geo.x0}
          y={hz}
          width={geo.x1 - geo.x0}
          height={geo.pp * 0.05}
          fill={mix(m.sand[0], m.water[1], 0.4)}
        />
      </g>
    ),
    anim: (t) => ({
      far: (
        <g>
          {shimmer(c, t, sh, hz)}
          {waveLines(c, t, sh + geo.pp * 0.05, hz, tint(m.water[0], 0.35))}
        </g>
      ),
      ground: (
        <path
          d={`M${geo.x0},${hz + geo.pp * 0.02}${Array.from({ length: 40 }, (_, i) => {
            const x = geo.x0 + ((i + 1) / 40) * (geo.x1 - geo.x0);
            return `Q${x - (geo.x1 - geo.x0) / 80},${hz + geo.pp * (0.05 + 0.025 * Math.sin(t * 1.5 + i))} ${x},${hz + geo.pp * 0.02}`;
          }).join("")}L${geo.x1},${hz - geo.pp * 0.01}L${geo.x0},${hz - geo.pp * 0.01}Z`}
          fill="#FFFFFF"
          opacity={0.55}
        />
      ),
      sky: birds(c, t),
    }),
  };
};

export const harbor: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const sh = horizonOf(c, 0.5);
  return {
    sky: skyNodes(c, { horizon: sh, clouds: 4 }),
    far: (
      <g>
        {sea(c, sh)}
        {skyline(c, c.seed + 1, sh + 1, {
          hMin: geo.pp * 0.25,
          hMax: geo.pp * 0.8,
          wMin: geo.pp * 0.18,
          wMax: geo.pp * 0.4,
          fill: hazed(c, m.mid, 0.25),
          win: geo.pp * 0.018,
          roofs: true,
        })}
        {bokeh(c, c.seed + 2, sh + geo.pp * 0.06, geo.pp * 0.1, 26, geo.pp * 0.03)}
      </g>
    ),
    mid: (
      <g>
        {shipSil(c, geo.W * 0.1, hz + geo.pp * 0.02, geo.pp * 1.4, m.near, m.lampsOn)}
        {shipSil(c, geo.W * 0.86, hz + geo.pp * 0.02, geo.pp * 1.2, shade(m.near, 0.05), m.lampsOn)}
        <path
          d={`${rrect(geo.W * 0.42, hz - geo.pp * 1.9, geo.pp * 0.06, geo.pp * 1.95, 2)}${poly([
            [geo.W * 0.42, hz - geo.pp * 1.9],
            [geo.W * 0.42 + geo.pp * 1.2, hz - geo.pp * 1.9],
            [geo.W * 0.42 + geo.pp * 1.2, hz - geo.pp * 1.84],
            [geo.W * 0.42, hz - geo.pp * 1.6],
          ])}`}
          fill={shade(m.near, 0.05)}
        />
        {lampPosts(c, c.seed + 3, hz + geo.pp * 0.02, geo.pp * 2.6, mix("#2A2833", m.near, 0.4))}
      </g>
    ),
    ground: (
      <g>
        {groundBand(c, hz, [mix("#7A5A44", m.mid, 0.45), mix("#4A3426", m.near, 0.4)], { tex: "planks" })}
        <path
          d={(() => {
            let d = "";
            for (let x = geo.x0; x < geo.x1; x += geo.pp * 1.3)
              d += rrect(x, hz - geo.pp * 0.1, geo.pp * 0.09, geo.pp * 0.14, geo.pp * 0.03);
            return d;
          })()}
          fill={mix("#2A2230", m.near, 0.3)}
        />
      </g>
    ),
    anim: (t) => ({ far: shimmer(c, t, sh, hz), sky: birds(c, t) }),
  };
};

export const battlefield: Builder = (c) => {
  const { geo, m, accent } = c;
  const hz = geo.hz;
  const r = rng(c.seed + 51);
  const castleX = geo.W * 0.72;
  const cb = hz - geo.pp * 0.3;
  const cs = geo.pp * 0.5;
  let castle = rrect(castleX - cs, cb - cs * 0.7, cs * 2, cs * 0.8, 0);
  for (const dx of [-1, 1])
    castle +=
      rrect(castleX + dx * cs - cs * 0.22, cb - cs * 1.25, cs * 0.44, cs * 1.3, 0) +
      poly([
        [castleX + dx * cs - cs * 0.28, cb - cs * 1.25],
        [castleX + dx * cs, cb - cs * 1.7],
        [castleX + dx * cs + cs * 0.28, cb - cs * 1.25],
      ]);
  const smokes: P[] = [
    [geo.W * 0.2, hz - geo.pp * 0.25],
    [geo.W * 0.55, hz - geo.pp * 0.3],
    [geo.W * 0.92, hz - geo.pp * 0.2],
  ];
  const tents: string[] = [];
  const tentLit: string[] = [];
  const doors: string[] = [];
  const flags: P[] = [];
  for (let x = geo.x0 + r() * geo.pp; x < geo.x1; x += geo.pp * (1.4 + r() * 1.4)) {
    const s = geo.pp * (0.45 + r() * 0.25);
    tents.push(
      poly([
        [x - s, hz + geo.pp * 0.02],
        [x, hz - s * 0.9],
        [x + s, hz + geo.pp * 0.02],
      ]),
    );
    tentLit.push(
      poly([
        [x, hz - s * 0.9],
        [x + s, hz + geo.pp * 0.02],
        [x + s * 0.35, hz + geo.pp * 0.02],
      ]),
    );
    doors.push(
      poly([
        [x - s * 0.18, hz + geo.pp * 0.02],
        [x + s * 0.02, hz - s * 0.42],
        [x + s * 0.2, hz + geo.pp * 0.02],
      ]),
    );
    if (r() < 0.6) flags.push([x + s * 0.6, hz - s * 1.6]);
  }
  return {
    sky: skyNodes(c, { horizon: horizonOf(c), clouds: 6 }),
    far: (
      <g>
        {ridge(c, c.seed + 1, hz - geo.pp * 0.3, geo.pp * 0.4, geo.pp * 1.5, m.far)}
        <path d={castle} fill={hazed(c, m.mid, 0.3)} />
        {ridge(c, c.seed + 2, hz - geo.pp * 0.08, geo.pp * 0.2, geo.pp * 1.8, hazed(c, m.mid, 0.12))}
      </g>
    ),
    mid: (
      <g>
        <path d={tents.join("")} fill={mix("#B89A78", m.near, m.time === "day" ? 0.35 : 0.65)} />
        <path d={tentLit.join("")} fill={mix("#D8BC98", m.near, m.time === "day" ? 0.25 : 0.5)} />
        <path
          d={doors.join("")}
          fill={m.lampsOn ? m.win : mix("#3A2A22", m.near, 0.4)}
          opacity={m.lampsOn ? 0.85 : 1}
        />
        <path d={flags.map(([x, y]) => rrect(x - 2, y, 4, hz - y, 1)).join("")} fill={shade(m.near, 0.1)} />
      </g>
    ),
    ground: groundBand(c, hz, [mix(m.dirt, m.grass[0], 0.3), shade(m.dirt, 0.35)], {
      tex: "rocks",
      edge: rimOf(c),
    }),
    anim: (t) => ({
      far: smoke(c, t, smokes, geo.pp * 0.08, m.time === "night" ? "#3A4470" : "#7A6070", 0.4),
      mid: (
        <g>
          {flags.map(([x, y], i) => {
            const w = geo.pp * 0.3;
            const h = geo.pp * 0.18;
            const k = Math.sin(t * 5 + i) * h * 0.15;
            return (
              <path
                key={i}
                d={`M${x},${y}Q${x + w * 0.5},${y + k} ${x + w},${y + k * 0.5}L${x + w},${y + h + k * 0.5}Q${x + w * 0.5},${y + h + k} ${x},${y + h}Z`}
                fill={mix(i % 2 ? accent : c.accent2, m.near, 0.35)}
              />
            );
          })}
        </g>
      ),
    }),
  };
};

export const ancientCity: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const stone =
    m.time === "day" ? mix("#D8C2A0", m.mid, 0.15) : mix(mix("#C9A882", m.mid, 0.45), m.near, 0.35);
  const r = rng(c.seed + 61);
  let houses = "";
  let sides = "";
  let wins = "";
  let lit = "";
  for (let x = geo.x0; x < geo.x1;) {
    const w = geo.pp * (0.8 + r() * 0.8);
    const h = geo.pp * (0.7 + r() * 0.6);
    houses +=
      rrect(x, hz - h, w + 1, h + geo.pp * 0.3, 0) +
      rrect(x - geo.pp * 0.03, hz - h - geo.pp * 0.05, w + geo.pp * 0.06, geo.pp * 0.06, 0);
    sides += rrect(x + w * 0.85, hz - h, w * 0.15, h + geo.pp * 0.3, 0);
    const n = Math.max(1, Math.floor(w / (geo.pp * 0.35)));
    for (let i = 0; i < n; i++) {
      const wx = x + (i + 0.5) * (w / n) - geo.pp * 0.07;
      const wy = hz - h + geo.pp * 0.2;
      const d = `M${wx},${wy + geo.pp * 0.28}V${wy + geo.pp * 0.07}A${geo.pp * 0.07},${geo.pp * 0.07} 0 0 1 ${wx + geo.pp * 0.14},${wy + geo.pp * 0.07}V${wy + geo.pp * 0.28}Z`;
      if (r() < m.litFrac + 0.1) lit += d;
      else wins += d;
    }
    x += w + (r() < 0.3 ? geo.pp * 0.5 : 0);
  }
  const tx = geo.W * 0.3;
  return {
    sky: skyNodes(c, { horizon: horizonOf(c), clouds: 4 }),
    far: (
      <g>
        {ridge(c, c.seed + 1, hz - geo.pp * 0.3, geo.pp * 0.45, geo.pp * 1.6, m.far)}
        <path
          d={
            temple(tx, hz - geo.pp * 0.4, geo.pp * 0.75) +
            temple(geo.W * 0.85, hz - geo.pp * 0.35, geo.pp * 0.55)
          }
          fill={hazed(c, mix("#D8C2A0", m.far, 0.6), 0.25)}
        />
        {treeLine(c, c.seed + 2, hz - geo.pp * 0.3, geo.pp * 0.3, hazed(c, m.mid, 0.2), {
          pine: true,
          gap: 2.2,
        })}
      </g>
    ),
    mid: (
      <g>
        <path d={houses} fill={stone} />
        <path d={sides} fill={shade(stone, 0.2)} />
        <path d={wins} fill={shade(stone, 0.5)} />
        {lit ? <path d={lit} fill={m.win} /> : null}
        {treeLine(c, c.seed + 3, hz + geo.pp * 0.03, geo.pp * 0.55, m.near, {
          pine: true,
          gap: 3.5,
          rim: rimOf(c),
        })}
      </g>
    ),
    ground: groundBand(c, hz, m.stone, { tex: "cobble", edge: rimOf(c) }),
    anim: (t) => ({ sky: birds(c, t) }),
  };
};

export const market: Builder = (c) => {
  const { geo, m, g, accent } = c;
  const hz = geo.hz;
  const r = rng(c.seed + 71);
  const stalls: React.ReactNode[] = [];
  const cream = mix("#EFE3C8", m.mid, m.time === "day" ? 0.1 : 0.45);
  const acc = mix(accent, m.mid, m.time === "day" ? 0.1 : 0.4);
  const fruit = ["#E2483B", "#F2A33A", "#6FB04A", "#E8C23A"].map((f) =>
    mix(f, m.mid, m.time === "day" ? 0.05 : 0.35),
  );
  for (let x = geo.x0 + r() * geo.pp; x < geo.x1; x += geo.pp * (1.7 + r() * 0.6)) {
    const w = geo.pp * 1.25;
    const top = hz - geo.pp * 0.95;
    const stripes: React.ReactNode[] = [];
    for (let i = 0; i < 6; i++)
      stripes.push(
        <path
          key={i}
          d={poly([
            [x + (i * w) / 6, top],
            [x + ((i + 1) * w) / 6, top],
            [x + ((i + 1) * w) / 6 + geo.pp * 0.02, top + geo.pp * 0.2],
            [x + (i * w) / 6 + geo.pp * 0.02, top + geo.pp * 0.2],
          ])}
          fill={i % 2 ? cream : acc}
        />,
      );
    let goods = "";
    const gc = Math.floor(r() * fruit.length);
    for (let i = 0; i < 7; i++)
      goods += ell(x + geo.pp * 0.15 + i * geo.pp * 0.14, hz - geo.pp * 0.5, geo.pp * 0.05);
    stalls.push(
      <g key={x}>
        <path
          d={
            rrect(x + geo.pp * 0.03, top, geo.pp * 0.04, hz - top, 1) +
            rrect(x + w - geo.pp * 0.04, top, geo.pp * 0.04, hz - top, 1)
          }
          fill={mix("#5A3A26", m.near, 0.4)}
        />
        <path
          d={rrect(x - geo.pp * 0.02, hz - geo.pp * 0.46, w + geo.pp * 0.06, geo.pp * 0.48, 4)}
          fill={mix("#7A5034", m.near, m.time === "day" ? 0.2 : 0.5)}
        />
        <path d={goods} fill={fruit[gc]} />
        {stripes}
      </g>,
    );
  }
  const bulbs: P[] = [];
  const span = geo.pp * 2;
  for (let x = geo.x0; x < geo.x1; x += span / 8) {
    const u = ((x - geo.x0) % span) / span;
    bulbs.push([x, hz - geo.pp * 1.35 + Math.sin(u * Math.PI) * geo.pp * 0.22]);
  }
  return {
    sky: skyNodes(c, { horizon: horizonOf(c, 0.5), clouds: 3 }),
    far: (
      <g>
        {skyline(c, c.seed + 1, hz - geo.pp * 0.2, {
          hMin: geo.pp * 0.7,
          hMax: geo.pp * 1.4,
          wMin: geo.pp * 0.5,
          wMax: geo.pp * 0.9,
          fill: m.time === "day" ? hazed(c, "#B8906E", 0.3) : mix(mix("#B07A58", m.mid, 0.6), m.near, 0.3),
          win: geo.pp * 0.05,
          roofs: true,
          lit: m.litFrac * 0.6,
        })}
      </g>
    ),
    mid: (
      <g>
        {stalls}
        <path d={smooth(bulbs)} stroke={shade(m.near, 0.2)} strokeWidth={geo.pp * 0.006} fill="none" />
        {m.lampsOn
          ? bulbs.map(([x, y], i) => (
              <circle
                key={`g${i}`}
                cx={x}
                cy={y + geo.pp * 0.02}
                r={geo.pp * 0.09}
                fill={g.glow(m.win, 0.45)}
              />
            ))
          : null}
        <path
          d={bulbs.map(([x, y]) => ell(x, y + geo.pp * 0.02, geo.pp * 0.018)).join("")}
          fill={m.lampsOn ? "#FFE3A3" : "#E8E2D0"}
        />
      </g>
    ),
    ground: groundBand(c, hz, m.stone, { tex: "cobble" }),
  };
};

export const modernCity: Builder = (c) => {
  const { geo, m } = c;
  const hz = geo.hz;
  const bldg = mix("#3A4060", m.mid, 0.5);
  return {
    sky: skyNodes(c, { horizon: horizonOf(c, 0.8), clouds: 3 }),
    far: (
      <g>
        {skyline(c, c.seed + 1, hz - geo.pp * 0.3, {
          hMin: geo.pp * 1.2,
          hMax: geo.pp * 3.2,
          wMin: geo.pp * 0.35,
          wMax: geo.pp * 0.8,
          fill: hazed(c, m.far, 0.15),
          win: geo.pp * 0.025,
        })}
        {bokeh(c, c.seed + 2, hz - geo.pp * 0.45, geo.pp * 0.3, 40, geo.pp * 0.035)}
      </g>
    ),
    mid: (
      <g>
        {skyline(c, c.seed + 3, hz + geo.pp * 0.02, {
          hMin: geo.pp * 0.9,
          hMax: geo.pp * 1.9,
          wMin: geo.pp * 0.9,
          wMax: geo.pp * 1.5,
          fill: m.time === "day" ? mix("#8A94A8", m.mid, 0.3) : bldg,
          win: geo.pp * 0.07,
          shade: 0.25,
          gaps: 0.35,
        })}
        {lampPosts(c, c.seed + 4, hz + geo.pp * 0.02, geo.pp * 2.2, mix("#2A2833", m.near, 0.4))}
      </g>
    ),
    ground: (
      <g>
        {groundBand(
          c,
          hz,
          [mix("#8A8A96", m.mid, m.time === "day" ? 0.2 : 0.6), mix("#5A5A66", m.near, 0.5)],
          { tex: "tiles" },
        )}
        <rect
          x={geo.x0}
          y={geo.gy + geo.pp * 0.22}
          width={geo.x1 - geo.x0}
          height={geo.pp * 0.03}
          fill={mix("#B8B8C0", m.mid, 0.5)}
        />
        <rect
          x={geo.x0}
          y={geo.gy + geo.pp * 0.25}
          width={geo.x1 - geo.x0}
          height={geo.y1}
          fill={mix("#2E2E38", m.near, 0.4)}
        />
        <path
          d={Array.from({ length: 30 }, (_, i) =>
            rrect(geo.x0 + i * geo.pp * 0.9, geo.gy + geo.pp * 0.5, geo.pp * 0.45, geo.pp * 0.03, 2),
          ).join("")}
          fill="#E8D890"
          opacity={0.6}
        />
      </g>
    ),
  };
};

export const space: Builder = (c) => {
  const { geo, m, g } = c;
  const hz = geo.hz;
  const neb: Record<string, [string, string, string]> = {
    day: ["#061428", "#14406A", "#3FA0B8"],
    sunset: ["#140A2A", "#5A2268", "#E0607A"],
    night: ["#02030C", "#0B1238", "#5A4AB8"],
  };
  const [a, b, nc] = neb[m.time]!;
  const r = rng(c.seed + 81);
  let stars = "";
  for (let i = 0; i < 260; i++)
    stars += ell(geo.x0 + r() * (geo.x1 - geo.x0), geo.y0 + r() * (hz - geo.y0), 0.8 + r() * 1.8);
  const pr = Math.min(geo.pp * 0.75, geo.W * 0.26);
  const px = geo.W * 0.75;
  const py = geo.H * 0.22;
  const rock = mix("#8A8A9A", b, 0.25);
  let domes = "";
  let wins = "";
  for (let x = geo.x0 + r() * geo.pp; x < geo.x1; x += geo.pp * (1.8 + r() * 1.5)) {
    const s = geo.pp * (0.35 + r() * 0.3);
    domes +=
      `M${x - s},${hz + 2}A${s},${s} 0 0 1 ${x + s},${hz + 2}Z` +
      rrect(x - s * 1.3, hz - s * 0.15, s * 2.6, s * 0.2, 2);
    wins +=
      ell(x - s * 0.4, hz - s * 0.45, s * 0.1) +
      ell(x, hz - s * 0.6, s * 0.1) +
      ell(x + s * 0.4, hz - s * 0.45, s * 0.1);
  }
  return {
    sky: (
      <g>
        <rect
          x={geo.x0}
          y={geo.y0}
          width={geo.x1 - geo.x0}
          height={geo.y1 - geo.y0}
          fill={g.lin(
            [
              [0, a],
              [1, b],
            ],
            0,
            0,
            0,
            hz,
            true,
          )}
        />
        <circle cx={geo.W * 0.25} cy={geo.H * 0.3} r={geo.pp * 2} fill={g.glow(nc, 0.3)} />
        <circle cx={geo.W * 0.6} cy={geo.H * 0.15} r={geo.pp * 1.5} fill={g.glow(tint(nc, 0.2), 0.22)} />
        <path d={stars} fill="#FFFFFF" opacity={0.85} />
        <circle cx={px} cy={py} r={pr * 1.6} fill={g.glow(nc, 0.3)} />
        <g transform={`rotate(-12 ${px} ${py})`}>
          <path
            d={`M${px - pr * 1.8},${py}A${pr * 1.8},${pr * 0.32} 0 0 1 ${px + pr * 1.8},${py}`}
            stroke="#B8A47E"
            strokeWidth={pr * 0.09}
            fill="none"
            opacity={0.7}
          />
        </g>
        <circle
          cx={px}
          cy={py}
          r={pr}
          fill={g.rad(
            [
              [0, "#F0A86A"],
              [0.7, "#C5604A"],
              [1, "#5A2440"],
            ],
            0.65,
            0.35,
            0.75,
          )}
        />
        <g transform={`rotate(-12 ${px} ${py})`}>
          <path
            d={`M${px - pr * 1.8},${py}A${pr * 1.8},${pr * 0.32} 0 0 0 ${px + pr * 1.8},${py}`}
            stroke="#E8D4A8"
            strokeWidth={pr * 0.09}
            fill="none"
            opacity={0.85}
          />
        </g>
      </g>
    ),
    far: ridge(c, c.seed + 1, hz - geo.pp * 0.2, geo.pp * 0.35, geo.pp * 1.4, mix(rock, b, 0.55), {
      sharp: true,
    }),
    mid: (
      <g>
        <path d={domes} fill={mix("#C8CCD8", b, 0.4)} />
        <path d={wins} fill={m.win} />
        <path
          d={rrect(geo.W * 0.15, hz - geo.pp * 1.4, geo.pp * 0.02, geo.pp * 1.4, 1)}
          fill={mix("#C8CCD8", b, 0.4)}
        />
      </g>
    ),
    ground: (
      <g>
        {groundBand(c, hz, [rock, shade(rock, 0.55)], { tex: "none" })}
        <path
          d={(() => {
            let d = "";
            const rr = rng(c.seed + 83);
            for (let i = 0; i < 24; i++) {
              const x = geo.x0 + rr() * (geo.x1 - geo.x0);
              const y = hz + rr() ** 0.8 * (geo.y1 - hz) * 0.4;
              const s = geo.pp * (0.05 + ((y - hz) / geo.pp) * 0.12) * (0.6 + rr());
              d += ell(x, y, s * 1.6, s * 0.45);
            }
            return d;
          })()}
          fill={shade(rock, 0.3)}
        />
      </g>
    ),
    anim: (t) => ({
      mid: (
        <circle
          cx={geo.W * 0.15 + geo.pp * 0.01}
          cy={hz - geo.pp * 1.42}
          r={geo.pp * 0.025}
          fill="#FF5A4A"
          opacity={Math.sin(t * 4) > 0 ? 1 : 0.2}
        />
      ),
    }),
  };
};
