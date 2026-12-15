/**
 * Held props, flat-shaded with depth (side gradient, a gloss streak, glows on light sources). Grip point
 * (centre of the fist) at (0,0), pointing up (−y), sized for a stick hand next to a 400-unit adult.
 */
import React from "react";
import { withEverydayHeld } from "@strix/shared";
import type { HandheldProp } from "@strix/shared";
import type { HeldPropProps } from "../../types";
import { ell, type Grads, poly, rrect, shade, smooth, Stroke, tint, useGrads } from "./draw";
import { FLAME, FLAME_CORE, GLASS, GOLD, GOLD_DEEP, PARCHMENT, STEEL, WOOD } from "./look";

type HArt = (p: { g: Grads; t: number; accent: string }) => React.ReactElement;

const HANDLE = "#5A3A22";

/** A gold coin face with a rim and a gloss. */
export const Coin: React.FC<{ g: Grads; x: number; y: number; r: number }> = ({ g, x, y, r }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={g.side(GOLD, 0.35)} />
    <circle cx={x} cy={y} r={r * 0.7} fill="none" stroke={GOLD_DEEP} strokeWidth={r * 0.12} />
    <path
      d={`M${x - r * 0.55},${y - r * 0.2}A${r * 0.6},${r * 0.6} 0 0 1 ${x - r * 0.1},${y - r * 0.6}`}
      fill="none"
      stroke="#FFF6CF"
      strokeWidth={r * 0.16}
      strokeLinecap="round"
    />
  </g>
);

/** A "$" as strokes (keeps it a drawing). */
export const Dollar: React.FC<{ x: number; y: number; s: number; c: string; w?: number }> = ({
  x,
  y,
  s,
  c,
  w = 4,
}) => (
  <Stroke
    d={`M${x + s * 0.45},${y - s * 0.55}Q${x},${y - s * 0.85} ${x - s * 0.4},${y - s * 0.5}Q${x - s * 0.5},${y - s * 0.1} ${x},${y}Q${x + s * 0.5},${y + s * 0.15} ${x + s * 0.4},${y + s * 0.5}Q${x},${y + s * 0.85} ${x - s * 0.45},${y + s * 0.55}M${x},${y - s}L${x},${y + s}`}
    w={w}
    c={c}
  />
);

/** A flickering flame with a hot core and a soft glow. */
export const Flame: React.FC<{ g: Grads; x: number; y: number; s: number; t: number; glow?: number }> = ({
  g,
  x,
  y,
  s,
  t,
  glow = 1,
}) => {
  const f = Math.sin(t * 17) * 0.08 + Math.sin(t * 29 + 1) * 0.05;
  const lean = Math.sin(t * 7) * 0.12;
  const h = s * (1 + f);
  const outer = smooth(
    [
      [x - s * 0.45, y],
      [x - s * 0.5, y - h * 0.45],
      [x - s * 0.1 + lean * s, y - h * 0.75],
      [x + lean * s * 2, y - h * 1.25],
      [x + s * 0.25 + lean * s, y - h * 0.7],
      [x + s * 0.5, y - h * 0.35],
      [x + s * 0.4, y],
    ],
    true,
  );
  const inner = smooth(
    [
      [x - s * 0.22, y - s * 0.05],
      [x - s * 0.2, y - h * 0.4],
      [x + lean * s * 1.5, y - h * 0.8],
      [x + s * 0.2, y - h * 0.35],
      [x + s * 0.2, y - s * 0.05],
    ],
    true,
  );
  return (
    <g>
      <circle cx={x} cy={y - h * 0.5} r={s * 2.2} fill={g.glow(FLAME, 0.45 * glow)} />
      <path
        d={outer}
        fill={g.lin([
          [0, "#FFD36A"],
          [1, FLAME],
        ])}
      />
      <path d={inner} fill={FLAME_CORE} />
    </g>
  );
};

const ART: Record<HandheldProp, HArt> = withEverydayHeld({
  coin: ({ g }) => <Coin g={g} x={0} y={-16} r={17} />,
  "money-bag": ({ g }) => (
    <g>
      <path
        d={smooth(
          [
            [-6, -48],
            [-30, -34],
            [-36, -8],
            [-22, 10],
            [22, 10],
            [36, -8],
            [30, -34],
            [6, -48],
          ],
          true,
        )}
        fill={g.side("#C99A5B", 0.35)}
      />
      <path
        d={poly([
          [-8, -46],
          [-17, -62],
          [0, -55],
          [17, -62],
          [8, -46],
        ])}
        fill={shade("#C99A5B", 0.15)}
      />
      <Stroke d="M-10,-46L10,-46" w={5} c="#6B4A26" />
      <Dollar x={0} y={-14} s={13} c="#5A3A1A" />
    </g>
  ),
  scroll: ({ g }) => (
    <g>
      <rect x={-14} y={-62} width={28} height={74} fill={g.side(PARCHMENT, 0.25)} />
      <path d={ell(0, -62, 18, 7)} fill={shade(PARCHMENT, 0.15)} />
      <path d={ell(0, 12, 18, 7)} fill={shade(PARCHMENT, 0.15)} />
      {[-44, -32, -20].map((y) => (
        <Stroke key={y} d={`M-7,${y}L7,${y}`} w={2.4} c="#8A6A3A" />
      ))}
      <rect x={-15} y={-8} width={30} height={7} fill="#B8352B" />
    </g>
  ),
  book: ({ g, accent }) => (
    <g>
      <path d={rrect(-24, -64, 48, 62, 4)} fill={g.side(accent, 0.35)} />
      <rect x={-24} y={-64} width={8} height={62} fill={shade(accent, 0.35)} />
      <rect x={20} y={-60} width={4} height={54} fill="#F2EEE6" />
      <rect x={-6} y={-50} width={20} height={12} rx={2} fill={tint(accent, 0.6)} />
    </g>
  ),
  sword: ({ g }) => (
    <g>
      <path
        d={poly([
          [-7, -16],
          [-8, -128],
          [0, -146],
          [8, -128],
          [7, -16],
        ])}
        fill={g.side(STEEL, 0.4)}
      />
      <Stroke d="M2,-24L2,-124" w={2.5} c="#FFFFFF" o={0.6} />
      <rect x={-26} y={-18} width={52} height={9} rx={4} fill={g.side(GOLD, 0.35)} />
      <rect x={-5} y={-10} width={10} height={26} rx={4} fill={HANDLE} />
      <circle cx={0} cy={20} r={6} fill={GOLD} />
    </g>
  ),
  shield: ({ g, accent }) => (
    <g>
      <path d={ell(0, 0, 52, 56)} fill={g.side(accent, 0.38)} />
      <path d={ell(0, 0, 42, 46)} fill="none" stroke={shade(accent, 0.3)} strokeWidth={4} />
      <circle cx={0} cy={0} r={13} fill={g.side(GOLD, 0.35)} />
      <path
        d="M18,-38A46,46 0 0 1 38,-14"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.5}
      />
    </g>
  ),
  spear: ({ g }) => (
    <g>
      <Stroke d="M0,100L0,-166" w={7} c={HANDLE} />
      <path
        d={poly([
          [-11, -162],
          [0, -206],
          [11, -162],
          [0, -156],
        ])}
        fill={g.side(STEEL, 0.4)}
      />
    </g>
  ),
  torch: ({ g, t }) => (
    <g>
      <Stroke d="M0,22L-2,-52" w={9} c={HANDLE} />
      <path
        d={poly([
          [-12, -50],
          [12, -50],
          [10, -66],
          [-10, -66],
        ])}
        fill={g.side(WOOD, 0.3)}
      />
      <Flame g={g} x={0} y={-64} s={30} t={t} />
    </g>
  ),
  flag: ({ g, t, accent }) => {
    const top: [number, number][] = [];
    const bot: [number, number][] = [];
    for (let i = 0; i <= 5; i++) {
      top.push([i * 18, -176 + Math.sin(t * 6 - i * 0.9) * (2 + i * 1.6)]);
      bot.push([90 - i * 18, -118 + Math.sin(t * 6 - (5 - i) * 0.9) * (2 + (5 - i) * 1.6)]);
    }
    return (
      <g>
        <path
          d={`${smooth([...top, ...bot])}Z`}
          fill={g.lin(
            [
              [0, shade(accent, 0.2)],
              [0.5, accent],
              [1, tint(accent, 0.15)],
            ],
            0,
            0,
            1,
            0,
          )}
        />
        <Stroke d="M0,30L0,-184" w={7} c={HANDLE} />
        <circle cx={0} cy={-188} r={6} fill={GOLD} />
      </g>
    );
  },
  crown: ({ g }) => (
    <g>
      <path
        d={poly([
          [-32, -6],
          [-36, -52],
          [-18, -32],
          [0, -60],
          [18, -32],
          [36, -52],
          [32, -6],
        ])}
        fill={g.side(GOLD, 0.35)}
      />
      <rect x={-32} y={-16} width={64} height={10} fill={GOLD_DEEP} />
      <circle cx={0} cy={-26} r={6} fill="#D9352B" />
    </g>
  ),
  phone: ({ g }) => (
    <g>
      <path d={rrect(-15, -52, 30, 56, 6)} fill="#1C1B22" />
      <path
        d={rrect(-11, -47, 22, 44, 3)}
        fill={g.lin([
          [0, "#7FC8F8"],
          [1, "#2F6FB8"],
        ])}
      />
      <circle cx={0} cy={-25} r={22} fill={g.glow("#9FD3F0", 0.25)} />
    </g>
  ),
  "test-tube": ({ t }) => (
    <g>
      <path d="M-10,-80L-10,-8Q-10,8 0,8Q10,8 10,-8L10,-80Z" fill={GLASS} fillOpacity={0.35} />
      <path d="M-10,-34L-10,-8Q-10,8 0,8Q10,8 10,-8L10,-34Z" fill="#59D36B" />
      {[0, 1, 2].map((i) => {
        const u = (t * 0.8 + i / 3) % 1;
        return (
          <circle
            key={i}
            cx={(i - 1) * 4}
            cy={-12 - u * 56}
            r={2.5 + i * 0.5}
            fill="#B8F5C2"
            opacity={1 - u}
          />
        );
      })}
      <Stroke d="M-6,-74L-6,-14" w={3} c="#FFFFFF" o={0.6} />
      <rect x={-14} y={-84} width={28} height={6} rx={3} fill={STEEL} />
    </g>
  ),
  lightbulb: ({ g, t }) => {
    const glow = 0.6 + 0.25 * Math.sin(t * 5);
    return (
      <g>
        <circle cx={0} cy={-52} r={64} fill={g.glow("#FFE27A", 0.6 * glow)} />
        <circle
          cx={0}
          cy={-52}
          r={24}
          fill={g.rad(
            [
              [0, "#FFFBE0"],
              [1, "#FFD34D"],
            ],
            0.4,
            0.4,
            0.7,
          )}
        />
        <rect x={-11} y={-30} width={22} height={22} rx={3} fill={g.side(STEEL, 0.4)} />
        <Stroke d="M-6,-40Q0,-56 6,-40" w={2.4} c="#C98F12" />
      </g>
    );
  },
  bread: ({ g }) => (
    <g transform="rotate(-25)">
      <path d={ell(0, -22, 22, 46)} fill={g.side("#D99A4E", 0.35)} />
      {[-40, -22, -4].map((y) => (
        <Stroke key={y} d={`M-10,${y - 6}L8,${y + 2}`} w={3} c="#A8692A" />
      ))}
    </g>
  ),
});

/** Kinds whose face covers the hand (draw the hand first). */
export const HAND_BEHIND: ReadonlySet<HandheldProp> = new Set(["shield"]);
/** Kinds with lettering/asymmetry that should not mirror when the holder faces left. */
export const NO_MIRROR: ReadonlySet<HandheldProp> = new Set(["money-bag", "book", "phone"]);

export const StickHeldProp: React.FC<HeldPropProps> = ({ kind, frame, fps, theme }) => {
  const g = useGrads();
  const Art = ART[kind];
  return (
    <g>
      <Art g={g} t={frame / Math.max(1, fps)} accent={theme.accent} />
      {g.node()}
    </g>
  );
};
