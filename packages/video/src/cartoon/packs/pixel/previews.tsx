import React from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame, useVideoConfig } from "remotion";
import { getCartoonLayout } from "../../../layout";
import { PixelSetBackdrop } from "./backdrop";
import {
  CARTOON_ACTIONS,
  CARTOON_SETS,
  CastMemberSchema,
  HANDHELD_PROPS,
  SCENE_PROPS,
  THEMES,
  type TimeOfDay,
  type CartoonAction,
  type CastMember,
  type Expression,
  type HandheldProp,
} from "@strix/shared";
import { CHARACTER_HEIGHT, type Facing } from "../../types";
import { PixelCharacter, PX } from "./character";
import { ART_SIZE, PixelHeldProp, PixelPropArt } from "./props";

const THEME = THEMES[0]!;
const cm = (id: string, o: Partial<CastMember>): CastMember =>
  CastMemberSchema.parse({ id, name: id, kind: "person", ...o });

export const SAMPLE_CAST: CastMember[] = [
  cm("emp", {
    build: "broad",
    skin: "fair",
    hair: "short",
    hairColor: "gray",
    outfit: "toga",
    outfitColor: "purple",
    headwear: "laurel",
    accessory: "cape",
  }),
  cm("sol", {
    build: "average",
    skin: "tan",
    hair: "short",
    hairColor: "brown",
    outfit: "armor",
    outfitColor: "red",
    headwear: "helmet",
  }),
  cm("pea", {
    build: "slim",
    skin: "tan",
    hair: "curly",
    hairColor: "brown",
    outfit: "peasant",
    outfitColor: "brown",
    facialHair: "stubble",
  }),
  cm("sci", {
    build: "average",
    skin: "light",
    hair: "bun",
    hairColor: "red",
    outfit: "lab-coat",
    outfitColor: "teal",
    accessory: "glasses",
  }),
  cm("ast", {
    build: "average",
    skin: "brown",
    hair: "short",
    hairColor: "black",
    outfit: "spacesuit",
    outfitColor: "orange",
    headwear: "space-helmet",
  }),
  cm("kng", {
    build: "broad",
    skin: "light",
    hair: "short",
    hairColor: "brown",
    outfit: "royal",
    outfitColor: "red",
    headwear: "crown",
    facialHair: "beard",
  }),
  cm("biz", {
    build: "slim",
    skin: "dark",
    hair: "long",
    hairColor: "black",
    outfit: "suit",
    outfitColor: "blue",
  }),
  cm("kid", {
    build: "child",
    skin: "fair",
    hair: "ponytail",
    hairColor: "blonde",
    outfit: "casual",
    outfitColor: "pink",
    headwear: "cap",
  }),
  cm("eld", {
    build: "elder",
    skin: "brown",
    hair: "bald",
    hairColor: "white",
    outfit: "robe",
    outfitColor: "green",
    facialHair: "beard",
  }),
  cm("qun", {
    build: "slim",
    skin: "light",
    hair: "braids",
    hairColor: "red",
    outfit: "dress",
    outfitColor: "green",
    headwear: "crown",
    accessory: "necklace",
  }),
  cm("wrk", {
    build: "broad",
    skin: "dark",
    hair: "short",
    hairColor: "black",
    outfit: "uniform",
    outfitColor: "gray",
    headwear: "hard-hat",
    facialHair: "mustache",
  }),
  cm("mnk", {
    build: "average",
    skin: "tan",
    hair: "bald",
    hairColor: "brown",
    outfit: "robe",
    outfitColor: "brown",
    headwear: "hood",
  }),
  cm("mer", {
    build: "average",
    skin: "brown",
    hair: "short",
    hairColor: "black",
    outfit: "tunic",
    outfitColor: "teal",
    headwear: "turban",
    accessory: "sash",
    facialHair: "beard",
  }),
  cm("wmn", {
    build: "average",
    skin: "tan",
    hair: "long",
    hairColor: "brown",
    outfit: "dress",
    outfitColor: "orange",
    headwear: "headscarf",
    accessory: "scarf",
  }),
  cm("trv", {
    build: "average",
    skin: "fair",
    hair: "long",
    hairColor: "blonde",
    outfit: "casual",
    outfitColor: "green",
    headwear: "hat",
  }),
  cm("off", {
    build: "average",
    skin: "light",
    hair: "short",
    hairColor: "brown",
    outfit: "uniform",
    outfitColor: "blue",
    headwear: "cap",
    accessory: "sash",
  }),
];
export const SAMPLE_ANIMALS: CastMember[] = [
  cm("dog", { kind: "dog", hairColor: "brown", outfitColor: "red" }),
  cm("cat", { kind: "cat", hairColor: "gray", outfitColor: "teal" }),
  cm("brd", { kind: "bird", outfitColor: "blue" }),
  cm("owl", { kind: "owl", hairColor: "brown", outfitColor: "teal", accessory: "glasses" }),
];

type Actor = {
  member: CastMember;
  action?: CartoonAction;
  expression?: Expression;
  facing?: Facing;
  holding?: HandheldProp;
  mouth?: number;
  x: number;
  y: number;
  personPx: number;
  frame?: number;
  durationInFrames?: number;
};

export const Actors: React.FC<{ actors: Actor[]; frame: number; durationInFrames?: number }> = ({
  actors,
  frame,
  durationInFrames = 300,
}) => (
  <svg width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
    {actors.map((a, i) => (
      <g key={i} transform={`translate(${a.x} ${a.y}) scale(${a.personPx / CHARACTER_HEIGHT})`}>
        <PixelCharacter
          member={a.member}
          action={a.action ?? "idle"}
          expression={a.expression ?? "neutral"}
          facing={a.facing ?? "front"}
          holding={a.holding}
          mouth={a.mouth ?? 0}
          blink={0}
          frame={a.frame ?? frame}
          fps={30}
          durationInFrames={a.durationInFrames ?? durationInFrames}
          seed={i * 13}
          theme={THEME}
        />
      </g>
    ))}
  </svg>
);

const BG: React.CSSProperties = { background: "linear-gradient(#6E9AD0, #A8D0EC 70%, #7A9A5A 70%)" };

const CastSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const people = [...SAMPLE_CAST];
  const pp = 250;
  const actors: Actor[] = [];
  people.forEach((m, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    actors.push({ member: m, x: 90 + col * 230, y: 330 + row * 330, personPx: pp, facing: "front" });
    actors.push({ member: m, x: 170 + col * 230, y: 330 + row * 330, personPx: pp * 0.5, facing: "right" });
  });
  SAMPLE_ANIMALS.forEach((m, i) =>
    actors.push({ member: m, x: 300 + i * 420, y: 1020, personPx: pp, facing: i === 3 ? "front" : "right" }),
  );
  return (
    <AbsoluteFill style={BG}>
      <Actors actors={actors} frame={frame} />
    </AbsoluteFill>
  );
};

const LABEL: React.CSSProperties = {
  position: "absolute",
  color: "#fff",
  fontFamily: "Inter",
  fontSize: 22,
  fontWeight: 700,
  textShadow: "0 2px 0 #000",
};

const HOLD: Partial<Record<CartoonAction, HandheldProp>> = {
  fight: "sword",
  give: "scroll",
  "count-money": "money-bag",
  cheer: "flag",
  idle: "torch",
};

/** All 20 actions, looping: side view (right) and front view per cell. */
const ActionSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const cols = 5;
  const actors: Actor[] = [];
  const labels: React.ReactNode[] = [];
  CARTOON_ACTIONS.forEach((action, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 70 + col * 380;
    const y = 240 + row * 262;
    const m = SAMPLE_CAST[[1, 3, 0, 6, 2, 9, 4, 5, 8, 11, 12, 13, 7, 14, 10, 1, 1, 5, 3, 12][i] ?? 0]!;
    const travel = action === "walk-in" || action === "walk-out" || action === "run";
    // travel actions: loop the moving part of the gait
    const f = travel ? (action === "walk-out" ? 70 + (frame % 40) : frame % 20) : frame;
    actors.push({
      member: m,
      action,
      x: x + 60,
      y,
      personPx: 200,
      facing: "right",
      holding: HOLD[action],
      mouth: action === "talk" || action === "explain" ? (frame % 8 < 4 ? 0.8 : 0.1) : 0,
      frame: f,
      durationInFrames: 120,
    });
    actors.push({
      member: m,
      action,
      x: x + 230,
      y,
      personPx: 200,
      facing: "front",
      holding: HOLD[action],
      frame: f,
      durationInFrames: 120,
    });
    labels.push(
      <div key={action} style={{ ...LABEL, left: x, top: y + 4 }}>
        {action}
      </div>,
    );
  });
  return (
    <AbsoluteFill style={BG}>
      <Actors actors={actors} frame={frame} />
      {labels}
    </AbsoluteFill>
  );
};

/** Walk and run cycles frame by frame (one sprite per animation frame). */
const GaitSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const actors: Actor[] = [];
  const rows: [CastMember, CartoonAction, number][] = [
    [SAMPLE_CAST[1]!, "walk-in", 4],
    [SAMPLE_CAST[9]!, "walk-in", 4],
    [SAMPLE_CAST[14]!, "run", 2.5],
    [SAMPLE_ANIMALS[0]!, "walk-in", 4],
  ];
  rows.forEach(([m, action, step], r) => {
    for (let i = 0; i < 8; i++)
      actors.push({
        member: m,
        action,
        x: 110 + i * 230,
        y: 250 + r * 250,
        personPx: 210,
        facing: "right",
        frame: Math.round(i * step),
        durationInFrames: 120,
        holding: r === 0 ? "spear" : undefined,
      });
  });
  return (
    <AbsoluteFill style={BG}>
      <Actors actors={actors} frame={frame} />
    </AbsoluteFill>
  );
};

const EXPRESSIONS: Expression[] = ["neutral", "happy", "sad", "angry", "surprised", "worried", "smug"];

/** 7 expressions × front/side, mouth closed and talking, plus a blink row. */
const ExpressionSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const actors: Actor[] = [];
  const labels: React.ReactNode[] = [];
  const people = [SAMPLE_CAST[6]!, SAMPLE_CAST[0]!, SAMPLE_CAST[4]!];
  EXPRESSIONS.forEach((e, i) => {
    const x = 90 + i * 262;
    people.forEach((m, r) => {
      const y = 330 + r * 330;
      actors.push({
        member: m,
        action: "idle",
        expression: e,
        x,
        y,
        personPx: 300,
        facing: "front",
        mouth: r === 1 ? 0.8 : 0,
      });
      actors.push({
        member: m,
        action: "idle",
        expression: e,
        x: x + 120,
        y,
        personPx: 300,
        facing: "right",
        mouth: r === 1 ? 0.5 : 0,
      });
    });
    labels.push(
      <div key={e} style={{ ...LABEL, left: x - 40, top: 20 }}>
        {e}
      </div>,
    );
  });
  return (
    <AbsoluteFill style={BG}>
      <Actors actors={actors} frame={frame} />
      {labels}
    </AbsoluteFill>
  );
};

/** All 36 scene props (sorted by height) and the 14 held props, at one art pixel = `ap` screen px. */
const PropSheet: React.FC<{ time: TimeOfDay }> = ({ time }) => {
  const frame = useCurrentFrame();
  const ap = 3.6;
  const k = ap / PX;
  const items = [...SCENE_PROPS].sort((a, b) => ART_SIZE[a][1] - ART_SIZE[b][1]);
  const placed: { kind: (typeof SCENE_PROPS)[number]; x: number; y: number }[] = [];
  let x = 30;
  let rowTop = 40;
  let rowH = 0;
  for (const kind of items) {
    const [w, h] = ART_SIZE[kind];
    if (x + w * ap > 1890) {
      rowTop += rowH * ap + 40;
      x = 30;
      rowH = 0;
    }
    rowH = Math.max(rowH, h);
    placed.push({ kind, x: x + (w * ap) / 2, y: rowTop });
    x += w * ap + 26;
  }
  const bg = time === "night" ? "#16203E" : time === "sunset" ? "#C8786A" : "#8EC0E6";
  return (
    <AbsoluteFill style={{ background: bg }}>
      <svg width={1920} height={1080}>
        {(() => {
          // base line per row = the tallest prop in the row
          const rows = new Map<number, number>();
          for (const p of placed) rows.set(p.y, Math.max(rows.get(p.y) ?? 0, ART_SIZE[p.kind][1]));
          return placed.map((p) => (
            <g key={p.kind} transform={`translate(${p.x} ${p.y + (rows.get(p.y) ?? 0) * ap}) scale(${k})`}>
              <PixelPropArt kind={p.kind} frame={frame} fps={30} seed={3} theme={THEME} time={time} />
            </g>
          ));
        })()}
        {HANDHELD_PROPS.map((kind, i) => (
          <g
            key={kind}
            transform={`translate(${1100 + (i % 7) * 115} ${880 + Math.floor(i / 7) * 120}) scale(${k * 1.4})`}
          >
            <PixelHeldProp kind={kind} frame={frame} fps={30} seed={1} theme={THEME} />
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};
const PropsDay: React.FC = () => <PropSheet time="day" />;
const PropsNight: React.FC = () => <PropSheet time="night" />;

const TIMES: TimeOfDay[] = ["day", "sunset", "night"];
export const SET_SEGMENT = 30;

/** Every set in every time of day, SET_SEGMENT frames each (set-major), with two actors for scale. */
const SetsTour: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const idx = Math.floor(frame / SET_SEGMENT);
  const set = CARTOON_SETS[Math.floor(idx / 3) % CARTOON_SETS.length]!;
  const time = TIMES[idx % 3]!;
  const local = frame % SET_SEGMENT;
  const sf = getCartoonLayout(width, height).plain;
  const bw = sf.band.x1 - sf.band.x0;
  return (
    <AbsoluteFill>
      <PixelSetBackdrop
        set={set}
        time={time}
        width={width}
        height={height}
        groundY={sf.groundY}
        personPx={sf.personPx}
        camera={{ x: 0, y: 0, zoom: 1 }}
        frame={local}
        fps={fps}
        absFrame={frame}
        seed={7}
        theme={THEME}
      />
      <Actors
        frame={local}
        actors={[
          {
            member: SAMPLE_CAST[0]!,
            x: sf.band.x0 + bw * 0.32,
            y: sf.groundY,
            personPx: sf.personPx,
            facing: "right",
            action: "talk",
          },
          {
            member: SAMPLE_CAST[3]!,
            x: sf.band.x0 + bw * 0.68,
            y: sf.groundY,
            personPx: sf.personPx,
            facing: "left",
            action: "idle",
          },
        ]}
      />
      <div style={{ ...LABEL, left: 20, top: 20, fontSize: 34 }}>
        {set} · {time}
      </div>
    </AbsoluteFill>
  );
};

export const PixelPreviews: React.FC = () => (
  <>
    <Still id="Cartoon-Pixel-Cast" component={CastSheet} width={1920} height={1080} />
    <Composition
      id="Cartoon-Pixel-Actions"
      component={ActionSheet}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={120}
    />
    <Still id="Cartoon-Pixel-Expressions" component={ExpressionSheet} width={1920} height={1080} />
    <Still id="Cartoon-Pixel-Gaits" component={GaitSheet} width={1920} height={1080} />
    <Composition
      id="Cartoon-Pixel-Props-Day"
      component={PropsDay}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={60}
    />
    <Composition
      id="Cartoon-Pixel-Props-Night"
      component={PropsNight}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={60}
    />
    <Composition
      id="Cartoon-Pixel-Sets-9x16"
      component={SetsTour}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={SET_SEGMENT * 54}
    />
    <Composition
      id="Cartoon-Pixel-Sets-16x9"
      component={SetsTour}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={SET_SEGMENT * 54}
    />
  </>
);
