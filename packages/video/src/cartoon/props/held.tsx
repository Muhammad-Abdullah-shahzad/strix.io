/**
 * Held props: grip point at (0,0) (the centre of the fist), held upright, pointing up (−y). Sized to a
 * hand ~28 units wide. The character rotates the group with the forearm and draws its fist over the grip.
 */
import React from "react";
import { withEverydayHeld } from "@strix/shared";
import type { HandheldProp } from "@strix/shared";
import type { HeldPropProps } from "../types";
import { BulbShape } from "./scene-things";
import { CoinFace, CrownShape, MoneyBagShape, ShieldShape, SwordShape } from "./scene-small";
import {
  Clip,
  Cloth,
  Flame,
  Gloss,
  Glow,
  INK,
  Ink,
  Line,
  PAL,
  Rod,
  Shaded,
  Twinkle,
  circ,
  deep,
  ell,
  f,
  hi,
  rr,
  shade,
} from "./paint";

type HeldCtx = HeldPropProps & { t: number };
type HeldArt = React.FC<HeldCtx>;

const Coin: HeldArt = ({ t }) => (
  <g>
    <CoinFace cx={0} cy={-30} r={16} />
    <Twinkle x={9} y={-40} size={6} t={t} />
  </g>
);

const MoneyBag: HeldArt = () => (
  <g transform="translate(0 -6) scale(0.56)">
    <MoneyBagShape />
  </g>
);

const Scroll: HeldArt = ({ theme }) => {
  const p = PAL.parchment;
  return (
    <g>
      <Shaded d={rr(-12, -76, 24, 100, 11)} fill={p} dx={5} dy={0}>
        <rect x={-13} y={-48} width={26} height={9} fill={theme.accent} />
        <path
          d="M -12,-60 Q 0,-56 12,-60 M -12,-28 Q 0,-24 12,-28"
          fill="none"
          stroke={deep(p)}
          strokeWidth={2}
          opacity={0.6}
        />
      </Shaded>
      <Ink d={ell(0, -70, 11, 5.5)} fill={hi(p, 0.3)} sw={2.5} />
      <path d="M 0,-70 m -5,0 a 5,2.8 0 1 1 5,2.8" fill="none" stroke={deep(p)} strokeWidth={2} />
      <Line d="M -12,-48 H 12 M -12,-39 H 12" w={2.5} />
      <Ink d={circ(11, -38, 7)} fill={theme.accent} sw={2.5} />
    </g>
  );
};

const Book: HeldArt = ({ theme }) => {
  const c = theme.accent;
  return (
    <g transform="translate(0 -10)">
      <Ink d={rr(-18, -54, 42, 60, 4)} fill={PAL.cream} />
      <Line d="M 20,-48 V 0 M 16,-48 V 0" color={deep(PAL.cream)} w={1.5} />
      <Shaded d={rr(-24, -56, 40, 62, 4)} fill={c} dx={6} dy={0}>
        <rect x={-24} y={-56} width={8} height={62} fill={shade(c, 0.3)} />
        <rect x={-10} y={-44} width={20} height={12} rx={2} fill={hi(c, 0.7)} stroke={INK} strokeWidth={2} />
      </Shaded>
    </g>
  );
};

const Sword: HeldArt = ({ t }) => (
  <g transform="translate(0 -20)">
    <SwordShape len={130} />
    <Twinkle x={-2} y={-96} size={8} t={t} period={2.6} />
  </g>
);

const Shield: HeldArt = () => (
  <g transform="translate(0 -4)">
    <ShieldShape />
  </g>
);

const Spear: HeldArt = () => (
  <g>
    <Rod d="M 0,92 V -178" color={PAL.wood} w={7} />
    <Line d="M -1.5,80 V -170" color={hi(PAL.wood, 0.4)} w={2} />
    <Shaded
      d="M 0,-236 C 10,-218 14,-198 8,-182 L -8,-182 C -14,-198 -10,-218 0,-236 Z"
      fill={PAL.steel}
      dx={0}
      dy={0}
    >
      <rect x={0} y={-240} width={20} height={60} fill={shade(PAL.steel)} />
    </Shaded>
    <Ink d={rr(-7, -184, 14, 14, 4)} fill={PAL.iron} sw={3} />
    <Ink d={circ(0, 96, 5)} fill={PAL.iron} sw={3} />
  </g>
);

const Torch: HeldArt = ({ t, seed }) => (
  <g>
    <Glow cx={0} cy={-100} r={56} color={PAL.flameMid} strength={0.5} />
    <Shaded d="M -6,24 L -9,-62 L 9,-62 L 6,24 Z" fill={PAL.woodDark} dx={3} dy={0} />
    <Flame cx={0} by={-74} w={36} h={54} t={t} seed={seed} sw={3.5} />
    <Shaded d={rr(-12, -78, 24, 18, 5)} fill="#9B8A6A" dx={4} dy={0} sw={3.5}>
      <path d="M -12,-70 L 12,-74 M -12,-62 L 12,-66" stroke={deep("#9B8A6A")} strokeWidth={2} />
    </Shaded>
  </g>
);

const Flag: HeldArt = ({ t, theme }) => (
  <g>
    <Rod d="M 0,40 V -186" color={PAL.woodDark} w={6} />
    <Cloth
      x0={3}
      yTop={-180}
      yBot={-116}
      len={92}
      t={t}
      color={theme.accent}
      band={theme.accentAlt}
      amp={8}
      speed={3.2}
    />
    <Ink d={circ(0, -192, 7)} fill={PAL.gold} sw={3} />
  </g>
);

const Crown: HeldArt = ({ t }) => (
  <g>
    <g transform="translate(0 -12) scale(0.72)">
      <CrownShape />
    </g>
    <Twinkle x={-14} y={-46} size={7} t={t} />
  </g>
);

const Phone: HeldArt = ({ theme, frame, seed }) => {
  const on = (Math.floor(frame / 20) + seed) % 3;
  return (
    <g>
      <Shaded d={rr(-15, -66, 30, 60, 6)} fill="#2E3340" dx={4} dy={0} />
      <Clip d={rr(-11, -61, 22, 48, 3)}>
        <rect x={-11} y={-61} width={22} height={48} fill={PAL.screen} />
        <rect x={-11} y={-61} width={22} height={10} fill={theme.accent} />
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={-8}
            y={-46 + i * 9}
            width={i === on ? 16 : 11}
            height={5}
            rx={2}
            fill={i === on ? hi(theme.accent, 0.4) : hi(PAL.screen, 0.45)}
          />
        ))}
        <path d="M -11,-30 L 6,-61 L 11,-61 L -6,-13 L -11,-13 Z" fill="#FFFFFF" opacity={0.12} />
      </Clip>
      <rect x={-11} y={-61} width={22} height={48} rx={3} fill="none" stroke={INK} strokeWidth={2} />
    </g>
  );
};

const TestTube: HeldArt = ({ t, seed }) => {
  const d = "M -8,-84 L -8,-4 A 8,8 0 0 0 8,-4 L 8,-84 Z";
  const liquid = "#5CC86A";
  return (
    <g>
      <path d={d} fill={PAL.glass} opacity={0.75} />
      <Clip d={d}>
        <rect x={-9} y={-50} width={18} height={60} fill={liquid} />
        <rect x={2} y={-50} width={8} height={60} fill={shade(liquid)} />
        <ellipse cx={0} cy={-50} rx={8} ry={2.5} fill={hi(liquid, 0.35)} />
        {[0, 1].map((i) => {
          const age = (((t * 0.8 + i / 2 + seed * 0.1) % 1) + 1) % 1;
          return (
            <circle
              key={i}
              cx={Math.sin(age * 6 + i) * 3}
              cy={f(-4 - age * 44)}
              r={2.4}
              fill={hi(liquid, 0.6)}
            />
          );
        })}
      </Clip>
      <path d={d} fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <Ink d={rr(-10, -88, 20, 6, 3)} fill={PAL.glass} sw={2.5} />
      <Line d="M -3.5,-78 V -54" color="#FFFFFF" w={2.5} opacity={0.85} />
    </g>
  );
};

const Lightbulb: HeldArt = ({ t }) => (
  <g>
    <Glow cx={0} cy={-44} r={42} color="#FFE27A" strength={0.6} />
    <g transform="translate(0 4) scale(0.36)">
      <BulbShape lit={1} t={t} />
    </g>
  </g>
);

const Bread: HeldArt = () => {
  const crust = "#D39046";
  const d =
    "M -32,-28 C -32,-46 -15,-54 0,-54 C 15,-54 32,-46 32,-28 C 32,-14 17,-10 0,-10 C -17,-10 -32,-14 -32,-28 Z";
  return (
    <g>
      <Shaded d={d} fill={crust} dx={6} dy={5}>
        {[-12, 2, 16].map((x) => (
          <path
            key={x}
            d={`M ${x - 7},-34 Q ${x},-44 ${x + 7},-46`}
            fill="none"
            stroke={hi(crust, 0.55)}
            strokeWidth={4}
            strokeLinecap="round"
          />
        ))}
      </Shaded>
      <Gloss d="M -24,-36 Q -20,-46 -10,-48" color={hi(crust, 0.6)} w={3.5} opacity={1} />
    </g>
  );
};

export const HELD_ART: Record<HandheldProp, HeldArt> = withEverydayHeld({
  coin: Coin,
  "money-bag": MoneyBag,
  scroll: Scroll,
  book: Book,
  sword: Sword,
  shield: Shield,
  spear: Spear,
  torch: Torch,
  flag: Flag,
  crown: Crown,
  phone: Phone,
  "test-tube": TestTube,
  lightbulb: Lightbulb,
  bread: Bread,
});
