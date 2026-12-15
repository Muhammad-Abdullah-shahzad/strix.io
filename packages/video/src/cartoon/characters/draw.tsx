/**
 * Drawing primitives shared by every character part, following the cast's art direction:
 * ink outline, flat base + one shadow tone on the side away from the upper-left light, small highlight.
 * No filters: shading is a clipped, light-shifted copy of the shape, or (for limbs) a thinner stroke
 * shifted toward the light inside a shadow-coloured stroke.
 */
import React from "react";
import { fp, mul, polyline, type Pt } from "./geom";
import { INK, LINE, lightOf, shadeOf } from "./palette";
import type { HandShape } from "./pose";

/** World light direction (character facing right): from the upper left. */
export const LIGHT: Pt = { x: -0.6, y: -0.8 };

/** Ink at this opacity over a colour equals the spec's shadow tone (base mixed 18% toward ink). */
export const SHADOW_ALPHA = 0.18;

/**
 * A closed shape with outline, shadow crescent and optional details. Children are clipped to the shape
 * and drawn under the shadow, so stripes, belts and panels are shaded too: the crescent is an 18% ink
 * overlay (everything outside the light-shifted shape, clipped to the shape).
 */
export const Shaded: React.FC<{
  id: string;
  d: string;
  fill: string;
  light: Pt;
  /** Shadow depth in units. */
  k?: number;
  stroke?: boolean;
  strokeWidth?: number;
  evenOdd?: boolean;
  children?: React.ReactNode;
}> = ({ id, d, fill, light, k = 7, stroke = true, strokeWidth = LINE, evenOdd = false, children }) => {
  const rule = evenOdd ? "evenodd" : "nonzero";
  return (
    <g>
      <clipPath id={id}>
        <path d={d} clipRule={rule} />
      </clipPath>
      <path d={d} fill={fill} fillRule={rule} />
      <g clipPath={`url(#${id})`}>
        {children}
        <path
          d={`M -4000,-4000 H 4000 V 4000 H -4000 Z ${d}`}
          fill={INK}
          opacity={SHADOW_ALPHA}
          fillRule="evenodd"
          transform={`translate(${(light.x * k).toFixed(2)} ${(light.y * k).toFixed(2)})`}
        />
      </g>
      {stroke ? (
        <path d={d} fill="none" stroke={INK} strokeWidth={strokeWidth} strokeLinejoin="round" />
      ) : null}
    </g>
  );
};

/** Ink underlay of a stroked limb (draw before the fill so overlapping limbs of one piece merge). */
export const LimbInk: React.FC<{ pts: Pt[]; w: number }> = ({ pts, w }) => (
  <path
    d={polyline(pts)}
    fill="none"
    stroke={INK}
    strokeWidth={w + LINE * 2}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

/** Fill of a stroked limb with a shadow band on the side away from the light. */
export const LimbFill: React.FC<{
  pts: Pt[];
  w: number;
  color: string;
  light: Pt;
  cap?: "round" | "butt";
}> = ({ pts, w, color, light, cap = "round" }) => {
  const k = w * 0.14;
  const d = polyline(pts);
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={shadeOf(color)}
        strokeWidth={w}
        strokeLinecap={cap}
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={Math.max(1, w - 2 * k)}
        strokeLinecap={cap}
        strokeLinejoin="round"
        transform={`translate(${(light.x * k).toFixed(2)} ${(light.y * k).toFixed(2)})`}
      />
    </g>
  );
};

export const Limb: React.FC<{ pts: Pt[]; w: number; color: string; light: Pt }> = (p) => (
  <g>
    <LimbInk pts={p.pts} w={p.w} />
    <LimbFill {...p} />
  </g>
);

/** A shaded disc (stroke-free version of the limb trick). */
export const Disc: React.FC<{ c: Pt; r: number; color: string; light: Pt; outline?: boolean }> = ({
  c,
  r,
  color,
  light,
  outline = true,
}) => {
  const k = r * 0.22;
  return (
    <g>
      {outline ? <circle cx={c.x} cy={c.y} r={r + LINE / 2} fill={INK} /> : null}
      <circle cx={c.x} cy={c.y} r={r - LINE / 2} fill={shadeOf(color)} />
      <circle
        cx={c.x + light.x * k}
        cy={c.y + light.y * k}
        r={Math.max(0.5, r - LINE / 2 - k)}
        fill={color}
      />
    </g>
  );
};

/** Small highlight arc (upper-left of a rounded part). */
export const Highlight: React.FC<{
  c: Pt;
  r: number;
  color: string;
  from?: number;
  to?: number;
  w?: number;
  opacity?: number;
}> = ({ c, r, color, from = 200, to = 250, w = 4, opacity = 0.9 }) => {
  const a0 = (from * Math.PI) / 180;
  const a1 = (to * Math.PI) / 180;
  const p0 = { x: c.x + r * Math.cos(a0), y: c.y + r * Math.sin(a0) };
  const p1 = { x: c.x + r * Math.cos(a1), y: c.y + r * Math.sin(a1) };
  return (
    <path
      d={`M ${fp(p0)} A ${r} ${r} 0 0 1 ${fp(p1)}`}
      fill="none"
      stroke={lightOf(color, 0.45)}
      strokeWidth={w}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
};

/**
 * A cartoon hand in hand-local coordinates: origin at the hand centre, +y along the forearm toward the
 * fingertips, +x the thumb side. `h` is the hand radius.
 */
export const Hand: React.FC<{ shape: HandShape; h: number; color: string; light: Pt }> = ({
  shape,
  h,
  color,
  light,
}) => {
  const shadow = shadeOf(color);
  const k = h * 0.2;
  const L = mul(light, k);
  // Parts as strokes (capsules) and discs; ink pass first, then fills, so the hand reads as one piece.
  type Part =
    | { kind: "cap"; a: Pt; b: Pt; w: number }
    | { kind: "disc"; c: Pt; r: number }
    | { kind: "ell"; c: Pt; rx: number; ry: number; rot: number };
  let parts: Part[];
  let lines: React.ReactNode = null;
  switch (shape) {
    case "fist":
    case "grip":
      parts = [
        { kind: "disc", c: { x: 0, y: 0 }, r: h },
        { kind: "cap", a: { x: h * 0.55, y: -h * 0.2 }, b: { x: h * 0.75, y: h * 0.3 }, w: h * 0.62 },
      ];
      lines = (
        <path
          d={`M ${fp({ x: -h * 0.5, y: h * 0.35 })} Q ${fp({ x: 0, y: h * 0.62 })} ${fp({ x: h * 0.45, y: h * 0.42 })}`}
          fill="none"
          stroke={INK}
          strokeWidth={2.5}
          strokeLinecap="round"
          opacity={0.7}
        />
      );
      break;
    case "point":
      parts = [
        { kind: "disc", c: { x: 0, y: 0 }, r: h * 0.95 },
        { kind: "cap", a: { x: h * 0.25, y: h * 0.2 }, b: { x: h * 0.3, y: h * 2.05 }, w: h * 0.56 },
        { kind: "cap", a: { x: h * 0.6, y: -h * 0.15 }, b: { x: h * 0.85, y: h * 0.35 }, w: h * 0.55 },
      ];
      break;
    case "palm": {
      const fingers = [-34, -12, 10, 30].map((deg, i) => {
        const r = (deg * Math.PI) / 180;
        const lenF = h * (i === 0 || i === 3 ? 1.6 : 1.85);
        return {
          kind: "cap" as const,
          a: { x: 0, y: 0 },
          b: { x: -Math.sin(r) * lenF, y: Math.cos(r) * lenF },
          w: h * 0.48,
        };
      });
      parts = [
        { kind: "disc", c: { x: 0, y: h * 0.1 }, r: h * 0.92 },
        ...fingers,
        { kind: "cap", a: { x: h * 0.2, y: 0 }, b: { x: h * 1.35, y: -h * 0.2 }, w: h * 0.5 },
      ];
      break;
    }
    case "flat":
      parts = [
        { kind: "ell", c: { x: 0, y: h * 0.3 }, rx: h * 0.78, ry: h * 1.3, rot: 0 },
        { kind: "cap", a: { x: h * 0.3, y: -h * 0.1 }, b: { x: h * 0.85, y: h * 0.5 }, w: h * 0.5 },
      ];
      break;
    case "open":
      parts = [
        { kind: "ell", c: { x: 0, y: h * 0.2 }, rx: h * 0.9, ry: h * 1.22, rot: 0 },
        { kind: "cap", a: { x: h * 0.35, y: -h * 0.15 }, b: { x: h * 1.15, y: h * 0.25 }, w: h * 0.5 },
      ];
      lines = (
        <g stroke={INK} strokeWidth={2.2} strokeLinecap="round" opacity={0.55} fill="none">
          <path d={`M ${fp({ x: -h * 0.3, y: h * 0.75 })} L ${fp({ x: -h * 0.32, y: h * 1.25 })}`} />
          <path d={`M ${fp({ x: h * 0.12, y: h * 0.8 })} L ${fp({ x: h * 0.12, y: h * 1.3 })}`} />
        </g>
      );
      break;
    default:
      parts = [
        { kind: "ell", c: { x: 0, y: h * 0.15 }, rx: h * 0.92, ry: h * 1.12, rot: 0 },
        { kind: "cap", a: { x: h * 0.4, y: -h * 0.2 }, b: { x: h * 0.9, y: h * 0.35 }, w: h * 0.52 },
      ];
  }
  const draw = (p: Part, i: number, fill: string, grow: number, off: Pt) => {
    if (p.kind === "cap")
      return (
        <path
          key={i}
          d={`M ${fp({ x: p.a.x + off.x, y: p.a.y + off.y })} L ${fp({ x: p.b.x + off.x, y: p.b.y + off.y })}`}
          stroke={fill}
          strokeWidth={Math.max(1, p.w + grow * 2)}
          strokeLinecap="round"
          fill="none"
        />
      );
    if (p.kind === "disc")
      return (
        <circle key={i} cx={p.c.x + off.x} cy={p.c.y + off.y} r={Math.max(0.5, p.r + grow)} fill={fill} />
      );
    return (
      <ellipse
        key={i}
        cx={p.c.x + off.x}
        cy={p.c.y + off.y}
        rx={Math.max(0.5, p.rx + grow)}
        ry={Math.max(0.5, p.ry + grow)}
        fill={fill}
      />
    );
  };
  return (
    <g>
      {parts.map((p, i) => draw(p, i, INK, LINE, { x: 0, y: 0 }))}
      {parts.map((p, i) => draw(p, i, shadow, 0, { x: 0, y: 0 }))}
      {parts.map((p, i) => draw(p, i, color, -k * 0.5, { x: L.x * 0.5, y: L.y * 0.5 }))}
      {lines}
    </g>
  );
};
