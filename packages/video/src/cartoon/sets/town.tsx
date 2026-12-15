/** Built-up outdoor sets: ancient-city, village, market, modern-city. */
import React from "react";
import { buildSky, flame, hangingBanner, poleFlag, smoke } from "./anim";
import { hills, midStrip, mp, paving, terrain } from "./common";
import { INK, mixHex, n1, polyD, range, ridgeD, ridgePoints, ridgeY, type Pt } from "./kit";
import { bush, column, cypress, house, roundTree, type Ctx } from "./shapes";
import type { SetBuilder } from "./types";
import { cornerTufts } from "./nature";

const ink = (c: Ctx, w = 1) => ({
  stroke: INK,
  strokeWidth: n1(c.g.sw * w),
  strokeLinejoin: "round" as const,
  strokeLinecap: "round" as const,
});

/** Clay amphora with ink outline (foreground). */
function amphora(c: Ctx, key: string, x: number, base: number, h: number) {
  const { P } = c;
  const w = h * 0.5;
  const body = `M${n1(x - w * 0.18)},${n1(base - h * 0.86)}L${n1(x - w * 0.16)},${n1(base - h * 0.74)}C${n1(x - w * 0.62)},${n1(base - h * 0.66)} ${n1(x - w * 0.6)},${n1(base - h * 0.2)} ${n1(x - w * 0.12)},${n1(base)}L${n1(x + w * 0.12)},${n1(base)}C${n1(x + w * 0.6)},${n1(base - h * 0.2)} ${n1(x + w * 0.62)},${n1(base - h * 0.66)} ${n1(x + w * 0.16)},${n1(base - h * 0.74)}L${n1(x + w * 0.18)},${n1(base - h * 0.86)}Z`;
  return (
    <g key={key}>
      <path
        d={`M${n1(x - w * 0.18)},${n1(base - h * 0.8)}Q${n1(x - w * 0.5)},${n1(base - h * 0.84)} ${n1(x - w * 0.35)},${n1(base - h * 0.62)}M${n1(x + w * 0.18)},${n1(base - h * 0.8)}Q${n1(x + w * 0.5)},${n1(base - h * 0.84)} ${n1(x + w * 0.35)},${n1(base - h * 0.62)}`}
        fill="none"
        {...ink(c, 2.6)}
      />
      <path
        d={`M${n1(x - w * 0.18)},${n1(base - h * 0.8)}Q${n1(x - w * 0.5)},${n1(base - h * 0.84)} ${n1(x - w * 0.35)},${n1(base - h * 0.62)}M${n1(x + w * 0.18)},${n1(base - h * 0.8)}Q${n1(x + w * 0.5)},${n1(base - h * 0.84)} ${n1(x + w * 0.35)},${n1(base - h * 0.62)}`}
        fill="none"
        stroke={P.lit("#C8643E", 0)}
        strokeWidth={n1(c.g.sw * 1.1)}
        strokeLinecap="round"
      />
      <path d={body} fill={P.lit("#C8643E", 0)} {...ink(c)} />
      <path
        d={`M${n1(x + w * 0.12)},${n1(base - h * 0.7)}C${n1(x + w * 0.5)},${n1(base - h * 0.6)} ${n1(x + w * 0.5)},${n1(base - h * 0.2)} ${n1(x + w * 0.1)},${n1(base - h * 0.02)}L${n1(x + w * 0.02)},${n1(base - h * 0.02)}C${n1(x + w * 0.3)},${n1(base - h * 0.25)} ${n1(x + w * 0.3)},${n1(base - h * 0.55)} ${n1(x + w * 0.12)},${n1(base - h * 0.7)}Z`}
        fill={P.shd("#C8643E", 0)}
      />
      <rect
        x={n1(x - w * 0.42)}
        y={n1(base - h * 0.5)}
        width={n1(w * 0.84)}
        height={n1(h * 0.06)}
        fill={P.lit("#2E2430", 0)}
        opacity={0.75}
      />
      <ellipse
        cx={n1(x - w * 0.22)}
        cy={n1(base - h * 0.58)}
        rx={n1(w * 0.07)}
        ry={n1(h * 0.08)}
        fill={P.hi("#C8643E", 0)}
      />
      <rect
        x={n1(x - w * 0.24)}
        y={n1(base - h * 0.92)}
        width={n1(w * 0.48)}
        height={n1(h * 0.07)}
        rx={n1(h * 0.02)}
        fill={P.lit("#C8643E", 0)}
        {...ink(c)}
      />
    </g>
  );
}

/** Terracotta pot with a round shrub (foreground). */
function pottedShrub(c: Ctx, key: string, x: number, base: number, h: number, leaf = "#4E9A44") {
  const { P } = c;
  const pw = h * 0.42;
  return (
    <g key={key}>
      {bush(c, `${key}b`, x, base - h * 0.34, h * 0.75, h * 0.5, 0, { leaf, ink: true })}
      <path
        d={polyD([
          [x - pw / 2, base - h * 0.4],
          [x + pw / 2, base - h * 0.4],
          [x + pw * 0.38, base],
          [x - pw * 0.38, base],
        ])}
        fill={P.lit("#C8643E", 0)}
        {...ink(c)}
      />
      <path
        d={polyD([
          [x + pw * 0.15, base - h * 0.4],
          [x + pw / 2, base - h * 0.4],
          [x + pw * 0.38, base],
          [x + pw * 0.1, base],
        ])}
        fill={P.shd("#C8643E", 0)}
      />
      <rect
        x={n1(x - pw * 0.56)}
        y={n1(base - h * 0.46)}
        width={n1(pw * 1.12)}
        height={n1(h * 0.09)}
        rx={n1(h * 0.02)}
        fill={P.lit("#D27450", 0)}
        {...ink(c)}
      />
    </g>
  );
}

/* ---------------------------------------------------------------- ancient city */

export const ancientCity: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const hz = g.horizon;
  const stone = "#EDE3D0";
  // far: hills with cypresses, a colosseum and an aqueduct
  const a = hills(c, "fa", {
    base: hz + g.pp * 0.08,
    amp: g.pp * 0.4,
    step: g.W * 0.45,
    color: "#93AE78",
    d: 0.58,
  });
  const farParts: React.ReactNode[] = [a.node];
  const colX = g.cx - g.W * 0.3;
  const colW = g.pp * 1.35;
  const colH = g.pp * 0.46;
  const colB = hz + g.pp * 0.2;
  const tiers = 3;
  farParts.push(
    <rect
      key="co"
      x={n1(colX - colW / 2)}
      y={n1(colB - colH)}
      width={n1(colW)}
      height={n1(colH + g.pp * 0.3)}
      fill={P.lit("#E6CFA2", 0.45)}
    />,
  );
  farParts.push(
    <path
      key="cot"
      d={polyD([
        [colX - colW / 2, colB - colH],
        [colX - colW * 0.1, colB - colH - g.pp * 0.06],
        [colX + colW / 2, colB - colH + g.pp * 0.02],
        [colX + colW / 2, colB - colH],
      ])}
      fill={P.lit("#E6CFA2", 0.45)}
    />,
  );
  const arches: string[] = [];
  for (let t = 0; t < tiers; t++) {
    const th = colH / tiers;
    const n = 11;
    for (let i = 0; i < n; i++) {
      const aw = (colW / n) * 0.56;
      const ax = colX - colW / 2 + (colW / n) * (i + 0.5) - aw / 2;
      const ay = colB - colH + th * t + th * 0.22;
      const ah = th * 0.66;
      arches.push(
        `M${n1(ax)},${n1(ay + ah)}V${n1(ay + aw / 2)}A${n1(aw / 2)},${n1(aw / 2)} 0 0 1 ${n1(ax + aw)},${n1(ay + aw / 2)}V${n1(ay + ah)}Z`,
      );
    }
  }
  farParts.push(<path key="coa" d={arches.join("")} fill={P.shd("#B89A6E", 0.45)} />);
  farParts.push(
    <rect
      key="cos"
      x={n1(colX + colW * 0.3)}
      y={n1(colB - colH)}
      width={n1(colW * 0.2)}
      height={n1(colH + g.pp * 0.3)}
      fill={P.shd("#E6CFA2", 0.45)}
      opacity={0.5}
    />,
  );
  // aqueduct
  const aqY = hz - g.pp * 0.1;
  const aqH = g.pp * 0.34;
  const aqX0 = g.cx + g.W * 0.12;
  const span = g.pp * 0.22;
  const outer = `M${n1(aqX0)},${n1(aqY)}H${n1(g.x1)}V${n1(aqY + aqH + g.pp * 0.5)}H${n1(aqX0)}Z`;
  const holes: string[] = [];
  for (let x = aqX0 + span * 0.18; x + span * 0.64 < g.x1; x += span) {
    const w = span * 0.64;
    holes.push(
      `M${n1(x)},${n1(aqY + aqH + g.pp * 0.5)}V${n1(aqY + aqH * 0.28 + w / 2)}A${n1(w / 2)},${n1(w / 2)} 0 0 1 ${n1(x + w)},${n1(aqY + aqH * 0.28 + w / 2)}V${n1(aqY + aqH + g.pp * 0.5)}Z`,
    );
  }
  farParts.push(
    <path key="aq" d={outer + holes.join("")} fillRule="evenodd" fill={P.lit("#D9BF92", 0.42)} />,
  );
  farParts.push(
    <rect
      key="aqt"
      x={n1(aqX0)}
      y={n1(aqY)}
      width={n1(g.x1 - aqX0)}
      height={n1(aqH * 0.12)}
      fill={P.shd("#D9BF92", 0.42)}
    />,
  );
  const b = hills(c, "fb", {
    base: hz + g.pp * 0.3,
    amp: g.pp * 0.12,
    step: g.W * 0.4,
    color: "#9DB07A",
    d: 0.36,
  });
  farParts.push(b.node);
  for (let i = 0; i < 9; i++) {
    const x = range(r, `cy${i}`, g.x0, g.x1);
    farParts.push(
      cypress(c, `fc${i}`, x, ridgeY(b.pts, x) + g.pp * 0.03, g.pp * range(r, `cyh${i}`, 0.25, 0.4), 0.36),
    );
  }
  const far = <g>{farParts}</g>;

  // middle: temple on the right, insulae on the left, cypresses
  const base = g.midBase;
  const tW = M * 1.9;
  const tX = g.bandR + g.pp * 0.05;
  const stepsH = M * 0.14;
  const colHt = M * 1.2;
  const entH = M * 0.2;
  const pedH = M * 0.38;
  const tTop = base - stepsH - colHt - entH;
  const temple: React.ReactNode[] = [];
  temple.push(
    <rect
      key="cella"
      x={n1(tX - tW * 0.44)}
      y={n1(tTop + entH)}
      width={n1(tW * 0.88)}
      height={n1(colHt)}
      fill={P.shd("#B8A58A", 0.12)}
    />,
  );
  if (P.night)
    temple.push(
      <rect
        key="cellal"
        x={n1(tX - tW * 0.12)}
        y={n1(tTop + entH + colHt * 0.35)}
        width={n1(tW * 0.24)}
        height={n1(colHt * 0.65)}
        fill={P.glow("#FFC46A", 0.12)}
        opacity={0.8}
      />,
    );
  else
    temple.push(
      <rect
        key="celld"
        x={n1(tX - tW * 0.12)}
        y={n1(tTop + entH + colHt * 0.35)}
        width={n1(tW * 0.24)}
        height={n1(colHt * 0.65)}
        fill={P.shd("#7A6450", 0.12)}
      />,
    );
  for (let k = 0; k < 3; k++) {
    const sw = tW * (1.08 + k * 0.06);
    temple.push(
      <rect
        key={`st${k}`}
        x={n1(tX - sw / 2)}
        y={n1(base - stepsH + (k * stepsH) / 3)}
        width={n1(sw)}
        height={n1(stepsH / 3 + 4)}
        fill={k % 2 ? P.shd(stone, 0.12) : P.lit(stone, 0.12)}
      />,
    );
  }
  const nCol = 6;
  for (let i = 0; i < nCol; i++) {
    const x = tX - tW * 0.44 + (tW * 0.88 * i) / (nCol - 1);
    temple.push(column(c, `tc${i}`, x, base - stepsH, M * 0.17, colHt, stone, 0.12));
  }
  temple.push(
    <rect
      key="ent"
      x={n1(tX - tW * 0.52)}
      y={n1(tTop)}
      width={n1(tW * 1.04)}
      height={n1(entH)}
      fill={P.lit(stone, 0.12)}
    />,
  );
  temple.push(
    <rect
      key="ents"
      x={n1(tX - tW * 0.52)}
      y={n1(tTop + entH * 0.62)}
      width={n1(tW * 1.04)}
      height={n1(entH * 0.38)}
      fill={P.shd(stone, 0.12)}
    />,
  );
  temple.push(
    <path
      key="ped"
      d={polyD([
        [tX - tW * 0.56, tTop + 2],
        [tX, tTop - pedH],
        [tX + tW * 0.56, tTop + 2],
      ])}
      fill={P.lit(stone, 0.12)}
    />,
  );
  temple.push(
    <path
      key="pedi"
      d={polyD([
        [tX - tW * 0.44, tTop - pedH * 0.12],
        [tX, tTop - pedH * 0.8],
        [tX + tW * 0.44, tTop - pedH * 0.12],
      ])}
      fill={P.shd(stone, 0.12)}
    />,
  );
  temple.push(
    <path
      key="pedr"
      d={polyD([
        [tX, tTop - pedH],
        [tX + tW * 0.56, tTop + 2],
        [tX + tW * 0.62, tTop + 2],
        [tX + tW * 0.04, tTop - pedH - M * 0.02],
      ])}
      fill={P.lit("#C8664A", 0.12)}
    />,
  );
  temple.push(
    <circle
      key="pedo"
      cx={n1(tX)}
      cy={n1(tTop - pedH * 0.35)}
      r={n1(pedH * 0.16)}
      fill={P.lit("#D7B45A", 0.12)}
    />,
  );
  const insulae = [
    house(
      c,
      "in1",
      {
        x: g.bandL + g.pp * 0.12 - M * 1.25,
        base,
        w: M * 1.25,
        h: M * 1.35,
        wall: "#E7B886",
        roof: { kind: "hip", color: "#C0583E", h: M * 0.32 },
        win: { cols: 3, rows: 2, w: M * 0.14, h: M * 0.2 },
        winBottom: M * 0.4,
        door: { w: M * 0.3, h: M * 0.5, color: "#7A4E36", arch: true },
        side: M * 0.12,
      },
      0.12,
    ),
    house(
      c,
      "in2",
      {
        x: g.bandL + g.pp * 0.12 - M * 2.6,
        base,
        w: M * 1.2,
        h: M * 1.9,
        wall: "#D98F68",
        roof: { kind: "hip", color: "#B54E36", h: M * 0.3 },
        win: { cols: 3, rows: 3, w: M * 0.13, h: M * 0.18 },
        side: M * 0.12,
      },
      0.12,
    ),
    house(
      c,
      "in3",
      {
        x: g.x1 - g.W * 0.02 - M * 1.3,
        base,
        w: M * 1.3,
        h: M * 1.5,
        wall: "#E4C29A",
        roof: { kind: "hip", color: "#C0583E", h: M * 0.3 },
        win: { cols: 3, rows: 2, w: M * 0.14, h: M * 0.2 },
        side: M * 0.12,
      },
      0.12,
    ),
    house(
      c,
      "in4",
      {
        x: g.x0 + g.W * 0.02,
        base,
        w: M * 1.4,
        h: M * 1.6,
        wall: "#E7B886",
        roof: { kind: "hip", color: "#C0583E", h: M * 0.32 },
        win: { cols: 3, rows: 2, w: M * 0.14, h: M * 0.2 },
        side: M * 0.12,
      },
      0.12,
    ),
  ];
  const trees = [
    cypress(c, "mc1", g.bandL + g.pp * 0.2, base + 2, M * 1.7, 0.12),
    cypress(c, "mc2", tX - tW * 0.68, base + 2, M * 1.5, 0.12),
    cypress(c, "mc3", tX + tW * 0.75, base + 2, M * 1.8, 0.12),
  ];
  // low wall of the forum behind the actors
  const wallY = base - M * 0.32;
  const midStatic = (
    <g>
      {midStrip(c, "ms", "#E0CFAE", 0.12, { wavy: false })}
      {insulae.map((h) => h.node)}
      <rect
        x={n1(g.x0)}
        y={n1(wallY)}
        width={n1(g.x1 - g.x0)}
        height={n1(M * 0.35)}
        fill={P.lit("#E3D3B5", 0.12)}
      />
      <rect
        x={n1(g.x0)}
        y={n1(wallY)}
        width={n1(g.x1 - g.x0)}
        height={n1(M * 0.05)}
        fill={P.hi("#E3D3B5", 0.12)}
      />
      {trees}
      {temple}
    </g>
  );
  const bannerXs = [tX - tW * 0.26, tX + tW * 0.26];
  const brazier = [tX - tW * 0.62, tX + tW * 0.62];
  const mid = (f: number, fps: number) => (
    <>
      {midStatic}
      {bannerXs.map((x, i) =>
        hangingBanner(
          c,
          `bn${i}`,
          x,
          tTop + entH + M * 0.02,
          M * 0.22,
          M * 0.62,
          accent,
          f + i * 13,
          fps,
          0.12,
          { emblem: "#E8C45A" },
        ),
      )}
      {P.night || P.sunset
        ? brazier.map((x, i) => (
            <g key={`br${i}`}>
              <path
                d={polyD([
                  [x - M * 0.08, base + 3],
                  [x, base - M * 0.42],
                  [x + M * 0.08, base + 3],
                ])}
                fill="none"
                stroke={P.shd("#5A4A3A", 0.12)}
                strokeWidth={n1(M * 0.025)}
              />
              <path
                d={`M${n1(x - M * 0.1)},${n1(base - M * 0.44)}Q${n1(x)},${n1(base - M * 0.34)} ${n1(x + M * 0.1)},${n1(base - M * 0.44)}Z`}
                fill={P.shd("#9A7A4A", 0.12)}
              />
              {flame(c, `bf${i}`, x, base - M * 0.44, M * 0.24, f, fps)}
            </g>
          ))
        : null}
    </>
  );
  const ground = paving(c, "pv", { color: "#DCCBA8", tile: 0.6, rows: 6 });
  const s = g.pp * 0.42;
  const fore = (
    <g>
      {pottedShrub(c, "ps", g.pp * 0.08, g.H + g.pp * 0.05, s, "#5C9A48")}
      {amphora(c, "am", g.W - g.pp * 0.1, g.H + g.pp * 0.06, s * 0.95)}
    </g>
  );
  return { sky: buildSky(c, { clouds: 3 }), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- village */

export const village: SetBuilder = (c) => {
  const { g, P, r } = c;
  const M = mp(c);
  const hz = g.horizon;
  const a = hills(c, "fa", {
    base: hz + g.pp * 0.06,
    amp: g.pp * 0.4,
    step: g.W * 0.45,
    color: "#7DAA6E",
    d: 0.58,
  });
  // distant church on a hill, small roofs
  const chX = g.cx + g.W * 0.12;
  const chY = ridgeY(a.pts, chX) + g.pp * 0.06;
  const farParts: React.ReactNode[] = [a.node];
  farParts.push(
    <rect
      key="chb"
      x={n1(chX - g.pp * 0.2)}
      y={n1(chY - g.pp * 0.16)}
      width={n1(g.pp * 0.36)}
      height={n1(g.pp * 0.3)}
      fill={P.lit("#D8D0C2", 0.5)}
    />,
  );
  farParts.push(
    <path
      key="chr"
      d={polyD([
        [chX - g.pp * 0.22, chY - g.pp * 0.16],
        [chX - g.pp * 0.02, chY - g.pp * 0.27],
        [chX + g.pp * 0.18, chY - g.pp * 0.16],
      ])}
      fill={P.lit("#9A5A48", 0.5)}
    />,
  );
  farParts.push(
    <rect
      key="cht"
      x={n1(chX + g.pp * 0.08)}
      y={n1(chY - g.pp * 0.4)}
      width={n1(g.pp * 0.1)}
      height={n1(g.pp * 0.3)}
      fill={P.lit("#D8D0C2", 0.5)}
    />,
  );
  farParts.push(
    <path
      key="chs"
      d={polyD([
        [chX + g.pp * 0.07, chY - g.pp * 0.4],
        [chX + g.pp * 0.13, chY - g.pp * 0.58],
        [chX + g.pp * 0.19, chY - g.pp * 0.4],
      ])}
      fill={P.lit("#6E5A70", 0.5)}
    />,
  );
  const b = hills(c, "fb", {
    base: hz + g.pp * 0.3,
    amp: g.pp * 0.14,
    step: g.W * 0.38,
    color: "#86B762",
    d: 0.34,
  });
  farParts.push(b.node);
  for (let i = 0; i < 14; i++) {
    const x = range(r, `vt${i}`, g.x0, g.x1);
    farParts.push(
      roundTree(c, `vt${i}`, x, ridgeY(b.pts, x) + g.pp * 0.03, g.pp * range(r, `vth${i}`, 0.14, 0.22), 0.34),
    );
  }
  const far = <g>{farParts}</g>;
  // middle: half-timbered cottages with chimneys
  const base = g.midBase;
  const specs = [
    {
      x: g.bandL + g.pp * 0.1 - M * 1.25,
      w: M * 1.25,
      h: M * 1.05,
      wall: "#F1E6D0",
      timber: "#6E4A33",
      roof: "#A4523C",
      kind: "gable" as const,
    },
    {
      x: g.bandL + g.pp * 0.1 - M * 2.55,
      w: M * 1.15,
      h: M * 1.25,
      wall: "#E9D7B4",
      timber: "#7A5236",
      roof: "#8E6A44",
      kind: "gable" as const,
    },
    {
      x: g.cx - M * 0.55,
      w: M * 1.1,
      h: M * 0.7,
      wall: "#E8DDC8",
      timber: undefined,
      roof: "#C9A15A",
      kind: "hip" as const,
      back: true,
    },
    {
      x: g.bandR - g.pp * 0.1,
      w: M * 1.3,
      h: M * 1.0,
      wall: "#F3E9D6",
      timber: "#6E4A33",
      roof: "#C9A15A",
      kind: "hip" as const,
    },
    {
      x: g.bandR - g.pp * 0.1 + M * 1.55,
      w: M * 1.15,
      h: M * 1.2,
      wall: "#EAD9BC",
      timber: "#7A5236",
      roof: "#A4523C",
      kind: "gable" as const,
    },
    {
      x: g.x0 + g.W * 0.02,
      w: M * 1.2,
      h: M * 1.1,
      wall: "#F1E6D0",
      timber: "#6E4A33",
      roof: "#8E6A44",
      kind: "gable" as const,
    },
    {
      x: g.x1 - g.W * 0.03 - M * 1.2,
      w: M * 1.2,
      h: M * 1.0,
      wall: "#E9D7B4",
      timber: "#7A5236",
      roof: "#A4523C",
      kind: "gable" as const,
    },
  ];
  const chimneys: Pt[] = [];
  const houses = specs.map((s, i) => {
    const hb = s.back ? base - M * 0.22 : base;
    const hs = house(
      c,
      `vh${i}`,
      {
        x: s.x,
        base: hb,
        w: s.w,
        h: s.h,
        wall: s.wall,
        timber: s.timber,
        roof: { kind: s.kind, color: s.roof, h: s.kind === "gable" ? M * 0.62 : M * 0.4, overhang: M * 0.08 },
        win: { cols: 2, rows: 1, w: M * 0.18, h: M * 0.2, shutters: i % 2 ? "#5E7FA0" : "#6E8A4E" },
        winTop: s.h * 0.15,
        winBottom: s.h * 0.45,
        door: { w: M * 0.24, h: M * 0.42, color: "#6E4A33", x: s.x + s.w * (i % 2 ? 0.62 : 0.14) },
        chimney: true,
        side: M * 0.1,
      },
      s.back ? 0.2 : 0.12,
    );
    if (hs.chimney) chimneys.push(hs.chimney);
    return hs.node;
  });
  const well = (() => {
    const x = g.bandR + g.pp * 0.02 - M * 0.6;
    const w = M * 0.42;
    return (
      <g key="well">
        <rect
          x={n1(x - w / 2)}
          y={n1(base - M * 0.3)}
          width={n1(w)}
          height={n1(M * 0.3 + 4)}
          fill={P.lit("#A8A29A", 0.12)}
        />
        <rect
          x={n1(x + w * 0.15)}
          y={n1(base - M * 0.3)}
          width={n1(w * 0.35)}
          height={n1(M * 0.3 + 4)}
          fill={P.shd("#A8A29A", 0.12)}
        />
        <rect
          x={n1(x - w * 0.45)}
          y={n1(base - M * 0.72)}
          width={n1(M * 0.04)}
          height={n1(M * 0.42)}
          fill={P.shd("#6E4A33", 0.12)}
        />
        <rect
          x={n1(x + w * 0.45 - M * 0.04)}
          y={n1(base - M * 0.72)}
          width={n1(M * 0.04)}
          height={n1(M * 0.42)}
          fill={P.shd("#6E4A33", 0.12)}
        />
        <path
          d={polyD([
            [x - w * 0.65, base - M * 0.7],
            [x, base - M * 0.92],
            [x + w * 0.65, base - M * 0.7],
          ])}
          fill={P.lit("#A4523C", 0.12)}
        />
      </g>
    );
  })();
  const midStatic = (
    <g>
      {midStrip(c, "ms", "#8CBF62", 0.12)}
      {roundTree(c, "vt1", g.cx - M * 1.0, base - M * 0.15, M * 1.6, 0.16)}
      {roundTree(c, "vt2", g.cx + M * 1.0, base - M * 0.12, M * 1.4, 0.16)}
      {houses}
      {well}
      {bush(c, "vb1", g.bandL + g.pp * 0.25, base + 2, M * 0.7, M * 0.28, 0.12, { flowers: "#F0A0B0" })}
      {bush(c, "vb2", g.bandR - g.pp * 0.3, base + 2, M * 0.6, M * 0.26, 0.12, { flowers: "#FFFFFF" })}
    </g>
  );
  const mid = (f: number, fps: number) => (
    <>
      {midStatic}
      {chimneys.map(([x, y], i) =>
        smoke(c, `sm${i}`, x, y, M * 0.07, f + i * 31, fps, 0.15, { rise: M * 1.1 }),
      )}
    </>
  );
  const ground = terrain(c, "gr", {
    color: "#8CC264",
    near: "#72AE4E",
    path: "#CFAE7C",
    tufts: "#6AAE4C",
    stones: "#A29C92",
  });
  const fore = (() => {
    const s = g.pp * 0.34;
    const x = g.W - g.pp * 0.02;
    const y = g.H + g.pp * 0.05;
    return (
      <g>
        {cornerTufts(c, "#64AA48")}
        <g>
          <path
            d={`M${n1(x - s * 0.36)},${n1(y)}L${n1(x - s * 0.4)},${n1(y - s * 0.75)}Q${n1(x)},${n1(y - s * 0.82)} ${n1(x + s * 0.4)},${n1(y - s * 0.75)}L${n1(x + s * 0.36)},${n1(y)}Z`}
            fill={P.lit("#A8743E", 0)}
            {...ink(c)}
          />
          <path
            d={`M${n1(x + s * 0.05)},${n1(y)}L${n1(x + s * 0.05)},${n1(y - s * 0.79)}Q${n1(x + s * 0.3)},${n1(y - s * 0.78)} ${n1(x + s * 0.4)},${n1(y - s * 0.75)}L${n1(x + s * 0.36)},${n1(y)}Z`}
            fill={P.shd("#A8743E", 0)}
          />
          <ellipse
            cx={n1(x)}
            cy={n1(y - s * 0.76)}
            rx={n1(s * 0.4)}
            ry={n1(s * 0.08)}
            fill={P.shd("#8A5A30", 0)}
            {...ink(c)}
          />
          <path
            d={`M${n1(x - s * 0.39)},${n1(y - s * 0.55)}Q${n1(x)},${n1(y - s * 0.6)} ${n1(x + s * 0.39)},${n1(y - s * 0.55)}M${n1(x - s * 0.37)},${n1(y - s * 0.2)}Q${n1(x)},${n1(y - s * 0.24)} ${n1(x + s * 0.37)},${n1(y - s * 0.2)}`}
            fill="none"
            stroke={INK}
            strokeWidth={n1(g.sw * 1.6)}
          />
        </g>
      </g>
    );
  })();
  return { sky: buildSky(c), far, mid, ground, fore };
};

/* ---------------------------------------------------------------- market */

/** A market stall: counter, posts, striped scalloped awning, goods. */
function stall(
  c: Ctx,
  key: string,
  x: number,
  base: number,
  w: number,
  M: number,
  stripe: string,
  goods: string[],
  d: number,
) {
  const { P, r } = c;
  const counterH = M * 0.42;
  const postH = M * 1.15;
  const awnY = base - postH;
  const awnH = M * 0.26;
  const parts: React.ReactNode[] = [];
  parts.push(
    <rect
      key="bk"
      x={n1(x + w * 0.04)}
      y={n1(awnY)}
      width={n1(w * 0.92)}
      height={n1(postH - counterH)}
      fill={P.shd("#7A5A40", d)}
    />,
  );
  parts.push(
    <rect
      key="p1"
      x={n1(x)}
      y={n1(awnY)}
      width={n1(M * 0.05)}
      height={n1(postH + 4)}
      fill={P.lit("#8A6444", d)}
    />,
  );
  parts.push(
    <rect
      key="p2"
      x={n1(x + w - M * 0.05)}
      y={n1(awnY)}
      width={n1(M * 0.05)}
      height={n1(postH + 4)}
      fill={P.shd("#8A6444", d)}
    />,
  );
  // goods heaped on the counter
  const n = Math.max(4, Math.round(w / (M * 0.12)));
  for (let i = 0; i < n; i++) {
    const gx = x + w * 0.08 + (w * 0.84 * (i + 0.5)) / n;
    const col = goods[i % goods.length] ?? "#E0533E";
    const rad = M * 0.055 * (0.85 + 0.3 * r(`${key}g${i}`));
    parts.push(
      <circle
        key={`g${i}`}
        cx={n1(gx)}
        cy={n1(base - counterH - rad * 0.7)}
        r={n1(rad)}
        fill={P.lit(col, d)}
      />,
    );
    parts.push(
      <circle
        key={`g2${i}`}
        cx={n1(gx + M * 0.05)}
        cy={n1(base - counterH - rad * 1.9)}
        r={n1(rad * 0.9)}
        fill={P.shd(col, d)}
      />,
    );
  }
  parts.push(
    <rect
      key="c"
      x={n1(x - M * 0.04)}
      y={n1(base - counterH)}
      width={n1(w + M * 0.08)}
      height={n1(counterH + 4)}
      fill={P.lit("#B98656", d)}
    />,
  );
  parts.push(
    <rect
      key="ct"
      x={n1(x - M * 0.06)}
      y={n1(base - counterH)}
      width={n1(w + M * 0.12)}
      height={n1(M * 0.05)}
      fill={P.hi("#B98656", d)}
    />,
  );
  parts.push(
    <rect
      key="cs"
      x={n1(x + w * 0.7)}
      y={n1(base - counterH + M * 0.05)}
      width={n1(w * 0.3 + M * 0.04)}
      height={n1(counterH)}
      fill={P.shd("#B98656", d)}
    />,
  );
  parts.push(
    <path
      key="cl"
      d={`M${n1(x)},${n1(base - counterH * 0.5)}H${n1(x + w)}`}
      stroke={P.shd("#B98656", d)}
      strokeWidth={n1(M * 0.02)}
    />,
  );
  // awning: stripes + scallops
  const stripes = 7;
  const sw = (w + M * 0.2) / stripes;
  const ax = x - M * 0.1;
  for (let i = 0; i < stripes; i++) {
    const col = i % 2 ? "#F6F1E6" : stripe;
    const sx = ax + i * sw;
    parts.push(
      <path
        key={`aw${i}`}
        d={`M${n1(sx + sw * 0.15)},${n1(awnY - awnH * 0.7)}L${n1(sx + sw * 0.85 + sw * 0.15)},${n1(awnY - awnH * 0.7)}L${n1(sx + sw)},${n1(awnY + awnH * 0.3)}A${n1(sw / 2)},${n1(sw / 2)} 0 0 1 ${n1(sx)},${n1(awnY + awnH * 0.3)}Z`}
        fill={P.lit(col, d)}
      />,
    );
  }
  parts.push(
    <rect
      key="aws"
      x={n1(ax)}
      y={n1(awnY + awnH * 0.25)}
      width={n1(w + M * 0.2)}
      height={n1(M * 0.025)}
      fill={P.shd(stripe, d)}
      opacity={0.6}
    />,
  );
  return <g key={key}>{parts}</g>;
}

export const market: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: old town roofs, domes and towers
  const farParts: React.ReactNode[] = [];
  const a = hills(c, "fa", {
    base: hz + g.pp * 0.02,
    amp: g.pp * 0.3,
    step: g.W * 0.5,
    color: "#9AAE80",
    d: 0.6,
  });
  farParts.push(a.node);
  let x = g.x0;
  let i = 0;
  while (x < g.x1) {
    const w = g.pp * range(r, `tw${i}`, 0.3, 0.6);
    const h = g.pp * range(r, `th${i}`, 0.3, 0.75);
    const col = ["#E3C9A2", "#D9B48C", "#E8D6B8"][i % 3] ?? "#E3C9A2";
    const bb = hz + g.pp * 0.3;
    farParts.push(
      <rect
        key={`tb${i}`}
        x={n1(x)}
        y={n1(bb - h)}
        width={n1(w)}
        height={n1(h + g.pp * 0.5)}
        fill={P.lit(col, 0.42)}
      />,
    );
    const kind = r(`tk${i}`);
    if (kind < 0.18)
      farParts.push(
        <path
          key={`td${i}`}
          d={`M${n1(x + w * 0.1)},${n1(bb - h + 1)}A${n1(w * 0.4)},${n1(w * 0.4)} 0 0 1 ${n1(x + w * 0.9)},${n1(bb - h + 1)}Z`}
          fill={P.lit("#6AA0A8", 0.42)}
        />,
      );
    else if (kind < 0.3)
      farParts.push(
        <rect
          key={`tt${i}`}
          x={n1(x + w * 0.35)}
          y={n1(bb - h - g.pp * 0.35)}
          width={n1(w * 0.3)}
          height={n1(g.pp * 0.36)}
          fill={P.lit(col, 0.42)}
        />,
      );
    else
      farParts.push(
        <path
          key={`tr${i}`}
          d={polyD([
            [x - w * 0.04, bb - h + 1],
            [x + w / 2, bb - h - g.pp * 0.12],
            [x + w * 1.04, bb - h + 1],
          ])}
          fill={P.lit("#B8664A", 0.42)}
        />,
      );
    x += w + g.pp * range(r, `tg${i}`, -0.05, 0.06);
    i++;
  }
  const far = <g>{farParts}</g>;
  // middle: building backs + stalls left/right + one at the back centre, bunting
  const base = g.midBase;
  const back = [
    house(
      c,
      "mb1",
      {
        x: g.x0,
        base,
        w: g.bandL + g.pp * 0.1 - g.x0,
        h: M * 1.55,
        wall: "#EBD9BA",
        roof: { kind: "flat", color: "#C9B08A", h: M * 0.06 },
        win: { cols: 5, rows: 2, w: M * 0.16, h: M * 0.22, arch: true },
        winBottom: M * 0.75,
        side: M * 0.08,
      },
      0.16,
    ),
    house(
      c,
      "mb2",
      {
        x: g.bandR - g.pp * 0.1,
        base,
        w: g.x1 - g.bandR + g.pp * 0.1,
        h: M * 1.4,
        wall: "#E5C9A4",
        roof: { kind: "flat", color: "#C9A880", h: M * 0.06 },
        win: { cols: 6, rows: 2, w: M * 0.16, h: M * 0.22, arch: true },
        winBottom: M * 0.75,
        side: M * 0.08,
      },
      0.16,
    ),
  ];
  const stalls = [
    stall(
      c,
      "s1",
      g.bandL - g.pp * 0.05 - M * 1.25,
      base,
      M * 1.2,
      M,
      "#D9463A",
      ["#E0533E", "#F2B33D", "#7DB843"],
      0.12,
    ),
    stall(
      c,
      "s2",
      g.cx - M * 0.6,
      base - M * 0.18,
      M * 1.2,
      M * 0.85,
      accent,
      ["#F2B33D", "#E8764A", "#B8D45A"],
      0.2,
    ),
    stall(
      c,
      "s3",
      g.bandR + g.pp * 0.05,
      base,
      M * 1.25,
      M,
      "#3E8F6A",
      ["#7A4AA0", "#E0533E", "#F2D45A"],
      0.12,
    ),
    stall(
      c,
      "s4",
      g.bandL - g.pp * 0.05 - M * 2.7,
      base,
      M * 1.2,
      M,
      "#3E6AB0",
      ["#E8764A", "#7DB843"],
      0.12,
    ),
    stall(
      c,
      "s5",
      g.bandR + g.pp * 0.05 + M * 1.5,
      base,
      M * 1.2,
      M,
      "#D9A53A",
      ["#E0533E", "#7DB843"],
      0.12,
    ),
  ];
  const lineY = base - M * 1.6;
  const ropeX0 = g.x0;
  const ropeX1 = g.x1;
  const midStatic = (
    <g>
      {midStrip(c, "ms", "#D8C3A0", 0.14, { wavy: false })}
      {back.map((h) => h.node)}
      {stalls}
    </g>
  );
  const flagsN = Math.round((ropeX1 - ropeX0) / (M * 0.28));
  const flagCols = [accent, "#F2C94C", "#F6F1E6", "#3E8F6A", "#D9463A"];
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    const sag = M * 0.25;
    const seg = (ropeX1 - ropeX0) / 4;
    const ropeY = (px: number) => {
      const k = mod1((px - ropeX0) / seg);
      return lineY + Math.sin(k * Math.PI) * sag + Math.sin(t * 1.1) * M * 0.015;
    };
    const flags: React.ReactNode[] = [];
    for (let k = 0; k < flagsN; k++) {
      const fx = ropeX0 + (k + 0.5) * ((ropeX1 - ropeX0) / flagsN);
      const fy = ropeY(fx);
      const sway = Math.sin(t * 2.2 + k * 0.7) * M * 0.025;
      const fw = M * 0.09;
      flags.push(
        <path
          key={k}
          d={polyD([
            [fx - fw, fy],
            [fx + fw, fy],
            [fx + sway, fy + M * 0.17],
          ])}
          fill={P.lit(flagCols[k % flagCols.length] ?? accent, 0.12)}
        />,
      );
    }
    const rope: string[] = [];
    for (let px = ropeX0; px <= ropeX1; px += M * 0.1) rope.push(`${n1(px)},${n1(ropeY(px))}`);
    const lanterns =
      P.night || P.sunset
        ? [g.bandL - g.pp * 0.05, g.cx + M * 0.7, g.bandR + g.pp * 0.2].map((lx, k) => {
            const ly = ropeY(lx) + M * 0.1;
            const k2 = 1 + 0.06 * Math.sin(t * 5 + k);
            return (
              <g key={`ln${k}`}>
                <circle
                  cx={n1(lx)}
                  cy={n1(ly + M * 0.1)}
                  r={n1(M * 0.42 * k2)}
                  fill={`url(#${c.uid}-gw)`}
                  opacity={P.night ? 0.8 : 0.45}
                />
                <rect
                  x={n1(lx - M * 0.06)}
                  y={n1(ly)}
                  width={n1(M * 0.12)}
                  height={n1(M * 0.18)}
                  rx={n1(M * 0.04)}
                  fill={P.glow("#FFB347", 0.1)}
                />
              </g>
            );
          })
        : null;
    return (
      <>
        {midStatic}
        <polyline
          points={rope.join(" ")}
          fill="none"
          stroke={P.shd("#5A4A3A", 0.12)}
          strokeWidth={n1(M * 0.015)}
        />
        {flags}
        {lanterns}
      </>
    );
  };
  const ground = paving(c, "pv", { color: "#C9B391", tile: 0.28, rows: 10, jointA: 0.45 });
  const basket = (bx: number, by: number, s: number, fruit: string, key: string) => (
    <g key={key}>
      {[0, 1, 2, 3, 4].map((k) => (
        <circle
          key={k}
          cx={n1(bx + (k - 2) * s * 0.17)}
          cy={n1(by - s * 0.42 - (k % 2) * s * 0.08)}
          r={n1(s * 0.13)}
          fill={P.lit(fruit, 0)}
          {...ink(c, 0.8)}
        />
      ))}
      <path
        d={polyD([
          [bx - s * 0.5, by - s * 0.42],
          [bx + s * 0.5, by - s * 0.42],
          [bx + s * 0.4, by],
          [bx - s * 0.4, by],
        ])}
        fill={P.lit("#C99A5A", 0)}
        {...ink(c)}
      />
      <path
        d={`M${n1(bx - s * 0.46)},${n1(by - s * 0.28)}H${n1(bx + s * 0.46)}M${n1(bx - s * 0.43)},${n1(by - s * 0.14)}H${n1(bx + s * 0.43)}`}
        stroke={P.shd("#C99A5A", 0)}
        strokeWidth={n1(g.sw)}
      />
    </g>
  );
  const s = g.pp * 0.38;
  const fore = (
    <g>
      {basket(g.pp * 0.06, g.H + g.pp * 0.05, s, "#E0533E", "b1")}
      {basket(g.W - g.pp * 0.04, g.H + g.pp * 0.06, s * 1.05, "#F2B33D", "b2")}
    </g>
  );
  return { sky: buildSky(c, { clouds: 3 }), far, mid, ground, fore };
};

const mod1 = (v: number) => v - Math.floor(v);

/* ---------------------------------------------------------------- modern city */

export const modernCity: SetBuilder = (c) => {
  const { g, P, r, accent } = c;
  const M = mp(c);
  const hz = g.horizon;
  // far: skyscraper skyline
  const farParts: React.ReactNode[] = [];
  let x = g.x0;
  let i = 0;
  const skyBase = hz + g.pp * 0.35;
  while (x < g.x1) {
    const w = g.pp * range(r, `sw${i}`, 0.28, 0.6);
    const tall = r(`sk${i}`);
    const h = Math.min(g.gy * 0.85, g.pp * (0.6 + tall * 1.8));
    const col = ["#8EA3C2", "#A2B3CC", "#7C92B4", "#98A8C4"][i % 4] ?? "#8EA3C2";
    const d = 0.45 + (i % 2) * 0.08;
    farParts.push(
      <rect
        key={`b${i}`}
        x={n1(x)}
        y={n1(skyBase - h)}
        width={n1(w)}
        height={n1(h + g.pp)}
        fill={P.lit(col, d)}
      />,
    );
    farParts.push(
      <rect
        key={`bs${i}`}
        x={n1(x + w * 0.72)}
        y={n1(skyBase - h)}
        width={n1(w * 0.28)}
        height={n1(h + g.pp)}
        fill={P.shd(col, d)}
      />,
    );
    if (tall > 0.75)
      farParts.push(
        <rect
          key={`an${i}`}
          x={n1(x + w * 0.45)}
          y={n1(skyBase - h - g.pp * 0.2)}
          width={n1(g.u * 0.6)}
          height={n1(g.pp * 0.2)}
          fill={P.shd(col, d)}
        />,
      );
    // window strips
    const strips: string[] = [];
    for (let yy = skyBase - h + g.u * 3; yy < skyBase; yy += g.u * 4.5)
      strips.push(`M${n1(x + w * 0.1)},${n1(yy)}H${n1(x + w * 0.66)}`);
    farParts.push(
      <path
        key={`bw${i}`}
        d={strips.join("")}
        stroke={P.night ? "#FFD27A" : P.hi(col, d)}
        strokeWidth={n1(g.u * 1.2)}
        strokeDasharray={P.night ? `${n1(g.u * 2)} ${n1(g.u * 3)}` : undefined}
        opacity={P.night ? 0.55 : 0.5}
      />,
    );
    x += w + g.pp * range(r, `sg${i}`, -0.04, 0.08);
    i++;
  }
  const far = <g>{farParts}</g>;
  // middle: shopfronts and apartment blocks across the street, street trees, lamps
  const base = g.midBase;
  const blocks: React.ReactNode[] = [];
  const lamps: Pt[] = [];
  const facade = [
    { w: 1.5, h: 2.4, wall: "#E7D8C3", awning: "#D9463A" },
    { w: 1.3, h: 1.9, wall: "#C9D4DE", awning: accent },
    { w: 1.6, h: 2.8, wall: "#D8B9A0", awning: "#3E8F6A" },
    { w: 1.2, h: 2.1, wall: "#EDE6D6", awning: "#3E6AB0" },
  ];
  let bx = g.x0;
  let k = 0;
  while (bx < g.x1) {
    const f = facade[k % facade.length]!;
    const w = M * f.w;
    const h = M * f.h;
    const behind = bx + w > g.bandL + M * 0.4 && bx < g.bandR - M * 0.4;
    const hh = behind ? h * 0.8 : h;
    const d = 0.12;
    blocks.push(
      <rect
        key={`fs${k}`}
        x={n1(bx + w)}
        y={n1(base - hh + M * 0.05)}
        width={n1(M * 0.06)}
        height={n1(hh)}
        fill={P.shd(f.wall, d)}
      />,
    );
    blocks.push(
      <rect
        key={`f${k}`}
        x={n1(bx)}
        y={n1(base - hh)}
        width={n1(w)}
        height={n1(hh + 4)}
        fill={P.lit(f.wall, d)}
      />,
    );
    blocks.push(
      <rect
        key={`fc${k}`}
        x={n1(bx - M * 0.02)}
        y={n1(base - hh)}
        width={n1(w + M * 0.04)}
        height={n1(M * 0.07)}
        fill={P.shd(f.wall, d)}
      />,
    );
    // upper windows
    const cols = Math.max(2, Math.round(w / (M * 0.38)));
    const rows = Math.max(1, Math.floor((hh - M * 0.95) / (M * 0.42)));
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const wx = bx + (w / cols) * (col + 0.5) - M * 0.1;
        const wy = base - hh + M * 0.2 + row * M * 0.42;
        blocks.push(
          <rect
            key={`w${k}-${row}-${col}`}
            x={n1(wx)}
            y={n1(wy)}
            width={n1(M * 0.2)}
            height={n1(M * 0.26)}
            fill={P.win(r(`mw${k}${row}${col}`), d)}
          />,
        );
        blocks.push(
          <rect
            key={`ws${k}-${row}-${col}`}
            x={n1(wx - M * 0.02)}
            y={n1(wy + M * 0.26)}
            width={n1(M * 0.24)}
            height={n1(M * 0.03)}
            fill={P.shd(f.wall, d)}
          />,
        );
      }
    }
    // shopfront
    const sy = base - M * 0.62;
    blocks.push(
      <rect
        key={`sf${k}`}
        x={n1(bx + w * 0.08)}
        y={n1(sy)}
        width={n1(w * 0.84)}
        height={n1(M * 0.62 + 4)}
        fill={P.night ? P.glow("#FFDFA0", d) : P.win(0.2, d)}
        opacity={P.night ? 0.85 : 1}
      />,
    );
    blocks.push(
      <rect
        key={`sfd${k}`}
        x={n1(bx + w * 0.62)}
        y={n1(sy + M * 0.08)}
        width={n1(w * 0.2)}
        height={n1(M * 0.54 + 4)}
        fill={P.shd("#5A6A7A", d)}
      />,
    );
    blocks.push(
      <path
        key={`sfa${k}`}
        d={polyD([
          [bx + w * 0.04, sy - M * 0.14],
          [bx + w * 0.96, sy - M * 0.14],
          [bx + w, sy + M * 0.02],
          [bx, sy + M * 0.02],
        ])}
        fill={P.lit(f.awning, d)}
      />,
    );
    blocks.push(
      <rect
        key={`sfs${k}`}
        x={n1(bx + w * 0.2)}
        y={n1(sy - M * 0.3)}
        width={n1(w * 0.6)}
        height={n1(M * 0.12)}
        rx={n1(M * 0.03)}
        fill={P.lit(k % 2 ? "#2E3440" : "#F6F1E6", d)}
      />,
    );
    lamps.push([bx + w + M * 0.03, base]);
    bx += w + M * 0.06;
    k++;
  }
  const trees = [g.bandL - g.pp * 0.02, g.bandR + g.pp * 0.02, g.x0 + g.W * 0.06, g.x1 - g.W * 0.06].map(
    (tx, j) => roundTree(c, `st${j}`, tx, base + 2, M * 1.25, 0.1, { leaf: "#5AA048" }),
  );
  const lampXs = [g.bandL + g.pp * 0.25, g.bandR - g.pp * 0.25, g.x0 + g.W * 0.2, g.x1 - g.W * 0.2];
  const lampH = M * 1.35;
  const midStatic = (
    <g>
      <rect
        x={n1(g.x0)}
        y={n1(base - M * 0.05)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.y1)}
        fill={P.lit("#B8BCC4", 0.14)}
      />
      {blocks}
      {trees}
      {lampXs.map((lx, j) => (
        <g key={`lp${j}`}>
          <rect
            x={n1(lx - M * 0.022)}
            y={n1(base - lampH)}
            width={n1(M * 0.044)}
            height={n1(lampH + 4)}
            fill={P.shd("#3E4654", 0.12)}
          />
          <path
            d={`M${n1(lx)},${n1(base - lampH)}Q${n1(lx)},${n1(base - lampH - M * 0.12)} ${n1(lx + M * 0.2)},${n1(base - lampH - M * 0.1)}`}
            fill="none"
            stroke={P.shd("#3E4654", 0.12)}
            strokeWidth={n1(M * 0.04)}
          />
          <rect
            x={n1(lx + M * 0.12)}
            y={n1(base - lampH - M * 0.12)}
            width={n1(M * 0.18)}
            height={n1(M * 0.07)}
            rx={n1(M * 0.03)}
            fill={P.night || P.sunset ? P.glow("#FFE7A8", 0.1) : P.shd("#3E4654", 0.12)}
          />
          {P.night ? (
            <circle
              cx={n1(lx + M * 0.21)}
              cy={n1(base - lampH - M * 0.02)}
              r={n1(M * 0.55)}
              fill={`url(#${c.uid}-gw)`}
              opacity={0.7}
            />
          ) : null}
        </g>
      ))}
    </g>
  );
  // occasional pigeons? no: a gently flickering neon sign is enough ambient motion at night
  const mid = (f: number, fps: number) => {
    const t = f / fps;
    return (
      <>
        {midStatic}
        {P.night ? (
          <rect
            x={n1(g.bandR - g.pp * 0.1 + M * 0.2)}
            y={n1(base - M * 1.2)}
            width={n1(M * 0.5)}
            height={n1(M * 0.14)}
            rx={n1(M * 0.06)}
            fill={P.glow(accent, 0)}
            opacity={0.75 + 0.25 * Math.sin(t * 7) * (Math.sin(t * 0.9) > 0.6 ? 1 : 0)}
          />
        ) : null}
      </>
    );
  };
  // ground: sidewalk with a curb along the back and slab joints
  const ground = (
    <g>
      {paving(c, "sw", { color: "#C9CCD2", tile: 0.75, rows: 5, jointA: 0.5 })}
      <rect
        x={n1(g.x0)}
        y={n1(g.back - g.u * 1.5)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 3)}
        fill={P.hi("#C9CCD2", 0)}
      />
      <rect
        x={n1(g.x0)}
        y={n1(g.back + g.u * 1.5)}
        width={n1(g.x1 - g.x0)}
        height={n1(g.u * 1.5)}
        fill={P.shd("#C9CCD2", 0)}
      />
    </g>
  );
  const s = g.pp * 0.5;
  const fore = (
    <g>
      {/* fire hydrant bottom-left */}
      <g>
        <rect
          x={n1(g.pp * 0.02)}
          y={n1(g.H - s * 0.5)}
          width={n1(s * 0.26)}
          height={n1(s * 0.6)}
          rx={n1(s * 0.05)}
          fill={P.lit("#D9463A", 0)}
          {...ink(c)}
        />
        <path
          d={`M${n1(g.pp * 0.02)},${n1(g.H - s * 0.5)}A${n1(s * 0.13)},${n1(s * 0.13)} 0 0 1 ${n1(g.pp * 0.02 + s * 0.26)},${n1(g.H - s * 0.5)}Z`}
          fill={P.lit("#D9463A", 0)}
          {...ink(c)}
        />
        <rect
          x={n1(g.pp * 0.02 - s * 0.06)}
          y={n1(g.H - s * 0.36)}
          width={n1(s * 0.38)}
          height={n1(s * 0.08)}
          rx={n1(s * 0.03)}
          fill={P.shd("#D9463A", 0)}
          {...ink(c)}
        />
        <rect
          x={n1(g.pp * 0.02 + s * 0.17)}
          y={n1(g.H - s * 0.5)}
          width={n1(s * 0.08)}
          height={n1(s * 0.6)}
          fill={P.shd("#D9463A", 0)}
        />
      </g>
      {/* planter bottom-right */}
      {bush(c, "pb", g.W - s * 0.15, g.H - s * 0.3, s * 0.9, s * 0.35, 0, {
        leaf: "#5AA048",
        ink: true,
        flowers: "#F2C94C",
      })}
      <rect
        x={n1(g.W - s * 0.65)}
        y={n1(g.H - s * 0.32)}
        width={n1(s * 1.1)}
        height={n1(s * 0.5)}
        fill={P.lit("#8E97A6", 0)}
        {...ink(c)}
      />
      <rect
        x={n1(g.W - s * 0.25)}
        y={n1(g.H - s * 0.32)}
        width={n1(s * 0.7)}
        height={n1(s * 0.5)}
        fill={P.shd("#8E97A6", 0)}
      />
    </g>
  );
  return { sky: buildSky(c, { clouds: 3 }), far, mid, ground, fore };
};

void mixHex;
void ridgeD;
void ridgePoints;
void poleFlag;
