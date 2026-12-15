/**
 * Clothes for the person rig: colours per outfit, the torso garment with its details (torso-local
 * coordinates: origin at the pelvis, y up the torso is negative, top at −torso), skirts/coat tails as
 * a hull around the legs, shoes, cape, scarf and the small theme-accent details.
 */
import React from "react";
import type { CastMember } from "@strix/shared";
import type { Dims } from "./body";
import { Shaded } from "./draw";
import { add, fp, hull, len, lerpPt, mul, P, roundedPoly, smoothClosed, sub, type Pt } from "./geom";
import { longHaired } from "./head";
import {
  BRONZE,
  CLOTH,
  CREAM,
  DENIM,
  FINE,
  GOLD,
  GOLD_DARK,
  INK,
  LEATHER,
  LINE,
  lightOf,
  SECOND,
  shadeOf,
  SHOE_DARK,
  STEEL,
  WHITE_CLOTH,
} from "./palette";
import type { LegJoints } from "./skeleton";

export type Sleeve = "none" | "short" | "long" | "wide" | "rolled";
export type ShoeKind = "shoe" | "boot" | "sandal" | "sneaker";

export type OutfitStyle = {
  top: string;
  sleeve: Sleeve;
  sleeveC: string;
  cuff: string | null;
  /** Glove colour, or null for bare hands. */
  hands: string | null;
  /** Leg colours (null = skin). */
  thigh: string | null;
  shin: string | null;
  /** Hip block colour (trousers), null when a skirt covers it. */
  pelvis: string | null;
  skirt: { c: string; f: number; flare: number; trim: string | null } | null;
  shoe: { c: string; kind: ShoeKind };
  metal: string;
};

const LINEN = "#E7DCC3";
const HOSE = "#6B5440";
const SLACKS = "#4A4F5C";
const TOGA = "#EFE6D2";

export function outfitStyle(m: CastMember): OutfitStyle {
  const c = CLOTH[m.outfitColor];
  const metal =
    m.outfitColor === "gold" || m.outfitColor === "orange" || m.outfitColor === "brown" ? BRONZE : STEEL;
  const base: OutfitStyle = {
    top: c,
    sleeve: "long",
    sleeveC: c,
    cuff: null,
    hands: null,
    thigh: c,
    shin: c,
    pelvis: c,
    skirt: null,
    shoe: { c: SHOE_DARK, kind: "shoe" },
    metal,
  };
  switch (m.outfit) {
    case "toga":
      return {
        ...base,
        top: TOGA,
        sleeve: "short",
        sleeveC: TOGA,
        thigh: null,
        shin: null,
        pelvis: null,
        skirt: { c: TOGA, f: 0.8, flare: 10, trim: m.outfitColor === "white" ? GOLD : c },
        shoe: { c: LEATHER, kind: "sandal" },
      };
    case "armor":
      return {
        ...base,
        top: metal,
        sleeve: "short",
        sleeveC: c,
        thigh: null,
        shin: null,
        pelvis: null,
        skirt: { c, f: 0.42, flare: 6, trim: null },
        shoe: { c: LEATHER, kind: "sandal" },
      };
    case "robe":
      return {
        ...base,
        sleeve: "wide",
        pelvis: null,
        skirt: { c, f: 0.97, flare: 16, trim: null },
        shoe: { c: LEATHER, kind: "shoe" },
      };
    case "royal":
      return {
        ...base,
        cuff: GOLD,
        pelvis: null,
        skirt: { c, f: 0.97, flare: 14, trim: GOLD },
        shoe: { c: "#6E2A2A", kind: "shoe" },
      };
    case "tunic":
      return {
        ...base,
        sleeve: "short",
        thigh: HOSE,
        shin: HOSE,
        pelvis: null,
        skirt: { c, f: 0.42, flare: 8, trim: null },
        shoe: { c: LEATHER, kind: "boot" },
      };
    case "peasant": {
      const skirt = longHaired(m);
      return {
        ...base,
        top: LINEN,
        sleeve: "rolled",
        sleeveC: LINEN,
        thigh: skirt ? null : "#7A6A55",
        shin: skirt ? null : "#7A6A55",
        pelvis: skirt ? null : "#7A6A55",
        skirt: skirt ? { c, f: 0.86, flare: 14, trim: null } : null,
        shoe: { c: LEATHER, kind: "shoe" },
      };
    }
    case "suit":
      return { ...base, cuff: "#FFFFFF" };
    case "lab-coat":
      return {
        ...base,
        top: WHITE_CLOTH,
        sleeveC: WHITE_CLOTH,
        thigh: SLACKS,
        shin: SLACKS,
        pelvis: SLACKS,
        skirt: { c: WHITE_CLOTH, f: 0.48, flare: 8, trim: null },
      };
    case "uniform":
      return { ...base, shoe: { c: SHOE_DARK, kind: "boot" } };
    case "casual":
      return {
        ...base,
        sleeve: "short",
        thigh: DENIM,
        shin: DENIM,
        pelvis: DENIM,
        shoe: { c: "#F4F4F2", kind: "sneaker" },
      };
    case "dress":
      return {
        ...base,
        sleeve: "short",
        thigh: null,
        shin: null,
        pelvis: null,
        skirt: { c, f: 0.6, flare: 24, trim: null },
        shoe: { c: shadeOf(shadeOf(c)), kind: "shoe" },
      };
    case "spacesuit":
      return {
        ...base,
        top: WHITE_CLOTH,
        sleeveC: WHITE_CLOTH,
        hands: "#C9CED6",
        thigh: WHITE_CLOTH,
        shin: WHITE_CLOTH,
        pelvis: WHITE_CLOTH,
        shoe: { c: "#C9CED6", kind: "boot" },
      };
  }
  return base;
}

/* ---------- Torso ---------- */

type Half = { sh: number; ww: number; hw: number };

/** Torso outline (torso-local). Left/right halves differ in 3/4 view. */
export function torsoPath(d: Dims, front: boolean): string {
  const T = d.torso;
  const y0 = -T - 1;
  const yW = -0.36 * T;
  const yB = d.legW * 0.4;
  const L: Half = front
    ? { sh: d.sh, ww: d.ww + d.belly * 0.5, hw: d.hw }
    : { sh: d.sh * 0.84, ww: d.ww * 0.86, hw: d.hw * 0.9 };
  const Rt: Half = front ? L : { sh: d.sh * 0.92, ww: d.ww * 0.9 + d.belly, hw: d.hw * 0.92 };
  const rs = Math.min(L.sh, Rt.sh) * 0.42;
  const rb = 8;
  const side = (h: Half, s: number) => ({
    shoulderTop: P(s * (h.sh - rs), y0),
    shoulder: P(s * h.sh, y0 + rs),
    c1: P(s * h.sh, y0 + rs + 0.22 * T),
    c2: P(s * h.ww, yW - 0.16 * T),
    waist: P(s * h.ww, yW),
    c3: P(s * h.ww, yW + 0.16 * T),
    c4: P(s * h.hw, yB - rb - 0.12 * T),
    hip: P(s * h.hw, yB - rb),
    bottom: P(s * (h.hw - rb), yB),
  });
  const r = side(Rt, 1);
  const l = side(L, -1);
  return [
    `M ${fp(l.shoulderTop)} L ${fp(r.shoulderTop)}`,
    `Q ${fp(P(Rt.sh, y0))} ${fp(r.shoulder)}`,
    `C ${fp(r.c1)} ${fp(r.c2)} ${fp(r.waist)}`,
    `C ${fp(r.c3)} ${fp(r.c4)} ${fp(r.hip)}`,
    `Q ${fp(P(Rt.hw, yB))} ${fp(r.bottom)}`,
    `L ${fp(l.bottom)}`,
    `Q ${fp(P(-L.hw, yB))} ${fp(l.hip)}`,
    `C ${fp(l.c4)} ${fp(l.c3)} ${fp(l.waist)}`,
    `C ${fp(l.c2)} ${fp(l.c1)} ${fp(l.shoulder)}`,
    `Q ${fp(P(-L.sh, y0))} ${fp(l.shoulderTop)} Z`,
  ].join(" ");
}

export const TorsoGarment: React.FC<{
  uid: string;
  m: CastMember;
  d: Dims;
  o: OutfitStyle;
  front: boolean;
  light: Pt;
  accent: string;
  skin: string;
}> = ({ uid, m, d, o, front, light, accent, skin }) => {
  const T = d.torso;
  const sh = d.sh;
  const y0 = -T;
  const cx = front ? 0 : sh * 0.28; // centre line of the chest
  const c = CLOTH[m.outfitColor];
  const path = torsoPath(d, front);
  const details: React.ReactNode[] = [];
  const over: React.ReactNode[] = [];
  const add2 = (n: React.ReactNode) => details.push(n);
  const belt = (y: number, h: number, color: string, buckle: string | null, key: string) => {
    add2(<rect key={key} x={-sh * 2} y={y} width={sh * 4} height={h} fill={color} />);
    add2(
      <rect
        key={`${key}l`}
        x={-sh * 2}
        y={y}
        width={sh * 4}
        height={h}
        fill="none"
        stroke={INK}
        strokeWidth={2.5}
      />,
    );
    if (buckle)
      add2(
        <rect
          key={`${key}b`}
          x={cx - h * 0.55}
          y={y + h * 0.12}
          width={h * 1.1}
          height={h * 0.76}
          rx={2}
          fill={buckle}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
  };
  switch (m.outfit) {
    case "toga": {
      const band = m.outfitColor === "white" ? GOLD : c;
      const pts = front
        ? [
            P(sh * 0.45, y0 - 4),
            P(sh * 1.05, y0 + 0.16 * T),
            P(-d.hw * 0.55, 0.05 * T),
            P(-d.hw * 1.1, -0.18 * T),
          ]
        : [
            P(sh * 0.62, y0 - 4),
            P(sh * 1.05, y0 + 0.2 * T),
            P(-d.hw * 0.4, 0.05 * T),
            P(-d.hw * 1.0, -0.2 * T),
          ];
      add2(<path key="drape" d={smoothClosed(pts, 0.4)} fill={band} stroke={INK} strokeWidth={FINE} />);
      add2(
        <g key="folds" stroke={shadeOf(TOGA)} strokeWidth={4} fill="none" strokeLinecap="round">
          <path
            d={`M ${fp(P(-sh * 0.7, -0.75 * T))} Q ${fp(P(-sh * 0.1, -0.5 * T))} ${fp(P(sh * 0.2, -0.62 * T))}`}
          />
          <path
            d={`M ${fp(P(-sh * 0.8, -0.5 * T))} Q ${fp(P(-sh * 0.2, -0.3 * T))} ${fp(P(sh * 0.1, -0.4 * T))}`}
          />
        </g>,
      );
      break;
    }
    case "armor": {
      add2(
        <path
          key="collar"
          d={`M ${fp(P(cx - sh * 0.42, y0 - 2))} Q ${fp(P(cx, y0 + 0.14 * T))} ${fp(P(cx + sh * 0.42, y0 - 2))} Z`}
          fill={c}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      [-0.72, -0.56, -0.4].forEach((k, i) =>
        add2(
          <path
            key={`band${i}`}
            d={`M ${fp(P(-sh * 1.2, k * T))} Q ${fp(P(cx, (k + 0.06) * T))} ${fp(P(sh * 1.2, k * T))}`}
            fill="none"
            stroke={shadeOf(o.metal)}
            strokeWidth={4}
          />,
        ),
      );
      add2(
        <path
          key="ridge"
          d={`M ${fp(P(cx, y0 + 0.16 * T))} L ${fp(P(cx, -0.3 * T))}`}
          stroke={lightOf(o.metal, 0.4)}
          strokeWidth={4}
          strokeLinecap="round"
        />,
      );
      belt(-0.26 * T, 0.1 * T, LEATHER, GOLD, "belt");
      for (let i = -3; i <= 3; i++)
        add2(
          <rect
            key={`pt${i}`}
            x={cx + i * sh * 0.3 - sh * 0.11}
            y={-0.16 * T}
            width={sh * 0.22}
            height={0.3 * T}
            rx={3}
            fill={LEATHER}
            stroke={INK}
            strokeWidth={2.5}
          />,
        );
      break;
    }
    case "robe": {
      add2(
        <path
          key="v"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} L ${fp(P(cx, y0 + 0.36 * T))} L ${fp(P(cx + sh * 0.3, y0 - 2))} Z`}
          fill={CREAM}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <g key="folds" stroke={shadeOf(c)} strokeWidth={4} fill="none" strokeLinecap="round">
          <path d={`M ${fp(P(cx - sh * 0.5, -0.62 * T))} L ${fp(P(cx - sh * 0.55, -0.4 * T))}`} />
          <path d={`M ${fp(P(cx + sh * 0.45, -0.6 * T))} L ${fp(P(cx + sh * 0.5, -0.4 * T))}`} />
        </g>,
      );
      add2(
        <path
          key="cord"
          d={`M ${fp(P(-sh * 2, -0.3 * T))} Q ${fp(P(cx, -0.26 * T))} ${fp(P(sh * 2, -0.3 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={8}
        />,
      );
      add2(
        <path
          key="cord2"
          d={`M ${fp(P(-sh * 2, -0.3 * T))} Q ${fp(P(cx, -0.26 * T))} ${fp(P(sh * 2, -0.3 * T))}`}
          fill="none"
          stroke={GOLD}
          strokeWidth={4}
        />,
      );
      over.push(
        <path
          key="tassel"
          d={`M ${fp(P(cx + sh * 0.25, -0.28 * T))} q ${fp(P(4, 0.2 * T))} ${fp(P(-2, 0.36 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={7}
          strokeLinecap="round"
        />,
      );
      over.push(
        <path
          key="tassel2"
          d={`M ${fp(P(cx + sh * 0.25, -0.28 * T))} q ${fp(P(4, 0.2 * T))} ${fp(P(-2, 0.36 * T))}`}
          fill="none"
          stroke={GOLD}
          strokeWidth={3.5}
          strokeLinecap="round"
        />,
      );
      break;
    }
    case "royal": {
      add2(
        <rect
          key="trim"
          x={cx - sh * 0.11}
          y={y0}
          width={sh * 0.22}
          height={T * 1.4}
          fill={GOLD}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
      [-0.62, -0.46].forEach((k, i) =>
        add2(<circle key={`btn${i}`} cx={cx} cy={k * T} r={3.5} fill={GOLD_DARK} />),
      );
      belt(-0.3 * T, 0.08 * T, GOLD, null, "belt");
      // Ermine mantle over the shoulders.
      const ex = front ? 0 : sh * 0.08;
      const mantle = smoothClosed(
        [
          P(ex - sh * 1.12, y0 + 0.3 * T),
          P(ex - sh * 1.06, y0 + 2),
          P(ex - sh * 0.5, y0 - 8),
          P(ex + sh * 0.5, y0 - 8),
          P(ex + sh * 1.06, y0 + 2),
          P(ex + sh * 1.12, y0 + 0.3 * T),
          P(ex + sh * 0.5, y0 + 0.36 * T),
          P(ex, y0 + 0.4 * T),
          P(ex - sh * 0.5, y0 + 0.36 * T),
        ],
        0.8,
      );
      over.push(
        <Shaded key="ermine" id={`${uid}-ermine`} d={mantle} fill="#F7F4EE" light={light} k={5}>
          {[-0.8, -0.45, -0.1, 0.25, 0.6, 0.95].map((k, i) => (
            <path
              key={i}
              d={`M ${fp(P(ex + k * sh, y0 + (i % 2 ? 0.12 : 0.22) * T))} l 0 7`}
              stroke={INK}
              strokeWidth={4}
              strokeLinecap="round"
            />
          ))}
        </Shaded>,
      );
      break;
    }
    case "tunic": {
      add2(
        <path
          key="neck"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} Q ${fp(P(cx, y0 + 0.16 * T))} ${fp(P(cx + sh * 0.3, y0 - 2))}`}
          fill={skin}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <path
          key="slit"
          d={`M ${fp(P(cx, y0 + 0.1 * T))} L ${fp(P(cx, y0 + 0.3 * T))}`}
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
        />,
      );
      belt(-0.22 * T, 0.1 * T, LEATHER, GOLD, "belt");
      break;
    }
    case "peasant": {
      const vest = c;
      add2(
        <path
          key="vest"
          d={`M ${fp(P(-sh * 2, -0.78 * T))} L ${fp(P(cx - sh * 0.16, -0.78 * T))} L ${fp(P(cx - sh * 0.1, -0.16 * T))} L ${fp(P(cx + sh * 0.1, -0.16 * T))} L ${fp(P(cx + sh * 0.16, -0.78 * T))} L ${fp(P(sh * 2, -0.78 * T))} L ${fp(P(sh * 2, 0.4 * T))} L ${fp(P(-sh * 2, 0.4 * T))} Z`}
          fill={vest}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <path
          key="lace"
          d={`M ${fp(P(cx - sh * 0.14, -0.7 * T))} L ${fp(P(cx + sh * 0.14, -0.58 * T))} L ${fp(P(cx - sh * 0.13, -0.46 * T))} L ${fp(P(cx + sh * 0.13, -0.34 * T))} L ${fp(P(cx - sh * 0.12, -0.22 * T))}`}
          fill="none"
          stroke={CREAM}
          strokeWidth={3}
        />,
      );
      add2(
        <path
          key="neck"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} Q ${fp(P(cx, y0 + 0.2 * T))} ${fp(P(cx + sh * 0.3, y0 - 2))}`}
          fill={skin}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      if (o.skirt) belt(-0.12 * T, 0.06 * T, shadeOf(vest), null, "belt");
      else belt(-0.2 * T, 0.07 * T, "#A8895A", null, "belt");
      break;
    }
    case "suit": {
      add2(
        <path
          key="shirt"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} L ${fp(P(cx, y0 + 0.5 * T))} L ${fp(P(cx + sh * 0.3, y0 - 2))} Z`}
          fill="#FFFFFF"
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <path
          key="tie"
          d={`M ${fp(P(cx - 5, y0 + 6))} L ${fp(P(cx + 5, y0 + 6))} L ${fp(P(cx + 7, y0 + 0.42 * T))} L ${fp(P(cx, y0 + 0.5 * T))} L ${fp(P(cx - 7, y0 + 0.42 * T))} Z`}
          fill={accent}
          stroke={INK}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />,
      );
      add2(
        <path
          key="lapL"
          d={`M ${fp(P(cx - sh * 0.34, y0 - 2))} L ${fp(P(cx - sh * 0.46, y0 + 0.2 * T))} L ${fp(P(cx - sh * 0.3, y0 + 0.24 * T))} L ${fp(P(cx - 2, y0 + 0.54 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={FINE}
          strokeLinejoin="round"
        />,
      );
      add2(
        <path
          key="lapR"
          d={`M ${fp(P(cx + sh * 0.34, y0 - 2))} L ${fp(P(cx + sh * 0.46, y0 + 0.2 * T))} L ${fp(P(cx + sh * 0.3, y0 + 0.24 * T))} L ${fp(P(cx + 2, y0 + 0.54 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={FINE}
          strokeLinejoin="round"
        />,
      );
      add2(
        <path
          key="hem"
          d={`M ${fp(P(cx, y0 + 0.54 * T))} L ${fp(P(cx, 0.4 * T))}`}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
      [-0.36, -0.22].forEach((k, i) =>
        add2(<circle key={`b${i}`} cx={cx + 5} cy={k * T} r={3.2} fill={INK} />),
      );
      add2(
        <path
          key="pocket"
          d={`M ${fp(P(cx - sh * 0.75, -0.2 * T))} L ${fp(P(cx - sh * 0.35, -0.2 * T))}`}
          stroke={INK}
          strokeWidth={2.5}
          strokeLinecap="round"
        />,
      );
      break;
    }
    case "lab-coat": {
      add2(
        <path
          key="shirt"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} L ${fp(P(cx, y0 + 0.4 * T))} L ${fp(P(cx + sh * 0.3, y0 - 2))} Z`}
          fill={c}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <path
          key="lapL"
          d={`M ${fp(P(cx - sh * 0.36, y0 - 2))} L ${fp(P(cx - sh * 0.5, y0 + 0.24 * T))} L ${fp(P(cx - sh * 0.3, y0 + 0.26 * T))} L ${fp(P(cx - 2, y0 + 0.46 * T))} L ${fp(P(cx - 2, 0.5 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={FINE}
          strokeLinejoin="round"
        />,
      );
      add2(
        <path
          key="lapR"
          d={`M ${fp(P(cx + sh * 0.36, y0 - 2))} L ${fp(P(cx + sh * 0.5, y0 + 0.24 * T))} L ${fp(P(cx + sh * 0.3, y0 + 0.26 * T))} L ${fp(P(cx + 2, y0 + 0.46 * T))}`}
          fill="none"
          stroke={INK}
          strokeWidth={FINE}
          strokeLinejoin="round"
        />,
      );
      const px = front ? sh * 0.42 : sh * 0.58;
      add2(
        <rect
          key="pen1"
          x={px - 6}
          y={-0.72 * T}
          width={5}
          height={18}
          rx={2}
          fill={accent}
          stroke={INK}
          strokeWidth={2}
        />,
      );
      add2(
        <rect
          key="pen2"
          x={px + 1}
          y={-0.7 * T}
          width={5}
          height={16}
          rx={2}
          fill="#3F6FB4"
          stroke={INK}
          strokeWidth={2}
        />,
      );
      add2(
        <path
          key="pocket"
          d={`M ${fp(P(px - sh * 0.22, -0.66 * T))} L ${fp(P(px + sh * 0.22, -0.66 * T))} L ${fp(P(px + sh * 0.2, -0.46 * T))} L ${fp(P(px - sh * 0.2, -0.46 * T))} Z`}
          fill={WHITE_CLOTH}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
      break;
    }
    case "uniform": {
      add2(
        <path
          key="collar"
          d={`M ${fp(P(cx - sh * 0.36, y0 - 2))} L ${fp(P(cx, y0 + 0.16 * T))} L ${fp(P(cx + sh * 0.36, y0 - 2))}`}
          fill={shadeOf(c)}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <path
          key="line"
          d={`M ${fp(P(cx, y0 + 0.16 * T))} L ${fp(P(cx, 0.4 * T))}`}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
      [-0.74, -0.58, -0.42].forEach((k, i) =>
        add2(
          <circle key={`b${i}`} cx={cx + 5} cy={k * T} r={3.4} fill={GOLD} stroke={INK} strokeWidth={1.5} />,
        ),
      );
      [-1, 1].forEach((s) =>
        add2(
          <rect
            key={`flap${s}`}
            x={cx + s * sh * 0.5 - sh * 0.2}
            y={-0.72 * T}
            width={sh * 0.4}
            height={0.08 * T}
            rx={2}
            fill={shadeOf(c)}
            stroke={INK}
            strokeWidth={2}
          />,
        ),
      );
      add2(
        <path key="badge" d={star(cx + sh * 0.5, -0.56 * T, 8)} fill={accent} stroke={INK} strokeWidth={2} />,
      );
      belt(-0.24 * T, 0.09 * T, "#2F2A33", GOLD, "belt");
      break;
    }
    case "casual": {
      add2(
        <path
          key="neck"
          d={`M ${fp(P(cx - sh * 0.3, y0 - 2))} Q ${fp(P(cx, y0 + 0.14 * T))} ${fp(P(cx + sh * 0.3, y0 - 2))}`}
          fill={skin}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      add2(
        <circle
          key="logo"
          cx={cx + sh * 0.1}
          cy={-0.62 * T}
          r={7}
          fill={accent}
          stroke={INK}
          strokeWidth={2}
        />,
      );
      add2(
        <path
          key="hem"
          d={`M ${fp(P(-sh * 2, -0.02 * T))} L ${fp(P(sh * 2, -0.02 * T))}`}
          stroke={shadeOf(c)}
          strokeWidth={4}
        />,
      );
      break;
    }
    case "dress": {
      add2(
        <path
          key="neck"
          d={`M ${fp(P(cx - sh * 0.4, y0 - 2))} Q ${fp(P(cx, y0 + 0.24 * T))} ${fp(P(cx + sh * 0.4, y0 - 2))}`}
          fill={skin}
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      belt(-0.36 * T, 0.08 * T, shadeOf(c), null, "belt");
      add2(
        <circle key="bow" cx={cx} cy={-0.32 * T} r={5} fill={lightOf(c, 0.4)} stroke={INK} strokeWidth={2} />,
      );
      break;
    }
    case "spacesuit": {
      add2(
        <rect
          key="box"
          x={cx - sh * 0.36}
          y={-0.7 * T}
          width={sh * 0.72}
          height={0.26 * T}
          rx={6}
          fill="#C9CED6"
          stroke={INK}
          strokeWidth={FINE}
        />,
      );
      [
        ["#D64541", -0.2],
        [accent, 0],
        ["#4E8D4C", 0.2],
      ].forEach(([col, k], i) =>
        add2(
          <circle
            key={`l${i}`}
            cx={cx + (k as number) * sh}
            cy={-0.57 * T}
            r={4.2}
            fill={col as string}
            stroke={INK}
            strokeWidth={1.5}
          />,
        ),
      );
      add2(
        <circle key="patch" cx={cx - sh * 0.62} cy={-0.78 * T} r={8} fill={c} stroke={INK} strokeWidth={2} />,
      );
      belt(-0.22 * T, 0.09 * T, "#C9CED6", null, "belt");
      over.push(
        <ellipse
          key="ring"
          cx={front ? 0 : sh * 0.06}
          cy={y0 - 4}
          rx={d.R * 0.98}
          ry={d.R * 0.3}
          fill="#D8DCE2"
          stroke={INK}
          strokeWidth={LINE}
        />,
      );
      over.push(
        <ellipse
          key="ring2"
          cx={front ? 0 : sh * 0.06}
          cy={y0 - 8}
          rx={d.R * 0.7}
          ry={d.R * 0.14}
          fill="#B5BCC6"
        />,
      );
      break;
    }
  }
  if (m.outfit === "uniform" || (m.outfit === "armor" && false)) {
    for (const s of front ? [-1, 1] : [1]) {
      const ex = front ? s * (sh - 10) : sh * 0.7;
      over.push(
        <rect
          key={`ep${s}`}
          x={ex - 13}
          y={y0 - 4}
          width={26}
          height={9}
          rx={4}
          fill={GOLD}
          stroke={INK}
          strokeWidth={2.5}
        />,
      );
    }
  }
  // Accessories drawn on the torso
  if (m.accessory === "sash") {
    const sc = SECOND[m.outfitColor];
    const pts = front
      ? [
          P(sh * 0.55, y0 - 3),
          P(sh * 1.05, y0 + 0.14 * T),
          P(-d.hw * 0.8, 0.02 * T),
          P(-d.hw * 1.1, -0.16 * T),
        ]
      : [
          P(sh * 0.7, y0 - 3),
          P(sh * 1.05, y0 + 0.2 * T),
          P(-d.hw * 0.5, 0.04 * T),
          P(-d.hw * 1.0, -0.16 * T),
        ];
    add2(
      <path
        key="sash"
        d={`M ${fp(pts[0]!)} L ${fp(pts[1]!)} L ${fp(pts[2]!)} L ${fp(pts[3]!)} Z`}
        fill={sc}
        stroke={INK}
        strokeWidth={FINE}
        strokeLinejoin="round"
      />,
    );
    add2(
      <path
        key="sashT1"
        d={`M ${fp(lerpPt(pts[0]!, pts[1]!, 0.18))} L ${fp(lerpPt(pts[3]!, pts[2]!, 0.82))}`}
        stroke={accent}
        strokeWidth={3}
      />,
    );
    add2(
      <path
        key="sashT2"
        d={`M ${fp(lerpPt(pts[0]!, pts[1]!, 0.82))} L ${fp(lerpPt(pts[3]!, pts[2]!, 0.18))}`}
        stroke={accent}
        strokeWidth={3}
      />,
    );
  }
  if (m.accessory === "necklace") {
    const nx = front ? 0 : sh * 0.22;
    const dd = `M ${fp(P(nx - sh * 0.36, y0 - 1))} Q ${fp(P(nx, y0 + 0.36 * T))} ${fp(P(nx + sh * 0.36, y0 - 1))}`;
    over.push(<path key="nk0" d={dd} fill="none" stroke={INK} strokeWidth={7} />);
    over.push(<path key="nk1" d={dd} fill="none" stroke={GOLD} strokeWidth={3.5} />);
    over.push(
      <circle key="nk2" cx={nx} cy={y0 + 0.18 * T + 6} r={7} fill={GOLD} stroke={INK} strokeWidth={FINE} />,
    );
    over.push(<circle key="nk3" cx={nx} cy={y0 + 0.18 * T + 6} r={3.6} fill={accent} />);
  }
  return (
    <g>
      <Shaded id={`${uid}-torso`} d={path} fill={o.top} light={light} k={9}>
        {details}
      </Shaded>
      {over}
    </g>
  );
};

const star = (cx: number, cy: number, r: number): string => {
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? "L" : "M"} ${fp(P(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr))} `;
  }
  return d + "Z";
};

/* ---------- Skirt / coat tails / robes ---------- */

/** Point a fraction `t` of the way down a leg (hip → knee → ankle), by length. */
function alongLeg(l: LegJoints, t: number): Pt {
  const a = len(sub(l.knee, l.hip));
  const b = len(sub(l.ankle, l.knee));
  const s = t * (a + b);
  return s <= a
    ? lerpPt(l.hip, l.knee, s / Math.max(1e-6, a))
    : lerpPt(l.knee, l.ankle, (s - a) / Math.max(1e-6, b));
}

export function skirtPath(d: Dims, waist: [Pt, Pt], legs: LegJoints[], f: number, flare: number): string {
  const points: Pt[] = [...waist];
  const w = d.legW / 2 + 3;
  for (const l of legs) {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const p = alongLeg(l, t * f);
      const out = w + flare * t;
      points.push(add(p, P(-out, 0)), add(p, P(out, 0)), add(p, P(0, t === 1 ? 4 : 0)));
    }
  }
  return roundedPoly(hull(points), 12);
}

/* ---------- Shoes ---------- */

export const Shoe: React.FC<{
  uid: string;
  at: Pt;
  toe: number;
  d: Dims;
  o: OutfitStyle;
  skin: string;
  front: boolean;
  sx: number;
  light: Pt;
  accent: string;
}> = ({ uid, at, toe, d, o, skin, front, sx, light, accent }) => {
  const F = d.footL;
  const g = d.ankle;
  const kind = o.shoe.kind;
  const c = kind === "sandal" ? skin : o.shoe.c;
  let body: string;
  if (front) {
    body = smoothClosed(
      [
        P(-0.36 * F, g * 0.2),
        P(-0.3 * F, -0.3 * F),
        P(0.3 * F, -0.3 * F),
        P(0.4 * F, g * 0.2),
        P(0.36 * F, g),
        P(-0.32 * F, g),
      ].map((p) => P(p.x + sx * 3, p.y)),
      0.9,
    );
  } else {
    const top = kind === "boot" ? -0.95 * F : -0.32 * F;
    body = `M ${fp(P(-0.3 * F, top))} L ${fp(P(-0.32 * F, g - 4))} Q ${fp(P(-0.32 * F, g))} ${fp(P(-0.2 * F, g))} L ${fp(P(0.7 * F, g))} Q ${fp(P(0.94 * F, g))} ${fp(P(0.84 * F, -0.04 * F))} Q ${fp(P(0.66 * F, -0.3 * F))} ${fp(P(0.18 * F, Math.min(top + 6, -0.28 * F)))} L ${fp(P(0.2 * F, top))} Z`;
  }
  if (front && kind === "boot")
    body = smoothClosed(
      [
        P(-0.36 * F, g * 0.2),
        P(-0.3 * F, -0.9 * F),
        P(0.3 * F, -0.9 * F),
        P(0.4 * F, g * 0.2),
        P(0.36 * F, g),
        P(-0.32 * F, g),
      ].map((p) => P(p.x + sx * 3, p.y)),
      0.9,
    );
  const sole = kind === "sneaker" ? "#B9BCC4" : kind === "sandal" ? LEATHER : shadeOf(shadeOf(c));
  return (
    <g transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${front ? 0 : toe.toFixed(1)})`}>
      <Shaded id={uid} d={body} fill={c} light={light} k={4}>
        <rect x={-F} y={g - 6} width={F * 2} height={10} fill={sole} />
        {kind === "sandal" ? (
          <g stroke={LEATHER} strokeWidth={5}>
            <path
              d={
                front
                  ? `M ${-0.4 * F} ${-0.05 * F} L ${0.4 * F} ${-0.05 * F}`
                  : `M ${0.1 * F} ${-0.3 * F} L ${0.3 * F} ${g}`
              }
            />
            <path
              d={
                front
                  ? `M ${-0.4 * F} ${-0.25 * F} L ${0.4 * F} ${-0.25 * F}`
                  : `M ${0.45 * F} ${-0.2 * F} L ${0.6 * F} ${g}`
              }
            />
          </g>
        ) : null}
        {kind === "sneaker" ? (
          <path
            d={
              front
                ? `M ${-0.25 * F} ${-0.05 * F} L ${0.25 * F} ${-0.12 * F}`
                : `M ${-0.1 * F} ${0.05 * F} Q ${0.25 * F} ${-0.2 * F} ${0.5 * F} ${-0.05 * F}`
            }
            stroke={accent}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
          />
        ) : null}
        {kind === "boot" ? (
          <rect x={-F} y={(front ? -0.9 : -0.95) * F} width={F * 2} height={6} fill={shadeOf(c)} />
        ) : null}
      </Shaded>
    </g>
  );
};

/* ---------- Cape ---------- */

export function capeColor(m: CastMember): string {
  if (
    m.outfitColor === "white" ||
    m.outfitColor === "gray" ||
    m.outfit === "spacesuit" ||
    m.outfit === "lab-coat"
  )
    return "#B6403A";
  return shadeOf(CLOTH[m.outfitColor]);
}

export function capePath(
  d: Dims,
  shoulderL: Pt,
  shoulderR: Pt,
  front: boolean,
  flow: number,
  t: number,
): string {
  const H = d.thigh + d.shin + d.ankle;
  const bottom = -H * 0.18;
  const w = Math.sin(t * 3.1) * 4;
  if (front) {
    return smoothClosed(
      [
        add(shoulderL, P(4, -6)),
        add(shoulderR, P(-4, -6)),
        P(shoulderR.x + d.sh * 0.5 + w, bottom + 4),
        P(shoulderR.x * 0.3, bottom + 10),
        P(shoulderL.x * 0.3, bottom + 10),
        P(shoulderL.x - d.sh * 0.5 - w, bottom + 4),
      ],
      0.7,
    );
  }
  return smoothClosed(
    [
      add(shoulderR, P(6, -6)),
      add(shoulderL, P(-4, -8)),
      P(shoulderL.x - d.sh * 0.7 - flow, (shoulderL.y + bottom) / 2 + flow * 0.4),
      P(shoulderL.x - d.sh * 0.9 - flow * 1.4 + w, bottom + flow * 0.6),
      P(shoulderR.x - d.sh * 0.2 - flow * 0.3, bottom + 12),
    ],
    0.8,
  );
}

/* ---------- Scarf ---------- */

export const Scarf: React.FC<{
  uid: string;
  m: CastMember;
  neck: Pt;
  d: Dims;
  front: boolean;
  light: Pt;
  sway: number;
}> = ({ uid, m, neck, d, front, light, sway }) => {
  const c = SECOND[m.outfitColor];
  const R = d.R;
  const band = smoothClosed(
    [
      P(neck.x - R * 0.56, neck.y - 4),
      P(neck.x, neck.y - 10),
      P(neck.x + R * 0.56, neck.y - 4),
      P(neck.x + R * 0.58, neck.y + 12),
      P(neck.x, neck.y + 18),
      P(neck.x - R * 0.58, neck.y + 12),
    ],
    0.9,
  );
  const tx = front ? neck.x + R * 0.28 : neck.x + R * 0.42;
  const tail = smoothClosed(
    [
      P(tx - 8, neck.y + 8),
      P(tx + 10, neck.y + 8),
      P(tx + 13 + sway, neck.y + 70),
      P(tx - 7 + sway, neck.y + 74),
    ],
    0.5,
  );
  return (
    <g>
      <Shaded id={`${uid}-scarft`} d={tail} fill={c} light={light} k={4}>
        <rect x={tx - 20 + sway} y={neck.y + 54} width={40} height={6} fill={CLOTH[m.outfitColor]} />
      </Shaded>
      <Shaded id={`${uid}-scarfb`} d={band} fill={c} light={light} k={5} />
    </g>
  );
};

export const scaleUp = (p: Pt, k: number): Pt => mul(p, k);
