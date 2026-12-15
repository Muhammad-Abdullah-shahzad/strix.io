/**
 * Head traits for the cinematic stick look, in head-local units (head centre 0,0, radius R, facing +x).
 * Hair and beards are part of the dark silhouette (they get the rim light with the head); hats, crowns and
 * helmets are flat-shaded coloured shapes on top; glasses are thin white rings.
 */
import React from "react";
import type { CastMember } from "@strix/shared";
import { ell, type Grads, mix, type P, poly, shade, smooth, Stroke, tint } from "./draw";
import { COLORS, FACE, GLASS, GOLD, GOLD_DEEP, HAIR, LEAF, STEEL } from "./look";

export type HeadCtx = { m: CastMember; R: number; front: boolean; sway: number; accent: string; g: Grads };

const polar = (R: number, deg: number, r = 1): P => [
  Math.cos((deg * Math.PI) / 180) * R * r,
  Math.sin((deg * Math.PI) / 180) * R * r,
];
const sc = (R: number, pts: readonly P[]): P[] => pts.map(([x, y]) => [x * R, y * R]);
const mirror = (pts: readonly P[]): P[] => pts.map(([x, y]) => [-x, y]);

/** Bumpy arc from a0 to a1 (deg) at radius r (× R), closed through `inner` points. */
function bumpy(
  R: number,
  a0: number,
  a1: number,
  r: number,
  bump: number,
  n: number,
  inner: readonly P[],
): P[] {
  const pts: P[] = [];
  const steps = n * 2;
  for (let i = 0; i <= steps; i++) pts.push(polar(R, a0 + ((a1 - a0) * i) / steps, r + (i % 2 ? bump : 0)));
  return [...pts, ...sc(R, inner)];
}

/** Whether headwear hides the hair cap. */
const COVERS: ReadonlySet<CastMember["headwear"]> = new Set([
  "helmet",
  "hard-hat",
  "space-helmet",
  "hood",
  "headscarf",
  "turban",
]);

/**
 * Silhouette parts beside the head circle: [behind-the-head paths, over-the-head paths]. Drawn in the hair
 * tone, after a rim-coloured offset copy of the whole silhouette.
 */
export function silhouette(c: HeadCtx): { back: string[]; front: string[] } {
  const { m, R, front, sway } = c;
  const back: string[] = [];
  const over: string[] = [];
  const covered = COVERS.has(m.headwear) || m.outfit === "spacesuit";
  if (!covered || m.headwear === "hood") {
    switch (m.hair) {
      case "long": {
        const side = (s: number): P[] =>
          sc(R, [
            [-0.62 * s, -0.75],
            [-1.08 * s, -0.15],
            [-1.12 * s + sway * 0.04, 0.85],
            [-0.98 * s + sway * 0.06, 1.38],
            [-0.5 * s, 1.25],
            [-0.5 * s, 0.4],
          ]);
        if (front) back.push(smooth(side(1), true), smooth(side(-1), true));
        else
          back.push(
            smooth(
              sc(R, [
                [-0.2, -0.98],
                [-1.05, -0.4],
                [-1.12 + sway * 0.05, 0.75],
                [-0.95 + sway * 0.08, 1.42],
                [-0.3, 1.32],
                [-0.1, 0.4],
              ]),
              true,
            ),
          );
        break;
      }
      case "ponytail": {
        const base: P = front ? [0.55 * R, -0.85 * R] : [-0.82 * R, -0.55 * R];
        const tip: P = front ? [1.05 * R + sway * 3, 0.45 * R] : [-1.5 * R + sway * 4, 0.7 * R];
        const mid: P = [(base[0] + tip[0]) / 2 + (front ? 0.4 : -0.4) * R, (base[1] + tip[1]) / 2 - 0.1 * R];
        back.push(
          `M${base[0]},${base[1]}Q${mid[0] + 0.25 * R},${mid[1]} ${tip[0]},${tip[1]}Q${mid[0] - 0.2 * R},${mid[1] + 0.25 * R} ${base[0] + 0.15 * R},${base[1] + 0.3 * R}Z`,
        );
        back.push(ell(base[0], base[1], 0.2 * R, 0.17 * R));
        break;
      }
      case "braids": {
        const braid = (x0: number): string => {
          const beads: string[] = [];
          for (let i = 0; i < 6; i++)
            beads.push(ell(x0 * R + sway * i * 0.5, (0.15 + i * 0.22) * R, 0.15 * R, 0.13 * R));
          return beads.join("");
        };
        (front ? [-0.92, 0.92] : [-0.85]).forEach((x0) => back.push(braid(x0)));
        break;
      }
      case "bun":
        if (!covered)
          over.push(ell(front ? 0 : -0.55 * R, front ? -1.14 * R : -0.95 * R, 0.34 * R, 0.31 * R));
        break;
      case "curly":
        if (!covered)
          over.push(
            smooth(
              front
                ? bumpy(R, 165, 375, 1.1, 0.16, 7, [
                    [0.98, 0.15],
                    [0.5, -0.3],
                    [-0.5, -0.3],
                    [-0.98, 0.15],
                  ])
                : bumpy(R, 120, 345, 1.1, 0.16, 7, [
                    [0.9, -0.35],
                    [0.2, -0.3],
                    [-0.4, 0.2],
                    [-0.5, 0.55],
                  ]),
              true,
            ),
          );
        break;
      case "short":
        if (!covered)
          over.push(
            smooth(
              front
                ? bumpy(R, 195, 345, 1.04, 0.07, 5, [
                    [0.9, -0.35],
                    [0, -0.55],
                    [-0.9, -0.35],
                  ])
                : bumpy(R, 160, 330, 1.05, 0.08, 5, [
                    [0.8, -0.58],
                    [0.1, -0.5],
                    [-0.5, -0.1],
                    [-0.85, 0.45],
                  ]),
              true,
            ),
          );
        break;
      default:
        break;
    }
  }
  if (m.facialHair === "beard") {
    over.push(
      smooth(
        front
          ? sc(R, [
              [-0.95, 0.12],
              [-0.82, 0.75],
              [-0.35, 1.22],
              [0, 1.36],
              [0.35, 1.22],
              [0.82, 0.75],
              [0.95, 0.12],
              [0.6, 0.6],
              [0, 0.72],
              [-0.6, 0.6],
            ])
          : sc(R, [
              [-0.4, 0.15],
              [-0.25, 0.75],
              [0.15, 1.18],
              [0.55, 1.32],
              [0.85, 1.02],
              [0.98, 0.45],
              [0.7, 0.62],
              [0.2, 0.62],
              [0.0, 0.25],
            ]),
        true,
      ),
    );
  }
  return { back, front: over };
}

/** The hair / beard tone. */
export const hairTone = (m: CastMember): string => HAIR[m.hairColor];

/** Mustache and stubble (after the face, on the black head). */
export const FacialMarks: React.FC<{ c: HeadCtx }> = ({ c }) => {
  const { m, R, front } = c;
  if (m.facialHair === "mustache") {
    const col =
      m.hairColor === "black" || m.hairColor === "brown" ? "#4C4654" : tint(HAIR[m.hairColor], 0.25);
    const half = sc(R, [
      [0.02, 0.2],
      [0.28, 0.14],
      [0.42, 0.24],
      [0.22, 0.3],
      [0.02, 0.27],
    ]);
    const shapes = front
      ? [half, mirror(half)]
      : [half.map(([x, y]): P => [x + 0.36 * R, y]), mirror(half).map(([x, y]): P => [x + 0.44 * R, y])];
    return (
      <g>
        {shapes.map((s, i) => (
          <path key={i} d={smooth(s, true)} fill={col} />
        ))}
      </g>
    );
  }
  if (m.facialHair === "stubble") {
    const dots: P[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (front ? 30 : 45) + (i / 17) * (front ? 120 : 75);
      const p = polar(R, a, 0.72 + (i % 3) * 0.08);
      dots.push(front ? p : [p[0] + 0.12 * R, p[1]]);
    }
    return (
      <g>
        {dots.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={R * 0.025} fill="#4C4654" />
        ))}
      </g>
    );
  }
  return null;
};

/** Thin white round glasses over the eyes. */
export const Glasses: React.FC<{ c: HeadCtx; eyes: P[] }> = ({ c, eyes }) => {
  const { R, front } = c;
  const r = R * 0.2;
  const w = R * 0.04;
  const [a, b] = eyes as [P, P];
  return (
    <g>
      <circle
        cx={a[0]}
        cy={a[1]}
        r={r * (front ? 1 : 0.85)}
        fill={FACE}
        fillOpacity={0.08}
        stroke={FACE}
        strokeWidth={w}
      />
      <circle cx={b[0]} cy={b[1]} r={r} fill={FACE} fillOpacity={0.08} stroke={FACE} strokeWidth={w} />
      <Stroke
        d={`M${a[0] + r * 0.85},${a[1] - r * 0.2}Q${(a[0] + b[0]) / 2},${a[1] - r * 0.5} ${b[0] - r},${b[1] - r * 0.2}`}
        w={w}
        c={FACE}
      />
      {!front ? <Stroke d={`M${a[0] - r * 0.85},${a[1]}L${-0.45 * R},${-0.2 * R}`} w={w} c={FACE} /> : null}
    </g>
  );
};

/** Coloured shapes behind the head (a raised hood, a headscarf). */
export const HeadwearBack: React.FC<{ c: HeadCtx }> = ({ c }) => {
  const { m, R, front, g } = c;
  const col = m.outfitColor === "white" ? COLORS.gray : COLORS[m.outfitColor];
  if (m.headwear === "hood") {
    const cx = front ? 0 : -0.14 * R;
    return (
      <path
        d={
          front
            ? ell(cx, 0.05 * R, 1.3 * R, 1.34 * R)
            : smooth(
                sc(R, [
                  [-1.35, 0.4],
                  [-1.45, -0.4],
                  [-1.0, -1.15],
                  [0.1, -1.38],
                  [0.95, -0.95],
                  [1.12, 0.1],
                  [0.7, 1.05],
                  [-0.6, 1.25],
                ]),
                true,
              )
        }
        fill={g.side(col, 0.35)}
      />
    );
  }
  if (m.headwear === "headscarf")
    return <path d={ell(front ? 0 : -0.06 * R, 0.08 * R, 1.17 * R, 1.24 * R)} fill={g.side(col, 0.3)} />;
  return null;
};

/** Hats, crowns, helmets (after the face). */
export const Headwear: React.FC<{ c: HeadCtx }> = ({ c }) => {
  const { m, R, front, accent, g } = c;
  const oc = COLORS[m.outfitColor];
  switch (m.headwear) {
    case "crown": {
      const x0 = front ? 0 : -0.06 * R;
      const pts = sc(R, [
        [-0.62, -0.62],
        [-0.72, -1.36],
        [-0.36, -1.0],
        [0, -1.48],
        [0.36, -1.0],
        [0.72, -1.36],
        [0.62, -0.62],
      ]).map(([x, y]): P => [x + x0, y]);
      return (
        <g>
          <path
            d={poly(pts)}
            fill={g.side(GOLD, 0.35)}
            strokeLinejoin="round"
            stroke={GOLD_DEEP}
            strokeWidth={R * 0.03}
          />
          <rect x={x0 - 0.63 * R} y={-0.82 * R} width={1.26 * R} height={0.2 * R} fill={GOLD_DEEP} />
          <circle cx={x0} cy={-0.98 * R} r={R * 0.1} fill={accent} />
          {[-0.72, 0, 0.72].map((x, i) => (
            <circle key={i} cx={x0 + x * R} cy={(i === 1 ? -1.5 : -1.38) * R} r={R * 0.08} fill={GOLD} />
          ))}
          <path
            d={`M${x0 + 0.3 * R},${-0.78 * R}L${x0 + 0.5 * R},${-0.78 * R}`}
            stroke="#FFF6CF"
            strokeWidth={R * 0.04}
            strokeLinecap="round"
          />
        </g>
      );
    }
    case "laurel": {
      const leaves: { p: P; a: number }[] = [];
      for (let i = 0; i < 6; i++) {
        const a1 = front ? 195 + i * 13 : 175 + i * 16;
        leaves.push({ p: polar(R, a1, 1.0), a: a1 + 70 });
        if (front) leaves.push({ p: polar(R, 345 - i * 13, 1.0), a: 345 - i * 13 - 70 });
      }
      return (
        <g>
          {leaves.map(({ p, a }, i) => (
            <ellipse
              key={i}
              cx={p[0]}
              cy={p[1]}
              rx={R * 0.18}
              ry={R * 0.075}
              transform={`rotate(${a} ${p[0]} ${p[1]})`}
              fill={i % 2 ? LEAF : tint(LEAF, 0.2)}
            />
          ))}
        </g>
      );
    }
    case "helmet": {
      const dome = front
        ? `M${-1.1 * R},${0.05 * R}A${1.1 * R},${1.12 * R} 0 0 1 ${1.1 * R},${0.05 * R}Q0,${-0.25 * R} ${-1.1 * R},${0.05 * R}Z`
        : `M${-1.08 * R},${0.15 * R}A${1.1 * R},${1.12 * R} 0 0 1 ${1.08 * R},${-0.1 * R}Q${0.4 * R},${-0.35 * R} ${-0.2 * R},${-0.25 * R}Q${-0.6 * R},${0.05 * R} ${-1.08 * R},${0.15 * R}Z`;
      const crest = front
        ? `M${-0.13 * R},${-1.05 * R}Q0,${-1.8 * R} ${0.13 * R},${-1.05 * R}Z`
        : `M${-0.9 * R},${-0.7 * R}Q${-0.2 * R},${-1.8 * R} ${0.75 * R},${-0.9 * R}L${0.5 * R},${-0.85 * R}Q${-0.15 * R},${-1.3 * R} ${-0.65 * R},${-0.6 * R}Z`;
      return (
        <g>
          <path d={crest} fill={g.side(oc, 0.3)} />
          <path d={dome} fill={g.side(STEEL, 0.4)} />
          {!front ? (
            <path
              d={smooth(
                sc(R, [
                  [-0.62, -0.05],
                  [-0.28, -0.12],
                  [-0.32, 0.5],
                  [-0.56, 0.55],
                ]),
                true,
              )}
              fill={shade(STEEL, 0.25)}
            />
          ) : null}
          <path
            d={
              front
                ? `M${-0.6 * R},${-0.75 * R}Q${-0.2 * R},${-0.98 * R} ${0.3 * R},${-0.95 * R}`
                : `M${-0.3 * R},${-0.9 * R}Q${0.2 * R},${-1.0 * R} ${0.6 * R},${-0.72 * R}`
            }
            fill="none"
            stroke="#F4F6F8"
            strokeWidth={R * 0.05}
            strokeLinecap="round"
            opacity={0.7}
          />
        </g>
      );
    }
    case "hat": {
      const brown = "#5A3A24";
      const x0 = front ? 0 : 0.05 * R;
      return (
        <g>
          <path
            d={smooth(
              sc(R, [
                [-0.66, -0.55],
                [-0.6, -1.25],
                [0, -1.32],
                [0.6, -1.25],
                [0.66, -0.55],
              ]).map(([x, y]): P => [x + x0, y]),
              true,
            )}
            fill={g.side(brown, 0.4)}
          />
          <rect x={x0 - 0.66 * R} y={-0.78 * R} width={1.32 * R} height={0.18 * R} fill={accent} />
          <path d={ell(x0, -0.55 * R, 1.4 * R, 0.2 * R)} fill={g.side(shade(brown, 0.1), 0.4)} />
        </g>
      );
    }
    case "cap": {
      const dome = front
        ? `M${-1.02 * R},${-0.2 * R}A${1.02 * R},${1.02 * R} 0 0 1 ${1.02 * R},${-0.2 * R}Q0,${-0.42 * R} ${-1.02 * R},${-0.2 * R}Z`
        : `M${-1.02 * R},${-0.1 * R}A${1.04 * R},${1.04 * R} 0 0 1 ${1.0 * R},${-0.3 * R}Q0,${-0.42 * R} ${-1.02 * R},${-0.1 * R}Z`;
      const bill = front
        ? ell(0, -0.25 * R, 0.85 * R, 0.16 * R)
        : `M${0.7 * R},${-0.42 * R}Q${1.35 * R},${-0.48 * R} ${1.62 * R},${-0.28 * R}Q${1.25 * R},${-0.18 * R} ${0.82 * R},${-0.24 * R}Z`;
      return (
        <g>
          <path d={dome} fill={g.side(oc, 0.35)} />
          <path d={bill} fill={shade(oc, 0.18)} />
          <circle cx={front ? 0 : -0.1 * R} cy={-1.04 * R} r={R * 0.08} fill={shade(oc, 0.3)} />
        </g>
      );
    }
    case "hood": {
      // the hood's front rim over the forehead
      const col = m.outfitColor === "white" ? COLORS.gray : oc;
      return (
        <path
          d={
            front
              ? `M${-1.1 * R},${-0.2 * R}A${1.12 * R},${1.12 * R} 0 0 1 ${1.1 * R},${-0.2 * R}Q0,${-0.72 * R} ${-1.1 * R},${-0.2 * R}Z`
              : `M${-0.9 * R},${-0.62 * R}A${1.1 * R},${1.1 * R} 0 0 1 ${1.0 * R},${-0.45 * R}Q${0.3 * R},${-0.78 * R} ${-0.9 * R},${-0.62 * R}Z`
          }
          fill={g.side(col, 0.3)}
        />
      );
    }
    case "turban": {
      const col = m.outfitColor === "white" ? "#EDE6D8" : oc;
      return (
        <g>
          <path d={ell(front ? 0 : -0.06 * R, -0.72 * R, 1.1 * R, 0.64 * R)} fill={g.side(col, 0.35)} />
          <path
            d={`M${-0.95 * R},${-0.6 * R}Q0,${-1.08 * R} ${0.95 * R},${-0.98 * R}M${-0.9 * R},${-0.98 * R}Q${0.1 * R},${-0.5 * R} ${1.0 * R},${-0.6 * R}`}
            fill="none"
            stroke={shade(col, 0.3)}
            strokeWidth={R * 0.06}
            strokeLinecap="round"
          />
          <circle cx={front ? 0 : 0.8 * R} cy={-0.62 * R} r={R * 0.12} fill={accent} />
        </g>
      );
    }
    case "headscarf": {
      const col = m.outfitColor === "white" ? COLORS.gray : oc;
      return (
        <path
          d={
            front
              ? `M${-1.12 * R},${-0.1 * R}A${1.14 * R},${1.16 * R} 0 0 1 ${1.12 * R},${-0.1 * R}Q0,${-0.62 * R} ${-1.12 * R},${-0.1 * R}Z`
              : `M${-1.08 * R},${0.4 * R}A${1.12 * R},${1.14 * R} 0 0 1 ${0.95 * R},${-0.55 * R}Q${0.2 * R},${-0.5 * R} ${-0.3 * R},${-0.1 * R}Q${-0.6 * R},${0.3 * R} ${-1.08 * R},${0.4 * R}Z`
          }
          fill={g.side(col, 0.3)}
        />
      );
    }
    case "hard-hat": {
      const y = "#F2C21A";
      return (
        <g>
          <path
            d={`M${-1.05 * R},${-0.2 * R}A${1.06 * R},${1.08 * R} 0 0 1 ${1.05 * R},${-0.2 * R}Z`}
            fill={g.side(y, 0.3)}
          />
          <path d={ell(front ? 0 : 0.12 * R, -0.22 * R, 1.32 * R, 0.13 * R)} fill={shade(y, 0.15)} />
          <rect x={-0.08 * R} y={-1.08 * R} width={0.16 * R} height={0.85 * R} fill={shade(y, 0.12)} />
        </g>
      );
    }
    default:
      return null;
  }
};

/** A glass bubble helmet (space-helmet or a spacesuit), drawn last. */
export const SpaceHelmet: React.FC<{ c: HeadCtx; rim: string }> = ({ c, rim }) => {
  const { R } = c;
  return (
    <g>
      <circle
        cx={0}
        cy={0.05 * R}
        r={1.42 * R}
        fill={GLASS}
        fillOpacity={0.16}
        stroke={mix(GLASS, "#FFFFFF", 0.4)}
        strokeWidth={R * 0.06}
      />
      <path
        d={`M${-0.98 * R},${-0.5 * R}Q${-0.72 * R},${-1.05 * R} ${-0.2 * R},${-1.2 * R}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={R * 0.09}
        strokeLinecap="round"
        opacity={0.75}
      />
      <path
        d={`M${0.9 * R},${0.6 * R}Q${1.1 * R},${0.2 * R} ${1.15 * R},${-0.2 * R}`}
        fill="none"
        stroke={rim}
        strokeWidth={R * 0.05}
        strokeLinecap="round"
        opacity={0.8}
      />
      <path d={ell(0, 1.36 * R, 0.9 * R, 0.2 * R)} fill="#D9DDE3" />
    </g>
  );
};
