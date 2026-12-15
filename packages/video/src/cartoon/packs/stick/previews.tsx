import React from "react";
import { AbsoluteFill, Composition, useCurrentFrame, useVideoConfig } from "remotion";
import {
  CARTOON_ACTIONS,
  CARTOON_SETS,
  type CartoonAction,
  type CastMember,
  CastMemberSchema,
  type Expression,
  ExpressionSchema,
  HANDHELD_PROPS,
  type HandheldProp,
  SCENE_PROPS,
  THEMES,
  type TimeOfDay,
} from "@strix/shared";
import { getCartoonLayout } from "../../../layout";
import { StickCharacter } from "./character";
import { PROP_SIZE, StickPropArt } from "./props";
import { StickSetBackdrop, StickSetForeground } from "./sets";

/** Preview backdrop: a dusk gradient like the default mood of the sets. */
const PAPER = "linear-gradient(180deg, #3B2E6E 0%, #C6587A 55%, #FF9A4A 100%)";

const theme = THEMES[0]!;
const cm = (o: Partial<CastMember> & { id: string }): CastMember =>
  CastMemberSchema.parse({ name: o.id, kind: "person", ...o });

export const LINEUP: CastMember[] = [
  cm({
    id: "emperor",
    build: "broad",
    skin: "light",
    hair: "short",
    hairColor: "gray",
    outfit: "royal",
    outfitColor: "purple",
    headwear: "laurel",
    facialHair: "beard",
    accessory: "cape",
  }),
  cm({
    id: "soldier",
    skin: "tan",
    hair: "short",
    hairColor: "black",
    outfit: "armor",
    outfitColor: "red",
    headwear: "helmet",
  }),
  cm({
    id: "trader",
    build: "slim",
    skin: "brown",
    hair: "curly",
    hairColor: "black",
    outfit: "tunic",
    outfitColor: "green",
    accessory: "scarf",
  }),
  cm({
    id: "chief",
    build: "broad",
    skin: "fair",
    hair: "long",
    hairColor: "red",
    outfit: "peasant",
    outfitColor: "brown",
    facialHair: "beard",
  }),
  cm({
    id: "sci",
    skin: "fair",
    hair: "bun",
    hairColor: "brown",
    outfit: "lab-coat",
    outfitColor: "teal",
    accessory: "glasses",
  }),
  cm({
    id: "kid",
    build: "child",
    skin: "dark",
    hair: "braids",
    hairColor: "black",
    outfit: "casual",
    outfitColor: "orange",
  }),
  cm({
    id: "elder",
    build: "elder",
    skin: "tan",
    hair: "bald",
    hairColor: "white",
    outfit: "robe",
    outfitColor: "blue",
    facialHair: "mustache",
  }),
  cm({
    id: "astro",
    skin: "light",
    hair: "short",
    hairColor: "blonde",
    outfit: "spacesuit",
    outfitColor: "blue",
    headwear: "space-helmet",
  }),
  cm({
    id: "queen",
    build: "slim",
    skin: "light",
    hair: "ponytail",
    hairColor: "blonde",
    outfit: "dress",
    outfitColor: "pink",
    headwear: "crown",
    accessory: "necklace",
  }),
  cm({
    id: "boss",
    skin: "brown",
    hair: "short",
    hairColor: "black",
    outfit: "suit",
    outfitColor: "gray",
    facialHair: "stubble",
  }),
  cm({
    id: "worker",
    skin: "tan",
    hair: "short",
    hairColor: "brown",
    outfit: "uniform",
    outfitColor: "orange",
    headwear: "hard-hat",
  }),
  cm({ id: "owl", kind: "owl", outfitColor: "teal" }),
  cm({ id: "dog", kind: "dog", outfitColor: "red" }),
  cm({ id: "cat", kind: "cat", outfitColor: "blue" }),
  cm({ id: "bird", kind: "bird", outfitColor: "gold" }),
  cm({
    id: "senat",
    build: "elder",
    skin: "light",
    hair: "short",
    hairColor: "white",
    outfit: "toga",
    outfitColor: "red",
    accessory: "sash",
  }),
];

const Cell: React.FC<{
  m: CastMember;
  x: number;
  y: number;
  scale: number;
  action: CartoonAction;
  expression?: Expression;
  facing?: "left" | "right" | "front";
  holding?: HandheldProp;
  seed: number;
  mouth?: number;
  frame: number;
}> = ({
  m,
  x,
  y,
  scale,
  action,
  expression = "neutral",
  facing = "right",
  holding,
  seed,
  mouth = 0,
  frame,
}) => {
  const { fps } = useVideoConfig();
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <StickCharacter
        member={m}
        action={action}
        expression={expression}
        facing={facing}
        holding={holding}
        mouth={mouth}
        blink={0}
        frame={frame}
        fps={fps}
        durationInFrames={150}
        seed={seed}
        theme={theme}
      />
    </g>
  );
};

const Lineup: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const n = LINEUP.length;
  const per = Math.ceil(n / 2);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <svg width={width} height={height}>
        {LINEUP.map((m, i) => {
          const row = Math.floor(i / per);
          const col = i % per;
          const facing = col % 3 === 0 ? "front" : col % 3 === 1 ? "right" : "left";
          return (
            <Cell
              key={m.id}
              m={m}
              x={(col + 0.5) * (width / per)}
              y={height * (row ? 0.93 : 0.45)}
              scale={0.95}
              action={i % 2 ? "talk" : "idle"}
              facing={facing}
              seed={i * 13}
              frame={frame}
              mouth={i % 2 ? 0.5 + 0.5 * Math.sin(frame * 0.7) : 0}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

const ActionSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cols = 5;
  const m = LINEUP[1]!;
  const hold: Partial<Record<CartoonAction, HandheldProp>> = {
    fight: "sword",
    "count-money": "coin",
    give: "scroll",
  };
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <svg width={width} height={height}>
        {CARTOON_ACTIONS.map((a, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const travel = a === "walk-in" || a === "walk-out" || a === "run";
          const f = travel ? (a === "walk-out" ? 20 + (frame % 40) : frame % 20) : frame;
          return (
            <g key={a}>
              <Cell
                m={i % 3 === 0 ? LINEUP[2]! : i % 3 === 1 ? m : LINEUP[4]!}
                x={(col + 0.5) * (width / cols)}
                y={(row + 0.92) * (height / 4)}
                scale={0.56}
                action={a}
                facing={i % 4 === 3 ? "front" : "right"}
                holding={hold[a]}
                seed={i * 7}
                frame={a === "walk-out" ? 60 + (frame % 40) : f}
              />
              <text
                x={(col + 0.5) * (width / cols)}
                y={(row + 0.98) * (height / 4)}
                textAnchor="middle"
                fontSize={22}
                fontFamily="Inter"
                fill="#555"
              >
                {a}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

const PropSheet: React.FC<{ time: TimeOfDay }> = ({ time }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const cols = 9;
  const cw = width / cols;
  const ch = height / 4;
  return (
    <AbsoluteFill
      style={{ background: time === "night" ? "linear-gradient(180deg, #0A1030 0%, #2E3F78 100%)" : PAPER }}
    >
      <svg width={width} height={height}>
        {SCENE_PROPS.map((k, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const sz = PROP_SIZE[k];
          const sc = Math.min((cw * 0.86) / sz.width, (ch * 0.76) / sz.height);
          return (
            <g key={k}>
              <g transform={`translate(${(col + 0.5) * cw} ${(row + 0.86) * ch}) scale(${sc})`}>
                <StickPropArt kind={k} frame={frame} fps={fps} seed={i * 11} theme={theme} time={time} />
              </g>
              <text
                x={(col + 0.5) * cw}
                y={(row + 0.97) * ch}
                textAnchor="middle"
                fontSize={20}
                fontFamily="Inter"
                fill="#555"
              >
                {k}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

const HeldSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const cols = 7;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <svg width={width} height={height}>
        {HANDHELD_PROPS.map((h, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const actions: CartoonAction[] = ["idle", "talk", "give", "fight", "point", "cheer", "explain"];
          return (
            <g key={h}>
              <Cell
                m={LINEUP[(i * 5) % 12]!}
                x={(col + 0.5) * (width / cols)}
                y={(row + 0.9) * (height / 2)}
                scale={0.95}
                action={actions[i % 7]!}
                holding={h}
                seed={i * 3}
                frame={frame}
              />
              <text
                x={(col + 0.5) * (width / cols)}
                y={(row + 0.97) * (height / 2)}
                textAnchor="middle"
                fontSize={22}
                fontFamily="Inter"
                fill="#555"
              >
                {h}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Held props in hand-to-face gestures: rows think / talk / explain / count-money, one column per prop. */
const GripSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const rows: CartoonAction[] = ["think", "talk", "explain", "count-money"];
  const cw = width / HANDHELD_PROPS.length;
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <svg width={width} height={height}>
        {rows.map((a, r) =>
          HANDHELD_PROPS.map((h, i) => (
            <Cell
              key={`${a}-${h}`}
              m={LINEUP[(i * 5 + r) % 11]!}
              x={(i + 0.5) * cw}
              y={(r + 0.96) * (height / rows.length)}
              scale={0.58}
              action={a}
              facing={(i + r) % 2 ? "right" : "front"}
              holding={h}
              seed={i * 7 + r}
              frame={frame}
            />
          )),
        )}
      </svg>
    </AbsoluteFill>
  );
};

/** Big face close-ups: every expression (and a talking mouth) for three heads, front and 3/4. */
const ExpressionSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const exprs: (Expression | "talk")[] = [...ExpressionSchema.options, "talk"];
  const rows = [LINEUP[2]!, LINEUP[8]!, LINEUP[5]!];
  const cw = width / exprs.length;
  const ch = height / rows.length;
  return (
    <AbsoluteFill
      style={{ background: "linear-gradient(180deg, #2B2A66 0%, #6A3F8C 40%, #D2607A 75%, #FF9A4E 100%)" }}
    >
      <svg width={width} height={height}>
        <defs>
          {rows.map((_, r) =>
            exprs.map((_e, i) => (
              <clipPath key={`${r}-${i}`} id={`skx${r}-${i}`}>
                <rect x={i * cw + 3} y={r * ch + 3} width={cw - 6} height={ch - 6} rx={14} />
              </clipPath>
            )),
          )}
        </defs>
        {rows.map((m, r) =>
          exprs.map((e, i) => {
            const sc = m.build === "child" ? 2.3 : 1.75;
            const headY = m.build === "child" ? 230 : 350;
            const talk = e === "talk";
            return (
              <g key={`${r}-${i}`} clipPath={`url(#skx${r}-${i})`}>
                <rect x={i * cw} y={r * ch} width={cw} height={ch} fill="#000" opacity={0.12} />
                <Cell
                  m={m}
                  x={(i + 0.5) * cw}
                  y={r * ch + ch * 0.5 + headY * sc}
                  scale={sc}
                  action="idle"
                  expression={talk ? "neutral" : e}
                  facing={r === 1 ? "right" : "front"}
                  seed={r * 5 + i}
                  frame={frame}
                  mouth={talk ? 0.5 + 0.5 * Math.sin(frame * 0.9) : 0}
                />
                <text
                  x={(i + 0.5) * cw}
                  y={(r + 1) * ch - 14}
                  textAnchor="middle"
                  fontSize={20}
                  fontFamily="Inter"
                  fontWeight={700}
                  fill="#FFFFFF"
                  opacity={0.8}
                >
                  {e}
                </text>
              </g>
            );
          }),
        )}
      </svg>
    </AbsoluteFill>
  );
};

const TIMES: TimeOfDay[] = ["sunset", "night", "day"];

/** One set per frame (frame = set index × 3 + time), with three actors on the ground line for scale. */
const SetSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const i = frame % (CARTOON_SETS.length * 3);
  const set = CARTOON_SETS[Math.floor(i / 3)]!;
  const time = TIMES[i % 3]!;
  const { plain } = getCartoonLayout(width, height);
  const { groundY, personPx } = plain;
  const props = {
    set,
    time,
    width,
    height,
    groundY,
    personPx,
    camera: { x: 0, y: 0, zoom: 1 },
    frame: 0,
    fps,
    absFrame: 45,
    seed: 7,
    theme,
  };
  const k = personPx / 400;
  const cast = [LINEUP[2]!, LINEUP[4]!, LINEUP[12]!];
  return (
    <AbsoluteFill>
      <StickSetBackdrop {...props} />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        {cast.map((m, j) => {
          const x = width * (0.3 + j * 0.2);
          return (
            <g key={m.id}>
              <ellipse cx={x} cy={groundY} rx={75 * k} ry={15 * k} fill="#000" opacity={0.3} />
              <Cell
                m={m}
                x={x}
                y={groundY}
                scale={k}
                action={j === 1 ? "talk" : "idle"}
                facing={j === 0 ? "right" : j === 1 ? "front" : "left"}
                seed={j * 9}
                frame={30}
                mouth={j === 1 ? 0.4 : 0}
              />
            </g>
          );
        })}
      </svg>
      <StickSetForeground {...props} />
      <div
        style={{
          position: "absolute",
          left: 16,
          top: 12,
          color: "#fff",
          fontFamily: "Inter",
          fontWeight: 800,
          fontSize: 28,
          textShadow: "0 2px 6px rgba(0,0,0,0.6)",
        }}
      >
        {set} · {time}
      </div>
    </AbsoluteFill>
  );
};

/** Gait strips: six frames of the run and of the walk (side view), to check the cycles. */
const GaitSheet: React.FC = () => {
  const { width, height } = useVideoConfig();
  const frames = [0, 2, 5, 7, 10, 12];
  const walkFrames = [0, 4, 9, 13, 18, 22];
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <svg width={width} height={height}>
        <path
          d={`M0,${height * 0.45}H${width}M0,${height * 0.92}H${width}`}
          stroke="#000"
          strokeOpacity={0.25}
          strokeWidth={3}
        />
        {frames.map((f, i) => (
          <Cell
            key={`r${i}`}
            m={LINEUP[2]!}
            x={(i + 0.5) * (width / 6)}
            y={height * 0.45}
            scale={1}
            action="run"
            seed={3}
            frame={f}
          />
        ))}
        {walkFrames.map((f, i) => (
          <Cell
            key={`w${i}`}
            m={LINEUP[9]!}
            x={(i + 0.5) * (width / 6)}
            y={height * 0.92}
            scale={1}
            action="walk-in"
            seed={3}
            frame={f}
          />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

export const StickPreviews: React.FC = () => (
  <>
    <Composition
      id="Cartoon-Stick-Cast"
      component={Lineup}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Stick-Actions"
      component={ActionSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Stick-Props"
      component={PropSheet}
      defaultProps={{ time: "day" as TimeOfDay }}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Stick-Props-Night"
      component={PropSheet}
      defaultProps={{ time: "night" as TimeOfDay }}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Stick-Held"
      component={HeldSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Stick-Grips"
      component={GripSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={180}
    />
    <Composition
      id="Cartoon-Stick-Gaits"
      component={GaitSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={1}
    />
    <Composition
      id="Cartoon-Stick-Expressions"
      component={ExpressionSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={60}
    />
    <Composition
      id="Cartoon-Stick-Sets-16x9"
      component={SetSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={CARTOON_SETS.length * 3}
    />
    <Composition
      id="Cartoon-Stick-Sets-9x16"
      component={SetSheet}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={CARTOON_SETS.length * 3}
    />
  </>
);
