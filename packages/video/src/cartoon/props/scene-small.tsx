/** Small scene props that sit at the actors' feet: money, books, scrolls, regalia, arms. */
import React from "react";
import {
  INK,
  PAL,
  SW_IN,
  type Art,
  Gloss,
  Ink,
  Shaded,
  Twinkle,
  circ,
  deep,
  ell,
  hi,
  rr,
  shade,
} from "./paint";

/* ---------- money ---------- */

/** A face-on coin (also used by held props). */
export const CoinFace: React.FC<{ cx: number; cy: number; r: number }> = ({ cx, cy, r }) => (
  <g>
    <Shaded d={circ(cx, cy, r)} fill={PAL.gold} dx={r * 0.22} dy={r * 0.18}>
      <circle cx={cx} cy={cy} r={r * 0.66} fill="none" stroke={deep(PAL.gold)} strokeWidth={SW_IN} />
    </Shaded>
    <Gloss
      d={`M ${cx - r * 0.55},${cy - r * 0.1} A ${r * 0.56},${r * 0.56} 0 0 1 ${cx - r * 0.1},${cy - r * 0.55}`}
      w={Math.max(2.5, r * 0.16)}
    />
  </g>
);

/** A stack of coins seen from the side; bottom at y=0. */
const CoinStack: React.FC<{ x: number; n: number; r?: number }> = ({ x, n, r = 17 }) => {
  const th = 7;
  const h = n * th;
  return (
    <g>
      <Shaded d={`${rr(x - r, -h, r * 2, h, 3)}`} fill={PAL.gold} dx={8} dy={0}>
        {Array.from({ length: n - 1 }, (_, i) => (
          <line
            key={i}
            x1={x - r}
            x2={x + r}
            y1={-th * (i + 1)}
            y2={-th * (i + 1)}
            stroke={deep(PAL.gold)}
            strokeWidth={2.5}
          />
        ))}
      </Shaded>
      <Ink d={ell(x, -h, r, 6)} fill={hi(PAL.gold, 0.25)} />
      <ellipse cx={x} cy={-h} rx={r * 0.55} ry={3} fill="none" stroke={deep(PAL.gold)} strokeWidth={2} />
    </g>
  );
};

export const CoinPile: Art = ({ t }) => {
  const mound = "M -50,0 C -48,-24 -28,-42 -2,-44 C 24,-44 46,-24 50,0 Z";
  const coins: [number, number][] = [
    [-28, -22],
    [-8, -34],
    [14, -36],
    [30, -20],
    [-4, -18],
    [16, -8],
    [-24, -6],
    [36, -4],
  ];
  return (
    <g>
      <Shaded d={mound} fill={PAL.gold} dx={12} dy={6}>
        {coins.map(([x, y], i) => (
          <path
            key={i}
            d={ell(x, y, 11, 4.5)}
            fill={hi(PAL.gold, 0.22)}
            stroke={deep(PAL.gold)}
            strokeWidth={2.5}
          />
        ))}
      </Shaded>
      <Gloss d="M -34,-20 Q -26,-34 -12,-38" w={4} />
      <CoinStack x={-46} n={4} />
      <CoinFace cx={44} cy={-19} r={19} />
      <Twinkle x={2} y={-42} size={9} t={t} />
      <Twinkle x={-46} y={-30} size={7} t={t} phase={2.2} />
      <Twinkle x={50} y={-30} size={7} t={t} phase={4} />
    </g>
  );
};

/** A tied sack with a coin mark (also used by held props, scaled). */
export const MoneyBagShape: React.FC = () => {
  const bag = "#C9A066";
  const body =
    "M -17,-74 C -40,-66 -48,-48 -48,-30 C -48,-8 -34,0 0,0 C 34,0 48,-8 48,-30 C 48,-48 40,-66 17,-74 Z";
  const ruffle = "M -15,-80 C -32,-90 -30,-110 -14,-104 C -8,-116 8,-116 14,-104 C 30,-110 32,-90 15,-80 Z";
  return (
    <g>
      <Shaded d={ruffle} fill={bag} dx={6} dy={4} />
      <Shaded d={body} fill={bag} dx={14} dy={8}>
        <path
          d="M -30,-12 Q -14,-4 0,-6"
          fill="none"
          stroke={deep(bag)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
          opacity={0.6}
        />
      </Shaded>
      <Ink d={rr(-20, -84, 40, 11, 5)} fill={PAL.woodDark} />
      <Gloss d="M -36,-36 Q -36,-50 -24,-60" color={hi(bag, 0.6)} w={6} opacity={1} />
      {/* coin mark */}
      <circle cx={2} cy={-34} r={17} fill={PAL.gold} stroke={INK} strokeWidth={SW_IN} />
      <path
        d="M 9,-41 C 5,-45 -6,-45 -5,-38 C -4,-32 9,-36 9,-29 C 9,-22 -3,-23 -6,-27 M 2,-48 V -20"
        fill="none"
        stroke={deep(PAL.gold)}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
};

export const MoneyBag: Art = () => <MoneyBagShape />;

export const TreasureChest: Art = ({ t }) => {
  const wood = PAL.wood;
  const lid = "M -84,-82 L -80,-124 Q 0,-150 80,-124 L 84,-82 Z";
  const heap = "M -80,-80 C -70,-100 -40,-112 -10,-116 C 20,-118 56,-108 80,-80 Z";
  const body = rr(-86, -86, 172, 86, 8);
  const heapCoins: [number, number][] = [
    [-50, -94],
    [-24, -106],
    [6, -110],
    [36, -102],
    [58, -90],
    [-8, -94],
    [22, -92],
  ];
  return (
    <g>
      {/* open lid seen from inside */}
      <Shaded d={lid} fill={shade(wood, 0.32)} dx={0} dy={-10} shadow={shade(wood, 0.45)}>
        <path d="M -84,-112 Q 0,-138 84,-112 L 84,-150 L -84,-150 Z" fill={PAL.brass} />
        <path d="M -84,-112 Q 0,-138 84,-112" fill="none" stroke={INK} strokeWidth={SW_IN} />
      </Shaded>
      {/* overflowing gold */}
      <Shaded d={heap} fill={PAL.gold} dx={10} dy={4}>
        {heapCoins.map(([x, y], i) => (
          <path
            key={i}
            d={ell(x, y, 10, 4)}
            fill={hi(PAL.gold, 0.22)}
            stroke={deep(PAL.gold)}
            strokeWidth={2.5}
          />
        ))}
      </Shaded>
      <Ink d={circ(-30, -104, 8)} fill="#E0475B" sw={SW_IN} />
      <Ink d="M 40,-112 L 48,-100 L 40,-90 L 32,-100 Z" fill="#46B6E8" sw={SW_IN} />
      <Ink d={circ(14, -116, 6)} fill="#5CC86A" sw={SW_IN} />
      {/* box */}
      <Shaded d={body} fill={wood} dx={0} dy={0}>
        <rect x={46} y={-90} width={50} height={100} fill={shade(wood)} />
        <line x1={-86} x2={86} y1={-44} y2={-44} stroke={deep(wood)} strokeWidth={SW_IN} />
        <rect x={-90} y={-90} width={180} height={16} fill={PAL.brass} />
        <line x1={-90} x2={90} y1={-74} y2={-74} stroke={INK} strokeWidth={SW_IN} />
        <rect x={-66} y={-74} width={16} height={80} fill={PAL.brass} stroke={INK} strokeWidth={SW_IN} />
        <rect
          x={50}
          y={-74}
          width={16}
          height={80}
          fill={shade(PAL.brass)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
      </Shaded>
      <Ink d={rr(-15, -80, 30, 32, 6)} fill={PAL.gold} />
      <path d="M 0,-70 m -4,0 a 4,4 0 1 1 8,0 l -2,10 h -4 Z" fill={INK} />
      <Gloss d="M -76,-60 V -24" color={hi(wood, 0.45)} w={6} opacity={1} />
      <Twinkle x={-10} y={-118} size={10} t={t} />
      <Twinkle x={54} y={-96} size={8} t={t} phase={2.4} />
    </g>
  );
};

/* ---------- writing ---------- */

/** Upright open scroll: rolls top and bottom, lines of text, a wax seal in the theme accent. */
export const Scroll: Art = ({ theme }) => {
  const paper = PAL.parchment;
  const sheet = "M -38,-108 L 38,-108 C 42,-80 34,-50 40,-18 L -40,-18 C -34,-50 -42,-80 -38,-108 Z";
  const roll = (y: number, w: number) => (
    <g>
      <Shaded d={rr(-w / 2, y - 10, w, 20, 10)} fill={hi(paper, 0.1)} dx={0} dy={-5} />
      <circle cx={-w / 2 + 10} cy={y} r={4} fill="none" stroke={deep(paper)} strokeWidth={2.5} />
      <circle cx={w / 2 - 10} cy={y} r={4} fill="none" stroke={deep(paper)} strokeWidth={2.5} />
    </g>
  );
  const lines: [number, number, number][] = [
    [-90, -24, 26],
    [-78, -26, 22],
    [-66, -24, 24],
    [-54, -26, 14],
    [-42, -24, 8],
  ];
  return (
    <g transform="rotate(-3 0 -60)">
      <Shaded d={sheet} fill={paper} dx={10} dy={0}>
        {lines.map(([y, x1, x2], i) => (
          <path
            key={i}
            d={`M ${x1},${y} Q ${(x1 + x2) / 2},${y - 3} ${x2},${y}`}
            fill="none"
            stroke={deep(paper)}
            strokeWidth={SW_IN}
            strokeLinecap="round"
          />
        ))}
      </Shaded>
      {roll(-110, 98)}
      {roll(-10, 94)}
      <path
        d="M 16,-32 l -6,20 l 6,-4 l 4,6 Z M 26,-32 l 6,20 l -6,-4 l -4,6 Z"
        fill={shade(theme.accent)}
        stroke={INK}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <Ink d={circ(21, -34, 10)} fill={theme.accent} sw={SW_IN} />
      <circle cx={21} cy={-34} r={5} fill="none" stroke={shade(theme.accent, 0.4)} strokeWidth={2.5} />
    </g>
  );
};

/** One book lying flat: spine bands on the left, page block on the right. */
const FlatBook: React.FC<{ x: number; y: number; w: number; h: number; color: string; rot?: number }> = ({
  x,
  y,
  w,
  h,
  color,
  rot = 0,
}) => (
  <g transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`}>
    <Shaded d={rr(x, y, w, h, 4)} fill={color} dx={0} dy={0}>
      <rect x={x - 2} y={y + h * 0.66} width={w + 4} height={h} fill={shade(color)} />
      <rect
        x={x + w - 22}
        y={y + 4}
        width={18}
        height={h - 8}
        fill={PAL.cream}
        stroke={INK}
        strokeWidth={2.5}
      />
      {Array.from({ length: Math.max(1, Math.floor((h - 10) / 5)) }, (_, i) => (
        <line
          key={i}
          x1={x + w - 20}
          x2={x + w - 6}
          y1={y + 8 + i * 5}
          y2={y + 8 + i * 5}
          stroke={deep(PAL.cream)}
          strokeWidth={1.5}
        />
      ))}
      <line x1={x + 10} x2={x + 10} y1={y} y2={y + h} stroke={hi(color, 0.45)} strokeWidth={3} />
      <line x1={x + 17} x2={x + 17} y1={y} y2={y + h} stroke={hi(color, 0.45)} strokeWidth={3} />
    </Shaded>
  </g>
);

export const Books: Art = ({ theme }) => (
  <g>
    <FlatBook x={-56} y={-24} w={106} h={24} color={PAL.blue} />
    <FlatBook x={-48} y={-44} w={100} h={20} color={PAL.red} rot={-2} />
    <FlatBook x={-52} y={-66} w={96} h={22} color={PAL.green} rot={1.5} />
    <FlatBook x={-40} y={-84} w={82} h={18} color={theme.accent} rot={-3} />
  </g>
);

/* ---------- regalia ---------- */

/** A crown with jewels; base at y=0 (also used by held props). */
export const CrownShape: React.FC = () => {
  const g = PAL.gold;
  const crown = "M -34,0 L 34,0 L 37,-16 L 40,-48 L 20,-30 L 0,-56 L -20,-30 L -40,-48 L -37,-16 Z";
  return (
    <g>
      <Shaded d={crown} fill={g} dx={9} dy={4}>
        <rect x={-50} y={-18} width={100} height={18} fill={PAL.brass} />
        <line x1={-50} x2={50} y1={-18} y2={-18} stroke={INK} strokeWidth={SW_IN} />
      </Shaded>
      {[
        [-40, -50],
        [0, -58],
        [40, -50],
      ].map(([x, y], i) => (
        <Ink key={i} d={circ(x!, y!, 6)} fill={g} sw={SW_IN} />
      ))}
      <Ink d={ell(-18, -9, 5, 6)} fill="#46B6E8" sw={2.5} />
      <Ink d={ell(0, -9, 6, 7)} fill="#E0475B" sw={2.5} />
      <Ink d={ell(18, -9, 5, 6)} fill="#5CC86A" sw={2.5} />
      <Gloss d="M -28,-24 L -30,-36" w={4} />
    </g>
  );
};

export const Crown: Art = ({ t }) => {
  const cushion = PAL.crimson;
  const d =
    "M -50,-6 C -54,-22 -44,-32 -28,-32 L 28,-32 C 44,-32 54,-22 50,-6 C 50,0 40,0 0,0 C -40,0 -50,0 -50,-6 Z";
  return (
    <g>
      <Shaded d={d} fill={cushion} dx={8} dy={6} />
      <Gloss d="M -40,-20 Q -34,-28 -22,-28" color={hi(cushion, 0.5)} w={5} opacity={1} />
      <Ink d="M -48,-14 q -8,2 -8,10 l 4,4 l 4,-4 q 2,-6 0,-10 Z" fill={PAL.gold} sw={2.5} />
      <Ink d="M 48,-14 q 8,2 8,10 l -4,4 l -4,-4 q -2,-6 0,-10 Z" fill={PAL.gold} sw={2.5} />
      <g transform="translate(0 -26)">
        <CrownShape />
      </g>
      <Twinkle x={-30} y={-76} size={9} t={t} />
      <Twinkle x={30} y={-56} size={7} t={t} phase={2.6} />
    </g>
  );
};

/* ---------- arms ---------- */

/** A sword pointing up: blade tip at -len, cross-guard at y=0 (also used by held props). */
export const SwordShape: React.FC<{ len: number; showHilt?: boolean }> = ({ len, showHilt = true }) => {
  const blade = `M -9,0 L -9,${-len + 22} L 0,${-len} L 9,${-len + 22} L 9,0 Z`;
  return (
    <g>
      <Shaded d={blade} fill={PAL.steel} dx={0} dy={0}>
        <rect x={0} y={-len} width={12} height={len} fill={shade(PAL.steel)} />
        <line x1={0} x2={0} y1={-6} y2={-len + 26} stroke={hi(PAL.steel, 0.6)} strokeWidth={3} />
      </Shaded>
      {showHilt ? (
        <g>
          <Ink d={rr(-8, 4, 16, 30, 5)} fill={PAL.woodDark} />
          <line x1={-7} x2={7} y1={14} y2={10} stroke={deep(PAL.woodDark)} strokeWidth={2.5} />
          <line x1={-7} x2={7} y1={24} y2={20} stroke={deep(PAL.woodDark)} strokeWidth={2.5} />
          <Ink d={circ(0, 40, 8)} fill={PAL.gold} />
        </g>
      ) : null}
      <Shaded d={rr(-30, -6, 60, 12, 6)} fill={PAL.gold} dx={6} dy={3} />
    </g>
  );
};

export const Sword: Art = ({ t }) => {
  const stone = PAL.stone;
  const rock = "M -40,0 C -42,-16 -28,-30 -8,-30 C 14,-32 38,-22 40,0 Z";
  return (
    <g>
      {/* flipped: guard up at y=-122, blade down into the stone */}
      <g transform="rotate(5 0 -20) translate(0 -122) scale(1 -1)">
        <SwordShape len={112} showHilt={false} />
      </g>
      <g transform="rotate(5 0 -20)">
        <Ink d={rr(-7, -160, 14, 30, 5)} fill={PAL.woodDark} />
        <line x1={-6} x2={6} y1={-150} y2={-154} stroke={deep(PAL.woodDark)} strokeWidth={2.5} />
        <line x1={-6} x2={6} y1={-140} y2={-144} stroke={deep(PAL.woodDark)} strokeWidth={2.5} />
        <Ink d={circ(0, -166, 8)} fill={PAL.gold} />
      </g>
      <Shaded d={rock} fill={stone} dx={10} dy={6} />
      <Gloss d="M -28,-14 Q -22,-24 -10,-26" color={hi(stone, 0.6)} w={5} opacity={1} />
      <Twinkle x={-4} y={-92} size={9} t={t} period={2.6} />
    </g>
  );
};

/** Heater shield, centred on (0,0), 92 wide, 124 tall (also used by held props). */
export const ShieldShape: React.FC = () => {
  const outer = "M -46,-58 Q 0,-70 46,-58 L 46,-12 C 46,24 26,46 0,60 C -26,46 -46,24 -46,-12 Z";
  const inner = "M -36,-48 Q 0,-58 36,-48 L 36,-12 C 36,16 20,34 0,46 C -20,34 -36,16 -36,-12 Z";
  const field = PAL.crimson;
  return (
    <g>
      <Shaded d={outer} fill={PAL.steel} dx={8} dy={6} />
      <Shaded d={inner} fill={field} dx={0} dy={0} sw={SW_IN}>
        <rect x={0} y={-70} width={60} height={140} fill={shade(field)} />
        <path
          d="M -40,10 L 0,-22 L 40,10 L 40,30 L 0,-2 L -40,30 Z"
          fill={PAL.gold}
          stroke={INK}
          strokeWidth={SW_IN}
          strokeLinejoin="round"
        />
      </Shaded>
      {[
        [-40, -52],
        [40, -52],
        [-40, 0],
        [40, 0],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={3} fill={INK} />
      ))}
      <Gloss d="M -30,-40 L -30,-14" color={hi(field, 0.55)} w={5} opacity={1} />
    </g>
  );
};

export const Shield: Art = ({ t }) => (
  <g transform="rotate(-5 0 0) translate(0 -62)">
    <ShieldShape />
    <Twinkle x={-36} y={-46} size={8} t={t} period={2.8} />
  </g>
);
