/** Mid-size scene props that stand beside the actors: furniture, tools, lights, nature. */
import React from "react";
import { random } from "remotion";
import {
  Clip,
  Cloth,
  Embers,
  Flame,
  Gloss,
  Glow,
  INK,
  Ink,
  Line,
  PAL,
  Rod,
  SW,
  SW_IN,
  Shaded,
  Smoke,
  type Art,
  circ,
  crescent,
  deep,
  ell,
  f,
  hi,
  rr,
  shade,
} from "./paint";

/* ---------- flag & torch ---------- */

export const Flag: Art = ({ t, theme }) => (
  <g>
    <Ink d="M -118,0 Q -86,-20 -54,0 Z" fill="#8A6A45" />
    <Rod d="M -86,-2 V -500" color={PAL.woodDark} w={8} />
    <Line d="M -82,-494 V -14" color={hi(PAL.woodDark, 0.35)} w={2} />
    <Cloth x0={-82} yTop={-492} yBot={-372} len={176} t={t} color={theme.accent} band={theme.accentAlt} />
    <Ink d={circ(-86, -508, 10)} fill={PAL.gold} />
  </g>
);

export const Torch: Art = ({ t, glow, seed }) => (
  <g>
    <Glow cx={0} cy={-318} r={120} color={PAL.flameMid} strength={glow * 1.4} />
    <Rod d="M 0,-70 L -36,0 M 0,-70 L 36,0 M 0,-70 L 0,-4" color={PAL.iron} w={6} />
    <Shaded d={rr(-7, -262, 14, 200, 6)} fill={PAL.woodDark} dx={4} dy={0} />
    <Ink d={rr(-11, -78, 22, 14, 5)} fill={PAL.iron} />
    <Shaded d="M -28,-290 L 28,-290 L 16,-258 L -16,-258 Z" fill={PAL.iron} dx={8} dy={0} />
    <Flame cx={0} by={-288} w={58} h={80} t={t} seed={seed} />
    <Ink d={rr(-32, -298, 64, 11, 5)} fill={shade(PAL.iron, 0.05)} />
    <Gloss d="M -20,-284 L -14,-266" color={hi(PAL.iron, 0.5)} w={4} opacity={1} />
  </g>
);

/* ---------- carts & furniture ---------- */

const Wheel: React.FC<{ cx: number; cy: number; r: number }> = ({ cx, cy, r }) => (
  <g>
    <Shaded d={circ(cx, cy, r)} fill={PAL.woodDark} dx={0} dy={0} />
    <circle cx={cx} cy={cy} r={r - 10} fill={shade(PAL.woodDark, 0.5)} stroke={INK} strokeWidth={SW_IN} />
    {Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI;
      const dx = Math.cos(a) * (r - 9);
      const dy = Math.sin(a) * (r - 9);
      return (
        <Rod
          key={i}
          d={`M ${f(cx - dx)},${f(cy - dy)} L ${f(cx + dx)},${f(cy + dy)}`}
          color={PAL.wood}
          w={6}
          outline={2.5}
        />
      );
    })}
    <Ink d={circ(cx, cy, 10)} fill={PAL.iron} />
    <Gloss
      d={`M ${cx - r + 5},${cy - 6} A ${r - 5},${r - 5} 0 0 1 ${cx - 6},${cy - r + 5}`}
      color={hi(PAL.woodDark, 0.4)}
      w={4}
      opacity={1}
    />
  </g>
);

export const Cart: Art = () => {
  const sack = "#CDA56C";
  const sackPath = (x: number, w: number, h: number) =>
    `M ${x - w / 2},-114 C ${x - w / 2 - 6},${-114 - h * 0.6} ${x - w * 0.3},${-114 - h} ${x},${-114 - h} C ${x + w * 0.3},${-114 - h} ${x + w / 2 + 6},${-114 - h * 0.6} ${x + w / 2},-114 Z`;
  return (
    <g transform="translate(6 0)">
      {/* shafts and resting leg */}
      <Rod d="M -60,-96 L -134,-78" color={PAL.woodDark} w={9} />
      <Rod d="M -116,-82 L -116,-2" color={PAL.woodDark} w={8} />
      <Rod d="M -64,-80 L -136,-64" color={PAL.wood} w={10} />
      {/* load */}
      <Shaded d={sackPath(-34, 64, 58)} fill={sack} dx={10} dy={4}>
        <path d="M -52,-150 Q -40,-158 -28,-152" fill="none" stroke={deep(sack)} strokeWidth={SW_IN} />
      </Shaded>
      <Shaded d={sackPath(18, 60, 46)} fill={shade(sack, 0.06)} dx={10} dy={4} />
      <Shaded d={rr(52, -162, 58, 50, 4)} fill={PAL.woodLight} dx={8} dy={0}>
        <line x1={52} x2={110} y1={-137} y2={-137} stroke={deep(PAL.woodLight)} strokeWidth={SW_IN} />
        <line x1={52} x2={110} y1={-162} y2={-112} stroke={deep(PAL.woodLight)} strokeWidth={SW_IN} />
      </Shaded>
      {/* box */}
      <Shaded d={rr(-72, -118, 196, 54, 6)} fill={PAL.wood} dx={0} dy={0}>
        <rect x={-80} y={-82} width={220} height={30} fill={shade(PAL.wood)} />
        <line x1={-72} x2={124} y1={-100} y2={-100} stroke={deep(PAL.wood)} strokeWidth={SW_IN} />
        <line x1={-72} x2={124} y1={-82} y2={-82} stroke={deep(PAL.wood)} strokeWidth={SW_IN} />
        <rect x={-60} y={-120} width={12} height={60} fill={PAL.woodDark} stroke={INK} strokeWidth={SW_IN} />
        <rect x={100} y={-120} width={12} height={60} fill={PAL.woodDark} stroke={INK} strokeWidth={SW_IN} />
      </Shaded>
      <Gloss d="M -62,-110 H -4" color={hi(PAL.wood, 0.45)} w={4} opacity={1} />
      <Wheel cx={40} cy={-48} r={48} />
    </g>
  );
};

export const Throne: Art = ({ theme }) => {
  const g = PAL.gold;
  const velvet = PAL.crimson;
  return (
    <g>
      <Shaded
        d="M -72,-120 L -72,-262 Q -72,-300 0,-312 Q 72,-300 72,-262 L 72,-120 Z"
        fill={g}
        dx={10}
        dy={6}
      />
      <Shaded
        d="M -54,-128 L -54,-254 Q -54,-282 0,-292 Q 54,-282 54,-254 L 54,-128 Z"
        fill={velvet}
        dx={10}
        dy={0}
        sw={SW_IN}
      >
        <path d="M -30,-240 Q 0,-262 30,-240" fill="none" stroke={hi(velvet, 0.3)} strokeWidth={SW_IN} />
      </Shaded>
      <Ink d={circ(-74, -264, 11)} fill={g} />
      <Ink d={circ(74, -264, 11)} fill={g} />
      <Ink d="M 0,-330 L 12,-314 L 0,-300 L -12,-314 Z" fill={theme.accent} />
      {/* armrests */}
      <Shaded d={rr(-106, -176, 32, 72, 10)} fill={g} dx={6} dy={0} />
      <Shaded d={rr(74, -176, 32, 72, 10)} fill={g} dx={6} dy={0} />
      <Ink d={circ(-90, -180, 13)} fill={g} />
      <Ink d={circ(90, -180, 13)} fill={shade(g, 0.08)} />
      {/* base */}
      <Shaded d={rr(-80, -110, 160, 74, 6)} fill={g} dx={0} dy={0}>
        <rect x={40} y={-112} width={44} height={80} fill={shade(g)} />
        <rect x={-60} y={-96} width={120} height={46} rx={6} fill={velvet} stroke={INK} strokeWidth={SW_IN} />
      </Shaded>
      <Ink d={rr(-80, -40, 24, 40, 6)} fill={g} />
      <Ink d={rr(56, -40, 24, 40, 6)} fill={shade(g)} />
      {/* cushion */}
      <Shaded d={rr(-88, -134, 176, 30, 12)} fill={velvet} dx={8} dy={5} />
      <Gloss d="M -76,-124 H -30" color={hi(velvet, 0.5)} w={5} opacity={1} />
      <Gloss d="M -62,-250 V -190" color={hi(g, 0.5)} w={5} opacity={1} />
    </g>
  );
};

export const Table: Art = () => {
  const w = PAL.wood;
  return (
    <g>
      <Ink d="M -104,-158 L -92,-158 L -94,-10 L -102,-10 Z" fill={shade(w, 0.3)} />
      <Ink d="M 92,-158 L 104,-158 L 102,-10 L 94,-10 Z" fill={shade(w, 0.3)} />
      <Shaded d={rr(-134, -164, 268, 22, 3)} fill={shade(w, 0.1)} dx={0} dy={-6} />
      <Shaded d="M -132,-160 L -108,-160 L -112,0 L -126,0 Z" fill={w} dx={5} dy={0} />
      <Shaded d="M 108,-160 L 132,-160 L 126,0 L 112,0 Z" fill={w} dx={5} dy={0} />
      <Shaded d={rr(-152, -182, 304, 22, 6)} fill={PAL.woodLight} dx={0} dy={-6}>
        <line x1={-100} x2={-40} y1={-174} y2={-174} stroke={deep(PAL.woodLight)} strokeWidth={2.5} />
        <line x1={20} x2={110} y1={-170} y2={-170} stroke={deep(PAL.woodLight)} strokeWidth={2.5} />
      </Shaded>
    </g>
  );
};

/* ---------- screens & boards ---------- */

export const Computer: Art = ({ theme, frame, t, seed, glow, night }) => {
  const flick = random(`screen-${seed}-${Math.floor(frame / 3)}`);
  const cursorOn = Math.floor(t * 2) % 2 === 0;
  const scr = PAL.screen;
  const bars = [30, 46, 38, 62];
  return (
    <g>
      {night ? <Glow cx={0} cy={-270} r={170} color="#9CC8FF" strength={glow * 0.9} /> : null}
      {/* desk */}
      <Shaded d={rr(-150, -158, 90, 158, 6)} fill={PAL.wood} dx={6} dy={0}>
        <rect
          x={-142}
          y={-148}
          width={74}
          height={62}
          rx={4}
          fill={hi(PAL.wood, 0.12)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
        <rect
          x={-142}
          y={-78}
          width={74}
          height={62}
          rx={4}
          fill={hi(PAL.wood, 0.12)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
      </Shaded>
      <Ink d={rr(-114, -122, 18, 7, 3)} fill={PAL.iron} sw={2.5} />
      <Ink d={rr(-114, -52, 18, 7, 3)} fill={PAL.iron} sw={2.5} />
      <Shaded d={rr(126, -158, 20, 158, 4)} fill={PAL.wood} dx={5} dy={0} />
      <Shaded d={rr(-162, -178, 324, 22, 6)} fill={PAL.woodLight} dx={0} dy={-6} />
      {/* monitor */}
      <Ink d={rr(-11, -222, 22, 46, 4)} fill="#4A5060" />
      <Ink d={rr(-42, -188, 84, 10, 5)} fill="#4A5060" />
      <Shaded d={rr(-106, -338, 212, 134, 12)} fill="#3B4150" dx={6} dy={4} />
      <Clip d={rr(-94, -326, 188, 110, 6)}>
        <rect x={-94} y={-326} width={188} height={110} fill={scr} />
        <rect x={-94} y={-326} width={188} height={16} fill={hi(scr, 0.15)} />
        <circle cx={-84} cy={-318} r={3.5} fill="#FF6B5E" />
        <circle cx={-73} cy={-318} r={3.5} fill="#FFC44D" />
        <circle cx={-62} cy={-318} r={3.5} fill="#5CD47A" />
        {bars.map((h, i) => (
          <rect
            key={i}
            x={-80 + i * 26}
            y={-226 - h}
            width={18}
            height={h}
            rx={3}
            fill={i === 3 ? theme.accent : hi(theme.accent, 0.55)}
          />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <rect
            key={i}
            x={26}
            y={-296 + i * 16}
            width={i === 3 ? 22 : 54 - i * 8}
            height={6}
            rx={3}
            fill={hi(scr, 0.55)}
          />
        ))}
        {cursorOn ? <rect x={52} y={-250} width={5} height={10} fill={hi(scr, 0.8)} /> : null}
        <rect x={-94} y={-326} width={188} height={110} fill="#FFFFFF" opacity={0.02 + flick * 0.05} />
        <path d="M -94,-250 L -40,-326 L -10,-326 L -64,-216 L -94,-216 Z" fill="#FFFFFF" opacity={0.07} />
      </Clip>
      <rect x={-94} y={-326} width={188} height={110} rx={6} fill="none" stroke={INK} strokeWidth={SW_IN} />
      {/* keyboard, mouse, mug */}
      <Shaded d={rr(-84, -192, 132, 12, 5)} fill="#D8DCE3" dx={0} dy={-3} />
      <Line d="M -74,-186 H 38" color="#9DA3AE" w={2} dash="6 4" />
      <Ink d={ell(76, -185, 11, 7)} fill="#D8DCE3" />
      <Shaded d={rr(108, -218, 30, 40, 6)} fill="#F5F2EC" dx={6} dy={0}>
        <rect x={104} y={-208} width={40} height={8} fill={theme.accent} />
      </Shaded>
      <path
        d="M 138,-210 q 14,0 14,10 q 0,10 -14,10"
        fill="none"
        stroke={INK}
        strokeWidth={SW}
        strokeLinecap="round"
      />
      <Smoke x={122} y={-226} t={t} count={2} rise={40} size={6} drift={6} period={2.4} />
    </g>
  );
};

export const ChartBoard: Art = ({ theme, t }) => {
  const frame = "#A9B2BE";
  const board = "#FBFAF6";
  const bars: [number, number][] = [
    [-88, 44],
    [-46, 70],
    [-4, 58],
    [38, 96],
  ];
  const pts: [number, number][] = [
    [-92, -262],
    [-56, -292],
    [-18, -276],
    [22, -322],
    [78, -352],
  ];
  const pulse = 1 + Math.sin(t * 4) * 0.08;
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x},${y}`).join(" ");
  return (
    <g>
      <Rod d="M 0,-300 L 0,-6" color={shade(frame, 0.3)} w={8} />
      <Rod d="M -92,-200 L -122,-2 M 92,-200 L 122,-2" color={frame} w={9} />
      <Shaded d={rr(-138, -396, 276, 200, 10)} fill={frame} dx={6} dy={4} />
      <Shaded d={rr(-126, -384, 252, 176, 4)} fill={board} dx={0} dy={0} sw={SW_IN}>
        <path d="M -126,-208 L -60,-384 L -20,-384 L -86,-208 Z" fill="#FFFFFF" />
      </Shaded>
      <Line d="M -106,-370 V -226 H 112" color="#6B6878" w={4} />
      {bars.map(([x, h], i) => (
        <Shaded key={i} d={rr(x, -226 - h, 28, h, 3)} fill="#9EB7D6" dx={6} dy={0} sw={SW_IN} />
      ))}
      <Rod d={line} color={theme.accent} w={9} outline={3.5} />
      <g transform={`translate(78 -352) rotate(-30) scale(${f(pulse)})`}>
        <Ink d="M 18,0 L -10,-15 L -4,0 L -10,15 Z" fill={theme.accent} sw={3.5} />
      </g>
      <Ink d={rr(-112, -204, 224, 10, 4)} fill={shade(frame, 0.1)} />
      <Ink d={rr(-60, -214, 26, 8, 3)} fill="#E0475B" sw={2.5} />
    </g>
  );
};

/* ---------- globe & map ---------- */

const CONTINENTS: { lat: number; lon: number; w: number; h: number; k: number }[] = [
  { lat: 0.48, lon: -0.2, w: 52, h: 46, k: 0 },
  { lat: -0.3, lon: 0.25, w: 34, h: 56, k: 1 },
  { lat: 0.55, lon: 1.5, w: 72, h: 44, k: 2 },
  { lat: 0.1, lon: 1.15, w: 34, h: 40, k: 1 },
  { lat: -0.45, lon: 2.4, w: 44, h: 30, k: 0 },
  { lat: 0.45, lon: 3.6, w: 50, h: 44, k: 1 },
  { lat: -0.25, lon: 4.1, w: 32, h: 54, k: 2 },
  { lat: 0.15, lon: 5.2, w: 40, h: 36, k: 0 },
];
const BLOBS = [
  "M -0.5,-0.2 C -0.5,-0.6 0,-0.5 0.2,-0.5 C 0.5,-0.5 0.5,-0.1 0.3,0.1 C 0.2,0.4 -0.1,0.5 -0.2,0.3 C -0.3,0.1 -0.5,0.1 -0.5,-0.2 Z",
  "M -0.3,-0.5 C 0.1,-0.6 0.5,-0.3 0.4,0 C 0.3,0.3 0.1,0.5 0,0.5 C -0.2,0.5 -0.2,0.2 -0.35,0 C -0.5,-0.2 -0.5,-0.45 -0.3,-0.5 Z",
  "M -0.5,0 C -0.5,-0.4 -0.2,-0.5 0.1,-0.45 C 0.4,-0.4 0.5,-0.2 0.45,0.05 C 0.4,0.3 0.1,0.25 0,0.45 C -0.15,0.5 -0.3,0.3 -0.5,0 Z",
];

export const Globe: Art = ({ t }) => {
  const R = 70;
  const cy = -184;
  const ocean = "#4C9FE0";
  const land = "#6CC067";
  const rot = (t / 14) * Math.PI * 2;
  return (
    <g>
      <Shaded d="M -58,0 Q -56,-24 0,-26 Q 56,-24 58,0 Z" fill={PAL.wood} dx={8} dy={4} />
      <Shaded d={rr(-8, -112, 16, 90, 6)} fill={PAL.wood} dx={4} dy={0} />
      <g transform={`rotate(-23 0 ${cy})`}>
        <Shaded d={circ(0, cy, R)} fill={ocean} dx={0} dy={0}>
          {CONTINENTS.map((c, i) => {
            const lon = c.lon + rot;
            const z = Math.cos(lon);
            if (z < -0.05) return null;
            const r = R * Math.cos(c.lat);
            const x = r * Math.sin(lon);
            const y = cy - R * Math.sin(c.lat);
            return (
              <path
                key={i}
                d={BLOBS[c.k] ?? BLOBS[0]!}
                transform={`translate(${f(x)} ${f(y)}) scale(${f(c.w * Math.max(0.05, z))} ${c.h})`}
                fill={land}
                stroke={deep(land)}
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          <path
            d={crescent(0, cy, R, 0.5)}
            transform={`rotate(${23 + 40} 0 ${cy})`}
            fill={INK}
            opacity={0.18}
          />
        </Shaded>
        <Gloss
          d={`M ${-R * 0.7},${cy - R * 0.15} A ${R * 0.72},${R * 0.72} 0 0 1 ${-R * 0.25},${cy - R * 0.66}`}
          w={6}
          opacity={0.7}
        />
        <Rod d={`M 0,${cy + R + 8} A ${R + 10},${R + 10} 0 0 1 0,${cy - R - 8}`} color={PAL.brass} w={7} />
        <Ink d={circ(0, cy - R - 10, 5)} fill={PAL.brass} sw={2.5} />
        <Ink d={circ(0, cy + R + 10, 5)} fill={PAL.brass} sw={2.5} />
      </g>
      <Ink d={rr(-14, -118, 28, 12, 5)} fill={PAL.brass} />
    </g>
  );
};

export const MapBoard: Art = ({ theme, t }) => {
  const paper = PAL.parchment;
  const sea = "#BFDCD8";
  const land = "#E5CD8E";
  const sheet = "M -136,-356 L 136,-360 L 132,-150 L -132,-146 Z";
  const pins: [number, number][] = [
    [-80, -300],
    [-10, -236],
    [76, -284],
  ];
  const route = "M -80,-300 Q -60,-240 -10,-236 Q 50,-232 76,-284";
  return (
    <g>
      {/* easel */}
      <Rod d="M 0,-370 L 0,-10" color={PAL.woodDark} w={10} />
      <Rod d="M -76,-372 L -120,-2 M 76,-372 L 120,-2" color={PAL.wood} w={12} />
      <Shaded d={sheet} fill={paper} dx={0} dy={0}>
        <rect x={-140} y={-364} width={290} height={220} fill={sea} />
        <path
          d="M -136,-356 L 136,-360 L 132,-150 L -132,-146 Z"
          fill="none"
          stroke={paper}
          strokeWidth={22}
        />
        <path
          d="M -120,-336 C -90,-344 -40,-330 -30,-300 C -20,-270 -60,-262 -50,-230 C -40,-196 -96,-180 -118,-200 Z"
          fill={land}
          stroke={deep(land)}
          strokeWidth={SW_IN}
        />
        <path
          d="M -20,-262 C 10,-280 40,-250 60,-262 C 80,-276 110,-300 118,-270 C 126,-236 116,-190 80,-176 C 40,-164 -10,-180 -26,-210 C -34,-226 -36,-250 -20,-262 Z"
          fill={land}
          stroke={deep(land)}
          strokeWidth={SW_IN}
        />
        <path
          d="M 60,-340 C 76,-350 96,-344 92,-326 C 88,-312 66,-314 60,-326 Z"
          fill={land}
          stroke={deep(land)}
          strokeWidth={SW_IN}
        />
        <Line d={route} color={theme.accent} w={5} dash="10 8" dashOffset={-t * 24} />
        <path d="M 60,-210 l 14,14 m 0,-14 l -14,14" stroke="#C0392B" strokeWidth={5} strokeLinecap="round" />
        <g transform="translate(-100 -180)">
          <path d="M 0,-16 L 4,-4 L 16,0 L 4,4 L 0,16 L -4,4 L -16,0 L -4,-4 Z" fill={hi(INK, 0.35)} />
        </g>
      </Shaded>
      <path
        d="M 132,-150 L 132,-176 L 108,-148 Z"
        fill={shade(paper, 0.3)}
        stroke={INK}
        strokeWidth={SW_IN}
        strokeLinejoin="round"
      />
      {[
        [-128, -350],
        [128, -354],
        [-124, -154],
      ].map(([x, y], i) => (
        <Ink key={i} d={circ(x!, y!, 6)} fill={PAL.brass} sw={2.5} />
      ))}
      {pins.map(([x, y], i) => (
        <g key={i}>
          <Line d={`M ${x},${y} l 0,-12`} color={INK} w={3} />
          <Ink d={circ(x, y - 18, 9)} fill={i === 1 ? theme.accent : "#E0475B"} sw={3} />
          <circle cx={x - 3} cy={y - 21} r={2.5} fill="#FFFFFF" opacity={0.8} />
        </g>
      ))}
      <Shaded d={rr(-150, -150, 300, 14, 5)} fill={PAL.woodDark} dx={0} dy={-4} />
    </g>
  );
};

/* ---------- lab ---------- */

const Tube: React.FC<{
  x: number;
  level: number;
  color: string;
  t: number;
  seed: number;
  bubbles?: boolean;
}> = ({ x, level, color, t, seed, bubbles = true }) => {
  const d = `M ${x - 11},-132 L ${x - 11},-34 A 11,11 0 0 0 ${x + 11},-34 L ${x + 11},-132 Z`;
  return (
    <g>
      <path d={d} fill={PAL.glass} opacity={0.75} />
      <Clip d={d}>
        <rect x={x - 12} y={level} width={24} height={140} fill={color} />
        <rect x={x + 3} y={level} width={10} height={140} fill={shade(color)} />
        <ellipse cx={x} cy={level} rx={11} ry={3} fill={hi(color, 0.35)} />
        {bubbles
          ? [0, 1, 2].map((i) => {
              const age = (((t * 0.7 + i / 3 + seed * 0.13) % 1) + 1) % 1;
              const y = -30 - age * (-30 - level);
              return (
                <circle
                  key={i}
                  cx={x + Math.sin(i * 2 + age * 6) * 4}
                  cy={f(y)}
                  r={2.5 + i * 0.6}
                  fill={hi(color, 0.6)}
                />
              );
            })
          : null}
      </Clip>
      <path d={d} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <Ink d={rr(x - 14, -138, 28, 8, 4)} fill={PAL.glass} sw={SW_IN} />
      <Line d={`M ${x - 5},-124 V -60`} color="#FFFFFF" w={3.5} opacity={0.85} />
    </g>
  );
};

export const TestTubes: Art = ({ t, seed, theme }) => {
  const flask = "M 48,-140 L 64,-140 L 64,-100 L 92,-12 Q 94,0 82,0 L 30,0 Q 18,0 20,-12 L 48,-100 Z";
  const liquid = "#9B5BD6";
  return (
    <g transform="translate(-6 0)">
      <Tube x={-54} level={-84} color="#5CC86A" t={t} seed={seed} />
      <Tube x={-26} level={-100} color={theme.accent} t={t} seed={seed + 1} />
      <Tube x={2} level={-70} color="#46B6E8" t={t} seed={seed + 2} />
      {/* rack */}
      <Shaded d={rr(-80, -14, 112, 14, 4)} fill={PAL.wood} dx={6} dy={0} />
      <Ink d={rr(-80, -82, 10, 70, 3)} fill={PAL.woodDark} />
      <Ink d={rr(22, -82, 10, 70, 3)} fill={PAL.woodDark} />
      <Shaded d={rr(-84, -86, 120, 14, 5)} fill={PAL.woodLight} dx={6} dy={0} />
      {/* flask */}
      <path d={flask} fill={PAL.glass} opacity={0.75} />
      <Clip d={flask}>
        <rect x={10} y={-54} width={100} height={60} fill={liquid} />
        <rect x={64} y={-54} width={40} height={60} fill={shade(liquid)} />
        <ellipse cx={56} cy={-54} rx={30} ry={4} fill={hi(liquid, 0.35)} />
        {[0, 1, 2, 3].map((i) => {
          const age = (((t * 0.9 + i / 4 + seed * 0.07) % 1) + 1) % 1;
          return (
            <circle
              key={i}
              cx={44 + i * 9 + Math.sin(age * 7 + i) * 3}
              cy={f(-6 - age * 46)}
              r={3 + (i % 2)}
              fill={hi(liquid, 0.55)}
            />
          );
        })}
      </Clip>
      <path d={flask} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <Ink d={rr(44, -146, 24, 9, 4)} fill={PAL.glass} sw={SW_IN} />
      <Line d="M 40,-90 L 30,-26" color="#FFFFFF" w={4} opacity={0.85} />
      <Smoke x={56} y={-152} t={t} count={3} rise={50} size={8} drift={10} period={2.6} />
    </g>
  );
};

/** Bulb glass + base (also used by held props, scaled). `lit` 0..1. */
export const BulbShape: React.FC<{ lit: number; t: number }> = ({ lit, t }) => {
  const glass =
    "M -26,-60 C -26,-80 -58,-96 -58,-134 C -58,-166 -32,-190 0,-190 C 32,-190 58,-166 58,-134 C 58,-96 26,-80 26,-60 Z";
  const fill =
    lit > 0 ? `rgb(255, ${Math.round(236 + 10 * lit)}, ${Math.round(150 + 40 * (1 - lit))})` : PAL.glass;
  const flick = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.04;
  return (
    <g>
      <Shaded d={glass} fill={fill} dx={12} dy={6} shadow={lit > 0 ? "#F7D86A" : shade(PAL.glass)}>
        <circle cx={0} cy={-128} r={34} fill="#FFFFFF" opacity={0.45 * lit * flick} />
      </Shaded>
      <path
        d="M -12,-62 L -12,-104 L -18,-116 M 12,-62 L 12,-104 L 18,-116"
        fill="none"
        stroke="#8A7A6A"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M -18,-116 L -10,-126 L -2,-116 L 6,-126 L 14,-116 L 18,-116"
        fill="none"
        stroke={lit > 0 ? "#FF7A1A" : "#8A7A6A"}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Gloss d="M -42,-128 C -42,-152 -28,-168 -10,-172" w={7} opacity={0.85} />
      {/* screw base */}
      <Shaded d={rr(-28, -64, 56, 12, 4)} fill={PAL.steel} dx={6} dy={0} />
      {[0, 1, 2].map((i) => (
        <Shaded
          key={i}
          d={rr(-26 + i * 2, -52 + i * 10, 52 - i * 4, 10, 5)}
          fill={PAL.steel}
          dx={6}
          dy={0}
          sw={SW_IN}
        />
      ))}
      <Ink d="M -16,-22 L 16,-22 Q 12,-4 0,-2 Q -12,-4 -16,-22 Z" fill={PAL.iron} />
    </g>
  );
};

export const Lightbulb: Art = ({ t, glow }) => {
  const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
  return (
    <g>
      <Glow cx={0} cy={-134} r={104 + pulse * 12} color="#FFE27A" strength={glow * 1.4} />
      {Array.from({ length: 7 }, (_, i) => {
        const a = (-90 + (i - 3) * 30) * (Math.PI / 180);
        const r0 = 76;
        const r1 = 96 + pulse * 10;
        const cx = 0;
        const cy = -134;
        return (
          <Rod
            key={i}
            d={`M ${f(cx + Math.cos(a) * r0)},${f(cy + Math.sin(a) * r0)} L ${f(cx + Math.cos(a) * r1)},${f(cy + Math.sin(a) * r1)}`}
            color="#FFD23F"
            w={7}
            outline={3}
          />
        );
      })}
      <BulbShape lit={1} t={t} />
    </g>
  );
};

/* ---------- time ---------- */

export const Clock: Art = ({ t }) => {
  const w = PAL.wood;
  const cy = -390;
  const minute = (t / 8) * 360;
  const hour = 300 + minute / 12;
  const swing = Math.sin((t / 1.6) * Math.PI * 2) * 11;
  return (
    <g>
      {/* base & feet */}
      <Ink d={rr(-74, -14, 22, 14, 4)} fill={PAL.woodDark} />
      <Ink d={rr(52, -14, 22, 14, 4)} fill={PAL.woodDark} />
      <Shaded d={rr(-76, -100, 152, 88, 8)} fill={w} dx={0} dy={0}>
        <rect x={40} y={-104} width={40} height={96} fill={shade(w)} />
        <rect
          x={-54}
          y={-84}
          width={108}
          height={56}
          rx={6}
          fill={shade(w, 0.1)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
      </Shaded>
      {/* trunk with pendulum window */}
      <Shaded d={rr(-58, -310, 116, 214, 6)} fill={w} dx={0} dy={0}>
        <rect x={30} y={-314} width={32} height={222} fill={shade(w)} />
      </Shaded>
      <Clip d={rr(-34, -292, 68, 176, 30)}>
        <rect x={-40} y={-300} width={80} height={190} fill="#4A3426" />
        <g transform={`rotate(${f(swing)} 0 -296)`}>
          <Line d="M 0,-296 V -150" color={PAL.brass} w={5} />
          <Ink d={circ(0, -146, 18)} fill={PAL.gold} />
          <circle cx={-6} cy={-152} r={5} fill="#FFFFFF" opacity={0.7} />
        </g>
        <path d="M -34,-200 L 10,-292 L 30,-292 L -14,-200 Z" fill="#FFFFFF" opacity={0.1} />
      </Clip>
      <path d={rr(-34, -292, 68, 176, 30)} fill="none" stroke={INK} strokeWidth={SW} />
      {/* hood */}
      <Shaded
        d="M -80,-306 L -80,-420 Q -80,-472 0,-478 Q 80,-472 80,-420 L 80,-306 Z"
        fill={w}
        dx={10}
        dy={0}
      />
      <Ink d={rr(-88, -314, 176, 14, 5)} fill={PAL.woodDark} />
      <Ink d={circ(0, -484, 9)} fill={PAL.gold} />
      {/* face */}
      <Ink d={circ(0, cy, 62)} fill={PAL.brass} />
      <Shaded d={circ(0, cy, 52)} fill={PAL.cream} dx={6} dy={6} sw={SW_IN}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r0 = i % 3 === 0 ? 38 : 42;
          return (
            <line
              key={i}
              x1={f(Math.sin(a) * r0)}
              y1={f(cy - Math.cos(a) * r0)}
              x2={f(Math.sin(a) * 47)}
              y2={f(cy - Math.cos(a) * 47)}
              stroke={INK}
              strokeWidth={i % 3 === 0 ? 5 : 3}
              strokeLinecap="round"
            />
          );
        })}
      </Shaded>
      <g transform={`rotate(${f(hour)} 0 ${cy})`}>
        <Line d={`M 0,${cy + 6} V ${cy - 26}`} w={7} />
      </g>
      <g transform={`rotate(${f(minute)} 0 ${cy})`}>
        <Line d={`M 0,${cy + 8} V ${cy - 40}`} w={5} />
      </g>
      <circle cx={0} cy={cy} r={6} fill={INK} />
      <Gloss d={`M -44,${cy - 16} A 46,46 0 0 1 -16,${cy - 44}`} w={5} opacity={0.8} />
      <Gloss d="M -66,-400 V -330" color={hi(w, 0.45)} w={5} opacity={1} />
    </g>
  );
};

export const Hourglass: Art = ({ t, fps, frame }) => {
  const glass =
    "M -36,-154 C -36,-118 -6,-102 -5,-87 C -6,-72 -36,-56 -36,-18 L 36,-18 C 36,-56 6,-72 5,-87 C 6,-102 36,-118 36,-154 Z";
  // Sand runs over ~20 s from 85% full, then holds.
  const p = Math.min(1, frame / (fps * 20));
  const topLevel = -142 + p * 46;
  const pile = 18 + p * 34;
  const s = PAL.sand;
  return (
    <g>
      <path d={glass} fill={PAL.glass} opacity={0.6} />
      <Clip d={glass}>
        <rect x={-40} y={topLevel} width={80} height={-87 - topLevel + 2} fill={s} />
        <rect x={8} y={topLevel} width={40} height={-87 - topLevel + 2} fill={shade(s)} />
        <path
          d={`M -36,-18 L -36,${-18 - pile * 0.45} Q 0,${-18 - pile * 1.25} 36,${-18 - pile * 0.45} L 36,-18 Z`}
          fill={s}
        />
        <path
          d={`M 10,-18 L 10,${-18 - pile * 0.8} Q 24,${-18 - pile * 0.6} 36,${-18 - pile * 0.45} L 36,-18 Z`}
          fill={shade(s)}
        />
        {p < 1 ? (
          <Line d={`M 0,-88 V ${-18 - pile * 0.9}`} color={s} w={3.5} dash="5 4" dashOffset={-t * 40} />
        ) : null}
      </Clip>
      <path d={glass} fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <Gloss d="M -26,-140 C -26,-124 -18,-112 -12,-106" w={4} opacity={0.9} />
      <Gloss d="M -26,-30 C -26,-46 -20,-56 -14,-62" w={4} opacity={0.9} />
      {/* frame */}
      <Shaded d={rr(-52, -150, 10, 132, 5)} fill={PAL.woodDark} dx={3} dy={0} />
      <Shaded d={rr(42, -150, 10, 132, 5)} fill={PAL.woodDark} dx={3} dy={0} />
      <Shaded d={rr(-58, -172, 116, 20, 7)} fill={PAL.wood} dx={8} dy={4} />
      <Shaded d={rr(-58, -20, 116, 20, 7)} fill={PAL.wood} dx={8} dy={4} />
    </g>
  );
};

/* ---------- nature & stores ---------- */

const Ear: React.FC<{ color: string }> = ({ color }) => (
  <g>
    <path
      d="M -4,-50 L -10,-80 M 0,-52 L 0,-86 M 4,-50 L 10,-80"
      fill="none"
      stroke={deep(color)}
      strokeWidth={2.5}
      strokeLinecap="round"
    />
    <Shaded d="M 0,4 C -13,-8 -13,-38 0,-56 C 13,-38 13,-8 0,4 Z" fill={color} dx={4} dy={0} sw={3.5}>
      {[-8, -20, -32, -44].map((y) => (
        <path
          key={y}
          d={`M -10,${y + 6} L 0,${y} L 10,${y + 6}`}
          fill="none"
          stroke={deep(color)}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
      ))}
    </Shaded>
  </g>
);

export const Wheat: Art = ({ t }) => {
  const ear = "#E8B94A";
  const stem = "#C9A23F";
  const stalks: [number, number, number][] = [
    [-30, -84, 126],
    [-18, -52, 150],
    [-8, -20, 166],
    [2, 8, 157],
    [12, 38, 144],
    [22, 66, 130],
    [32, 88, 112],
  ];
  return (
    <g>
      {stalks.map(([bx, tx, h], i) => {
        const sway = Math.sin((t / 3.2) * Math.PI * 2 + bx * 0.05) * 3.2 + Math.sin(t * 2.7 + i) * 0.8;
        const ang = Math.atan2(tx - bx, h) * (180 / Math.PI);
        return (
          <g key={i} transform={`rotate(${f(sway)} ${bx} 0)`}>
            <Rod
              d={`M ${bx},0 Q ${bx + (tx - bx) * 0.2},${-h * 0.6} ${tx},${-h}`}
              color={stem}
              w={4}
              outline={2.5}
            />
            <g transform={`translate(${tx} ${-h + 4}) rotate(${f(ang)})`}>
              <Ear color={i % 2 ? shade(ear, 0.05) : ear} />
            </g>
          </g>
        );
      })}
      <Ink d="M -6,0 C -30,-30 -60,-50 -86,-56 C -60,-36 -40,-18 -26,0 Z" fill="#B9B04A" sw={3} />
      <Ink d="M 6,0 C 30,-34 56,-58 84,-60 C 58,-40 40,-18 26,0 Z" fill="#A9A346" sw={3} />
      <Ink d="M -10,0 C -4,-30 4,-60 18,-80 C 10,-56 8,-28 10,0 Z" fill="#B9B04A" sw={3} />
    </g>
  );
};

export const Barrel: Art = () => {
  const w = PAL.wood;
  const body = "M -46,-146 C -62,-110 -62,-40 -46,-4 Q 0,4 46,-4 C 62,-40 62,-110 46,-146 Z";
  return (
    <g>
      <Shaded d={body} fill={w} dx={0} dy={0}>
        <rect x={24} y={-160} width={50} height={170} fill={shade(w)} />
        <rect x={-40} y={-160} width={8} height={170} fill={hi(w, 0.25)} />
        {[-26, 0, 26].map((x) => (
          <path
            key={x}
            d={`M ${x},-146 C ${x * 1.28},-100 ${x * 1.28},-50 ${x},-4`}
            fill="none"
            stroke={deep(w)}
            strokeWidth={SW_IN}
          />
        ))}
        {[-124, -38].map((y) => (
          <g key={y}>
            <rect x={-70} y={y} width={140} height={14} fill={PAL.iron} stroke={INK} strokeWidth={SW_IN} />
            <rect x={-70} y={y + 2} width={140} height={3} fill={hi(PAL.iron, 0.3)} />
          </g>
        ))}
      </Shaded>
      <Shaded d={ell(0, -146, 46, 11)} fill={PAL.woodLight} dx={0} dy={-3} />
      <ellipse cx={0} cy={-146} rx={34} ry={7} fill="none" stroke={deep(PAL.woodLight)} strokeWidth={2.5} />
    </g>
  );
};

export const Fire: Art = ({ t, glow, seed }) => {
  const stone = PAL.stone;
  return (
    <g>
      <Glow cx={0} cy={-84} r={150} color={PAL.flameMid} strength={glow * 1.4} />
      <g transform="rotate(-16 0 -22)">
        <Shaded d={rr(-76, -34, 152, 24, 12)} fill={PAL.woodDark} dx={0} dy={-6} />
        <Ink d={ell(70, -22, 8, 11)} fill={PAL.woodLight} sw={SW_IN} />
      </g>
      <Flame cx={0} by={-34} w={104} h={146} t={t} seed={seed} />
      <g transform="rotate(16 0 -22)">
        <Shaded d={rr(-76, -34, 152, 24, 12)} fill={PAL.wood} dx={0} dy={-6} />
        <Ink d={ell(-70, -22, 8, 11)} fill={PAL.woodLight} sw={SW_IN} />
        <circle cx={-70} cy={-22} r={3} fill="none" stroke={deep(PAL.woodLight)} strokeWidth={2} />
      </g>
      <Embers cx={0} by={-120} spread={80} rise={120} t={t} count={5} seed={seed} />
      {[
        [-72, 22, 13],
        [-38, 26, 12],
        [0, 24, 12],
        [38, 26, 12],
        [72, 22, 13],
      ].map(([x, rx, ry], i) => (
        <Shaded
          key={i}
          d={`M ${x! - rx!},0 C ${x! - rx!},${-ry! * 1.4} ${x! + rx!},${-ry! * 1.4} ${x! + rx!},0 Z`}
          fill={i % 2 ? shade(stone, 0.06) : stone}
          dx={5}
          dy={2}
        />
      ))}
    </g>
  );
};

export const Rock: Art = () => {
  const s = PAL.stone;
  const d = "M -106,0 C -112,-40 -86,-92 -42,-112 C -4,-128 52,-120 82,-88 C 106,-62 112,-24 104,0 Z";
  return (
    <g>
      <Shaded d={d} fill={s} dx={22} dy={14}>
        <path
          d="M -10,-120 C 6,-90 2,-60 24,-40"
          fill="none"
          stroke={deep(s)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
        />
        <path
          d="M 24,-40 L 50,-30 M 24,-40 L 18,-14"
          fill="none"
          stroke={deep(s)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
        />
        <path
          d="M -70,-40 Q -56,-30 -40,-34"
          fill="none"
          stroke={deep(s)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
        />
      </Shaded>
      <Gloss d="M -82,-60 C -76,-82 -58,-98 -40,-104" color={hi(s, 0.6)} w={7} opacity={1} />
      <Shaded
        d="M 82,0 C 80,-14 92,-24 106,-22 C 118,-20 122,-8 118,0 Z"
        fill={shade(s, 0.05)}
        dx={5}
        dy={3}
      />
    </g>
  );
};
