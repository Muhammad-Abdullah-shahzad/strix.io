/**
 * Scene props of the cinematic stick look: flat-shaded shapes with depth (a lit side toward the key light,
 * a shaded side, top faces, gloss streaks, soft occlusion at the base) and glowing light sources. Real scale
 * next to a 400-unit adult: doors and gates are taller than a person, houses, ships and towers much bigger.
 * Base at (0,0), centred on x, y up negative. Colours sink toward the mood of the time of day; lights glow.
 */
import React from "react";
import { withEverydayProps } from "@strix/shared";
import { SCENE_PROPS, type SceneProp, type TimeOfDay } from "@strix/shared";
import type { PropArtProps } from "../../types";
import {
  ell,
  type Grads,
  mix,
  type P,
  poly,
  rnd,
  rrect,
  shade,
  smooth,
  Stroke,
  tint,
  useGrads,
} from "./draw";
import { Coin, Dollar, Flame } from "./held";
import { FLAME, GLASS, GOLD, GOLD_DEEP, LEAF, PARCHMENT, STEEL, STONE, WOOD, WOOD_DARK } from "./look";

/** Footprint per prop in stage units (CHARACTER_HEIGHT = 400): real scale next to a person. */
export const PROP_SIZE: Record<SceneProp, { width: number; height: number }> = withEverydayProps({
  "coin-pile": { width: 130, height: 56 },
  "money-bag": { width: 96, height: 116 },
  "treasure-chest": { width: 190, height: 160 },
  scroll: { width: 100, height: 126 },
  books: { width: 112, height: 88 },
  crown: { width: 120, height: 100 },
  sword: { width: 84, height: 190 },
  shield: { width: 110, height: 136 },
  "test-tubes": { width: 180, height: 146 },
  hourglass: { width: 116, height: 172 },
  flag: { width: 230, height: 640 },
  torch: { width: 90, height: 380 },
  cart: { width: 360, height: 240 },
  throne: { width: 240, height: 430 },
  table: { width: 340, height: 196 },
  computer: { width: 340, height: 350 },
  "chart-board": { width: 290, height: 440 },
  globe: { width: 180, height: 280 },
  map: { width: 300, height: 390 },
  lightbulb: { width: 130, height: 200 },
  clock: { width: 180, height: 500 },
  wheat: { width: 200, height: 256 },
  barrel: { width: 140, height: 180 },
  fire: { width: 190, height: 210 },
  rock: { width: 250, height: 140 },
  ship: { width: 1000, height: 940 },
  tent: { width: 580, height: 470 },
  column: { width: 170, height: 920 },
  statue: { width: 260, height: 780 },
  tree: { width: 580, height: 900 },
  house: { width: 820, height: 840 },
  tower: { width: 420, height: 1320 },
  wall: { width: 1040, height: 470 },
  gate: { width: 840, height: 880 },
  rocket: { width: 380, height: 1320 },
  planet: { width: 760, height: 440 },
});

const BACK: readonly SceneProp[] = [
  "ship",
  "tent",
  "column",
  "statue",
  "tree",
  "house",
  "tower",
  "wall",
  "gate",
  "rocket",
  "planet",
];
const FRONT: readonly SceneProp[] = [
  "coin-pile",
  "money-bag",
  "treasure-chest",
  "scroll",
  "books",
  "crown",
  "shield",
  "test-tubes",
];
export const PROP_LAYER: Record<SceneProp, "back" | "mid" | "front"> = Object.fromEntries(
  SCENE_PROPS.map((k) => [k, BACK.includes(k) ? "back" : FRONT.includes(k) ? "front" : "mid"]),
) as Record<SceneProp, "back" | "mid" | "front">;

type C = {
  g: Grads;
  t: number;
  seed: number;
  accent: string;
  time: TimeOfDay;
  /** Lights on (sunset and night): windows and lamps glow. */
  lit: boolean;
  /** Sink a surface colour toward the mood of the time of day. */
  L: (c: string) => string;
};
type Art = (c: C) => React.ReactElement;

const MOOD: Record<TimeOfDay, [string, number]> = {
  day: ["#BFD3EA", 0.06],
  sunset: ["#5B2F4E", 0.14],
  night: ["#141B36", 0.46],
};
const WIN_LIT = "#FFC46B";
const WIN_DAY = "#9FC0DA";

/* ---------- helpers ---------- */

const Glow: React.FC<{ g: Grads; x: number; y: number; r: number; c: string; a?: number }> = ({
  g,
  x,
  y,
  r,
  c,
  a = 0.55,
}) => <circle cx={x} cy={y} r={r} fill={g.glow(c, a)} />;

/** A white gloss streak. */
const Gloss: React.FC<{ d: string; w: number; o?: number }> = ({ d, w, o = 0.35 }) => (
  <path d={d} fill="none" stroke="#FFFFFF" strokeWidth={w} strokeLinecap="round" opacity={o} />
);

/** A box seen slightly from above: front face + lighter top face. */
const Box: React.FC<{
  c: C;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  col: string;
  r?: number;
}> = ({ c, x, y, w, h, depth, col, r = 4 }) => (
  <g>
    <path
      d={poly([
        [x, y],
        [x + depth * 0.5, y - depth],
        [x + w + depth * 0.5, y - depth],
        [x + w, y],
      ])}
      fill={c.L(tint(col, 0.22))}
    />
    <path d={rrect(x, y, w, h, r)} fill={c.g.side(c.L(col), 0.3)} />
  </g>
);

/** A window: lit warm at sunset/night (with a glow), pale glass by day; mullions. */
const Window: React.FC<{
  c: C;
  x: number;
  y: number;
  w: number;
  h: number;
  arch?: boolean;
  on?: boolean;
  frame?: string;
}> = ({ c, x, y, w, h, arch, on = true, frame = "#2A2230" }) => {
  const lit = c.lit && on;
  const pane = lit
    ? c.g.lin([
        [0, "#FFE3A3"],
        [1, WIN_LIT],
      ])
    : c.g.lin([
        [0, c.L(tint(WIN_DAY, 0.2))],
        [1, c.L(shade(WIN_DAY, 0.15))],
      ]);
  const shape = arch
    ? `M${x},${y + h}V${y + w / 2}A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2}V${y + h}Z`
    : rrect(x, y, w, h, 2);
  return (
    <g>
      {lit ? (
        <Glow
          g={c.g}
          x={x + w / 2}
          y={y + h / 2}
          r={Math.max(w, h) * 1.1}
          c={WIN_LIT}
          a={c.time === "night" ? 0.5 : 0.3}
        />
      ) : null}
      <path d={shape} fill={c.L(frame)} transform={`translate(${-w * 0.08} ${-w * 0.08}) scale(1)`} />
      <path d={shape} fill={pane} />
      <Stroke
        d={`M${x + w / 2},${y + (arch ? w * 0.1 : 0)}V${y + h}M${x},${y + h * 0.5}H${x + w}`}
        w={Math.max(2, w * 0.07)}
        c={c.L(frame)}
      />
      {!lit ? (
        <Gloss d={`M${x + w * 0.2},${y + h * 0.75}L${x + w * 0.38},${y + h * 0.3}`} w={w * 0.08} o={0.45} />
      ) : null}
    </g>
  );
};

/** Stone-block texture lines inside a rect. */
function blocks(x: number, y: number, w: number, h: number, bw: number, bh: number): string {
  let d = "";
  for (let yy = y + bh; yy < y + h - 2; yy += bh) d += `M${x},${yy}H${x + w}`;
  for (let r = 0, yy = y; yy < y + h - 2; r++, yy += bh) {
    for (let xx = x + (r % 2 ? bw / 2 : bw); xx < x + w - 4; xx += bw)
      d += `M${xx},${yy}V${Math.min(y + h, yy + bh)}`;
  }
  return d;
}

/* ---------- the props ---------- */

const ART: Record<SceneProp, Art> = withEverydayProps({
  "coin-pile": (c) => {
    const stacks: [number, number][] = [
      [-36, 5],
      [-4, 7],
      [28, 4],
      [8, 3],
    ];
    return (
      <g>
        {stacks.map(([x, n], i) => (
          <g key={i} transform={`translate(${x} ${i === 3 ? 4 : 0})`}>
            {Array.from({ length: n }, (_, j) => (
              <g key={j}>
                <path d={rrect(-22, -8 - j * 8 - 7, 44, 10, 5)} fill={c.g.side(GOLD_DEEP, 0.3)} />
                <path d={ell(0, -12 - j * 8, 22, 6.5)} fill={c.g.side(GOLD, 0.3)} />
              </g>
            ))}
          </g>
        ))}
        <path d={ell(-58, -6, 14, 5)} fill={c.g.side(GOLD, 0.3)} />
        <Coin g={c.g} x={52} y={-14} r={13} />
        {[0, 1].map((i) => {
          const u = (c.t * 0.7 + i * 0.5) % 1;
          const z = 7 * Math.sin(Math.PI * u);
          const x = i ? 18 : -30;
          const y = i ? -48 : -64;
          return (
            <path
              key={i}
              d={`M${x},${y - z}Q${x},${y} ${x + z},${y}Q${x},${y} ${x},${y + z}Q${x},${y} ${x - z},${y}Q${x},${y} ${x},${y - z}Z`}
              fill="#FFF6CF"
            />
          );
        })}
      </g>
    );
  },
  "money-bag": (c) => (
    <g>
      <path
        d={smooth(
          [
            [-8, -92],
            [-40, -70],
            [-48, -26],
            [-30, 0],
            [30, 0],
            [48, -26],
            [40, -70],
            [8, -92],
          ],
          true,
        )}
        fill={c.g.side(c.L("#C99A5B"), 0.35)}
      />
      <path
        d={poly([
          [-10, -90],
          [-24, -114],
          [0, -104],
          [24, -114],
          [10, -90],
        ])}
        fill={c.L(shade("#C99A5B", 0.15))}
      />
      <Stroke d="M-14,-90L14,-90" w={7} c="#6B4A26" />
      <Dollar x={0} y={-42} s={20} c="#5A3A1A" w={6} />
      <Gloss d="M26,-66Q36,-48 32,-28" w={6} o={0.3} />
    </g>
  ),
  "treasure-chest": (c) => {
    const glow = 0.5 + 0.2 * Math.sin(c.t * 3);
    return (
      <g>
        <Glow g={c.g} x={0} y={-112} r={110} c="#FFD36A" a={glow} />
        <path
          d={poly([
            [-84, -96],
            [-74, -150],
            [74, -150],
            [84, -96],
          ])}
          fill={c.g.side(c.L(WOOD_DARK), 0.3)}
        />
        <path d={ell(0, -98, 80, 12)} fill="#FFE08A" />
        {[-40, -14, 12, 38].map((x, i) => (
          <path key={i} d={ell(x, -104 - (i % 2) * 6, 13, 5)} fill={GOLD} />
        ))}
        <Box c={c} x={-88} y={-100} w={176} h={100} depth={0} col={WOOD} r={6} />
        {[-60, 0, 60].map((x) => (
          <rect key={x} x={x - 7} y={-100} width={14} height={100} fill={c.g.side(c.L(GOLD_DEEP), 0.3)} />
        ))}
        <path d={rrect(-14, -82, 28, 30, 4)} fill={c.g.side(GOLD, 0.3)} />
        <circle cx={0} cy={-70} r={5} fill={WOOD_DARK} />
      </g>
    );
  },
  scroll: (c) => (
    <g>
      <path d={rrect(-36, -110, 72, 96, 3)} fill={c.g.side(c.L(PARCHMENT), 0.25)} />
      {[-88, -74, -60, -46].map((y, i) => (
        <Stroke key={y} d={`M-22,${y}L${i === 3 ? 6 : 22},${y}`} w={4} c={c.L("#8A6A3A")} />
      ))}
      <path d={rrect(-44, -122, 88, 18, 9)} fill={c.g.side(c.L(shade(PARCHMENT, 0.12)), 0.3)} />
      <path d={rrect(-44, -22, 88, 22, 11)} fill={c.g.side(c.L(shade(PARCHMENT, 0.12)), 0.3)} />
      <rect x={-6} y={-24} width={12} height={26} fill="#B8352B" />
    </g>
  ),
  books: (c) => {
    const cols = ["#3A6EA5", "#C0463A", "#3FA266", "#E0A030"];
    return (
      <g>
        {cols.slice(0, 3).map((col, i) => (
          <g key={i}>
            <path d={rrect(-52 + i * 4, -22 - i * 22, 100 - i * 8, 22, 3)} fill={c.g.side(c.L(col), 0.3)} />
            <rect
              x={-46 + i * 4}
              y={-18 - i * 22}
              width={86 - i * 8}
              height={4}
              fill="#F1EBDD"
              opacity={0.85}
            />
          </g>
        ))}
        <g transform="translate(-6 -66) rotate(-12)">
          <path d={rrect(-36, -18, 76, 18, 3)} fill={c.g.side(c.L(cols[3]!), 0.3)} />
          <rect x={-30} y={-14} width={64} height={4} fill="#F1EBDD" opacity={0.85} />
        </g>
      </g>
    );
  },
  crown: (c) => (
    <g>
      <path
        d={smooth(
          [
            [-58, -6],
            [-52, -36],
            [0, -42],
            [52, -36],
            [58, -6],
            [0, 2],
          ],
          true,
        )}
        fill={c.g.side(c.L("#9E2B3A"), 0.35)}
      />
      {[-54, 54].map((x) => (
        <circle key={x} cx={x} cy={-4} r={7} fill={GOLD} />
      ))}
      <path
        d={poly([
          [-36, -38],
          [-42, -92],
          [-20, -66],
          [0, -100],
          [20, -66],
          [42, -92],
          [36, -38],
        ])}
        fill={c.g.side(GOLD, 0.35)}
      />
      <rect x={-37} y={-52} width={74} height={14} fill={GOLD_DEEP} />
      <circle cx={0} cy={-66} r={8} fill="#D9352B" />
      <circle cx={-24} cy={-45} r={5} fill="#3A8BD8" />
      <circle cx={24} cy={-45} r={5} fill="#3FB950" />
      <Gloss d="M16,-80L22,-58" w={4} o={0.6} />
    </g>
  ),
  sword: (c) => (
    <g>
      <path
        d={smooth(
          [
            [-40, 0],
            [-30, -16],
            [0, -22],
            [30, -16],
            [40, 0],
          ],
          true,
        )}
        fill={c.g.side(c.L(STONE), 0.3)}
      />
      <path
        d={poly([
          [-8, -14],
          [-9, -124],
          [9, -124],
          [8, -14],
        ])}
        fill={c.g.side(c.L(STEEL), 0.4)}
      />
      <Stroke d="M2,-24L2,-120" w={3} c="#FFFFFF" o={0.55} />
      <rect x={-30} y={-134} width={60} height={11} rx={5} fill={c.g.side(GOLD, 0.35)} />
      <rect x={-6} y={-170} width={12} height={38} rx={5} fill={c.L("#5A3A22")} />
      <circle cx={0} cy={-176} r={8} fill={GOLD} />
    </g>
  ),
  shield: (c) => (
    <g transform="rotate(-8 0 0)">
      <path
        d={smooth(
          [
            [0, -2],
            [-50, -40],
            [-52, -110],
            [0, -132],
            [52, -110],
            [50, -40],
          ],
          true,
        )}
        fill={c.g.side(c.L(c.accent), 0.38)}
      />
      <path
        d={smooth(
          [
            [0, -16],
            [-38, -46],
            [-40, -104],
            [0, -120],
            [40, -104],
            [38, -46],
          ],
          true,
        )}
        fill="none"
        stroke={c.L(GOLD_DEEP)}
        strokeWidth={6}
      />
      <circle cx={0} cy={-70} r={14} fill={c.g.side(GOLD, 0.35)} />
      <Gloss d="M22,-110Q40,-96 40,-70" w={6} o={0.35} />
    </g>
  ),
  "test-tubes": (c) => {
    const cols = ["#59D36B", "#5AB8FF", "#FF7A9A", "#FFD24A"];
    return (
      <g>
        <Box c={c} x={-88} y={-34} w={150} h={14} depth={8} col={WOOD} r={3} />
        {[-16, 0].map((y, i) => (
          <rect key={i} x={i ? 54 : -84} y={-34 + y + 14} width={8} height={20 - y} fill={c.L(WOOD_DARK)} />
        ))}
        {cols.map((col, i) => {
          const x = -66 + i * 34;
          const lvl = 34 + (i % 2) * 14;
          return (
            <g key={i}>
              <Glow g={c.g} x={x} y={-60} r={34} c={col} a={0.3} />
              <path
                d={`M${x - 11},-110L${x - 11},-34Q${x - 11},-20 ${x},-20Q${x + 11},-20 ${x + 11},-34L${x + 11},-110Z`}
                fill={GLASS}
                fillOpacity={0.28}
              />
              <path
                d={`M${x - 11},${-20 - lvl}L${x - 11},-34Q${x - 11},-20 ${x},-20Q${x + 11},-20 ${x + 11},-34L${x + 11},${-20 - lvl}Z`}
                fill={col}
              />
              <Stroke d={`M${x - 5},-104L${x - 5},-36`} w={3} c="#FFFFFF" o={0.5} />
              {[0, 1].map((b) => {
                const u = (c.t * 0.9 + b * 0.5 + i * 0.27) % 1;
                return (
                  <circle
                    key={b}
                    cx={x + (b ? 3 : -3)}
                    cy={-26 - u * lvl}
                    r={2.6}
                    fill="#FFFFFF"
                    opacity={0.7 * (1 - u)}
                  />
                );
              })}
            </g>
          );
        })}
        <g>
          <path d="M70,-74L70,-50L90,-10Q92,0 82,0L58,0Q48,0 50,-10L70,-50" fill={GLASS} fillOpacity={0.3} />
          <path d="M56,-24L84,-24L90,-10Q92,0 82,0L58,0Q48,0 50,-10Z" fill="#A66BFF" />
          <rect x={64} y={-82} width={14} height={10} rx={2} fill={c.L(WOOD)} />
        </g>
      </g>
    );
  },
  hourglass: (c) => {
    const u = (c.t / 6) % 1;
    return (
      <g>
        <Box c={c} x={-56} y={-18} w={112} h={18} depth={6} col={WOOD} r={4} />
        <Box c={c} x={-56} y={-172} w={112} h={16} depth={0} col={WOOD} r={4} />
        {[-46, 46].map((x) => (
          <rect key={x} x={x - 5} y={-158} width={10} height={142} fill={c.g.side(c.L(WOOD_DARK), 0.3)} />
        ))}
        <path
          d="M-36,-156Q-36,-104 -4,-88L-4,-84Q-36,-70 -36,-18L36,-18Q36,-70 4,-84L4,-88Q36,-104 36,-156Z"
          fill={GLASS}
          fillOpacity={0.3}
        />
        <path
          d={`M${-30 + u * 22},${-150 + u * 50}Q0,${-100 + u * 10} ${30 - u * 22},${-150 + u * 50}Q20,-98 0,-90Q-20,-98 ${-30 + u * 22},${-150 + u * 50}Z`}
          fill="#E8B04A"
        />
        <path
          d={`M-34,-18Q-30,${-30 - u * 30} 0,${-34 - u * 30}Q30,${-30 - u * 30} 34,-18Z`}
          fill="#E8B04A"
        />
        <Stroke d="M0,-88L0,-30" w={2.4} c="#E8B04A" />
        <Gloss d="M-26,-146Q-28,-118 -14,-102" w={4} o={0.5} />
      </g>
    );
  },
  flag: (c) => {
    const top: P[] = [];
    const bot: P[] = [];
    for (let i = 0; i <= 6; i++) {
      top.push([8 + i * 34, -606 + Math.sin(c.t * 4 - i * 0.8) * (3 + i * 3)]);
      bot.push([8 + (6 - i) * 34, -460 + Math.sin(c.t * 4 - (6 - i) * 0.8) * (3 + (6 - i) * 3)]);
    }
    return (
      <g>
        <path
          d={`${smooth([...top, ...bot])}Z`}
          fill={c.g.lin(
            [
              [0, c.L(shade(c.accent, 0.25))],
              [0.5, c.L(c.accent)],
              [1, c.L(tint(c.accent, 0.2))],
            ],
            0,
            0,
            1,
            0,
          )}
        />
        <path d={rrect(-6, -620, 12, 620, 5)} fill={c.g.side(c.L("#6B4A2E"), 0.35)} />
        <circle cx={0} cy={-628} r={12} fill={c.g.side(GOLD, 0.35)} />
        <path
          d={smooth(
            [
              [-36, 0],
              [-24, -24],
              [24, -24],
              [36, 0],
            ],
            true,
          )}
          fill={c.g.side(c.L(STONE), 0.3)}
        />
      </g>
    );
  },
  torch: (c) => (
    <g>
      <Glow g={c.g} x={0} y={-350} r={170} c={FLAME} a={c.lit ? 0.5 : 0.3} />
      <path
        d={poly([
          [-6, -320],
          [6, -320],
          [10, 0],
          [-10, 0],
        ])}
        fill={c.g.side(c.L("#4A3426"), 0.35)}
      />
      <path
        d={poly([
          [-30, -330],
          [30, -330],
          [18, -300],
          [-18, -300],
        ])}
        fill={c.g.side(c.L("#3C3A40"), 0.35)}
      />
      <Flame g={c.g} x={0} y={-326} s={42} t={c.t} glow={0} />
      <path
        d={smooth(
          [
            [-28, 0],
            [-18, -16],
            [18, -16],
            [28, 0],
          ],
          true,
        )}
        fill={c.L(STONE)}
      />
    </g>
  ),
  cart: (c) => {
    const wheel = (x: number) => (
      <g key={x}>
        <circle cx={x} cy={-76} r={76} fill={c.g.side(c.L(WOOD_DARK), 0.3)} />
        <circle cx={x} cy={-76} r={60} fill={c.L(shade(WOOD_DARK, 0.35))} />
        {[0, 45, 90, 135].map((a) => (
          <Stroke
            key={a}
            d={`M${x + Math.cos((a * Math.PI) / 180) * 60},${-76 + Math.sin((a * Math.PI) / 180) * 60}L${x - Math.cos((a * Math.PI) / 180) * 60},${-76 - Math.sin((a * Math.PI) / 180) * 60}`}
            w={8}
            c={c.L(WOOD_DARK)}
          />
        ))}
        <circle cx={x} cy={-76} r={14} fill={c.L(STEEL)} />
      </g>
    );
    return (
      <g>
        <path
          d={smooth(
            [
              [-150, -150],
              [-140, -206],
              [-60, -228],
              [20, -214],
              [100, -232],
              [150, -150],
            ],
            true,
          )}
          fill={c.g.side(c.L("#D9B04E"), 0.3)}
        />
        <Box c={c} x={-170} y={-160} w={320} h={70} depth={14} col={WOOD} r={5} />
        {[-110, -40, 30, 100].map((x) => (
          <Stroke key={x} d={`M${x},-150V-98`} w={3} c={c.L(WOOD_DARK)} o={0.6} />
        ))}
        <Stroke d="M150,-110L178,-96" w={10} c={c.L(WOOD_DARK)} />
        {wheel(-90)}
        {wheel(90)}
      </g>
    );
  },
  throne: (c) => (
    <g>
      <path
        d={smooth(
          [
            [-100, -170],
            [-104, -350],
            [-70, -410],
            [0, -430],
            [70, -410],
            [104, -350],
            [100, -170],
          ],
          true,
        )}
        fill={c.g.side(c.L(GOLD_DEEP), 0.35)}
      />
      <path
        d={smooth(
          [
            [-74, -180],
            [-78, -340],
            [-50, -386],
            [0, -400],
            [50, -386],
            [78, -340],
            [74, -180],
          ],
          true,
        )}
        fill={c.g.side(c.L("#8E2436"), 0.35)}
      />
      <circle cx={0} cy={-366} r={14} fill={c.g.side(GOLD, 0.3)} />
      <Box c={c} x={-110} y={-180} w={220} h={44} depth={22} col="#8E2436" r={10} />
      <path d={rrect(-110, -140, 220, 140, 8)} fill={c.g.side(c.L(GOLD_DEEP), 0.35)} />
      <path d={rrect(-86, -124, 172, 110, 6)} fill={c.L(shade(GOLD_DEEP, 0.25))} />
      {[-122, 122].map((x) => (
        <g key={x}>
          <path d={rrect(x - 16, -246, 32, 246, 10)} fill={c.g.side(c.L(GOLD), 0.35)} />
          <circle cx={x} cy={-250} r={20} fill={c.g.side(GOLD, 0.3)} />
        </g>
      ))}
      <Gloss d="M60,-390Q84,-370 90,-330" w={6} o={0.4} />
    </g>
  ),
  table: (c) => (
    <g>
      {[-140, 140].map((x) => (
        <path
          key={x}
          d={poly([
            [x - 9, -170],
            [x + 9, -170],
            [x + 7, 0],
            [x - 7, 0],
          ])}
          fill={c.g.side(c.L(WOOD_DARK), 0.3)}
        />
      ))}
      <path
        d={poly([
          [-170, -170],
          [-150, -196],
          [150, -196],
          [170, -170],
        ])}
        fill={c.L(tint(WOOD, 0.22))}
      />
      <path d={rrect(-170, -172, 340, 22, 4)} fill={c.g.side(c.L(WOOD), 0.3)} />
      <path d={rrect(-26, -230, 34, 40, 6)} fill={c.g.side(c.L("#E8E2D6"), 0.25)} />
      <Stroke d="M8,-220Q24,-214 8,-202" w={5} c={c.L("#E8E2D6")} />
      <path d={ell(-9, -230, 17, 5)} fill={c.L("#5A3A22")} />
      <path d={ell(60, -190, 30, 7)} fill={c.L("#DDD6C8")} />
    </g>
  ),
  computer: (c) => {
    const screen = c.g.lin([
      [0, "#9DE0FF"],
      [1, "#3E86D6"],
    ]);
    const pts: P[] = [-90, -50, -10, 30, 70].map((x, i): P => [x, -230 - [10, 30, 22, 52, 70][i]!]);
    return (
      <g>
        <Glow g={c.g} x={0} y={-270} r={210} c="#7CC8FF" a={c.lit ? 0.4 : 0.22} />
        {[-150, 150].map((x) => (
          <rect key={x} x={x - 8} y={-168} width={16} height={168} fill={c.g.side(c.L("#3B3946"), 0.3)} />
        ))}
        <path
          d={poly([
            [-170, -164],
            [-152, -186],
            [152, -186],
            [170, -164],
          ])}
          fill={c.L("#6E6A7A")}
        />
        <path d={rrect(-170, -168, 340, 20, 4)} fill={c.g.side(c.L("#4B4858"), 0.3)} />
        <rect x={-12} y={-212} width={24} height={30} fill={c.L("#2A2833")} />
        <path d={rrect(-46, -188, 92, 8, 3)} fill={c.L("#2A2833")} />
        <path d={rrect(-130, -340, 260, 136, 10)} fill="#1E1C26" />
        <path d={rrect(-118, -328, 236, 112, 4)} fill={screen} />
        <Stroke d={smooth(pts)} w={6} c="#FFFFFF" />
        {pts.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={6} fill="#FFD24A" />
        ))}
        <path
          d={poly([
            [-80, -182],
            [60, -182],
            [70, -172],
            [-90, -172],
          ])}
          fill={c.L("#2A2833")}
        />
      </g>
    );
  },
  "chart-board": (c) => {
    const bars = [0.35, 0.55, 0.45, 0.8];
    const grow = Math.min(1, c.t / 1.2);
    return (
      <g>
        <Stroke d="M-110,0L-70,-250M110,0L70,-250M0,-200L0,0" w={12} c={c.L(WOOD_DARK)} />
        <path d={rrect(-140, -440, 280, 250, 8)} fill={c.g.side(c.L("#3B3946"), 0.3)} />
        <path
          d={rrect(-128, -428, 256, 226, 4)}
          fill={c.g.lin([
            [0, c.L("#F6F2EA")],
            [1, c.L("#DCD6CC")],
          ])}
        />
        <Stroke d="M-104,-224L112,-224M-104,-224L-104,-410" w={4} c={c.L("#5A5560")} />
        {bars.map((b, i) => {
          const h = 170 * b * grow;
          const col = i === 3 ? c.accent : ["#3A6EA5", "#3FA266", "#E0A030"][i]!;
          return (
            <path key={i} d={rrect(-88 + i * 50, -226 - h, 36, h + 2, 4)} fill={c.g.side(c.L(col), 0.3)} />
          );
        })}
        <Stroke
          d={`M-70,${-226 - 170 * 0.4 * grow}L-20,${-226 - 170 * 0.6 * grow}L30,${-226 - 170 * 0.5 * grow}L84,${-226 - 170 * 0.92 * grow}`}
          w={5}
          c={c.L("#D9352B")}
        />
      </g>
    );
  },
  globe: (c) => {
    const spin = (c.t * 18) % 100;
    return (
      <g>
        <path
          d={smooth(
            [
              [-60, 0],
              [-40, -22],
              [40, -22],
              [60, 0],
            ],
            true,
          )}
          fill={c.g.side(c.L(WOOD_DARK), 0.3)}
        />
        <rect x={-7} y={-90} width={14} height={72} fill={c.g.side(c.L(GOLD_DEEP), 0.3)} />
        <circle
          cx={0}
          cy={-180}
          r={80}
          fill={c.g.rad(
            [
              [0, c.L("#6FC3F2")],
              [1, c.L("#2C6DB0")],
            ],
            0.65,
            0.35,
            0.8,
          )}
        />
        <g opacity={0.95}>
          <path
            d={smooth(
              [
                [-40 + spin * 0.6, -230],
                [-10 + spin * 0.6, -238],
                [6 + spin * 0.6, -210],
                [-20 + spin * 0.6, -186],
                [-44 + spin * 0.6, -200],
              ],
              true,
            )}
            fill={c.L("#4FAE5A")}
            transform={`translate(${-spin * 1.2} 0)`}
          />
          <path
            d={smooth(
              [
                [10, -170],
                [44, -166],
                [52, -134],
                [26, -118],
                [6, -140],
              ],
              true,
            )}
            fill={c.L("#4FAE5A")}
          />
        </g>
        <path
          d="M-90,-180A90,90 0 0 1 90,-180"
          fill="none"
          stroke={c.L(GOLD_DEEP)}
          strokeWidth={7}
          transform="rotate(-20 0 -180)"
        />
        <Gloss d="M-48,-226Q-30,-248 -4,-252" w={8} o={0.4} />
      </g>
    );
  },
  map: (c) => (
    <g>
      <Stroke d="M-110,0L-80,-240M110,0L80,-240" w={12} c={c.L(WOOD_DARK)} />
      <path
        d={smooth(
          [
            [-140, -380],
            [-70, -392],
            [0, -380],
            [70, -392],
            [140, -380],
            [140, -170],
            [70, -180],
            [0, -168],
            [-70, -180],
            [-140, -170],
          ],
          true,
        )}
        fill={c.g.side(c.L(PARCHMENT), 0.25)}
      />
      <path
        d={smooth(
          [
            [-110, -330],
            [-60, -350],
            [-20, -320],
            [-40, -270],
            [-96, -262],
          ],
          true,
        )}
        fill={c.L("#9CC27A")}
      />
      <path
        d={smooth(
          [
            [30, -300],
            [90, -330],
            [118, -280],
            [80, -220],
            [36, -240],
          ],
          true,
        )}
        fill={c.L("#9CC27A")}
      />
      <path
        d="M-70,-300Q0,-240 40,-280Q70,-300 80,-260"
        fill="none"
        stroke={c.L("#B8352B")}
        strokeWidth={5}
        strokeDasharray="12 10"
        strokeLinecap="round"
      />
      <Stroke d="M68,-272L92,-248M92,-272L68,-248" w={7} c={c.L("#B8352B")} />
    </g>
  ),
  lightbulb: (c) => {
    const pulse = 0.75 + 0.25 * Math.sin(c.t * 4);
    return (
      <g>
        <Glow g={c.g} x={0} y={-120} r={150} c="#FFE27A" a={0.7 * pulse} />
        <circle
          cx={0}
          cy={-124}
          r={56}
          fill={c.g.rad(
            [
              [0, "#FFFDF0"],
              [0.6, "#FFE27A"],
              [1, "#FFC93A"],
            ],
            0.42,
            0.4,
            0.7,
          )}
        />
        <path d="M-28,-78L28,-78L22,-50L-22,-50Z" fill="#FFE27A" />
        <path d={rrect(-26, -52, 52, 36, 6)} fill={c.g.side(STEEL, 0.4)} />
        <Stroke d="M-24,-40H24M-24,-28H24" w={3} c={shade(STEEL, 0.4)} />
        <path d="M-10,-16L10,-16L6,0L-6,0Z" fill="#3B3946" />
        <Stroke d="M-14,-90L-6,-130L0,-110L6,-130L14,-90" w={4} c="#E0A030" />
      </g>
    );
  },
  clock: (c) => {
    const sw = Math.sin(c.t * Math.PI) * 14;
    const h = (c.t * 6) % 360;
    return (
      <g>
        <path
          d={smooth(
            [
              [-84, -440],
              [-80, -488],
              [0, -504],
              [80, -488],
              [84, -440],
            ],
            true,
          )}
          fill={c.g.side(c.L(WOOD_DARK), 0.3)}
        />
        <path d={rrect(-80, -446, 160, 446, 8)} fill={c.g.side(c.L(WOOD), 0.32)} />
        <circle cx={0} cy={-370} r={58} fill={c.L(GOLD_DEEP)} />
        <circle cx={0} cy={-370} r={50} fill={c.L("#F4EEDF")} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <circle key={i} cx={Math.sin(a) * 40} cy={-370 - Math.cos(a) * 40} r={3} fill="#3B3946" />;
        })}
        <Stroke
          d={`M0,-370L${Math.sin((h * Math.PI) / 180) * 34},${-370 - Math.cos((h * Math.PI) / 180) * 34}M0,-370L18,-384`}
          w={5}
          c="#2A2833"
        />
        <path d={rrect(-46, -290, 92, 250, 8)} fill={c.L(shade(WOOD_DARK, 0.3))} />
        <g transform={`rotate(${sw.toFixed(1)} 0 -286)`}>
          <Stroke d="M0,-286L0,-110" w={4} c={c.L(GOLD_DEEP)} />
          <circle cx={0} cy={-104} r={22} fill={c.g.side(GOLD, 0.35)} />
        </g>
        <Gloss d="M50,-420L56,-60" w={5} o={0.18} />
      </g>
    );
  },
  wheat: (c) => {
    const stalks = 9;
    return (
      <g>
        {Array.from({ length: stalks }, (_, i) => {
          const a = (i - (stalks - 1) / 2) * 7 + Math.sin(c.t * 1.6 + i) * 2;
          const r = (a * Math.PI) / 180;
          const L = 200 + (i % 3) * 22;
          const tip: P = [Math.sin(r) * L, -Math.cos(r) * L];
          return (
            <g key={i}>
              <Stroke d={`M0,-30L${tip[0]},${tip[1]}`} w={4} c={c.L("#B8903A")} />
              {Array.from({ length: 5 }, (_, j) => {
                const u = 0.72 + j * 0.06;
                const p: P = [Math.sin(r) * L * u, -Math.cos(r) * L * u];
                return (
                  <g key={j}>
                    <path
                      d={ell(p[0] - 6, p[1], 7, 12)}
                      transform={`rotate(${a - 28} ${p[0] - 6} ${p[1]})`}
                      fill={c.g.side(c.L("#E6B84A"), 0.3)}
                    />
                    <path
                      d={ell(p[0] + 6, p[1], 7, 12)}
                      transform={`rotate(${a + 28} ${p[0] + 6} ${p[1]})`}
                      fill={c.g.side(c.L("#E6B84A"), 0.3)}
                    />
                  </g>
                );
              })}
            </g>
          );
        })}
        <path d={rrect(-26, -70, 52, 16, 6)} fill={c.L("#8A5A2E")} />
        <path
          d={smooth(
            [
              [-36, 0],
              [-24, -40],
              [24, -40],
              [36, 0],
            ],
            true,
          )}
          fill={c.g.side(c.L("#C9A04A"), 0.3)}
        />
      </g>
    );
  },
  barrel: (c) => (
    <g>
      <path
        d={smooth(
          [
            [-58, -4],
            [-70, -90],
            [-58, -172],
            [58, -172],
            [70, -90],
            [58, -4],
          ],
          true,
        )}
        fill={c.g.side(c.L(WOOD), 0.38)}
      />
      {[-30, 0, 30].map((x) => (
        <Stroke key={x} d={`M${x},-168Q${x * 1.2},-90 ${x},-6`} w={3} c={c.L(WOOD_DARK)} o={0.6} />
      ))}
      {[-150, -26].map((y) => (
        <path key={y} d={rrect(-66, y - 7, 132, 14, 6)} fill={c.g.side(c.L("#5A5A66"), 0.35)} />
      ))}
      <path d={ell(0, -172, 58, 12)} fill={c.L(tint(WOOD, 0.15))} />
      <path d={ell(0, -172, 46, 8)} fill={c.L(shade(WOOD, 0.1))} />
    </g>
  ),
  fire: (c) => (
    <g>
      <Glow g={c.g} x={0} y={-70} r={190} c={FLAME} a={c.lit ? 0.6 : 0.35} />
      {[-30, 30].map((a, i) => (
        <path
          key={i}
          d={rrect(-70, -14, 140, 22, 11)}
          transform={`rotate(${a * 0.3} 0 -4) translate(0 ${-i * 10})`}
          fill={c.g.side(c.L(WOOD_DARK), 0.3)}
        />
      ))}
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return <path key={i} d={ell(Math.cos(a) * 82, -4 + Math.sin(a) * 10, 16, 10)} fill={c.L(STONE)} />;
      })}
      <Flame g={c.g} x={0} y={-12} s={88} t={c.t} glow={0} />
      <Flame g={c.g} x={-30} y={-8} s={50} t={c.t + 1.3} glow={0} />
      <Flame g={c.g} x={30} y={-8} s={56} t={c.t + 2.1} glow={0} />
      {[0, 1, 2, 3].map((i) => {
        const u = (c.t * 0.6 + i * 0.25) % 1;
        return (
          <circle
            key={i}
            cx={Math.sin(i * 2.3 + u * 4) * 30}
            cy={-80 - u * 130}
            r={3.5 * (1 - u)}
            fill="#FFD36A"
          />
        );
      })}
    </g>
  ),
  rock: (c) => (
    <g>
      <path
        d={smooth(
          [
            [-124, 0],
            [-110, -70],
            [-50, -136],
            [30, -130],
            [100, -86],
            [124, 0],
          ],
          true,
        )}
        fill={c.L(STONE)}
      />
      <path
        d={poly([
          [-30, -132],
          [30, -130],
          [100, -86],
          [124, 0],
          [40, 0],
          [10, -70],
        ])}
        fill={c.L(tint(STONE, 0.18))}
      />
      <path
        d={poly([
          [-124, 0],
          [-110, -70],
          [-60, -40],
          [-40, 0],
        ])}
        fill={c.L(shade(STONE, 0.25))}
      />
      <path
        d={smooth(
          [
            [-80, -6],
            [-60, -30],
            [-30, -26],
            [-10, -4],
          ],
          true,
        )}
        fill={c.L(shade(LEAF, 0.2))}
        opacity={0.8}
      />
    </g>
  ),
  ship: (c) => {
    const bob = Math.sin(c.t * 1.2) * 6;
    const sail = (x: number, top: number, w: number, h: number) => (
      <path
        d={`M${x - w / 2},${top}Q${x + w * 0.1},${top + h * 0.5} ${x - w / 2},${top + h}L${x + w / 2},${top + h}Q${x + w * 0.7},${top + h * 0.5} ${x + w / 2},${top}Z`}
        fill={c.g.side(c.L("#EDE4D0"), 0.3)}
      />
    );
    return (
      <g transform={`translate(0 ${bob})`}>
        <Stroke d="M-120,-260L-120,-900M150,-260L150,-820" w={18} c={c.L(WOOD_DARK)} />
        {sail(-120, -840, 280, 230)}
        {sail(-120, -590, 330, 270)}
        {sail(150, -770, 240, 200)}
        {sail(150, -550, 290, 250)}
        <path d="M150,-822L150,-870L230,-848Z" fill={c.L(c.accent)} />
        <path
          d={smooth(
            [
              [-500, -320],
              [-470, -200],
              [-380, -20],
              [380, -20],
              [470, -200],
              [500, -330],
              [0, -280],
            ],
            true,
          )}
          fill={c.g.side(c.L(WOOD), 0.38)}
        />
        <path d="M-490,-300Q0,-260 490,-310" fill="none" stroke={c.L(GOLD_DEEP)} strokeWidth={12} />
        <path d="M-460,-190Q0,-150 466,-200" fill="none" stroke={c.L(WOOD_DARK)} strokeWidth={8} />
        {[-300, -180, -60, 60, 180, 300].map((x) => (
          <circle key={x} cx={x} cy={-232} r={18} fill={c.lit ? "#FFC46B" : c.L("#2A2230")} />
        ))}
        {c.lit ? <Glow g={c.g} x={480} y={-380} r={90} c={WIN_LIT} a={0.6} /> : null}
        <Stroke d="M480,-330L480,-390" w={8} c={c.L(WOOD_DARK)} />
        <circle cx={480} cy={-394} r={14} fill={c.lit ? "#FFE3A3" : c.L(GOLD_DEEP)} />
        <path
          d="M-600,-10Q-300,-40 0,-10Q300,20 600,-10L600,30L-600,30Z"
          fill={c.L("#2F5F86")}
          opacity={0.85}
        />
      </g>
    );
  },
  tent: (c) => {
    const col = c.L(c.accent);
    return (
      <g>
        {c.lit ? <Glow g={c.g} x={0} y={-130} r={240} c={WIN_LIT} a={0.4} /> : null}
        <path
          d={poly([
            [-290, 0],
            [0, -440],
            [290, 0],
          ])}
          fill={c.g.side(c.L("#E9DCC2"), 0.35)}
        />
        {[-1, 1].map((sd) => (
          <path
            key={sd}
            d={poly([
              [sd * 70, 0],
              [0, -440],
              [sd * 160, 0],
            ])}
            fill={col}
            opacity={0.85}
          />
        ))}
        <path
          d={poly([
            [-90, 0],
            [0, -250],
            [90, 0],
          ])}
          fill={
            c.lit
              ? c.g.lin([
                  [0, "#FFD88A"],
                  [1, "#E08A3A"],
                ])
              : c.L("#2A2230")
          }
        />
        <path
          d={poly([
            [0, -250],
            [-20, 0],
            [-90, 0],
          ])}
          fill={c.L(tint("#E9DCC2", 0.1))}
        />
        <Stroke d="M0,-440L0,-470" w={8} c={c.L(WOOD_DARK)} />
        <path d="M0,-470L50,-458L0,-446Z" fill={col} />
        <Stroke d="M-290,0L-330,20M290,0L330,20" w={3} c={c.L("#8A7A60")} />
      </g>
    );
  },
  column: (c) => (
    <g>
      <Box c={c} x={-85} y={-40} w={170} h={40} depth={10} col={STONE} r={3} />
      <path d={rrect(-62, -860, 124, 824, 4)} fill={c.g.side(c.L("#CFC6B6"), 0.35)} />
      {[-36, -12, 12, 36].map((x) => (
        <Stroke key={x} d={`M${x},-850L${x},-46`} w={5} c={c.L(shade("#CFC6B6", 0.22))} o={0.7} />
      ))}
      <path d={rrect(-82, -890, 164, 34, 6)} fill={c.g.side(c.L("#D9D0C0"), 0.3)} />
      <path
        d={smooth(
          [
            [-84, -880],
            [-96, -904],
            [-72, -918],
            [72, -918],
            [96, -904],
            [84, -880],
          ],
          true,
        )}
        fill={c.g.side(c.L("#E2DACB"), 0.3)}
      />
    </g>
  ),
  statue: (c) => {
    const st = c.L("#8FA39A");
    const dk = c.L(shade("#8FA39A", 0.25));
    return (
      <g>
        <Box c={c} x={-120} y={-170} w={240} h={170} depth={14} col={STONE} r={4} />
        <path d={rrect(-80, -120, 160, 30, 3)} fill={c.L(shade(STONE, 0.2))} />
        <g>
          <Stroke d="M-30,-180L-20,-330M30,-180L20,-330" w={30} c={dk} />
          <path d={rrect(-46, -500, 92, 180, 18)} fill={c.g.side(st, 0.35)} />
          <Stroke d="M40,-480L100,-600L110,-700" w={24} c={st} />
          <Stroke d="M-40,-480L-70,-400" w={24} c={dk} />
          <circle cx={0} cy={-570} r={60} fill={c.g.side(st, 0.35)} />
          <path
            d={poly([
              [96, -700],
              [124, -700],
              [120, -760],
              [100, -760],
            ])}
            fill={c.g.side(st, 0.3)}
          />
          <Flame g={c.g} x={110} y={-760} s={20} t={c.t} glow={c.lit ? 1 : 0.4} />
        </g>
      </g>
    );
  },
  tree: (c) => {
    const sw = Math.sin(c.t * 0.8 + c.seed) * 4;
    const leaf = c.L("#2F5B3A");
    const blobs: [number, number, number][] = [
      [-150, -520, 150],
      [130, -540, 160],
      [0, -680, 190],
      [-60, -420, 140],
      [90, -400, 130],
    ];
    return (
      <g>
        <path
          d="M-40,0L-26,-380Q-60,-470 -110,-500L-96,-512Q-40,-480 -10,-430Q10,-520 70,-560L82,-548Q30,-480 26,-380L40,0Z"
          fill={c.g.side(c.L("#4A3426"), 0.35)}
        />
        <g transform={`rotate(${sw.toFixed(2)} 0 -300)`}>
          {blobs.map(([x, y, r], i) => (
            <circle key={`d${i}`} cx={x} cy={y} r={r} fill={shade(leaf, 0.25)} />
          ))}
          {blobs.map(([x, y, r], i) => (
            <circle
              key={`l${i}`}
              cx={x + r * 0.12}
              cy={y - r * 0.12}
              r={r * 0.86}
              fill={c.g.side(leaf, 0.3)}
            />
          ))}
          {blobs.slice(0, 3).map(([x, y, r], i) => (
            <path
              key={`h${i}`}
              d={`M${x + r * 0.2},${y - r * 0.8}A${r * 0.85},${r * 0.85} 0 0 1 ${x + r * 0.85},${y - r * 0.1}`}
              fill="none"
              stroke={c.L(tint(LEAF, 0.35))}
              strokeWidth={10}
              strokeLinecap="round"
              opacity={0.5}
            />
          ))}
        </g>
      </g>
    );
  },
  house: (c) => {
    const wall = c.L("#C98E5E");
    const roof = c.L("#7A3A30");
    return (
      <g>
        <rect x={180} y={-820} width={70} height={180} fill={c.g.side(c.L("#7A6A66"), 0.3)} />
        <path d={rrect(-380, -560, 760, 560, 4)} fill={c.g.side(wall, 0.32)} />
        <path
          d={poly([
            [-420, -540],
            [0, -840],
            [420, -540],
          ])}
          fill={c.g.side(roof, 0.35)}
        />
        <path
          d={poly([
            [-420, -540],
            [420, -540],
            [400, -512],
            [-400, -512],
          ])}
          fill={shade(roof, 0.35)}
        />
        <path
          d={blocks(-380, -510, 760, 500, 120, 60)}
          fill="none"
          stroke={shade(wall, 0.15)}
          strokeWidth={3}
          opacity={0.5}
        />
        <path d={rrect(-80, -460, 160, 460, 6)} fill={c.g.side(c.L("#5A3A26"), 0.35)} />
        <path
          d={`M-80,-380A80,80 0 0 1 80,-380`}
          fill="none"
          stroke={c.L(shade("#5A3A26", 0.3))}
          strokeWidth={6}
        />
        <circle cx={50} cy={-230} r={9} fill={GOLD} />
        <Window c={c} x={-310} y={-440} w={150} h={150} />
        <Window c={c} x={160} y={-440} w={150} h={150} />
        <Window c={c} x={-40} y={-690} w={80} h={90} arch />
        {c.lit ? <Glow g={c.g} x={0} y={-40} r={140} c={WIN_LIT} a={0.25} /> : null}
        <path d={rrect(-120, -16, 240, 16, 4)} fill={c.L(STONE)} />
      </g>
    );
  },
  tower: (c) => {
    const st = c.L("#8C8479");
    return (
      <g>
        <path d={rrect(-180, -1060, 360, 1060, 4)} fill={c.g.side(st, 0.35)} />
        <path
          d={blocks(-180, -1060, 360, 1050, 90, 56)}
          fill="none"
          stroke={shade(st, 0.22)}
          strokeWidth={4}
          opacity={0.6}
        />
        <path d={rrect(-210, -1120, 420, 70, 4)} fill={c.g.side(tint(st, 0.08), 0.35)} />
        {[-180, -90, 0, 90, 180].map((x) => (
          <rect key={x} x={x - 30} y={-1170} width={60} height={56} fill={c.g.side(tint(st, 0.08), 0.35)} />
        ))}
        <path
          d={poly([
            [-200, -1160],
            [0, -1320],
            [200, -1160],
          ])}
          fill={c.g.side(c.L("#3E4A78"), 0.35)}
          opacity={0}
        />
        <Window c={c} x={-40} y={-900} w={80} h={140} arch />
        <Window c={c} x={-40} y={-620} w={80} h={140} arch />
        <Window c={c} x={-40} y={-340} w={80} h={120} arch on={rnd(c.seed, 2) > 0.4} />
        <path d="M-90,0V-260A90,90 0 0 1 90,-260V0Z" fill={c.L("#3A2A22")} />
      </g>
    );
  },
  wall: (c) => {
    const st = c.L("#8C8479");
    return (
      <g>
        <path d={rrect(-520, -400, 1040, 400, 2)} fill={c.g.side(st, 0.3)} />
        <path
          d={blocks(-520, -400, 1040, 400, 110, 58)}
          fill="none"
          stroke={shade(st, 0.22)}
          strokeWidth={4}
          opacity={0.6}
        />
        {Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={-520 + i * 110}
            y={-470}
            width={64}
            height={72}
            fill={c.g.side(tint(st, 0.06), 0.3)}
          />
        ))}
        <path d={rrect(-520, -404, 1040, 18, 2)} fill={shade(st, 0.2)} />
        <path d="M-520,0L520,0L520,-60Q0,-30 -520,-70Z" fill={c.L(shade(LEAF, 0.35))} opacity={0.6} />
      </g>
    );
  },
  gate: (c) => {
    const st = c.L("#8C8479");
    const tower = (x: number) => (
      <g key={x}>
        <path d={rrect(x - 130, -820, 260, 820, 4)} fill={c.g.side(st, 0.35)} />
        <path
          d={blocks(x - 130, -820, 260, 810, 86, 56)}
          fill="none"
          stroke={shade(st, 0.22)}
          strokeWidth={4}
          opacity={0.6}
        />
        {[-100, -20, 60].map((dx) => (
          <rect
            key={dx}
            x={x + dx - 4}
            y={-880}
            width={48}
            height={64}
            fill={c.g.side(tint(st, 0.06), 0.3)}
          />
        ))}
        <Window c={c} x={x - 30} y={-700} w={60} h={110} arch />
      </g>
    );
    return (
      <g>
        <path d={rrect(-300, -700, 600, 700, 2)} fill={c.g.side(shade(st, 0.06), 0.3)} />
        <path
          d={blocks(-300, -700, 600, 700, 100, 56)}
          fill="none"
          stroke={shade(st, 0.25)}
          strokeWidth={4}
          opacity={0.5}
        />
        <path d="M-180,0V-420A180,180 0 0 1 180,-420V0Z" fill={c.L("#2A1E1A")} />
        <path d="M-160,0V-410A160,160 0 0 1 160,-410V0Z" fill={c.g.side(c.L("#6A4428"), 0.35)} />
        {[-110, -55, 0, 55, 110].map((x) => (
          <Stroke
            key={x}
            d={`M${x},-${Math.round(Math.sqrt(Math.max(0, 160 * 160 - x * x)) + 400)}V0`}
            w={5}
            c={c.L("#3E2818")}
          />
        ))}
        {[-300, -150].map((y) => (
          <rect key={y} x={-160} y={y} width={320} height={16} fill={c.L("#3A3A44")} />
        ))}
        {tower(-420 + 130)}
        {tower(420 - 130)}
      </g>
    );
  },
  rocket: (c) => {
    const body = c.L("#E8E6EE");
    const red = c.L("#D64A33");
    const fl = Math.sin(c.t * 20) * 0.1;
    return (
      <g>
        <Stroke d="M-170,0L-150,-500M170,0L150,-500M-160,-250L160,-250" w={14} c={c.L("#4A4A58")} />
        <path d={`M-120,-150Q-150,-60 -180,-30L-110,-60Z`} fill={red} />
        <path d={`M120,-150Q150,-60 180,-30L110,-60Z`} fill={red} />
        <path
          d={smooth(
            [
              [-110, -100],
              [-120, -700],
              [-90, -1060],
              [0, -1300],
              [90, -1060],
              [120, -700],
              [110, -100],
            ],
            true,
          )}
          fill={c.g.side(body, 0.35)}
        />
        <path
          d={smooth(
            [
              [-74, -1110],
              [0, -1300],
              [74, -1110],
              [0, -1130],
            ],
            true,
          )}
          fill={c.g.side(red, 0.3)}
        />
        <rect x={-114} y={-420} width={228} height={36} fill={red} />
        <circle cx={0} cy={-800} r={58} fill={c.L("#5A5A66")} />
        {c.lit ? <Glow g={c.g} x={0} y={-800} r={110} c="#7CC8FF" a={0.4} /> : null}
        <circle
          cx={0}
          cy={-800}
          r={44}
          fill={c.g.rad(
            [
              [0, "#BFE8FF"],
              [1, "#3E86D6"],
            ],
            0.35,
            0.35,
            0.7,
          )}
        />
        <path d={rrect(-80, -110, 160, 50, 10)} fill={c.L("#5A5A66")} />
        <path d={`M-50,-60Q0,${-10 + fl * 40} 50,-60Z`} fill={FLAME} opacity={0.5} />
        <Gloss d="M60,-1000Q90,-800 84,-300" w={10} o={0.3} />
      </g>
    );
  },
  planet: (c) => (
    <g>
      <Glow g={c.g} x={0} y={-220} r={380} c="#B98CFF" a={0.25} />
      <path
        d="M-370,-190A370,80 0 0 1 370,-250"
        fill="none"
        stroke={c.L("#D8C6A0")}
        strokeWidth={26}
        transform="rotate(-8 0 -220)"
        opacity={0.75}
      />
      <circle
        cx={0}
        cy={-220}
        r={200}
        fill={c.g.rad(
          [
            [0, c.L("#F0A86A")],
            [0.7, c.L("#C5604A")],
            [1, c.L("#7A3446")],
          ],
          0.65,
          0.35,
          0.75,
        )}
      />
      {[-90, -20, 50].map((y, i) => (
        <path
          key={i}
          d={`M-196,${-220 + y}Q0,${-220 + y + 30} 196,${-220 + y}`}
          fill="none"
          stroke={c.L("#9C4A3E")}
          strokeWidth={14}
          opacity={0.4}
        />
      ))}
      <path
        d="M370,-250A370,80 0 0 1 -370,-190"
        fill="none"
        stroke={c.L("#EADBB8")}
        strokeWidth={26}
        transform="rotate(-8 0 -220)"
        strokeDasharray="0 620 900"
      />
    </g>
  ),
});

export const StickPropArt: React.FC<PropArtProps> = ({ kind, frame, fps, seed, theme, time }) => {
  const g = useGrads();
  const [mc, mk] = MOOD[time];
  const c: C = {
    g,
    t: frame / Math.max(1, fps),
    seed,
    accent: theme.accent,
    time,
    lit: time !== "day",
    L: (col) => mix(col, mc, mk),
  };
  const Art = ART[kind];
  return (
    <g>
      <Art {...c} />
      {g.node()}
    </g>
  );
};
