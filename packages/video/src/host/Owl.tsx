import React from "react";
import type { Theme } from "@strix/shared";
import { alpha, darken, mix } from "../lib/color";
import type { Rig } from "./rig";

/**
 * Strix's host: an original cartoon tawny owl, drawn in a 400×440 box with its feet at y = 410.
 * Everything it does comes from the rig plus a few live signals (time, voice level, blink), so the
 * drawing is a pure function of its props.
 */

export const OWL_BOX = { width: 400, height: 440, feetY: 410, centerX: 200 } as const;

const C = {
  plume: "#8B5A3C",
  plumeDark: "#6B4129",
  outline: "#3A2416",
  belly: "#EBD5B3",
  bellyMark: "#C8A27A",
  disc: "#E5C79D",
  discRim: "#B5865A",
  lid: "#C99E6E",
  iris: "#F6A821",
  irisRim: "#C27A0E",
  pupil: "#140C06",
  beak: "#F4B740",
  beakDark: "#9A6414",
  mouth: "#3B140A",
  brow: "#5A3520",
} as const;

export type OwlProps = {
  rig: Rig;
  theme: Theme;
  /** Seconds since the video start (drives breathing, sway, wing oscillation). */
  t: number;
  /** Narration level 0..1 at this frame (beak opening, head bob). */
  level: number;
  /** 0 = eyes open, 1 = closed (blink). */
  blink: number;
  /** Draw the left wing in front of the head (hand-to-chin). */
  leftWingFront?: boolean;
  /** Unique prefix for SVG ids. */
  id: string;
};

const WING_PATH =
  "M -10,-4 C 34,-2 56,52 46,104 C 40,128 28,140 16,148 C 8,128 -4,120 -14,106 C -27,72 -28,24 -10,-4 Z";

const Wing: React.FC<{ x: number; y: number; angle: number; mirror: boolean }> = ({
  x,
  y,
  angle,
  mirror,
}) => (
  <g transform={`translate(${x} ${y}) scale(${mirror ? -1 : 1} 1) rotate(${angle})`}>
    <path d={WING_PATH} fill={C.plumeDark} stroke={C.outline} strokeWidth={5} strokeLinejoin="round" />
    <path
      d="M 32,96 Q 27,116 19,132"
      fill="none"
      stroke={C.outline}
      strokeWidth={4}
      strokeLinecap="round"
      opacity={0.55}
    />
    <path
      d="M 17,92 Q 11,110 3,121"
      fill="none"
      stroke={C.outline}
      strokeWidth={4}
      strokeLinecap="round"
      opacity={0.55}
    />
    <path
      d="M 4,30 Q 14,40 26,38"
      fill="none"
      stroke={C.plume}
      strokeWidth={5}
      strokeLinecap="round"
      opacity={0.9}
    />
  </g>
);

const Eye: React.FC<{
  cx: number;
  cy: number;
  rig: Rig;
  blink: number;
  id: string;
  side: 1 | -1;
}> = ({ cx, cy, rig, blink, id, side }) => {
  const r = 46 * rig.eyeScale;
  const look = { x: rig.lookX * 12, y: rig.lookY * 11 };
  const pupilR = 21 * rig.pupilScale;
  const open = Math.max(0, Math.min(1, rig.upperLid * (1 - blink)));
  // Upper lid: a band from the top of the eye down to (1 - open) of its height, with a curved edge.
  const lidBottom = cy - r + 2 * r * (1 - open);
  const lowerTop = cy + r - 2 * r * Math.min(0.6, rig.lowerLid);
  const clip = `${id}-eye-${side}`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r + 4} fill={C.outline} />
      <g clipPath={`url(#${clip})`}>
        <circle cx={cx} cy={cy} r={r} fill={C.iris} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.irisRim} strokeWidth={7} />
        <circle cx={cx + look.x} cy={cy + look.y} r={pupilR} fill={C.pupil} />
        <circle cx={cx + look.x - 11} cy={cy + look.y - 12} r={8.5} fill="#FFFFFF" />
        <circle cx={cx + look.x + 10} cy={cy + look.y + 9} r={3.5} fill="#FFFFFF" opacity={0.85} />
        {/* Lower lid (smiling eyes): an ellipse rising from below leaves a ∩-shaped eye. */}
        {rig.lowerLid > 0.01 ? (
          <ellipse
            cx={cx}
            cy={lowerTop + r * 1.05}
            rx={r * 1.35}
            ry={r * 1.05}
            fill={C.lid}
            stroke={C.outline}
            strokeWidth={5}
          />
        ) : null}
        {open < 0.999 ? (
          <path
            d={`M ${cx - r - 6},${cy - r - 6} L ${cx + r + 6},${cy - r - 6} L ${cx + r + 6},${lidBottom} Q ${cx},${lidBottom + 10 * open} ${cx - r - 6},${lidBottom} Z`}
            fill={C.lid}
            stroke={C.outline}
            strokeWidth={5}
          />
        ) : null}
      </g>
    </g>
  );
};

export const Owl: React.FC<OwlProps> = ({ rig, theme, t, level, blink, leftWingFront = false, id }) => {
  const TAU = Math.PI * 2;
  const breathe = Math.sin((t / 3.2) * TAU);
  const osc = Math.sin(t * rig.waveHz * TAU);
  const bounce = -Math.abs(Math.sin(t * rig.waveHz * Math.PI)) * rig.bounce;
  const sway = Math.sin(t * 0.55 * TAU) * 1.6;
  const headTilt = rig.headTilt + sway + Math.sin(t * 2.3 * TAU) * level * 1.5;
  const headY = -level * 3;
  const beakOpen = Math.max(0, Math.min(1, level * 1.15 + rig.mouthBias));
  const wingR = rig.wingR + osc * rig.waveR;
  const wingL = rig.wingL + osc * rig.waveL;
  const tuft = -headTilt * 0.6 + Math.sin(t * 3.1 * TAU) * 4 * level + Math.sin(t * 0.9 * TAU) * 2;
  const brow = (x: number, side: 1 | -1, extra: number) => (
    <path
      d={side < 0 ? "M -38,8 Q 0,-14 36,4" : "M -36,4 Q 0,-14 38,8"}
      transform={`translate(${x} ${118 - rig.browRaise - extra}) rotate(${side * -rig.browTilt})`}
      fill="none"
      stroke={C.brow}
      strokeWidth={12}
      strokeLinecap="round"
    />
  );
  const accent = theme.accent;
  const leftWing = <Wing x={104} y={266} angle={wingL} mirror />;

  return (
    <g transform={`translate(0 ${bounce}) rotate(${rig.lean} 200 410)`}>
      {/* Body */}
      <g
        transform={`translate(200 410) scale(${1 - breathe * 0.006} ${1 + breathe * 0.012}) translate(-200 -410)`}
      >
        <ellipse cx={200} cy={302} rx={120} ry={110} fill={C.plume} stroke={C.outline} strokeWidth={6} />
        <ellipse cx={200} cy={322} rx={80} ry={80} fill={C.belly} />
        {[
          [174, 318],
          [226, 318],
          [200, 344],
          [164, 352],
          [236, 352],
          [200, 378],
        ].map(([x, y], i) => (
          <path
            key={i}
            d={`M ${x! - 9},${y! - 5} Q ${x},${y! + 4} ${x! + 9},${y! - 5}`}
            fill="none"
            stroke={C.bellyMark}
            strokeWidth={4}
            strokeLinecap="round"
          />
        ))}
        <Wing x={296} y={266} angle={wingR} mirror={false} />
        {leftWingFront ? null : leftWing}
      </g>

      {/* Head */}
      <g transform={`translate(0 ${headY}) rotate(${headTilt} 200 262)`}>
        <g transform={`rotate(${tuft} 200 66)`}>
          <path
            d="M 186,70 C 180,46 188,30 200,22 C 198,38 204,52 210,70 Z"
            fill={C.plume}
            stroke={C.outline}
            strokeWidth={5}
            strokeLinejoin="round"
          />
          <path
            d="M 204,70 C 208,52 220,42 234,40 C 224,52 222,62 222,74 Z"
            fill={C.plumeDark}
            stroke={C.outline}
            strokeWidth={5}
            strokeLinejoin="round"
          />
        </g>
        <ellipse cx={200} cy={176} rx={134} ry={116} fill={C.plume} stroke={C.outline} strokeWidth={6} />
        <path
          d="M 96,120 Q 120,84 168,80"
          fill="none"
          stroke={C.plumeDark}
          strokeWidth={6}
          strokeLinecap="round"
          opacity={0.6}
        />
        <path
          d="M 304,120 Q 280,84 232,80"
          fill="none"
          stroke={C.plumeDark}
          strokeWidth={6}
          strokeLinecap="round"
          opacity={0.6}
        />
        {/* Facial disc: two overlapping rings meeting in a V at the beak */}
        <circle cx={150} cy={182} r={66} fill={C.discRim} />
        <circle cx={250} cy={182} r={66} fill={C.discRim} />
        <circle cx={150} cy={182} r={60} fill={C.disc} />
        <circle cx={250} cy={182} r={60} fill={C.disc} />
        <Eye cx={150} cy={180} rig={rig} blink={blink} id={id} side={-1} />
        <Eye cx={250} cy={180} rig={rig} blink={blink} id={id} side={1} />
        {brow(150, -1, 0)}
        {brow(250, 1, rig.browAsym)}
        {/* Beak: the lower mandible drops with the voice, opening a dark mouth under the hooked upper beak */}
        <path
          d={`M 183,214 C 186,${232 + beakOpen * 34} 214,${232 + beakOpen * 34} 217,214 Z`}
          fill={C.mouth}
          stroke={C.beakDark}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d={`M 190,${226 + beakOpen * 17} Q 200,${238 + beakOpen * 21} 210,${226 + beakOpen * 17}`}
          fill="none"
          stroke="#C2453A"
          strokeWidth={5}
          strokeLinecap="round"
          opacity={beakOpen > 0.15 ? 0.9 : 0}
        />
        <path
          d={`M 188,${226 + beakOpen * 27} Q 200,${231 + beakOpen * 28} 212,${226 + beakOpen * 27} L 200,${240 + beakOpen * 29} Z`}
          fill={mix(C.beak, C.beakDark, 0.22)}
          stroke={C.beakDark}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d={`M 181,213 Q 200,202 219,213 Q 212,${226 - beakOpen * 2} 200,${244 - beakOpen * 6} Q 188,${226 - beakOpen * 2} 181,213 Z`}
          fill={C.beak}
          stroke={C.beakDark}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d="M 191,211 Q 199,207 207,210"
          fill="none"
          stroke="#FFE3A3"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.8}
        />
        {/* Bow tie in the theme accent */}
        <g transform="translate(200 282)">
          <path
            d="M 0,0 L -34,-16 Q -40,0 -34,16 Z"
            fill={accent}
            stroke={darken(accent, 0.45)}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <path
            d="M 0,0 L 34,-16 Q 40,0 34,16 Z"
            fill={accent}
            stroke={darken(accent, 0.45)}
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <rect
            x={-9}
            y={-10}
            width={18}
            height={20}
            rx={6}
            fill={mix(accent, "#ffffff", 0.15)}
            stroke={darken(accent, 0.45)}
            strokeWidth={4}
          />
          <path d="M -26,-6 L -14,-2" stroke={alpha("#ffffff", 0.35)} strokeWidth={3} strokeLinecap="round" />
        </g>
      </g>
      {leftWingFront ? (
        <g
          transform={`translate(200 410) scale(${1 - breathe * 0.006} ${1 + breathe * 0.012}) translate(-200 -410)`}
        >
          {leftWing}
        </g>
      ) : null}

      {/* Feet gripping the branch */}
      {[168, 232].map((x) => (
        <g key={x} transform={`translate(${x} 404)`}>
          {[-11, 0, 11].map((dx) => (
            <ellipse
              key={dx}
              cx={dx}
              cy={6}
              rx={6.5}
              ry={11}
              fill={C.beak}
              stroke={C.beakDark}
              strokeWidth={3}
            />
          ))}
        </g>
      ))}
    </g>
  );
};

/** The branch the owl perches on, spanning `width` around its feet (drawn in band pixels). */
export const Branch: React.FC<{ x: number; y: number; width: number; s: number; theme: Theme }> = ({
  x,
  y,
  width,
  s,
  theme,
}) => {
  const h = 22 * s;
  const leaf = mix("#5E9E45", theme.accentAlt, 0.12);
  const leafAt = (px: number, py: number, rot: number, size: number, key: string) => (
    <path
      key={key}
      d={`M 0,0 C ${size * 0.35},${-size * 0.42} ${size * 0.8},${-size * 0.38} ${size},0 C ${size * 0.8},${size * 0.38} ${size * 0.35},${size * 0.42} 0,0 Z`}
      transform={`translate(${px} ${py}) rotate(${rot})`}
      fill={leaf}
      stroke={darken(leaf, 0.5)}
      strokeWidth={3 * s}
    />
  );
  return (
    <g>
      <path
        d={`M ${x},${y + h * 0.35} C ${x + width * 0.3},${y - h * 0.45} ${x + width * 0.7},${y + h * 0.55} ${x + width},${y - h * 0.1}`}
        fill="none"
        stroke={C.outline}
        strokeWidth={h + 7 * s}
        strokeLinecap="round"
      />
      <path
        d={`M ${x},${y + h * 0.35} C ${x + width * 0.3},${y - h * 0.45} ${x + width * 0.7},${y + h * 0.55} ${x + width},${y - h * 0.1}`}
        fill="none"
        stroke="#5E3B22"
        strokeWidth={h}
        strokeLinecap="round"
      />
      <path
        d={`M ${x + width * 0.04},${y - h * 0.05} C ${x + width * 0.3},${y - h * 0.75} ${x + width * 0.7},${y + h * 0.2} ${x + width * 0.96},${y - h * 0.45}`}
        fill="none"
        stroke="#7A5032"
        strokeWidth={h * 0.28}
        strokeLinecap="round"
        opacity={0.8}
      />
      {leafAt(x + width * 0.12, y + h * 0.1, -150, 46 * s, "a")}
      {leafAt(x + width * 0.17, y, -200, 38 * s, "b")}
      {leafAt(x + width * 0.86, y - h * 0.1, -30, 46 * s, "c")}
      {leafAt(x + width * 0.9, y - h * 0.2, 20, 36 * s, "d")}
    </g>
  );
};
