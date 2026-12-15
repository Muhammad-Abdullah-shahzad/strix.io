/** space: the surface of a moon with stars, a nebula glow and a big planet in the sky. */
import React from "react";
import { mp } from "./common";
import { INK, mixHex, mod, n1, polyD, range, ridgeD, ridgePoints, ridgeY } from "./kit";
import { rock, vGrad, type Ctx } from "./shapes";
import type { SetBuilder } from "./types";

const ink = (c: Ctx, w = 1) => ({
  stroke: INK,
  strokeWidth: n1(c.g.sw * w),
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
});

function spaceSky(c: Ctx) {
  const { g, P, r, uid } = c;
  const hz = g.horizon;
  const m = Math.min(g.W, g.H);
  const top = "#04050E";
  const midC = P.night ? "#0A0C26" : "#0E1236";
  const low = P.sunset ? "#4A2A5E" : P.night ? "#16163A" : "#1E2A5E";
  const id = `${uid}-ssky`;
  // planet (lit from the upper left; how much is lit depends on the time of day)
  const px = g.cx + g.W * 0.24;
  const py = Math.max(m * 0.22, hz * 0.3);
  const pr = m * 0.2;
  const litOff = P.night ? pr * 1.25 : P.sunset ? pr * 0.75 : pr * 0.38;
  const clip = `${uid}-pl`;
  const conts = [
    [-0.35, -0.3, 0.32, 0.22],
    [0.25, 0.1, 0.28, 0.36],
    [-0.15, 0.45, 0.22, 0.14],
    [0.45, -0.45, 0.18, 0.12],
  ];
  const planet = (
    <g key="planet">
      <defs>
        <clipPath id={clip}>
          <circle cx={n1(px)} cy={n1(py)} r={n1(pr)} />
        </clipPath>
        <radialGradient id={`${uid}-atm`}>
          <stop offset={0.78} stopColor="#7FC8FF" stopOpacity={0} />
          <stop offset={0.86} stopColor="#7FC8FF" stopOpacity={P.night ? 0.25 : 0.45} />
          <stop offset={1} stopColor="#7FC8FF" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={n1(px)} cy={n1(py)} r={n1(pr * 1.18)} fill={`url(#${uid}-atm)`} />
      <g clipPath={`url(#${clip})`}>
        <circle cx={n1(px)} cy={n1(py)} r={n1(pr)} fill="#1B2A55" />
        <circle cx={n1(px - litOff * 0.8)} cy={n1(py - litOff * 0.6)} r={n1(pr * 1.02)} fill="#3E86D0" />
        {conts.map(([dx, dy, rx, ry], i) => (
          <ellipse
            key={i}
            cx={n1(px + (dx ?? 0) * pr)}
            cy={n1(py + (dy ?? 0) * pr)}
            rx={n1((rx ?? 0) * pr)}
            ry={n1((ry ?? 0) * pr)}
            fill="#5DB86A"
            opacity={0.9}
            transform={`rotate(${i * 35} ${n1(px + (dx ?? 0) * pr)} ${n1(py + (dy ?? 0) * pr)})`}
          />
        ))}
        <path
          d={`M${n1(px - pr)},${n1(py - pr * 0.1)}q${n1(pr * 0.5)},${n1(-pr * 0.15)} ${n1(pr)},0t${n1(pr)},0`}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={n1(pr * 0.08)}
          opacity={0.6}
          strokeLinecap="round"
        />
        <circle
          cx={n1(px + litOff * 0.9)}
          cy={n1(py + litOff * 0.7)}
          r={n1(pr * 1.0)}
          fill="#0E1636"
          opacity={0.78}
          transform={`translate(${n1(pr * (P.night ? 0.25 : P.sunset ? 0.55 : 1.05))} ${n1(pr * (P.night ? 0.2 : P.sunset ? 0.42 : 0.82))})`}
        />
      </g>
    </g>
  );
  const sunX = g.W * 0.16;
  const sunY = P.sunset ? hz - g.pp * 0.05 : hz * 0.22;
  const sun = P.night ? null : (
    <g key="sun">
      <circle
        cx={n1(sunX)}
        cy={n1(sunY)}
        r={n1(m * (P.sunset ? 0.2 : 0.14))}
        fill={`url(#${uid}-${P.sunset ? "gw" : "gs"})`}
      />
      <circle cx={n1(sunX)} cy={n1(sunY)} r={n1(m * 0.03)} fill="#FFFBEA" />
    </g>
  );
  const staticNode = (
    <g>
      <defs>
        {vGrad(id, 0, hz, [
          [0, top],
          [0.6, midC],
          [1, low],
        ])}
        <radialGradient id={`${uid}-neb1`}>
          <stop offset={0} stopColor="#8A4AD0" stopOpacity={0.35} />
          <stop offset={1} stopColor="#8A4AD0" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${uid}-neb2`}>
          <stop offset={0} stopColor="#3AB8C8" stopOpacity={0.22} />
          <stop offset={1} stopColor="#3AB8C8" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={n1(g.x0)} y={n1(g.y0)} width={n1(g.x1 - g.x0)} height={n1(g.y1 - g.y0)} fill={`url(#${id})`} />
      <ellipse
        cx={n1(g.cx - g.W * 0.2)}
        cy={n1(hz * 0.45)}
        rx={n1(m * 0.7)}
        ry={n1(m * 0.35)}
        fill={`url(#${uid}-neb1)`}
        transform={`rotate(-20 ${n1(g.cx - g.W * 0.2)} ${n1(hz * 0.45)})`}
      />
      <ellipse
        cx={n1(g.cx + g.W * 0.1)}
        cy={n1(hz * 0.62)}
        rx={n1(m * 0.6)}
        ry={n1(m * 0.22)}
        fill={`url(#${uid}-neb2)`}
        transform={`rotate(-12 ${n1(g.cx + g.W * 0.1)} ${n1(hz * 0.62)})`}
      />
      {sun}
    </g>
  );
  const nStars = Math.round((((g.x1 - g.x0) * (hz - g.y0)) / (g.W * g.H)) * 110);
  const stars = Array.from({ length: nStars }, (_, i) => ({
    x: range(r, `x${i}`, g.x0, g.x1),
    y: range(r, `y${i}`, g.y0, hz - g.pp * 0.05),
    s: (0.8 + r(`s${i}`) * 1.8) * (m / 1080) * 1.4,
    w: 0.5 + r(`w${i}`) * 1.8,
    ph: r(`p${i}`) * 6.28,
    col: r(`c${i}`) < 0.15 ? "#BFD8FF" : r(`c${i}`) > 0.9 ? "#FFE0B8" : "#FFFFFF",
  }));
  const staticStars = (
    <g>
      {stars.slice(0, Math.floor(nStars * 0.6)).map((s, i) => (
        <circle key={i} cx={n1(s.x)} cy={n1(s.y)} r={n1(s.s * 0.8)} fill={s.col} opacity={0.7} />
      ))}
    </g>
  );
  const twinkling = stars.slice(Math.floor(nStars * 0.6));
  return (f: number, fps: number) => {
    const t = f / fps;
    // shooting star every ~9 s
    const per = 9;
    const cyc = Math.floor(t / per);
    const p = (t - cyc * per) / 0.9;
    const sx = range(r, `ss${cyc}`, g.x0 + g.W * 0.2, g.x1 - g.W * 0.2);
    const sy = range(r, `sy${cyc}`, g.y0 * 0.3, hz * 0.4);
    const len = m * 0.18;
    // satellite drifting across
    const satSpan = g.x1 - g.x0;
    const satX = g.x0 + mod(t * m * 0.012 + range(r, "sat", 0, satSpan), satSpan);
    const satY = hz * 0.15 + Math.sin(t * 0.05) * m * 0.02;
    const ss = m * 0.012;
    return (
      <>
        {staticNode}
        {staticStars}
        {twinkling.map((s, i) => (
          <circle
            key={i}
            cx={n1(s.x)}
            cy={n1(s.y)}
            r={n1(s.s)}
            fill={s.col}
            opacity={n1((0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.w * 1.7 + s.ph))) * 100) / 100}
          />
        ))}
        {planet}
        {p < 1 ? (
          <path
            d={`M${n1(sx + len * p)},${n1(sy + len * 0.4 * p)}L${n1(sx + len * p - len * 0.5)},${n1(sy + len * 0.4 * p - len * 0.2)}`}
            stroke="#FFFFFF"
            strokeWidth={n1(m * 0.003)}
            strokeLinecap="round"
            opacity={n1(Math.sin(p * Math.PI) * 100) / 100}
          />
        ) : null}
        <g transform={`rotate(-15 ${n1(satX)} ${n1(satY)})`}>
          <rect
            x={n1(satX - ss * 3)}
            y={n1(satY - ss * 0.6)}
            width={n1(ss * 2.2)}
            height={n1(ss * 1.2)}
            fill="#5A7AC8"
          />
          <rect
            x={n1(satX + ss * 0.8)}
            y={n1(satY - ss * 0.6)}
            width={n1(ss * 2.2)}
            height={n1(ss * 1.2)}
            fill="#5A7AC8"
          />
          <rect
            x={n1(satX - ss * 0.8)}
            y={n1(satY - ss * 0.8)}
            width={n1(ss * 1.6)}
            height={n1(ss * 1.6)}
            fill="#D8D8E0"
          />
          {Math.sin(t * 3) > 0.7 ? (
            <circle cx={n1(satX)} cy={n1(satY - ss)} r={n1(ss * 0.4)} fill="#FF6A5A" />
          ) : null}
        </g>
      </>
    );
  };
}

export const space: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const hz = g.horizon;
  const horizonCol = P.sunset ? "#4A2A5E" : P.night ? "#16163A" : "#1E2A5E";
  const ground = "#B9B4C6";
  // far: crater ridges
  const r1 = ridgePoints(r, "r1", g.x0, g.x1, g.pp * 0.9, hz + g.pp * 0.12, g.pp * 0.38, 0.1);
  const r2 = ridgePoints(r, "r2", g.x0, g.x1, g.pp * 0.7, hz + g.pp * 0.3, g.pp * 0.2, 0.1);
  const farCol1 = mixHex(P.lit("#8E88A8", 0), horizonCol, 0.45);
  const farCol2 = mixHex(P.lit("#A49EB8", 0), horizonCol, 0.25);
  const far = (
    <g>
      <path d={ridgeD(r1, g.y1, false)} fill={farCol1} />
      {r1.slice(1, -1).map((p, i) => {
        const nxt = r1[i + 2]!;
        return p[1] < nxt[1] ? (
          <path
            key={i}
            d={polyD([p, nxt, [nxt[0], g.y1], [p[0] + (nxt[0] - p[0]) * 0.3, g.y1]])}
            fill={mixHex(P.shd("#8E88A8", 0), horizonCol, 0.45)}
          />
        ) : null;
      })}
      <path d={ridgeD(r2, g.y1)} fill={farCol2} />
    </g>
  );
  // middle: boulders, a crater rim, an antenna with a blinking beacon, a planted flag
  const base = g.midBase;
  const midCol = mixHex(P.lit("#ADA8BE", 0), horizonCol, 0.1);
  const mParts: React.ReactNode[] = [];
  const strip = ridgePoints(r, "ms", g.x0, g.x1, g.pp * 1.2, base - M * 0.12, M * 0.15, 0);
  mParts.push(<path key="ms" d={ridgeD(strip, g.y1)} fill={midCol} />);
  const craterX = g.cx - g.W * 0.38;
  const cy = ridgeY(strip, craterX) + M * 0.12;
  mParts.push(
    <ellipse
      key="cr"
      cx={n1(craterX)}
      cy={n1(cy)}
      rx={n1(M * 0.9)}
      ry={n1(M * 0.16)}
      fill={mixHex(P.hi("#ADA8BE", 0), horizonCol, 0.1)}
    />,
  );
  mParts.push(
    <ellipse
      key="cri"
      cx={n1(craterX + M * 0.05)}
      cy={n1(cy + M * 0.02)}
      rx={n1(M * 0.72)}
      ry={n1(M * 0.11)}
      fill={mixHex(P.shd("#ADA8BE", 0), horizonCol, 0.2)}
    />,
  );
  for (let i = 0; i < 8; i++) {
    const x = range(r, `mb${i}`, g.x0, g.x1);
    if (x > g.bandL + M * 0.3 && x < g.bandR - M * 0.3) continue;
    mParts.push(
      rock(
        c,
        `mb${i}`,
        x,
        ridgeY(strip, x) + M * 0.15,
        M * range(r, `mbw${i}`, 0.5, 1.1),
        M * range(r, `mbh${i}`, 0.25, 0.55),
        0,
        { color: "#A8A2B8" },
      ),
    );
  }
  const antX = g.bandR + g.pp * 0.25;
  const antY = ridgeY(strip, antX) + M * 0.12;
  const antH = M * 1.4;
  mParts.push(
    <g key="ant">
      <path
        d={polyD([
          [antX - M * 0.2, antY],
          [antX, antY - antH],
          [antX + M * 0.2, antY],
        ])}
        fill="none"
        stroke={P.lit("#D8D8E0", 0.1)}
        strokeWidth={n1(M * 0.03)}
      />
      <path
        d={`M${n1(antX - M * 0.12)},${n1(antY - antH * 0.4)}L${n1(antX + M * 0.12)},${n1(antY - antH * 0.6)}M${n1(antX + M * 0.14)},${n1(antY - antH * 0.3)}L${n1(antX - M * 0.15)},${n1(antY - antH * 0.15)}`}
        stroke={P.shd("#D8D8E0", 0.1)}
        strokeWidth={n1(M * 0.02)}
      />
      <path
        d={`M${n1(antX - M * 0.3)},${n1(antY - antH * 0.85)}A${n1(M * 0.32)},${n1(M * 0.32)} 0 0 0 ${n1(antX + M * 0.1)},${n1(antY - antH * 1.15)}Z`}
        fill={P.lit("#E8E8EE", 0.1)}
      />
    </g>,
  );
  const flagX = g.bandL - g.pp * 0.1;
  const flagY = ridgeY(strip, flagX) + M * 0.12;
  mParts.push(
    <g key="flag">
      <rect
        x={n1(flagX - M * 0.015)}
        y={n1(flagY - M * 1.0)}
        width={n1(M * 0.03)}
        height={n1(M * 1.0)}
        fill={P.lit("#D8D8E0", 0.1)}
      />
      <rect
        x={n1(flagX + M * 0.015)}
        y={n1(flagY - M * 1.0)}
        width={n1(M * 0.5)}
        height={n1(M * 0.32)}
        fill={P.lit(accent, 0.1)}
      />
      <rect
        x={n1(flagX + M * 0.015)}
        y={n1(flagY - M * 0.79)}
        width={n1(M * 0.5)}
        height={n1(M * 0.11)}
        fill={P.shd(accent, 0.1)}
      />
      <rect
        x={n1(flagX - M * 0.015)}
        y={n1(flagY - M * 1.02)}
        width={n1(M * 0.53)}
        height={n1(M * 0.025)}
        fill={P.lit("#D8D8E0", 0.1)}
      />
    </g>,
  );
  const midStatic = <g>{mParts}</g>;
  const mid = (f: number, fps: number) => {
    const on = mod(f / fps, 1.6) < 0.25;
    return (
      <>
        {midStatic}
        {on ? <circle cx={n1(antX)} cy={n1(antY - antH)} r={n1(M * 0.3)} fill={`url(#${c.uid}-gw)`} /> : null}
        <circle
          cx={n1(antX)}
          cy={n1(antY - antH)}
          r={n1(M * 0.04)}
          fill={on ? "#FF5A4A" : P.shd("#B84A40", 0)}
        />
      </>
    );
  };
  // ground: regolith with craters outside the actors' band
  const gid = `${c.uid}-reg`;
  const craters: React.ReactNode[] = [];
  for (let i = 0; i < 12; i++) {
    const x = range(r, `cx${i}`, g.x0, g.x1);
    const k = r(`cy${i}`);
    const y = g.back + g.pp * 0.08 + (g.y1 - g.back) * k * 0.5;
    const rad = g.pp * (0.08 + 0.2 * r(`cr${i}`)) * (0.6 + k);
    if (x + rad > g.bandL && x - rad < g.bandR && y < g.gy + g.pp * 0.2 && y > g.gy - g.pp * 0.2) continue;
    craters.push(
      <g key={i}>
        <ellipse cx={n1(x)} cy={n1(y)} rx={n1(rad * 1.12)} ry={n1(rad * 0.3)} fill={P.hi(ground, 0)} />
        <ellipse
          cx={n1(x + rad * 0.06)}
          cy={n1(y + rad * 0.03)}
          rx={n1(rad)}
          ry={n1(rad * 0.24)}
          fill={P.shd(ground, 0)}
        />
        <ellipse
          cx={n1(x - rad * 0.12)}
          cy={n1(y + rad * 0.06)}
          rx={n1(rad * 0.7)}
          ry={n1(rad * 0.14)}
          fill={P.lit(ground, 0)}
          opacity={0.6}
        />
      </g>,
    );
  }
  const groundNode = (
    <g>
      <defs>
        {vGrad(gid, g.back, g.gy + g.pp * 0.6, [
          [0, mixHex(P.lit(ground, 0), horizonCol, 0.12)],
          [1, P.lit("#A9A3B9", 0)],
        ])}
      </defs>
      <path
        d={ridgeD(ridgePoints(r, "ge", g.x0, g.x1, g.pp, g.back + g.pp * 0.01, g.pp * 0.025, 0), g.y1)}
        fill={`url(#${gid})`}
      />
      {craters}
      {Array.from({ length: 30 }, (_, i) => {
        const x = range(r, `px${i}`, g.x0, g.x1);
        const k = r(`py${i}`);
        const y = g.back + g.pp * 0.05 + (g.y1 - g.back) * k * 0.55;
        return (
          <ellipse
            key={`p${i}`}
            cx={n1(x)}
            cy={n1(y)}
            rx={n1(g.u * (0.6 + k * 1.4))}
            ry={n1(g.u * (0.3 + k * 0.6))}
            fill={P.shd(ground, 0)}
          />
        );
      })}
    </g>
  );
  const s = g.pp * 0.36;
  const fore = (
    <g>
      {rock(c, "fr1", s * 0.15, g.H + g.pp * 0.05, s * 1.5, s * 0.75, 0, { color: "#A8A2B8", ink: true })}
      {rock(c, "fr2", g.W - s * 0.05, g.H + g.pp * 0.05, s * 1.3, s * 0.95, 0, {
        color: "#A8A2B8",
        ink: true,
      })}
      {rock(c, "fr3", g.W - s * 0.85, g.H + g.pp * 0.05, s * 0.6, s * 0.35, 0, {
        color: "#B4AEC4",
        ink: true,
      })}
    </g>
  );
  void ink;
  return { sky: spaceSky(c), far, mid, ground: groundNode, fore };
};
