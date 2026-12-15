/** Building blocks shared by several sets: terrain, hill ranges, middle-layer strips, interiors. */
import React from "react";
import { INK, n1, polyD, range, ridgeD, ridgePoints, type Pt } from "./kit";
import { grassTuft, rock, vGrad, type Ctx } from "./shapes";

/** Middle-layer person size (things there are further away). */
export const mp = (c: Ctx) => c.g.pp * c.g.m;

/** Hill range closed to the bottom of the world. Returns the node and its ridge points. */
export function hills(
  c: Ctx,
  key: string,
  o: {
    base: number;
    amp: number;
    step: number;
    color: string;
    d: number;
    smooth?: boolean;
    minFrac?: number;
  },
) {
  const { g, P, r } = c;
  const p = ridgePoints(
    r,
    key,
    g.x0 - g.W * 0.05,
    g.x1 + g.W * 0.05,
    o.step,
    o.base,
    o.amp,
    o.minFrac ?? 0.2,
  );
  return {
    node: <path key={key} d={ridgeD(p, g.y1, o.smooth ?? true)} fill={P.lit(o.color, o.d)} />,
    pts: p,
  };
}

/** A strip of land for the middle layer: its own ground down to the bottom, so zooms never open a gap. */
export function midStrip(
  c: Ctx,
  key: string,
  color: string,
  d: number,
  o: { lift?: number; wavy?: boolean } = {},
) {
  const { g, P, r } = c;
  const top = g.midBase - (o.lift ?? 0.07) * g.pp;
  const p: Pt[] =
    o.wavy === false
      ? [
          [g.x0, top],
          [g.x1, top],
        ]
      : ridgePoints(r, key, g.x0, g.x1, g.pp * 1.4, top + g.pp * 0.02, g.pp * 0.04, 0);
  return <path key={key} d={ridgeD(p, g.y1, o.wavy !== false)} fill={P.lit(color, d)} />;
}

/**
 * Walkable ground: top edge at g.back, gradient toward the camera, an optional path band where the
 * actors stand (centred on g.gy) and small tufts/stones outside the actors' band.
 */
export function terrain(
  c: Ctx,
  key: string,
  o: {
    color: string;
    near?: string;
    wavy?: boolean;
    path?: string;
    tufts?: string;
    stones?: string;
    specks?: string;
  },
) {
  const { g, P, r } = c;
  const top = g.back;
  const id = `${c.uid}-${key}`;
  const edge: Pt[] =
    o.wavy === false
      ? [
          [g.x0, top],
          [g.x1, top],
        ]
      : ridgePoints(r, `${key}e`, g.x0, g.x1, g.pp * 1.1, top + g.pp * 0.015, g.pp * 0.03, 0);
  const parts: React.ReactNode[] = [];
  parts.push(
    <defs key="d">
      {vGrad(id, top, g.gy + g.pp * 0.7, [
        [0, P.lit(o.color, 0.1)],
        [1, P.lit(o.near ?? o.color, 0)],
      ])}
    </defs>,
  );
  parts.push(<path key="g" d={ridgeD(edge, g.y1, o.wavy !== false)} fill={`url(#${id})`} />);
  if (o.path) {
    const a = ridgePoints(r, `${key}pa`, g.x0, g.x1, g.pp * 1.5, g.gy - g.pp * 0.085, g.pp * 0.03, 0);
    const b = ridgePoints(r, `${key}pb`, g.x0, g.x1, g.pp * 1.5, g.gy + g.pp * 0.1, g.pp * 0.03, 0);
    const shade = b.map(([x, y]) => [x, y + g.pp * 0.018] as Pt);
    parts.push(
      <path
        key="ps"
        d={`M${a.map(([x, y]) => `${n1(x)},${n1(y)}`).join("L")}L${[...shade]
          .reverse()
          .map(([x, y]) => `${n1(x)},${n1(y)}`)
          .join("L")}Z`}
        fill={P.shd(o.path, 0)}
      />,
    );
    parts.push(
      <path
        key="p"
        d={`M${a.map(([x, y]) => `${n1(x)},${n1(y)}`).join("L")}L${[...b]
          .reverse()
          .map(([x, y]) => `${n1(x)},${n1(y)}`)
          .join("L")}Z`}
        fill={P.lit(o.path, 0)}
      />,
    );
    for (let i = 0; i < 26; i++) {
      const x = range(r, `${key}px${i}`, g.x0, g.x1);
      const y = range(r, `${key}py${i}`, g.gy - g.pp * 0.06, g.gy + g.pp * 0.08);
      parts.push(
        <ellipse
          key={`pp${i}`}
          cx={n1(x)}
          cy={n1(y)}
          rx={n1(g.u * (0.8 + r(`${key}pr${i}`)))}
          ry={n1(g.u * 0.4)}
          fill={P.shd(o.path, 0)}
          opacity={0.7}
        />,
      );
    }
  }
  if (o.specks) {
    for (let i = 0; i < 40; i++) {
      const x = range(r, `${key}sx${i}`, g.x0, g.x1);
      const k = r(`${key}sy${i}`);
      const y = top + g.pp * 0.04 + (g.y1 - top) * k * k * 0.6;
      if (o.path && y > g.gy - g.pp * 0.1 && y < g.gy + g.pp * 0.12) continue;
      parts.push(
        <ellipse
          key={`sk${i}`}
          cx={n1(x)}
          cy={n1(y)}
          rx={n1(g.u * (0.6 + 1.2 * k))}
          ry={n1(g.u * (0.25 + 0.45 * k))}
          fill={P.shd(o.specks, 0)}
          opacity={0.8}
        />,
      );
    }
  }
  if (o.tufts) {
    for (let i = 0; i < 22; i++) {
      const x = range(r, `${key}tx${i}`, g.x0, g.x1);
      const k = r(`${key}ty${i}`);
      const y = top + g.pp * 0.05 + (g.y1 - top) * k * k * 0.55;
      if (o.path && y > g.gy - g.pp * 0.12 && y < g.gy + g.pp * 0.13) continue;
      if (x > g.bandL && x < g.bandR && y < g.gy + g.pp * 0.15) continue;
      parts.push(grassTuft(c, `tf${i}`, x, y, g.u * (4 + 6 * k), 0, { color: o.tufts, blades: 4 }));
    }
  }
  if (o.stones) {
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const x = g.cx + side * range(r, `${key}rx${i}`, g.W * 0.42, g.W * 0.8);
      const y = range(r, `${key}ry${i}`, g.back + g.pp * 0.05, g.gy + g.pp * 0.25);
      const s = g.u * range(r, `${key}rs${i}`, 5, 10);
      parts.push(rock(c, `rk${i}`, x, y, s * 1.6, s, 0.03, { color: o.stones }));
    }
  }
  return <g key={key}>{parts}</g>;
}

/** Paved floor (plaza, dock, street): flat top edge, perspective joints converging to the centre. */
export function paving(
  c: Ctx,
  key: string,
  o: {
    color: string;
    joint?: string;
    top?: number;
    rows?: number;
    tile?: number;
    planks?: boolean;
    vanishY?: number;
    jointA?: number;
  },
) {
  const { g, P } = c;
  const top = o.top ?? g.back;
  const id = `${c.uid}-${key}`;
  const joint = P.shd(o.joint ?? o.color, 0);
  const vy = o.vanishY ?? g.gy - g.pp * 0.95;
  const rows: string[] = [];
  const n = o.rows ?? 7;
  // horizontal joints: spacing grows toward the camera
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const y = top + (g.y1 - top) * Math.pow(k, 1.9) * 0.55;
    if (o.planks) continue;
    rows.push(`M${n1(g.x0)},${n1(y)}L${n1(g.x1)},${n1(y)}`);
  }
  // converging joints
  const tile = (o.tile ?? 0.55) * g.pp;
  const span = g.x1 - g.x0;
  const cols = Math.ceil(span / tile);
  for (let i = 0; i <= cols; i++) {
    const xb = g.x0 + i * tile;
    // line from the vanishing point direction, clipped to the floor (top → bottom)
    const t0 = (top - vy) / Math.max(1, g.y1 - vy);
    const x0 = g.cx + (xb - g.cx) * t0;
    rows.push(`M${n1(x0)},${n1(top)}L${n1(xb)},${n1(g.y1)}`);
  }
  return (
    <g key={key}>
      <defs>
        {vGrad(id, top, g.gy + g.pp * 0.6, [
          [0, P.lit(o.color, 0.12)],
          [1, P.lit(o.color, 0)],
        ])}
      </defs>
      <rect x={n1(g.x0)} y={n1(top)} width={n1(span)} height={n1(g.y1 - top)} fill={`url(#${id})`} />
      <path
        d={rows.join("")}
        stroke={joint}
        strokeWidth={n1(Math.max(1.5, g.u * 0.45))}
        opacity={o.jointA ?? 0.55}
        fill="none"
      />
    </g>
  );
}

/* ---------------------------------------------------------------- interiors */

export type Opening = { x: number; y: number; w: number; h: number; arch?: boolean };

const openingD = (o: Opening) => {
  if (!o.arch) return `M${n1(o.x)},${n1(o.y)}h${n1(o.w)}v${n1(o.h)}h${n1(-o.w)}Z`;
  const rr = o.w / 2;
  return `M${n1(o.x)},${n1(o.y + o.h)}L${n1(o.x)},${n1(o.y + rr)}A${n1(rr)},${n1(rr)} 0 0 1 ${n1(o.x + o.w)},${n1(o.y + rr)}L${n1(o.x + o.w)},${n1(o.y + o.h)}Z`;
};

/**
 * Back wall with holes for windows (the sky and far layers show through, with their own parallax),
 * a frame around each opening, an optional wainscot band, and a ceiling line.
 */
export function backWall(
  c: Ctx,
  key: string,
  o: {
    color: string;
    openings: Opening[];
    frame?: string;
    frameW?: number;
    wainscot?: { h: number; color: string };
    ceiling?: { y: number; color: string };
    mullions?: number;
    transoms?: number;
  },
) {
  const { g, P } = c;
  const outer = `M${n1(g.x0)},${n1(g.y0)}H${n1(g.x1)}V${n1(g.y1)}H${n1(g.x0)}Z`;
  const holes = o.openings.map(openingD).join("");
  const fw = o.frameW ?? g.u * 2.2;
  const frame = o.frame ?? "#F4EFE6";
  const parts: React.ReactNode[] = [];
  parts.push(<path key="w" d={outer + holes} fill={P.lit(o.color, 0)} fillRule="evenodd" />);
  if (o.ceiling) {
    parts.push(
      <rect
        key="ce"
        x={n1(g.x0)}
        y={n1(g.y0)}
        width={n1(g.x1 - g.x0)}
        height={n1(o.ceiling.y - g.y0)}
        fill={P.shd(o.ceiling.color, 0)}
      />,
    );
    parts.push(
      <rect
        key="cm"
        x={n1(g.x0)}
        y={n1(o.ceiling.y - g.u * 1.5)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 3)}
        fill={P.lit(o.ceiling.color, 0)}
      />,
    );
    parts.push(
      <rect
        key="cs"
        x={n1(g.x0)}
        y={n1(o.ceiling.y + g.u * 1.5)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.6)}
        fill={P.shd(o.color, 0)}
      />,
    );
  }
  if (o.wainscot) {
    const wy = g.midBase - o.wainscot.h;
    parts.push(
      <rect
        key="wa"
        x={n1(g.x0)}
        y={n1(wy)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1 - wy)}
        fill={P.lit(o.wainscot.color, 0)}
      />,
    );
    parts.push(
      <rect
        key="wr"
        x={n1(g.x0)}
        y={n1(wy - g.u * 0.6)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.6)}
        fill={P.hi(o.wainscot.color, 0)}
      />,
    );
    parts.push(
      <rect
        key="ws"
        x={n1(g.x0)}
        y={n1(wy + g.u * 1)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 0.9)}
        fill={P.shd(o.wainscot.color, 0)}
      />,
    );
  }
  for (const [i, op] of o.openings.entries()) {
    // frame: an outline ring (stroke) + sill + dividers
    parts.push(
      <path key={`f${i}`} d={openingD(op)} fill="none" stroke={P.lit(frame, 0)} strokeWidth={n1(fw)} />,
    );
    parts.push(
      <path
        key={`fs${i}`}
        d={`M${n1(op.x + op.w + fw * 0.5)},${n1(op.y + (op.arch ? op.w / 2 : 0))}V${n1(op.y + op.h)}`}
        stroke={P.shd(frame, 0)}
        strokeWidth={n1(fw * 0.6)}
      />,
    );
    parts.push(
      <rect
        key={`sl${i}`}
        x={n1(op.x - fw * 1.6)}
        y={n1(op.y + op.h)}
        width={n1(op.w + fw * 3.2)}
        height={n1(fw * 1.3)}
        fill={P.lit(frame, 0)}
      />,
    );
    parts.push(
      <rect
        key={`sls${i}`}
        x={n1(op.x - fw * 1.6)}
        y={n1(op.y + op.h + fw * 1.3)}
        width={n1(op.w + fw * 3.2)}
        height={n1(fw * 0.6)}
        fill={P.shd(o.color, 0)}
      />,
    );
    const mull = o.mullions ?? 1;
    const tr = o.transoms ?? 1;
    const lines: string[] = [];
    for (let k = 1; k <= mull; k++)
      lines.push(
        `M${n1(op.x + (op.w * k) / (mull + 1))},${n1(op.y + (op.arch ? op.w * 0.1 : 0))}V${n1(op.y + op.h)}`,
      );
    for (let k = 1; k <= tr; k++)
      lines.push(
        `M${n1(op.x)},${n1(op.y + (op.h * k) / (tr + 1) + (op.arch ? op.w * 0.2 : 0))}H${n1(op.x + op.w)}`,
      );
    parts.push(
      <path key={`m${i}`} d={lines.join("")} stroke={P.lit(frame, 0)} strokeWidth={n1(fw * 0.55)} />,
    );
  }
  return <g key={key}>{parts}</g>;
}

/** Interior floor: from g.back down, a baseboard along the top, planks or tiles in perspective. */
export function floor(
  c: Ctx,
  key: string,
  o: {
    color: string;
    kind: "planks" | "tiles" | "plain" | "checker";
    base?: string;
    alt?: string;
    rug?: { color: string; trim?: string; w: number };
  },
) {
  const { g, P } = c;
  const top = g.back;
  const parts: React.ReactNode[] = [];
  const id = `${c.uid}-${key}`;
  const vy = g.gy - g.pp * 0.95;
  const span = g.x1 - g.x0;
  parts.push(
    <defs key="d">
      {vGrad(id, top, g.gy + g.pp * 0.6, [
        [0, P.shd(o.color, 0.02)],
        [0.35, P.lit(o.color, 0)],
        [1, P.lit(o.color, 0)],
      ])}
    </defs>,
  );
  parts.push(
    <rect key="f" x={n1(g.x0)} y={n1(top)} width={n1(span)} height={n1(g.y1 - top)} fill={`url(#${id})`} />,
  );
  const proj = (xb: number, y: number) => g.cx + (xb - g.cx) * ((y - vy) / Math.max(1, g.y1 - vy));
  if (o.kind === "planks" || o.kind === "tiles") {
    const w = (o.kind === "planks" ? 0.2 : 0.42) * g.pp;
    const lines: string[] = [];
    const cols = Math.ceil(span / w);
    for (let i = 0; i <= cols * 1.6; i++) {
      const xb = g.cx + (i - cols * 0.8) * w * 1.6;
      lines.push(`M${n1(proj(xb, top))},${n1(top)}L${n1(xb)},${n1(g.y1)}`);
    }
    if (o.kind === "tiles") {
      for (let i = 1; i <= 8; i++) {
        const y = top + (g.y1 - top) * Math.pow(i / 8, 1.8) * 0.6;
        lines.push(`M${n1(g.x0)},${n1(y)}H${n1(g.x1)}`);
      }
    } else {
      // staggered plank ends
      for (let i = 1; i <= 7; i++) {
        const y0 = top + (g.y1 - top) * Math.pow((i - 1) / 7, 1.8) * 0.6;
        const y1 = top + (g.y1 - top) * Math.pow(i / 7, 1.8) * 0.6;
        for (let j = -cols; j <= cols; j++) {
          if ((i + j) % 3 !== 0) continue;
          const xb = g.cx + (j + (i % 2) * 0.5) * w * 1.6;
          const xa = proj(xb, y0);
          const xc = proj(xb + w * 1.6, y0);
          const xm = xa + (xc - xa) * 0.5;
          lines.push(
            `M${n1(xm)},${n1(y0)}L${n1(xm + (proj(xb + w * 0.8, y1) - xm) * 0.0)},${n1(y0 + (y1 - y0) * 0.0)}`,
          );
          void y1;
        }
      }
    }
    parts.push(
      <path
        key="l"
        d={lines.join("")}
        stroke={P.shd(o.color, 0)}
        strokeWidth={n1(Math.max(1.5, g.u * 0.4))}
        opacity={0.6}
        fill="none"
      />,
    );
  }
  if (o.kind === "checker") {
    const alt = o.alt ?? "#D9CFC0";
    const rowsN = 9;
    const tw = 0.5 * g.pp;
    const cols = Math.ceil(span / tw) + 4;
    const quads: string[] = [];
    for (let j = 0; j < rowsN; j++) {
      const ya = top + (g.y1 - top) * Math.pow(j / rowsN, 1.7) * 0.75;
      const yb = top + (g.y1 - top) * Math.pow((j + 1) / rowsN, 1.7) * 0.75;
      for (let i = -cols; i < cols; i++) {
        if ((i + j) % 2 === 0) continue;
        const xa = g.cx + i * tw;
        const xb = xa + tw;
        quads.push(
          polyD([
            [proj(xa, ya), ya],
            [proj(xb, ya), ya],
            [proj(xb, yb), yb],
            [proj(xa, yb), yb],
          ]),
        );
      }
    }
    parts.push(<path key="ch" d={quads.join("")} fill={P.lit(alt, 0)} opacity={0.9} />);
  }
  if (o.rug) {
    const rw = o.rug.w;
    const ya = g.gy - g.pp * 0.16;
    const yb = g.gy + g.pp * 0.16;
    const q: Pt[] = [
      [proj(g.cx - rw / 2, ya), ya],
      [proj(g.cx + rw / 2, ya), ya],
      [proj(g.cx + rw / 2, yb), yb],
      [proj(g.cx - rw / 2, yb), yb],
    ];
    parts.push(<path key="rug" d={polyD(q)} fill={P.lit(o.rug.color, 0)} />);
    parts.push(
      <path
        key="rugs"
        d={polyD([[q[3]![0], q[3]![1] - g.u * 1.2], [q[2]![0], q[2]![1] - g.u * 1.2], q[2]!, q[3]!])}
        fill={P.shd(o.rug.color, 0)}
      />,
    );
    if (o.rug.trim) {
      const inset = g.u * 2.5;
      const yi = ya + inset * 0.6;
      const yj = yb - inset * 1.2;
      parts.push(
        <path
          key="rugt"
          d={polyD([
            [proj(g.cx - rw / 2 + inset * 1.5, yi), yi],
            [proj(g.cx + rw / 2 - inset * 1.5, yi), yi],
            [proj(g.cx + rw / 2 - inset * 1.5, yj), yj],
            [proj(g.cx - rw / 2 + inset * 1.5, yj), yj],
          ])}
          fill="none"
          stroke={P.lit(o.rug.trim, 0)}
          strokeWidth={n1(g.u * 0.9)}
        />,
      );
    }
  }
  // baseboard along the wall
  parts.push(
    <rect
      key="bb"
      x={n1(g.x0)}
      y={n1(top - g.u * 3)}
      width={n1(span)}
      height={n1(g.u * 3.2)}
      fill={P.lit(o.base ?? "#EDE6DA", 0)}
    />,
  );
  parts.push(
    <rect
      key="bbs"
      x={n1(g.x0)}
      y={n1(top)}
      width={n1(span)}
      height={n1(g.u * 1.2)}
      fill={P.shd(o.color, 0)}
      opacity={0.8}
    />,
  );
  return <g key={key}>{parts}</g>;
}

/** Ink-outlined frame-edge object helper: draws a path with ink and flat fill. */
export const inked = (c: Ctx, key: string, d: string, fill: string, w = 1) => (
  <path
    key={key}
    d={d}
    fill={fill}
    stroke={INK}
    strokeWidth={n1(c.g.sw * w)}
    strokeLinejoin="round"
    strokeLinecap="round"
  />
);

/** Window view for interiors: a far layer with a simple skyline or treeline, behind the wall. */
export function windowView(c: Ctx, key: string, kind: "city" | "trees" | "hills", baseY: number) {
  const { g, r } = c;
  const P = c.Po;
  const parts: React.ReactNode[] = [];
  if (kind === "hills" || kind === "trees") {
    const p = ridgePoints(r, `${key}h`, g.x0, g.x1, g.pp * 1.2, baseY, g.pp * 0.3);
    parts.push(<path key="h" d={ridgeD(p, g.y1)} fill={P.lit("#86B86A", 0.45)} />);
    if (kind === "trees") {
      for (let i = 0; i < 40; i++) {
        const x = g.x0 + ((g.x1 - g.x0) * i) / 40 + r(`${key}t${i}`) * g.pp * 0.2;
        const h = g.pp * range(r, `${key}th${i}`, 0.25, 0.5);
        parts.push(
          <ellipse
            key={`t${i}`}
            cx={n1(x)}
            cy={n1(baseY + g.pp * 0.1 - h / 2)}
            rx={n1(h * 0.32)}
            ry={n1(h / 2)}
            fill={P.lit("#5E9E58", 0.32)}
          />,
        );
      }
    }
  } else {
    let x = g.x0;
    let i = 0;
    while (x < g.x1) {
      const w = g.pp * range(r, `${key}w${i}`, 0.25, 0.55);
      const h = g.pp * range(r, `${key}bh${i}`, 0.5, 1.6);
      const col = ["#8FA3BF", "#A7B5C9", "#7D8FAE"][i % 3] ?? "#8FA3BF";
      parts.push(
        <rect
          key={`b${i}`}
          x={n1(x)}
          y={n1(baseY - h)}
          width={n1(w)}
          height={n1(h + g.pp * 2)}
          fill={P.lit(col, 0.35)}
        />,
      );
      if (P.night) {
        const lit: string[] = [];
        for (let yy = baseY - h + g.u * 4; yy < baseY; yy += g.u * 5) {
          for (let xx = x + g.u * 3; xx < x + w - g.u * 3; xx += g.u * 5) {
            if (r(`${key}l${i}-${n1(xx)}-${n1(yy)}`) < 0.35)
              lit.push(`M${n1(xx)},${n1(yy)}h${n1(g.u * 2)}v${n1(g.u * 2.4)}h${n1(-g.u * 2)}Z`);
          }
        }
        parts.push(<path key={`l${i}`} d={lit.join("")} fill="#FFD27A" opacity={0.85} />);
      }
      x += w + g.pp * range(r, `${key}g${i}`, 0, 0.12);
      i++;
    }
  }
  return <g key={key}>{parts}</g>;
}
