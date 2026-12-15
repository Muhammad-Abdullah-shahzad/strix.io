/**
 * Ambient motion for the sets: everything is a pure function of the absolute frame (continuous across
 * scenes on the same set) and seeded randomness. Subtle on purpose: it must never pull the eye from the actors.
 */
import React from "react";
import { cloudD, mixHex, mod, n1, polyD, range, type Pt } from "./kit";
import { glowGrad, vGrad, type Ctx } from "./shapes";

export type Drawn = React.ReactNode | ((f: number, fps: number) => React.ReactNode);

/** Defs every layer SVG can use: warm and cool glows. */
export function commonDefs(c: Ctx) {
  return (
    <defs>
      {glowGrad(`${c.uid}-gw`, "#FFC861", 0.75)}
      {glowGrad(`${c.uid}-gc`, "#CFE0FF", 0.45)}
      {glowGrad(`${c.uid}-gs`, "#FFF6C8", 0.7)}
    </defs>
  );
}

/* ---------------------------------------------------------------- sky */

export type SkyOpts = {
  clouds?: number;
  birds?: boolean;
  /** Sun/moon x as a fraction of the width (default upper left). */
  sunX?: number;
  /** Override the horizon used for the gradient. */
  horizon?: number;
  noSun?: boolean;
};

export function buildSky(c: Ctx, o: SkyOpts = {}): (f: number, fps: number) => React.ReactNode {
  const { g, r, uid } = c;
  const P = c.Po;
  const hz = o.horizon ?? g.horizon;
  const id = `${uid}-sky`;
  const m = Math.min(g.W, g.H);
  const sunX = (o.sunX ?? (P.sunset ? 0.26 : 0.2)) * g.W;
  const sunY = P.sunset ? hz - g.pp * 0.12 : Math.max(m * 0.12, hz * 0.27);
  const sunR = m * (P.sunset ? 0.1 : P.night ? 0.052 : 0.065);

  const sun = o.noSun ? null : P.night ? (
    <g>
      <circle cx={n1(sunX)} cy={n1(sunY)} r={n1(sunR * 3.6)} fill={`url(#${uid}-gc)`} />
      <circle cx={n1(sunX)} cy={n1(sunY)} r={n1(sunR)} fill="#F3EFD9" />
      <path
        d={`M${n1(sunX + sunR * 0.2)},${n1(sunY - sunR * 0.98)}A${n1(sunR)},${n1(sunR)} 0 0 1 ${n1(sunX + sunR * 0.2)},${n1(sunY + sunR * 0.98)}A${n1(sunR * 0.8)},${n1(sunR)} 0 0 0 ${n1(sunX + sunR * 0.2)},${n1(sunY - sunR * 0.98)}Z`}
        fill="#D9D4BE"
      />
      <circle cx={n1(sunX - sunR * 0.35)} cy={n1(sunY - sunR * 0.2)} r={n1(sunR * 0.18)} fill="#DDD7C0" />
      <circle cx={n1(sunX + sunR * 0.05)} cy={n1(sunY + sunR * 0.4)} r={n1(sunR * 0.13)} fill="#DDD7C0" />
      <circle cx={n1(sunX - sunR * 0.1)} cy={n1(sunY - sunR * 0.55)} r={n1(sunR * 0.09)} fill="#DDD7C0" />
    </g>
  ) : (
    <g>
      <circle
        cx={n1(sunX)}
        cy={n1(sunY)}
        r={n1(sunR * (P.sunset ? 5 : 3.4))}
        fill={`url(#${uid}-${P.sunset ? "gw" : "gs"})`}
      />
      <circle cx={n1(sunX)} cy={n1(sunY)} r={n1(sunR)} fill={P.sunset ? "#FFC56E" : "#FFE98C"} />
      <circle
        cx={n1(sunX - sunR * 0.08)}
        cy={n1(sunY - sunR * 0.08)}
        r={n1(sunR * 0.78)}
        fill={P.sunset ? "#FFDD9A" : "#FFF7D2"}
      />
    </g>
  );

  const staticNode = (
    <g>
      <defs>
        {vGrad(id, -0.05 * g.H, hz, [
          [0, P.sky[0]],
          [0.58, P.sky[1]],
          [1, P.sky[2]],
        ])}
      </defs>
      <rect x={n1(g.x0)} y={n1(g.y0)} width={n1(g.x1 - g.x0)} height={n1(g.y1 - g.y0)} fill={`url(#${id})`} />
      {sun}
    </g>
  );

  // Stars
  type Star = { x: number; y: number; s: number; w: number; ph: number; big: boolean };
  const starCount = P.night
    ? Math.round((((g.x1 - g.x0) * Math.max(0, hz - g.y0)) / (g.W * g.H)) * 70)
    : P.sunset
      ? 14
      : 0;
  const stars: Star[] = [];
  for (let i = 0; i < starCount; i++) {
    const y = P.sunset ? range(r, `sy${i}`, g.y0, hz * 0.3) : range(r, `sy${i}`, g.y0, hz - g.pp * 0.2);
    stars.push({
      x: range(r, `sx${i}`, g.x0, g.x1),
      y,
      s: (1 + r(`ss${i}`) * 1.8) * (m / 1080) * 1.4,
      w: 0.6 + r(`sw${i}`) * 1.6,
      ph: r(`sp${i}`) * 6.28,
      big: r(`sb${i}`) < 0.1,
    });
  }
  const starColor = P.sunset ? "#FFE9D0" : "#FFF8E6";

  // Clouds: paths at x=0, drifting via transform.
  const cloudN = o.clouds ?? Math.max(2, Math.round((g.x1 - g.x0) / (m * 0.55)));
  const cloudLit = P.night ? "#2F3F78" : P.sunset ? "#FFD1B0" : "#FFFFFF";
  const cloudShd = P.night ? "#24315F" : P.sunset ? "#C77A92" : "#CFE2F2";
  const span = g.x1 - g.x0 + m * 0.8;
  const clouds = Array.from({ length: cloudN }, (_, i) => {
    const w = m * range(r, `cw${i}`, 0.26, 0.46);
    const h = w * range(r, `ch${i}`, 0.3, 0.4);
    const yb = range(r, `cy${i}`, Math.max(g.y0 * 0.2, hz * 0.12), hz * 0.62) + h;
    const lit = cloudD(-w * 0.025, yb - h * 0.14, w * 0.95, h * 0.93, r, `c${i}`);
    const sh = cloudD(0, yb, w, h, r, `c${i}`);
    return {
      x0: range(r, `cx${i}`, 0, span),
      speed: (m / 1080) * range(r, `cv${i}`, 5, 12),
      node: (
        <g>
          <path d={sh} fill={cloudShd} />
          <path d={lit} fill={cloudLit} />
        </g>
      ),
    };
  });

  const birdsOn = (o.birds ?? true) && !P.night;
  const birdColor = P.sunset ? "#4A2E45" : "#36405A";

  return (f, fps) => {
    const t = f / fps;
    return (
      <>
        {staticNode}
        {stars.map((s, i) => {
          const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.w * 1.6 + s.ph));
          const a = P.sunset ? tw * 0.5 : tw;
          if (s.big) {
            const k = s.s * (2.6 + tw * 1.4);
            return (
              <path
                key={`st${i}`}
                d={`M${n1(s.x)},${n1(s.y - k)}Q${n1(s.x)},${n1(s.y)} ${n1(s.x + k)},${n1(s.y)}Q${n1(s.x)},${n1(s.y)} ${n1(s.x)},${n1(s.y + k)}Q${n1(s.x)},${n1(s.y)} ${n1(s.x - k)},${n1(s.y)}Q${n1(s.x)},${n1(s.y)} ${n1(s.x)},${n1(s.y - k)}Z`}
                fill={starColor}
                opacity={n1(a * 10) / 10}
              />
            );
          }
          return (
            <circle
              key={`st${i}`}
              cx={n1(s.x)}
              cy={n1(s.y)}
              r={n1(s.s)}
              fill={starColor}
              opacity={n1(a * 10) / 10}
            />
          );
        })}
        {clouds.map((cl, i) => (
          <g
            key={`cl${i}`}
            transform={`translate(${n1(g.x0 - m * 0.4 + mod(cl.x0 + t * cl.speed, span))} 0)`}
          >
            {cl.node}
          </g>
        ))}
        {birdsOn ? birds(c, t, birdColor, hz) : null}
      </>
    );
  };
}

/** A small flock crossing the sky every ~18 s. */
function birds(c: Ctx, t: number, color: string, hz: number) {
  const { g, r } = c;
  const period = 18;
  const cycle = Math.floor(t / period);
  const local = t - cycle * period;
  const cross = 13;
  if (local > cross) return null;
  const dir = r(`bd${cycle}`) < 0.5 ? 1 : -1;
  const p = local / cross;
  const span = g.x1 - g.x0;
  const baseX = dir > 0 ? g.x0 + span * p : g.x1 - span * p;
  const baseY = hz * range(c.r, `by${cycle}`, 0.25, 0.5);
  const s = Math.min(g.W, g.H) * 0.016;
  const n = 3 + Math.floor(r(`bn${cycle}`) * 3);
  return (
    <g
      key="birds"
      fill="none"
      stroke={color}
      strokeWidth={n1(Math.max(1.5, s * 0.22))}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={0.75}
    >
      {Array.from({ length: n }, (_, i) => {
        const bx = baseX - dir * (i * s * 2.6 + (i % 2) * s) + Math.sin(t * 0.7 + i) * s * 0.6;
        const by =
          baseY + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * s * 1.3 + Math.sin(t * 1.1 + i * 2) * s * 0.4;
        const flap = Math.sin(t * Math.PI * 2 * 2.4 + i * 1.3);
        const wy = by - flap * s * 0.55;
        return (
          <path
            key={i}
            d={`M${n1(bx - s)},${n1(wy)}Q${n1(bx - s * 0.45)},${n1(by - s * 0.35 - flap * s * 0.2)} ${n1(bx)},${n1(by)}Q${n1(bx + s * 0.45)},${n1(by - s * 0.35 - flap * s * 0.2)} ${n1(bx + s)},${n1(wy)}`}
          />
        );
      })}
    </g>
  );
}

/* ---------------------------------------------------------------- smoke, fire */

/** Puffs rising from (x, y), growing and fading. `s` = puff size px. */
export function smoke(
  c: Ctx,
  key: string,
  x: number,
  y: number,
  s: number,
  f: number,
  fps: number,
  d = 0.2,
  o: { dark?: boolean; rise?: number; n?: number } = {},
) {
  const { P, r } = c;
  const t = f / fps;
  const rise = o.rise ?? s * 7;
  const n = Math.max(o.n ?? 8, Math.ceil(rise / (s * 0.85)));
  const period = 6 * Math.max(1, rise / (s * 8));
  const base = o.dark ? "#5E5560" : P.night ? "#8C96B8" : P.sunset ? "#E7C2B8" : "#EEF0F2";
  const col = mixHex(base, P.haze, d);
  const ph0 = r(`${key}ph`);
  // Opaque puffs inside one translucent group: overlaps merge into one soft column instead of beads.
  return (
    <g key={key} opacity={o.dark ? 0.62 : 0.5}>
      {Array.from({ length: n }, (_, i) => {
        const p = mod(t / period + i / n + ph0, 1);
        const px = x + Math.sin(p * 4 + i + ph0 * 6) * s * 0.3 + p * p * s * 2.2;
        const py = y - p * rise;
        const grow = s * (0.7 + p * 1.5);
        const rad =
          p < 0.12 ? grow * (p / 0.12) : p > 0.72 ? grow * Math.max(0, 1 - (p - 0.72) / 0.28) : grow;
        return <circle key={i} cx={n1(px)} cy={n1(py)} r={n1(rad)} fill={col} />;
      })}
    </g>
  );
}

/** Flickering flame with a glow; (x, y) = base of the flame, `s` = flame height. */
export function flame(
  c: Ctx,
  key: string,
  x: number,
  y: number,
  s: number,
  f: number,
  fps: number,
  glow = true,
) {
  const { r } = c;
  const t = f / fps;
  const ph = r(`${key}f`) * 10;
  const k =
    1 + 0.13 * Math.sin(t * 13 + ph) + 0.08 * Math.sin(t * 29 + ph * 2) + 0.05 * Math.sin(t * 7.3 + ph * 3);
  const sway = (Math.sin(t * 9 + ph) + 0.5 * Math.sin(t * 17 + ph)) * s * 0.07;
  const h = s * k;
  const w = s * 0.42;
  const outer = `M${n1(x - w / 2)},${n1(y)}Q${n1(x - w * 0.62)},${n1(y - h * 0.45)} ${n1(x + sway)},${n1(y - h)}Q${n1(x + w * 0.62)},${n1(y - h * 0.45)} ${n1(x + w / 2)},${n1(y)}Q${n1(x)},${n1(y + w * 0.3)} ${n1(x - w / 2)},${n1(y)}Z`;
  const h2 = h * 0.6;
  const inner = `M${n1(x - w * 0.25)},${n1(y)}Q${n1(x - w * 0.3)},${n1(y - h2 * 0.45)} ${n1(x + sway * 0.6)},${n1(y - h2)}Q${n1(x + w * 0.3)},${n1(y - h2 * 0.45)} ${n1(x + w * 0.25)},${n1(y)}Z`;
  return (
    <g key={key}>
      {glow ? (
        <circle
          cx={n1(x)}
          cy={n1(y - h * 0.4)}
          r={n1(s * (2.4 + 0.25 * k))}
          fill={`url(#${c.uid}-gw)`}
          opacity={c.P.night ? 0.9 : 0.55}
        />
      ) : null}
      <path d={outer} fill="#FF8A2A" />
      <path d={inner} fill="#FFE07A" />
    </g>
  );
}

/* ---------------------------------------------------------------- cloth */

/** Flag on a pole, waving. (x, top) = pole top, `w`×`h` cloth, `dir` 1 = flies to the right. */
export function poleFlag(
  c: Ctx,
  key: string,
  x: number,
  top: number,
  w: number,
  h: number,
  color: string,
  f: number,
  fps: number,
  d: number,
  o: { dir?: number; pole?: boolean; poleH?: number; tri?: boolean } = {},
) {
  const { P, r } = c;
  const t = f / fps;
  const dir = o.dir ?? 1;
  const ph = r(`${key}p`) * 6;
  const n = 6;
  const amp = h * 0.12;
  const topEdge: Pt[] = [];
  const botEdge: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const wv = Math.sin(t * 3.2 + ph - k * 4) * amp * k;
    const hh = o.tri ? h * (1 - k * 0.92) : h;
    topEdge.push([x + dir * w * k * (1 - 0.04 * Math.abs(Math.sin(t * 2 + ph))), top + wv + (h - hh) / 2]);
    botEdge.push([x + dir * w * k * (1 - 0.04 * Math.abs(Math.sin(t * 2 + ph))), top + wv + (h + hh) / 2]);
  }
  const shadeEdge = topEdge.map(([px, py], i) => [px, py + (botEdge[i]![1] - py) * 0.55] as Pt);
  return (
    <g key={key}>
      {o.pole !== false ? (
        <rect
          x={n1(x - Math.max(1.5, h * 0.05))}
          y={n1(top - h * 0.1)}
          width={n1(Math.max(3, h * 0.1))}
          height={n1(o.poleH ?? h * 4)}
          fill={P.shd("#6B5A4E", d)}
        />
      ) : null}
      <path d={polyD([...topEdge, ...botEdge.reverse()])} fill={P.lit(color, d)} />
      <path d={polyD([...shadeEdge, ...botEdge])} fill={P.shd(color, d)} opacity={0.55} />
    </g>
  );
}

/** Banner hanging from a rod, stirring slightly. (x, top) = rod centre. */
export function hangingBanner(
  c: Ctx,
  key: string,
  x: number,
  top: number,
  w: number,
  h: number,
  color: string,
  f: number,
  fps: number,
  d: number,
  o: { emblem?: string; trim?: string; ink?: boolean } = {},
) {
  const { P, r } = c;
  const t = f / fps;
  const ph = r(`${key}p`) * 6;
  const sway = Math.sin(t * 1.3 + ph) * w * 0.06 + Math.sin(t * 2.7 + ph) * w * 0.025;
  const l = x - w / 2;
  const rr = x + w / 2;
  const bottom = top + h;
  const dd = `M${n1(l)},${n1(top)}L${n1(rr)},${n1(top)}Q${n1(rr + sway * 0.5)},${n1(top + h * 0.6)} ${n1(rr + sway)},${n1(bottom)}L${n1(x + sway)},${n1(bottom - h * 0.13)}L${n1(l + sway)},${n1(bottom)}Q${n1(l + sway * 0.5)},${n1(top + h * 0.6)} ${n1(l)},${n1(top)}Z`;
  const shade = `M${n1(x + w * 0.22)},${n1(top)}L${n1(rr)},${n1(top)}Q${n1(rr + sway * 0.5)},${n1(top + h * 0.6)} ${n1(rr + sway)},${n1(bottom)}L${n1(x + sway)},${n1(bottom - h * 0.13)}Q${n1(x + w * 0.22 + sway * 0.6)},${n1(top + h * 0.5)} ${n1(x + w * 0.22)},${n1(top)}Z`;
  const ink = o.ink ? { stroke: "#2B2233", strokeWidth: n1(c.g.sw), strokeLinejoin: "round" as const } : {};
  return (
    <g key={key}>
      <path d={dd} fill={P.lit(color, d)} {...ink} />
      <path d={shade} fill={P.shd(color, d)} />
      {o.emblem ? (
        <circle cx={n1(x + sway * 0.45)} cy={n1(top + h * 0.38)} r={n1(w * 0.2)} fill={P.lit(o.emblem, d)} />
      ) : null}
      {o.trim ? (
        <rect
          x={n1(l)}
          y={n1(top + h * 0.06)}
          width={n1(w)}
          height={n1(Math.max(2, h * 0.04))}
          fill={P.lit(o.trim, d)}
        />
      ) : null}
      <rect
        x={n1(l - w * 0.12)}
        y={n1(top - w * 0.06)}
        width={n1(w * 1.24)}
        height={n1(Math.max(3, w * 0.1))}
        rx={n1(w * 0.05)}
        fill={P.shd("#7A5A3A", d)}
        {...ink}
      />
    </g>
  );
}

/* ---------------------------------------------------------------- water */

/** Short wave strokes drifting over a water band [y0, y1]. */
export function waveStrokes(
  c: Ctx,
  key: string,
  y0: number,
  y1: number,
  color: string,
  f: number,
  fps: number,
  o: { rows?: number; perRow?: number; opacity?: number; speed?: number } = {},
) {
  const { g, r } = c;
  const t = f / fps;
  const rows = o.rows ?? 6;
  const span = g.x1 - g.x0;
  const out: React.ReactNode[] = [];
  for (let j = 0; j < rows; j++) {
    const k = rows === 1 ? 1 : j / (rows - 1);
    const y = y0 + (y1 - y0) * k * k;
    const len = g.u * (4 + 10 * k);
    const per = o.perRow ?? Math.round(span / (len * 3.5));
    const speed = (o.speed ?? 1) * g.u * (1.2 + 2.6 * k) * (j % 2 ? -1 : 1);
    const segs: string[] = [];
    for (let i = 0; i < per; i++) {
      const x = g.x0 + mod(range(r, `${key}${j}x${i}`, 0, span) + t * speed, span);
      const yy = y + Math.sin(t * 1.6 + i * 1.7 + j) * g.u * 0.4 * (0.3 + k);
      const hgt = g.u * (0.5 + k * 0.9);
      segs.push(`M${n1(x - len / 2)},${n1(yy)}Q${n1(x)},${n1(yy - hgt)} ${n1(x + len / 2)},${n1(yy)}`);
    }
    out.push(
      <path
        key={j}
        d={segs.join("")}
        fill="none"
        stroke={color}
        strokeWidth={n1(Math.max(1.5, g.u * (0.25 + 0.4 * k)))}
        strokeLinecap="round"
        opacity={o.opacity ?? 0.6}
      />,
    );
  }
  return <g key={key}>{out}</g>;
}

/** Sparkles on water that fade in and out. */
export function glints(
  c: Ctx,
  key: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  count: number,
  color: string,
  f: number,
  fps: number,
) {
  const { g, r } = c;
  const t = f / fps;
  return (
    <g key={key}>
      {Array.from({ length: count }, (_, i) => {
        const period = 2.2 + r(`${key}p${i}`) * 2.4;
        const cyc = Math.floor(t / period + r(`${key}o${i}`));
        const p = mod(t / period + r(`${key}o${i}`), 1);
        const a = Math.sin(p * Math.PI);
        if (a < 0.05) return null;
        const x = range(r, `${key}x${i}-${cyc}`, x0, x1);
        const k = range(r, `${key}y${i}-${cyc}`, 0, 1);
        const y = y0 + (y1 - y0) * k * k;
        const s = g.u * (0.8 + 1.6 * k) * (0.6 + a * 0.6);
        return (
          <path
            key={i}
            d={`M${n1(x - s * 2)},${n1(y)}L${n1(x)},${n1(y - s * 0.45)}L${n1(x + s * 2)},${n1(y)}L${n1(x)},${n1(y + s * 0.45)}Z`}
            fill={color}
            opacity={n1(a * 0.9 * 100) / 100}
          />
        );
      })}
    </g>
  );
}

/** Fireflies drifting over a region (night). */
export function fireflies(
  c: Ctx,
  key: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  count: number,
  f: number,
  fps: number,
) {
  const { g, r } = c;
  const t = f / fps;
  return (
    <g key={key}>
      {Array.from({ length: count }, (_, i) => {
        const x =
          range(r, `${key}x${i}`, x0, x1) +
          Math.sin(t * 0.4 + i * 1.3) * g.u * 6 +
          Math.sin(t * 0.9 + i) * g.u * 2;
        const y = range(r, `${key}y${i}`, y0, y1) + Math.sin(t * 0.55 + i * 2.1) * g.u * 4;
        const a = Math.max(0, Math.sin(t * (0.8 + r(`${key}w${i}`)) + i * 2.4));
        if (a < 0.05) return null;
        return (
          <g key={i} opacity={n1(a * 100) / 100}>
            <circle cx={n1(x)} cy={n1(y)} r={n1(g.u * 2.2)} fill={`url(#${c.uid}-gw)`} />
            <circle cx={n1(x)} cy={n1(y)} r={n1(Math.max(1.2, g.u * 0.4))} fill="#FFF2A0" />
          </g>
        );
      })}
    </g>
  );
}

/** Evaluate a Drawn at a frame. */
export const draw = (d: Drawn | undefined, f: number, fps: number): React.ReactNode =>
  typeof d === "function" ? d(f, fps) : (d ?? null);
