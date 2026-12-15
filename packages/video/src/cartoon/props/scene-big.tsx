/** Large scene props drawn behind the actors: buildings, ships, trees, monuments, rockets, planets. */
import React from "react";
import { random } from "remotion";
import {
  Cloth,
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

/** Window glass: sky blue by day, warm and glowing at night. */
const glassFor = (night: boolean, time: string) =>
  night ? PAL.lit : time === "sunset" ? "#F6C28B" : PAL.skyGlass;

/** Stone courses: staggered short joints inside a clipped area. */
const Bricks: React.FC<{
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  row: number;
  len: number;
  color: string;
  seed?: number;
}> = ({ x0, x1, y0, y1, row, len, color, seed = 0 }) => {
  const lines: string[] = [];
  let r = 0;
  for (let y = y1 - row; y > y0; y -= row, r++) {
    const off = ((r * 37 + seed * 13) % len) - len;
    for (let x = x0 + off; x < x1; x += len) {
      if ((r + Math.round(x / len)) % 3 === 0) continue;
      lines.push(`M ${f(x + 6)},${f(y)} H ${f(x + len - 6)} M ${f(x + len)},${f(y + 5)} V ${f(y + row - 5)}`);
    }
  }
  return (
    <path
      d={lines.join(" ")}
      fill="none"
      stroke={color}
      strokeWidth={SW_IN}
      strokeLinecap="round"
      opacity={0.55}
    />
  );
};

/** Crenellated top: merlons from x0 to x1 sitting on y. */
const Merlons: React.FC<{ x0: number; x1: number; y: number; h: number; n: number; fill: string }> = ({
  x0,
  x1,
  y,
  h,
  n,
  fill,
}) => {
  const gap = 0.55;
  const w = (x1 - x0) / (n + (n - 1) * gap);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + i * w * (1 + gap);
        return <Shaded key={i} d={rr(x, y - h, w, h + 6, 3)} fill={fill} dx={7} dy={0} />;
      })}
    </g>
  );
};

/* ---------- ship ---------- */

const Sail: React.FC<{ xc: number; yt: number; yb: number; wt: number; wb: number }> = ({
  xc,
  yt,
  yb,
  wt,
  wb,
}) => {
  const xl = xc - wt / 2;
  const xr = xc + wt / 2;
  const xl2 = xc - wb / 2;
  const xr2 = xc + wb / 2;
  const h = yb - yt;
  const d = `M ${xl},${yt} L ${xr},${yt} C ${xr + 16},${yt + h * 0.35} ${xr2 + 16},${yb - h * 0.3} ${xr2},${yb} Q ${xc},${yb + 26} ${xl2},${yb} C ${xl2 - 16},${yb - h * 0.3} ${xl - 16},${yt + h * 0.35} ${xl},${yt} Z`;
  const sail = PAL.cream;
  return (
    <g>
      <Shaded d={d} fill={sail} dx={0} dy={0}>
        <rect x={xc + wb * 0.18} y={yt - 10} width={wb} height={h + 40} fill={shade(sail)} />
        <path
          d={`M ${xc - wb / 6},${yt} Q ${xc - wb / 6 - 6},${(yt + yb) / 2} ${xc - wb / 6},${yb + 18} M ${xc + wb / 6},${yt} Q ${xc + wb / 6 + 6},${(yt + yb) / 2} ${xc + wb / 6},${yb + 18}`}
          fill="none"
          stroke={deep(sail)}
          strokeWidth={SW_IN}
          opacity={0.6}
        />
      </Shaded>
      <Shaded d={rr(xl - 14, yt - 8, wt + 28, 13, 6)} fill={PAL.woodDark} dx={6} dy={0} />
    </g>
  );
};

export const Ship: Art = ({ t, theme, night, time }) => {
  const hull = PAL.woodDark;
  const hullD =
    "M -340,-222 L -214,-222 L -206,-176 L 196,-164 Q 264,-166 340,-210 Q 322,-118 270,-52 Q 228,0 140,0 L -196,0 Q -276,0 -306,-72 Z";
  return (
    <g>
      {/* rigging */}
      <Line
        d="M -30,-650 L -334,-222 M -30,-650 L 330,-208 M 170,-556 L 336,-212 M -250,-470 L -340,-224"
        color={INK}
        w={2.5}
        opacity={0.8}
      />
      {/* masts */}
      <Shaded d={rr(-38, -660, 16, 500, 6)} fill={PAL.wood} dx={5} dy={0} />
      <Shaded d={rr(162, -566, 16, 410, 6)} fill={PAL.wood} dx={5} dy={0} />
      <Shaded d={rr(-258, -480, 14, 264, 6)} fill={PAL.wood} dx={5} dy={0} />
      <Rod d="M 300,-196 L 356,-236" color={PAL.wood} w={10} />
      {/* sails */}
      <Sail xc={-30} yt={-610} yb={-490} wt={180} wb={206} />
      <Sail xc={-30} yt={-466} yb={-262} wt={236} wb={272} />
      <Sail xc={170} yt={-520} yb={-430} wt={140} wb={160} />
      <Sail xc={170} yt={-404} yb={-246} wt={196} wb={226} />
      <Shaded
        d="M -246,-470 L -246,-262 L -330,-262 Q -300,-380 -246,-470 Z"
        fill={PAL.cream}
        dx={8}
        dy={0}
      />
      <Shaded
        d="M 182,-540 L 346,-240 Q 260,-226 196,-222 Q 214,-380 182,-540 Z"
        fill={hi(PAL.cream, 0.2)}
        dx={10}
        dy={0}
      />
      {/* pennants */}
      <Cloth
        x0={-30}
        yTop={-676}
        yBot={-654}
        len={90}
        t={t}
        color={theme.accent}
        taper={0.9}
        amp={8}
        speed={4}
      />
      <Cloth
        x0={170}
        yTop={-582}
        yBot={-562}
        len={70}
        t={t}
        color={theme.accent}
        taper={0.9}
        amp={7}
        speed={4}
        phase={1.4}
      />
      <Rod d="M -30,-660 V -680 M 170,-566 V -586" color={PAL.wood} w={5} outline={2.5} />
      {/* hull */}
      <Shaded d={hullD} fill={hull} dx={10} dy={-22}>
        <rect x={-360} y={-150} width={720} height={22} fill="#F1D9A0" stroke={INK} strokeWidth={SW_IN} />
        <path d="M -320,-60 Q 0,-52 300,-60" fill="none" stroke={deep(hull)} strokeWidth={SW_IN} />
        <path d="M -330,-100 Q 0,-92 310,-100" fill="none" stroke={deep(hull)} strokeWidth={SW_IN} />
        {[-240, -160, -80, 0, 80, 160].map((x) => (
          <g key={x}>
            <rect x={x - 11} y={-125} width={22} height={18} rx={3} fill={INK} />
            <rect x={x - 11} y={-125} width={22} height={6} rx={2} fill={shade(hull, 0.3)} />
          </g>
        ))}
        <rect
          x={-300}
          y={-210}
          width={22}
          height={24}
          rx={4}
          fill={glassFor(night, time)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
        <rect
          x={-262}
          y={-210}
          width={22}
          height={24}
          rx={4}
          fill={glassFor(night, time)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
      </Shaded>
      {night ? <Glow cx={-270} cy={-198} r={60} color={PAL.lit} strength={0.9} /> : null}
      <Rod d="M -206,-180 L 196,-168" color={shade(hull, 0.25)} w={6} outline={2} />
      <Gloss d="M -280,-170 L -220,-168" color={hi(hull, 0.45)} w={5} opacity={1} />
    </g>
  );
};

/* ---------- tent ---------- */

export const Tent: Art = ({ t, theme }) => {
  const canvas = "#EFE2C4";
  const stripe = "#D9C49A";
  const walls = "M -186,-176 L 186,-176 L 206,0 L -206,0 Z";
  const roof = "M -216,-172 L 0,-322 L 216,-172 Z";
  const n = 8;
  const scallops = Array.from({ length: n }, (_, i) => {
    const x0 = -216 + (432 / n) * i;
    const x1 = x0 + 432 / n;
    return `Q ${(x0 + x1) / 2},-138 ${x1},-172`;
  }).join(" ");
  return (
    <g>
      <Rod d="M 0,-318 V -352" color={PAL.woodDark} w={7} />
      <Cloth
        x0={3}
        yTop={-354}
        yBot={-330}
        len={62}
        t={t}
        color={theme.accent}
        taper={0.9}
        amp={6}
        speed={4}
      />
      <Ink d={circ(0, -356, 6)} fill={PAL.gold} sw={3} />
      <Shaded d={walls} fill={canvas} dx={0} dy={0}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = -186 + i * 62;
          const b = -206 + i * 68.7;
          return <path key={i} d={`M ${a},-176 L ${a + 31},-176 L ${b + 34.3},0 L ${b},0 Z`} fill={stripe} />;
        })}
        <rect x={120} y={-180} width={100} height={190} fill={INK} opacity={0.18} />
      </Shaded>
      {/* doorway */}
      <Ink d="M 0,-158 L -46,0 L 46,0 Z" fill="#4A3436" />
      <Ink d="M 0,-160 L -50,0 L -86,0 Q -40,-50 0,-160 Z" fill={canvas} sw={SW_IN} />
      <Ink d="M 0,-160 L 50,0 L 86,0 Q 40,-50 0,-160 Z" fill={shade(canvas)} sw={SW_IN} />
      <Rod d="M -58,-56 L -44,-52" color={PAL.woodDark} w={4} outline={2} />
      <Rod d="M 58,-56 L 44,-52" color={PAL.woodDark} w={4} outline={2} />
      <Shaded d={roof} fill={canvas} dx={0} dy={0}>
        {Array.from({ length: 4 }, (_, i) => {
          const x0 = -216 + i * 108;
          return <path key={i} d={`M 0,-322 L ${x0 + 27},-172 L ${x0 + 81},-172 Z`} fill={stripe} />;
        })}
        <path d="M 0,-322 L 216,-172 L 60,-172 Z" fill={INK} opacity={0.18} />
      </Shaded>
      <Shaded d={`M -216,-172 ${scallops} Z`} fill={theme.accent} dx={0} dy={0} sw={SW_IN} />
      <Gloss d="M -150,-196 L -60,-258" color={hi(canvas, 0.7)} w={5} opacity={1} />
    </g>
  );
};

/* ---------- classical ---------- */

export const Column: Art = () => {
  const m = PAL.marble;
  const shaft = "M -52,-40 L -46,-580 L 46,-580 L 52,-40 Z";
  return (
    <g>
      <Shaded d={rr(-72, -24, 144, 24, 3)} fill={m} dx={8} dy={0} />
      <Shaded d={rr(-62, -44, 124, 22, 10)} fill={m} dx={8} dy={0} />
      <Shaded d={shaft} fill={m} dx={0} dy={0}>
        <path d="M 22,-590 L 26,-30 L 60,-30 L 60,-590 Z" fill={shade(m)} />
        {[-30, -10, 10, 30].map((x) => (
          <path
            key={x}
            d={`M ${x * 0.9},-576 L ${x},-44`}
            stroke={deep(m)}
            strokeWidth={SW_IN}
            opacity={0.55}
          />
        ))}
        <path d="M -38,-570 L -42,-60" stroke="#FFFFFF" strokeWidth={5} opacity={0.6} strokeLinecap="round" />
      </Shaded>
      {/* Ionic capital */}
      <Shaded d="M -58,-574 Q 0,-566 58,-574 L 62,-600 L -62,-600 Z" fill={m} dx={8} dy={0} />
      <Ink d={circ(-60, -594, 17)} fill={m} />
      <Ink d={circ(60, -594, 17)} fill={shade(m)} />
      <path
        d="M -60,-594 m -9,0 a 9,9 0 1 1 9,9 a 5,5 0 1 1 -4,-6"
        fill="none"
        stroke={deep(m)}
        strokeWidth={SW_IN}
        strokeLinecap="round"
      />
      <path
        d="M 60,-594 m 9,0 a 9,9 0 1 0 -9,9 a 5,5 0 1 0 4,-6"
        fill="none"
        stroke={deep(m)}
        strokeWidth={SW_IN}
        strokeLinecap="round"
      />
      <Shaded d={rr(-76, -638, 152, 28, 3)} fill={m} dx={8} dy={0} />
    </g>
  );
};

export const Statue: Art = () => {
  const m = "#E4DFD5";
  const ped = PAL.stone;
  return (
    <g>
      {/* pedestal */}
      <Shaded d={rr(-98, -26, 196, 26, 3)} fill={ped} dx={8} dy={0} />
      <Shaded d={rr(-80, -168, 160, 144, 3)} fill={ped} dx={0} dy={0}>
        <rect x={44} y={-170} width={40} height={150} fill={shade(ped)} />
        <rect
          x={-54}
          y={-132}
          width={108}
          height={70}
          rx={4}
          fill={hi(ped, 0.15)}
          stroke={INK}
          strokeWidth={SW_IN}
        />
        <path
          d="M -36,-108 H 36 M -28,-90 H 28"
          stroke={deep(ped)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
        />
      </Shaded>
      <Shaded d={rr(-96, -190, 192, 24, 3)} fill={ped} dx={8} dy={0} />
      {/* figure */}
      <g>
        <Rod d="M 42,-440 Q 74,-480 90,-536" color={m} w={24} />
        <Ink d={circ(92, -546, 14)} fill={m} />
        <Shaded d="M -46,-380 L 46,-380 L 58,-200 Q 0,-192 -58,-200 Z" fill={m} dx={0} dy={0}>
          <rect x={18} y={-390} width={60} height={200} fill={shade(m)} />
          <path
            d="M -30,-372 Q -36,-290 -40,-204 M -6,-372 Q -8,-290 -10,-200 M 20,-372 Q 24,-300 30,-202"
            fill="none"
            stroke={deep(m)}
            strokeWidth={SW_IN}
            opacity={0.6}
          />
        </Shaded>
        <Ink d={ell(-22, -196, 18, 8)} fill={m} />
        <Ink d={ell(22, -196, 18, 8)} fill={shade(m)} />
        <Shaded d="M -54,-452 Q 0,-470 54,-452 L 48,-372 L -48,-372 Z" fill={m} dx={0} dy={0}>
          <rect x={20} y={-470} width={50} height={110} fill={shade(m)} />
          <path d="M -50,-452 Q -10,-420 40,-374" fill="none" stroke={deep(m)} strokeWidth={SW_IN} />
          <path
            d="M -46,-430 Q -14,-400 20,-374"
            fill="none"
            stroke={deep(m)}
            strokeWidth={SW_IN}
            opacity={0.6}
          />
        </Shaded>
        {/* drape over the left arm, holding a scroll */}
        <Rod d="M -48,-446 Q -70,-410 -60,-360" color={m} w={22} />
        <Ink d={rr(-74, -366, 30, 14, 7)} fill={hi(m, 0.2)} sw={SW_IN} />
        <Ink d={rr(-14, -480, 28, 30, 8)} fill={m} />
        <Shaded d={circ(0, -498, 30)} fill={m} dx={8} dy={4}>
          <path
            d="M -20,-496 q 6,-4 12,0 M 8,-496 q 6,-4 12,0"
            fill="none"
            stroke={deep(m)}
            strokeWidth={SW_IN}
            strokeLinecap="round"
          />
          <path
            d="M -6,-480 q 6,3 12,0"
            fill="none"
            stroke={deep(m)}
            strokeWidth={SW_IN}
            strokeLinecap="round"
          />
        </Shaded>
        <Ink
          d="M -32,-506 C -34,-534 -14,-540 0,-538 C 16,-540 34,-532 32,-506 C 24,-514 16,-520 6,-516 C -4,-522 -20,-520 -32,-506 Z"
          fill={shade(m, 0.08)}
          sw={SW_IN}
        />
        <Gloss d="M -18,-516 Q -10,-524 0,-524" color="#FFFFFF" w={4} opacity={0.8} />
      </g>
    </g>
  );
};

/* ---------- tree ---------- */

const LEAVES = ["#58A84A", "#4C9F55", "#6AAE43"] as const;

export const Tree: Art = ({ t, seed }) => {
  // Copies vary a little (leaf tone, canopy lumps) so a row of trees doesn't look cloned.
  const leaf = LEAVES[Math.floor(random(`tree-leaf-${seed}`) * LEAVES.length)] ?? PAL.leaf;
  const bark = "#8A5A36";
  const blobs: [number, number, number][] = [
    [0, -330, 110],
    [-112, -384, 96],
    [112, -394, 100],
    [-62, -520, 104],
    [70, -526, 100],
    [0, -460, 120],
  ];
  const canopy = blobs
    .map(([x, y, r], i) => circ(x, y, r * (0.93 + random(`tree-${seed}-${i}`) * 0.1)))
    .join(" ");
  const sway = Math.sin((t / 4.2) * Math.PI * 2 + seed) * 1.3;
  return (
    <g>
      <Shaded
        d="M -48,0 C -30,-6 -24,-30 -22,-80 L -16,-280 L 16,-280 L 22,-80 C 24,-30 30,-6 48,0 Z"
        fill={bark}
        dx={8}
        dy={0}
      >
        <path
          d="M -6,-60 Q -2,-120 -8,-180 M 8,-100 Q 12,-150 6,-200"
          fill="none"
          stroke={deep(bark)}
          strokeWidth={SW_IN}
          strokeLinecap="round"
        />
      </Shaded>
      <g transform={`rotate(${f(sway)} 0 -260)`}>
        <Rod d="M -10,-220 Q -40,-250 -84,-330" color={bark} w={16} />
        <Rod d="M 10,-236 Q 50,-270 90,-340" color={bark} w={16} />
        <Shaded d={canopy} fill={leaf} dx={26} dy={30} outline="under">
          {[
            [-120, -400],
            [-40, -560],
            [60, -480],
            [110, -380],
            [-50, -380],
            [10, -330],
          ].map(([x, y], i) => (
            <path
              key={i}
              d={`M ${x! - 20},${y} q 10,-12 20,0 q 10,-12 20,0`}
              fill="none"
              stroke={shade(leaf, 0.3)}
              strokeWidth={SW_IN}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Shaded>
        <Ink d={ell(-112, -470, 26, 16)} fill={hi(leaf, 0.25)} sw={0} />
        <Ink d={ell(-40, -580, 30, 18)} fill={hi(leaf, 0.25)} sw={0} />
      </g>
    </g>
  );
};

/* ---------- buildings ---------- */

const Window: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  night: boolean;
  time: string;
  arch?: boolean;
}> = ({ x, y, w, h, night, time, arch = false }) => {
  const glass = glassFor(night, time);
  const d = arch
    ? `M ${x},${y + h} L ${x},${y + w / 2} A ${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2} L ${x + w},${y + h} Z`
    : rr(x, y, w, h, 4);
  return (
    <g>
      {night ? (
        <Glow cx={x + w / 2} cy={y + h / 2} r={Math.max(w, h) * 1.1} color={PAL.lit} strength={0.9} />
      ) : null}
      <Ink d={arch ? d : rr(x - 6, y - 6, w + 12, h + 12, 6)} fill="#FFFFFF" />
      <Shaded d={d} fill={glass} dx={0} dy={0} sw={SW_IN}>
        {night ? null : (
          <path
            d={`M ${x},${y + h * 0.7} L ${x + w * 0.6},${y} L ${x + w * 0.85},${y} L ${x},${y + h} Z`}
            fill="#FFFFFF"
            opacity={0.35}
          />
        )}
        <rect
          x={x + w / 2 - 3}
          y={y - 4}
          width={6}
          height={h + 8}
          fill="#FFFFFF"
          stroke={INK}
          strokeWidth={2}
        />
        {arch ? null : (
          <rect
            x={x - 4}
            y={y + h / 2 - 3}
            width={w + 8}
            height={6}
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth={2}
          />
        )}
      </Shaded>
    </g>
  );
};

const HOUSE_LOOKS = [
  { wall: "#F2DAAA", roof: "#C8553D" },
  { wall: "#EFD3C4", roof: "#8E5A45" },
  { wall: "#E3E7EC", roof: "#4F6D8F" },
] as const;

export const House: Art = ({ t, night, time, seed }) => {
  const look = HOUSE_LOOKS[Math.floor(random(`house-${seed}`) * HOUSE_LOOKS.length)] ?? HOUSE_LOOKS[0];
  const wall = look.wall;
  const roof = look.roof;
  return (
    <g>
      {/* chimney + smoke */}
      <Smoke x={126} y={-484} t={t} count={4} rise={150} size={18} drift={36} period={4.2} />
      <Shaded d={rr(104, -470, 44, 120, 3)} fill="#B4574A" dx={8} dy={0} />
      <Ink d={rr(96, -484, 60, 16, 4)} fill={shade("#B4574A", 0.1)} />
      {/* walls */}
      <Shaded d={rr(-190, -300, 380, 300, 4)} fill={wall} dx={0} dy={0}>
        <rect x={130} y={-310} width={70} height={320} fill={shade(wall)} />
        {[-250, -200, -150, -100, -50].map((y) => (
          <line key={y} x1={-190} x2={190} y1={y} y2={y} stroke={deep(wall)} strokeWidth={2} opacity={0.25} />
        ))}
      </Shaded>
      {/* roof */}
      <Shaded d="M -238,-282 L 0,-512 L 238,-282 Z" fill={roof} dx={0} dy={0}>
        <path d="M 0,-512 L 238,-282 L 70,-282 Z" fill={shade(roof)} />
        {[-470, -430, -390, -350, -310].map((y, i) => {
          const half = ((y + 512) / 230) * 238;
          return (
            <path
              key={y}
              d={`M ${-half},${y} ${Array.from({ length: 4 + i * 2 }, () => {
                const step = (2 * half) / (4 + i * 2);
                return `q ${step / 2},10 ${step},0`;
              }).join(" ")}`}
              fill="none"
              stroke={deep(roof)}
              strokeWidth={SW_IN}
              opacity={0.55}
            />
          );
        })}
      </Shaded>
      <Window x={-22} y={-420} w={44} h={50} night={night} time={time} arch />
      <Rod d="M -246,-276 L 0,-516 L 246,-276" color={shade(roof, 0.25)} w={8} outline={3} />
      {/* door */}
      <Ink d={rr(-60, -8, 120, 8, 2)} fill={PAL.stone} />
      <Shaded d="M -40,-8 L -40,-120 A 40,40 0 0 1 40,-120 L 40,-8 Z" fill={PAL.wood} dx={8} dy={0}>
        <path d="M -14,-150 V -8 M 14,-150 V -8" stroke={deep(PAL.wood)} strokeWidth={SW_IN} />
      </Shaded>
      <circle cx={26} cy={-66} r={5} fill={PAL.gold} stroke={INK} strokeWidth={2.5} />
      <Window x={-150} y={-236} w={72} h={72} night={night} time={time} />
      <Window x={78} y={-236} w={72} h={72} night={night} time={time} />
      <Ink d={rr(-160, -160, 92, 12, 4)} fill={PAL.woodLight} sw={SW_IN} />
      <Ink d={rr(68, -160, 92, 12, 4)} fill={PAL.woodLight} sw={SW_IN} />
    </g>
  );
};

export const Tower: Art = ({ t, theme, night, time }) => {
  const s = PAL.stone;
  const body = "M -112,0 L -102,-650 L 102,-650 L 112,0 Z";
  return (
    <g>
      <Rod d="M 0,-700 V -858" color={PAL.woodDark} w={8} />
      <Cloth
        x0={4}
        yTop={-852}
        yBot={-784}
        len={110}
        t={t}
        color={theme.accent}
        band={theme.accentAlt}
        amp={9}
      />
      <Ink d={circ(0, -864, 8)} fill={PAL.gold} />
      <Shaded d={body} fill={s} dx={0} dy={0}>
        <path d="M 50,-660 L 56,10 L 120,10 L 120,-660 Z" fill={shade(s)} />
        <Bricks x0={-112} x1={112} y0={-650} y1={0} row={34} len={64} color={deep(s)} />
      </Shaded>
      {/* corbels + parapet */}
      {Array.from({ length: 7 }, (_, i) => (
        <Ink
          key={i}
          d={`M ${-108 + i * 34},-650 h 18 v 14 q -9,10 -18,0 Z`}
          fill={shade(s, 0.1)}
          sw={SW_IN}
        />
      ))}
      <Shaded d={rr(-146, -712, 292, 66, 4)} fill={s} dx={0} dy={0}>
        <rect x={80} y={-720} width={80} height={80} fill={shade(s)} />
        <Bricks x0={-146} x1={146} y0={-712} y1={-646} row={33} len={58} color={deep(s)} seed={3} />
      </Shaded>
      <Merlons x0={-146} x1={146} y={-712} h={40} n={5} fill={s} />
      {/* windows, slits, door */}
      <Window x={-24} y={-560} w={48} h={70} night={night} time={time} arch />
      <Window x={-24} y={-340} w={48} h={70} night={night} time={time} arch />
      {[-430, -220].map((y) => (
        <g key={y}>
          <Ink d={rr(-66, y, 12, 40, 6)} fill={night ? PAL.lit : INK} sw={SW_IN} />
          <Ink d={rr(54, y, 12, 40, 6)} fill={night ? PAL.lit : INK} sw={SW_IN} />
        </g>
      ))}
      <Shaded d="M -42,0 L -42,-96 A 42,42 0 0 1 42,-96 L 42,0 Z" fill={PAL.woodDark} dx={8} dy={0}>
        <path d="M -14,-140 V 0 M 14,-140 V 0" stroke={deep(PAL.woodDark)} strokeWidth={SW_IN} />
        <rect x={-50} y={-90} width={100} height={8} fill={PAL.iron} />
        <rect x={-50} y={-40} width={100} height={8} fill={PAL.iron} />
      </Shaded>
      <Gloss d="M -88,-600 L -96,-80" color={hi(s, 0.5)} w={6} opacity={1} />
    </g>
  );
};

const Banner: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  color: string;
  emblem: string;
  phase?: number;
}> = ({ x, y, w, h, t, color, emblem, phase = 0 }) => {
  const sway = Math.sin(t * 1.6 + phase) * 4;
  const d = `M ${x - w / 2},${y} L ${x + w / 2},${y} L ${f(x + w / 2 + sway)},${y + h} L ${f(x + sway)},${y + h - w * 0.35} L ${f(x - w / 2 + sway)},${y + h} Z`;
  return (
    <g>
      <Shaded d={d} fill={color} dx={0} dy={0}>
        <path
          d={`M ${x + w * 0.15},${y} L ${x + w / 2 + 2},${y} L ${f(x + w / 2 + sway + 2)},${y + h} L ${f(x + w * 0.15 + sway)},${y + h} Z`}
          fill={shade(color)}
        />
        <circle
          cx={f(x + sway * 0.4)}
          cy={y + h * 0.36}
          r={w * 0.22}
          fill={emblem}
          stroke={INK}
          strokeWidth={SW_IN}
        />
      </Shaded>
      <Rod d={`M ${x - w / 2 - 8},${y} H ${x + w / 2 + 8}`} color={PAL.woodDark} w={7} outline={3} />
    </g>
  );
};

export const Wall: Art = ({ t, theme }) => {
  const s = PAL.stone;
  return (
    <g>
      <Shaded d={rr(-350, -292, 700, 292, 3)} fill={s} dx={0} dy={0}>
        <rect x={-360} y={-60} width={720} height={70} fill={shade(s)} />
        <Bricks x0={-350} x1={350} y0={-292} y1={0} row={36} len={70} color={deep(s)} />
      </Shaded>
      <Shaded d={rr(-356, -304, 712, 18, 4)} fill={hi(s, 0.15)} dx={0} dy={-5} />
      <Merlons x0={-350} x1={350} y={-304} h={48} n={9} fill={s} />
      <Banner x={-170} y={-270} w={70} h={150} t={t} color={theme.accent} emblem={theme.accentAlt} />
      <Banner
        x={170}
        y={-270}
        w={70}
        h={150}
        t={t}
        color={theme.accent}
        emblem={theme.accentAlt}
        phase={1.3}
      />
    </g>
  );
};

export const Gate: Art = ({ t, theme, night }) => {
  const s = PAL.stone;
  const towerD = (x: number) => rr(x, -560, 140, 560, 3);
  const arch = "M -92,0 L -92,-224 A 92,92 0 0 1 92,-224 L 92,0 Z";
  return (
    <g>
      <Shaded d={rr(-146, -440, 292, 440, 3)} fill={shade(s, 0.06)} dx={0} dy={0}>
        <Bricks x0={-146} x1={146} y0={-440} y1={0} row={36} len={66} color={deep(s)} seed={2} />
      </Shaded>
      <Merlons x0={-140} x1={140} y={-440} h={40} n={4} fill={shade(s, 0.06)} />
      {[-280, 140].map((x, i) => (
        <g key={x}>
          <Shaded d={towerD(x)} fill={s} dx={0} dy={0}>
            <rect x={x + 100} y={-570} width={50} height={580} fill={shade(s)} />
            <Bricks x0={x} x1={x + 140} y0={-560} y1={0} row={36} len={60} color={deep(s)} seed={i + 5} />
          </Shaded>
          <Merlons x0={x - 6} x1={x + 146} y={-560} h={42} n={3} fill={s} />
          <Ink d={rr(x + 64, -470, 12, 44, 6)} fill={night ? PAL.lit : INK} sw={SW_IN} />
          <Banner
            x={x + 70}
            y={-380}
            w={64}
            h={150}
            t={t}
            color={theme.accent}
            emblem={theme.accentAlt}
            phase={i * 1.7}
          />
        </g>
      ))}
      {/* arch: voussoirs, then doors */}
      <Ink d="M -116,0 L -116,-224 A 116,116 0 0 1 116,-224 L 116,0 Z" fill={hi(s, 0.12)} />
      {Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI + (i + 1) * (Math.PI / 8);
        return (
          <line
            key={i}
            x1={f(Math.cos(a) * 92)}
            y1={f(-224 + Math.sin(a) * 92)}
            x2={f(Math.cos(a) * 116)}
            y2={f(-224 + Math.sin(a) * 116)}
            stroke={INK}
            strokeWidth={SW_IN}
          />
        );
      })}
      <Shaded d={arch} fill={PAL.woodDark} dx={0} dy={0}>
        <rect x={0} y={-330} width={100} height={340} fill={shade(PAL.woodDark)} />
        {[-60, -30, 30, 60].map((x) => (
          <line key={x} x1={x} x2={x} y1={-330} y2={0} stroke={deep(PAL.woodDark)} strokeWidth={SW_IN} />
        ))}
        <line x1={0} x2={0} y1={-330} y2={0} stroke={INK} strokeWidth={SW} />
        {[-210, -80].map((y) => (
          <g key={y}>
            <rect x={-100} y={y} width={200} height={14} fill={PAL.iron} stroke={INK} strokeWidth={SW_IN} />
            {[-70, -40, 40, 70].map((x) => (
              <circle key={x} cx={x} cy={y + 7} r={3} fill={hi(PAL.iron, 0.5)} />
            ))}
          </g>
        ))}
      </Shaded>
      <Ink d="M -14,-340 L 14,-340 L 10,-312 L -10,-312 Z" fill={hi(s, 0.25)} />
      <Ink d={circ(-16, -150, 6)} fill={PAL.iron} sw={SW_IN} />
      <Ink d={circ(16, -150, 6)} fill={PAL.iron} sw={SW_IN} />
    </g>
  );
};

/* ---------- space ---------- */

export const Rocket: Art = ({ t, theme, night, frame, fps }) => {
  const body = "#F1F2F6";
  const red = "#E04A3F";
  const blink = night && Math.floor((frame / fps) * 1.5) % 2 === 0;
  return (
    <g>
      {/* fins (side) */}
      <Shaded d="M -66,-330 C -118,-280 -140,-150 -132,-36 L -64,-96 Z" fill={red} dx={0} dy={0} />
      <Shaded d="M 66,-330 C 118,-280 140,-150 132,-36 L 64,-96 Z" fill={shade(red)} dx={0} dy={0} />
      {/* nozzle */}
      <Shaded d="M -42,-100 L 42,-100 L 54,-42 L -54,-42 Z" fill={PAL.iron} dx={10} dy={0} />
      {/* body */}
      <Shaded d="M -72,-640 L 72,-640 L 72,-92 Q 0,-82 -72,-92 Z" fill={body} dx={0} dy={0}>
        <rect x={28} y={-650} width={60} height={570} fill={shade(body)} />
        <rect x={-80} y={-628} width={170} height={18} fill={theme.accent} />
        <rect x={-80} y={-160} width={170} height={14} fill={theme.accent} />
        <line x1={-72} x2={72} y1={-300} y2={-300} stroke={deep(body)} strokeWidth={SW_IN} opacity={0.5} />
        <path d="M -54,-600 L -54,-130" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" />
      </Shaded>
      {/* nose cone */}
      <Shaded d="M -72,-638 C -72,-760 -32,-860 0,-900 C 32,-860 72,-760 72,-638 Z" fill={red} dx={0} dy={0}>
        <path d="M 22,-900 C 50,-820 76,-740 76,-630 L 100,-630 L 100,-900 Z" fill={shade(red)} />
      </Shaded>
      <Gloss d="M -44,-700 C -40,-760 -26,-810 -12,-846" color={hi(red, 0.5)} w={7} opacity={1} />
      {/* windows */}
      <Ink d={circ(0, -520, 40)} fill={PAL.steel} />
      <Shaded d={circ(0, -520, 28)} fill={night ? PAL.lit : "#5EB7E8"} dx={6} dy={6} sw={SW_IN} />
      <Gloss d="M -16,-530 A 16,16 0 0 1 -4,-542" w={5} opacity={0.9} />
      <Ink d={circ(0, -410, 22)} fill={PAL.steel} />
      <Shaded d={circ(0, -410, 14)} fill={night ? PAL.lit : "#5EB7E8"} dx={4} dy={4} sw={SW_IN} />
      {/* front fin (edge-on) */}
      <Shaded d={rr(-9, -230, 18, 190, 8)} fill={red} dx={4} dy={0} />
      {/* launch pad */}
      <Shaded d={rr(-170, -40, 340, 40, 6)} fill="#A7A9B4" dx={0} dy={-8}>
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M ${-170 + i * 30},-40 l 14,0 l -14,14 l -14,0 Z`}
            fill={i % 2 ? "#F2C230" : INK}
            opacity={0.85}
          />
        ))}
      </Shaded>
      {/* vapour venting at the base */}
      <Smoke x={-96} y={-34} t={t} count={3} rise={40} size={34} drift={-90} period={3.6} />
      <Smoke x={96} y={-34} t={t + 1.2} count={3} rise={40} size={34} drift={90} period={3.6} />
      {night ? <Glow cx={0} cy={-904} r={30} color="#FF5A4F" strength={blink ? 2 : 0} /> : null}
      <Ink d={circ(0, -904, 7)} fill={blink ? "#FF5A4F" : shade(red, 0.3)} sw={SW_IN} />
    </g>
  );
};

export const Planet: Art = ({ t }) => {
  const R = 220;
  const cy = -R;
  const base = "#E7B46C";
  const Ro = 370;
  const ro = 78;
  const Ri = 268;
  const ri = 50;
  const tilt = -14;
  const ringBack = `M ${-Ro},0 A ${Ro},${ro} 0 0 1 ${Ro},0 L ${Ri},0 A ${Ri},${ri} 0 0 0 ${-Ri},0 Z`;
  const ringFront = `M ${-Ro},0 A ${Ro},${ro} 0 0 0 ${Ro},0 L ${Ri},0 A ${Ri},${ri} 0 0 1 ${-Ri},0 Z`;
  const ringColor = "#EAD6A6";
  const midR = (Ro + Ri) / 2;
  const midr = (ro + ri) / 2;
  // shimmer: a bright dash travelling along the front ring
  const arcLen = Math.PI * Math.sqrt((midR * midR + midr * midr) / 2);
  const shimmer = ((t * 0.18) % 1) * arcLen * 1.4;
  const bands: [number, number, string][] = [
    [-0.62, 0.1, "#D99258"],
    [-0.3, 0.08, "#F2D29A"],
    [0.05, 0.14, "#D48A52"],
    [0.42, 0.08, "#F2D29A"],
    [0.66, 0.1, "#D99258"],
  ];
  return (
    <g>
      <g transform={`translate(0 ${cy}) rotate(${tilt})`}>
        <Shaded d={ringBack} fill={shade(ringColor, 0.12)} dx={0} dy={0}>
          <ellipse
            cx={0}
            cy={0}
            rx={(Ro + Ri) / 2 + 18}
            ry={(ro + ri) / 2 + 4}
            fill="none"
            stroke={deep(ringColor)}
            strokeWidth={SW_IN}
            opacity={0.6}
          />
        </Shaded>
      </g>
      <Shaded d={circ(0, cy, R)} fill={base} dx={0} dy={0}>
        <g transform={`rotate(${tilt} 0 ${cy})`}>
          {bands.map(([y, h, c], i) => (
            <path
              key={i}
              d={`M ${-R - 20},${f(cy + y * R)} Q ${-R / 2},${f(cy + y * R - 14)} 0,${f(cy + y * R)} T ${R + 20},${f(cy + y * R)} V ${f(cy + (y + h) * R)} Q ${R / 2},${f(cy + (y + h) * R + 12)} 0,${f(cy + (y + h) * R)} T ${-R - 20},${f(cy + (y + h) * R)} Z`}
              fill={c}
            />
          ))}
        </g>
        <path d={crescent(0, cy, R, 0.45)} transform={`rotate(40 0 ${cy})`} fill={INK} opacity={0.18} />
        <circle cx={-70} cy={cy - 120} r={10} fill={hi(base, 0.4)} />
      </Shaded>
      <Gloss
        d={`M ${-R * 0.72},${cy - R * 0.28} A ${R * 0.78},${R * 0.78} 0 0 1 ${-R * 0.3},${cy - R * 0.68}`}
        w={10}
        opacity={0.6}
      />
      <g transform={`translate(0 ${cy}) rotate(${tilt})`}>
        <Shaded d={ringFront} fill={ringColor} dx={0} dy={-10}>
          <ellipse
            cx={0}
            cy={0}
            rx={(Ro + Ri) / 2 + 18}
            ry={(ro + ri) / 2 + 4}
            fill="none"
            stroke={deep(ringColor)}
            strokeWidth={SW_IN}
            opacity={0.6}
          />
          <path
            d={`M ${-midR},0 A ${midR},${midr} 0 0 0 ${midR},0`}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={`${f(arcLen * 0.12)} ${f(arcLen * 2)}`}
            strokeDashoffset={f(arcLen * 0.2 - shimmer)}
            opacity={0.7}
          />
        </Shaded>
      </g>
    </g>
  );
};
