import React from "react";
import { AbsoluteFill, Composition, useCurrentFrame, useVideoConfig } from "remotion";
import {
  CARTOON_ACTIONS,
  THEMES,
  type CartoonAction,
  type CastMember,
  type Expression,
  type HandheldProp,
} from "@strix/shared";
import { blinkAt } from "../../host/HostLayer";
import { CHARACTER_HEIGHT, type Facing } from "../types";
import { Character } from "./index";

/**
 * Studio previews for cartoon/characters: the cast lineup, an action sheet per kind, the expression
 * sheet and facings. Plain gradient + ground line (no dependency on sets/).
 */

const THEME = THEMES[0]!;
const W = 1920;
const H = 1080;

const cast = (c: Partial<CastMember> & { id: string }): CastMember => ({
  name: c.id,
  kind: "person",
  build: "average",
  skin: "tan",
  hair: "short",
  hairColor: "brown",
  outfit: "casual",
  outfitColor: "blue",
  headwear: "none",
  facialHair: "none",
  accessory: "none",
  ...c,
});

export const SAMPLE_CAST: CastMember[] = [
  cast({
    id: "emp",
    name: "emperor",
    build: "elder",
    skin: "fair",
    hair: "bald",
    hairColor: "gray",
    outfit: "toga",
    outfitColor: "purple",
    headwear: "laurel",
    facialHair: "beard",
  }),
  cast({
    id: "soldier",
    name: "soldier",
    build: "broad",
    skin: "tan",
    hair: "short",
    hairColor: "black",
    outfit: "armor",
    outfitColor: "red",
    headwear: "helmet",
    facialHair: "stubble",
    accessory: "cape",
  }),
  cast({
    id: "peasant",
    name: "peasant",
    build: "average",
    skin: "light",
    hair: "braids",
    hairColor: "blonde",
    outfit: "peasant",
    outfitColor: "brown",
    headwear: "headscarf",
  }),
  cast({
    id: "sci",
    name: "scientist",
    build: "slim",
    skin: "brown",
    hair: "curly",
    hairColor: "black",
    outfit: "lab-coat",
    outfitColor: "teal",
    accessory: "glasses",
  }),
  cast({
    id: "astro",
    name: "astronaut",
    build: "average",
    skin: "fair",
    hair: "short",
    hairColor: "brown",
    outfit: "spacesuit",
    outfitColor: "orange",
    headwear: "space-helmet",
  }),
  cast({
    id: "king",
    build: "broad",
    skin: "light",
    hair: "short",
    hairColor: "red",
    outfit: "royal",
    outfitColor: "red",
    headwear: "crown",
    facialHair: "beard",
    accessory: "cape",
  }),
  cast({
    id: "ceo",
    build: "slim",
    skin: "light",
    hair: "bun",
    hairColor: "brown",
    outfit: "suit",
    outfitColor: "black",
    accessory: "necklace",
  }),
  cast({
    id: "kid",
    build: "child",
    skin: "tan",
    hair: "ponytail",
    hairColor: "red",
    outfit: "casual",
    outfitColor: "green",
  }),
  cast({
    id: "monk",
    build: "average",
    skin: "tan",
    hair: "bald",
    hairColor: "black",
    outfit: "robe",
    outfitColor: "orange",
    accessory: "necklace",
  }),
  cast({
    id: "worker",
    build: "broad",
    skin: "dark",
    hair: "short",
    hairColor: "black",
    outfit: "uniform",
    outfitColor: "blue",
    headwear: "hard-hat",
    facialHair: "mustache",
  }),
  cast({
    id: "lady",
    build: "average",
    skin: "dark",
    hair: "long",
    hairColor: "black",
    outfit: "dress",
    outfitColor: "pink",
    accessory: "scarf",
  }),
  cast({
    id: "merch",
    name: "merchant",
    build: "elder",
    skin: "tan",
    hair: "short",
    hairColor: "white",
    outfit: "tunic",
    outfitColor: "green",
    headwear: "turban",
    facialHair: "beard",
    accessory: "sash",
  }),
  cast({ id: "dog", kind: "dog", hairColor: "brown" }),
  cast({ id: "cat", kind: "cat", hairColor: "red" }),
  cast({ id: "bird", kind: "bird", outfitColor: "blue" }),
  cast({ id: "owl", kind: "owl" }),
];

const byId = (id: string): CastMember => SAMPLE_CAST.find((c) => c.id === id) ?? SAMPLE_CAST[0]!;

const Backdrop: React.FC<{ groundY: number }> = ({ groundY }) => (
  <svg width={W} height={H} style={{ position: "absolute" }}>
    <defs>
      <linearGradient id="chars-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#CFE7F2" />
        <stop offset="100%" stopColor="#F6EEDC" />
      </linearGradient>
    </defs>
    <rect width={W} height={H} fill="url(#chars-bg)" />
    <rect y={groundY} width={W} height={H - groundY} fill="#D9C9A6" />
    <rect y={groundY - 2} width={W} height={4} fill="#2B2233" opacity={0.6} />
  </svg>
);

/** Ground contact shadow, as the stage would draw it. */
const Contact: React.FC<{ w: number }> = ({ w }) => (
  <ellipse cx={0} cy={2} rx={w} ry={w * 0.16} fill="#2B2233" opacity={0.18} />
);

type ActorProps = {
  member: CastMember;
  action: CartoonAction;
  expression?: Expression;
  facing: Facing;
  holding?: HandheldProp;
  x: number;
  y: number;
  scale: number;
  seed: number;
  talking?: boolean;
  label?: string;
  travel?: number;
};

const Actor: React.FC<ActorProps> = ({
  member,
  action,
  expression = "neutral",
  facing,
  holding,
  x,
  y,
  scale,
  seed,
  talking = false,
  label,
  travel = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const mouth = talking
    ? Math.max(0, 0.15 + 0.45 * Math.sin(frame * 0.9 + seed) + 0.35 * Math.sin(frame * 0.37 + seed * 2))
    : 0;
  return (
    <g transform={`translate(${x + travel} ${y})`}>
      <g transform={`scale(${scale})`}>
        <Contact w={member.kind === "person" ? 70 : member.kind === "bird" ? 30 : 60} />
        <Character
          member={member}
          action={action}
          expression={expression}
          facing={facing}
          holding={holding}
          mouth={Math.min(1, mouth)}
          blink={blinkAt(frame, fps, seed)}
          frame={frame}
          fps={fps}
          durationInFrames={durationInFrames}
          seed={seed}
          theme={THEME}
        />
      </g>
      {label ? (
        <text
          x={0}
          y={34}
          textAnchor="middle"
          fontFamily={THEME.fontBody}
          fontSize={22}
          fontWeight={600}
          fill="#2B2233"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
};

/* ---------- Cast lineup ---------- */

const CastLineup: React.FC = () => {
  const people = SAMPLE_CAST.filter((c) => c.kind === "person");
  const animals = SAMPLE_CAST.filter((c) => c.kind !== "person");
  const row1 = people.slice(0, 7);
  const row2 = [...people.slice(7), ...animals];
  const s = 0.95;
  return (
    <AbsoluteFill>
      <Backdrop groundY={1040} />
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <rect y={492} width={W} height={4} fill="#2B2233" opacity={0.35} />
        {row1.map((m, i) => (
          <Actor
            key={m.id}
            member={m}
            action="idle"
            facing={i % 3 === 0 ? "front" : i % 2 ? "right" : "left"}
            x={150 + i * 270}
            y={480}
            scale={s}
            seed={i + 1}
            label={m.name}
          />
        ))}
        {row2.map((m, i) => (
          <Actor
            key={m.id}
            member={m}
            action="idle"
            facing={i % 2 ? "left" : "right"}
            x={110 + i * 211}
            y={1010}
            scale={s}
            seed={i + 11}
            label={m.name}
          />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- Action sheet ---------- */

const ACTION_ACTOR: Partial<
  Record<CartoonAction, { id: string; holding?: HandheldProp; expression?: Expression; talking?: boolean }>
> = {
  talk: { id: "ceo", talking: true },
  explain: { id: "sci", talking: true },
  fight: { id: "soldier", holding: "sword" },
  give: { id: "peasant", holding: "bread" },
  "count-money": { id: "merch" },
  bow: { id: "kid" },
  sit: { id: "emp" },
  think: { id: "sci" },
  wave: { id: "kid" },
  cheer: { id: "worker" },
  angry: { id: "king" },
  run: { id: "astro" },
};

export const ActionSheet: React.FC<{ kind: CastMember["kind"] }> = ({ kind }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const cols = 5;
  const cw = W / cols;
  const ch = H / 4;
  const scale = kind === "person" ? 0.56 : kind === "bird" ? 1.1 : kind === "cat" ? 0.95 : 0.8;
  return (
    <AbsoluteFill style={{ backgroundColor: "#F6EEDC" }}>
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="cell-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D7ECF5" />
            <stop offset="100%" stopColor="#F6EEDC" />
          </linearGradient>
        </defs>
        {CARTOON_ACTIONS.map((a, i) => {
          const cx = (i % cols) * cw;
          const cy = Math.floor(i / cols) * ch;
          const spec = ACTION_ACTOR[a];
          const member =
            kind === "person" ? byId(spec?.id ?? "lady") : SAMPLE_CAST.find((c) => c.kind === kind)!;
          // Show walking actors crossing their cell the way the stage moves them.
          let travel = 0;
          if (a === "walk-in" || a === "run" || a === "walk-out") {
            const len = Math.round((a === "run" ? 0.8 : 1.4) * fps);
            if (a === "walk-out") {
              const start = Math.max(Math.round(0.4 * fps), durationInFrames - len - Math.round(0.1 * fps));
              const t = Math.max(0, Math.min(1, (frame - start) / len));
              travel = t * t * cw * 0.55;
            } else {
              const t = Math.min(1, frame / len);
              travel = -(1 - (1 - (1 - t) * (1 - t))) * cw * 0.55;
            }
          }
          return (
            <g key={a}>
              <clipPath id={`cell-${i}`}>
                <rect x={cx + 4} y={cy + 4} width={cw - 8} height={ch - 8} rx={14} />
              </clipPath>
              <rect
                x={cx + 4}
                y={cy + 4}
                width={cw - 8}
                height={ch - 8}
                rx={14}
                fill="url(#cell-bg)"
                stroke="#2B2233"
                strokeOpacity={0.2}
                strokeWidth={2}
              />
              <rect
                x={cx + 4}
                y={cy + ch - 46}
                width={cw - 8}
                height={42}
                fill="#D9C9A6"
                clipPath={`url(#cell-${i})`}
              />
              <g clipPath={`url(#cell-${i})`}>
                <Actor
                  member={member}
                  action={a}
                  expression={spec?.expression}
                  facing="right"
                  holding={kind === "person" ? spec?.holding : a === "give" ? "bread" : undefined}
                  x={cx + cw * 0.5}
                  y={cy + ch - 44}
                  scale={scale * (kind === "person" ? (member.build === "child" ? 1 : 0.92) : 1)}
                  seed={i * 7 + 3}
                  talking={spec?.talking}
                  travel={travel}
                />
              </g>
              <text
                x={cx + 18}
                y={cy + 34}
                fontFamily={THEME.fontBody}
                fontSize={24}
                fontWeight={700}
                fill="#2B2233"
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

/* ---------- Expressions ---------- */

const EXPRS: Expression[] = ["neutral", "happy", "sad", "angry", "surprised", "worried", "smug"];

const ExpressionSheet: React.FC = () => {
  const frame = useCurrentFrame();
  const rows: Array<{ m: CastMember; facing: Facing }> = [
    { m: byId("lady"), facing: "front" },
    { m: byId("sci"), facing: "right" },
  ];
  const s = 1.9;
  const talking = frame % 90 >= 45;
  const boxH = 470;
  return (
    <AbsoluteFill style={{ backgroundColor: "#EAF3F7" }}>
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {rows.map((r, ri) =>
          EXPRS.map((e, i) => {
            const x = 140 + i * 274;
            const top = 30 + ri * 530;
            const y = top + 40 + CHARACTER_HEIGHT * s;
            return (
              <g key={`${ri}${e}`}>
                <clipPath id={`ex-${ri}-${i}`}>
                  <rect x={x - 130} y={top} width={260} height={boxH} rx={18} />
                </clipPath>
                <rect x={x - 130} y={top} width={260} height={boxH} rx={18} fill="#FFFFFF" opacity={0.6} />
                <g clipPath={`url(#ex-${ri}-${i})`}>
                  <Actor
                    member={r.m}
                    action="idle"
                    expression={e}
                    facing={r.facing}
                    x={x}
                    y={y}
                    scale={s}
                    seed={ri * 10 + i}
                    talking={talking}
                  />
                </g>
                <text
                  x={x}
                  y={top + boxH + 30}
                  textAnchor="middle"
                  fontFamily={THEME.fontBody}
                  fontSize={26}
                  fontWeight={700}
                  fill="#2B2233"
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

/* ---------- Facing ---------- */

const FacingSheet: React.FC = () => {
  const people = ["king", "sci", "peasant", "astro"].map(byId);
  const animals = ["dog", "cat", "bird", "owl"].map(byId);
  const facings: Facing[] = ["left", "front", "right"];
  return (
    <AbsoluteFill>
      <Backdrop groundY={1040} />
      <svg width={W} height={H} style={{ position: "absolute" }}>
        <rect y={532} width={W} height={4} fill="#2B2233" opacity={0.35} />
        {people.map((m, pi) =>
          facings.map((f, fi) => (
            <Actor
              key={`${m.id}${f}`}
              member={m}
              action="idle"
              facing={f}
              x={110 + pi * 470 + fi * 140}
              y={520}
              scale={0.92}
              seed={pi * 3 + fi}
              label={fi === 1 ? m.name : undefined}
              talking
            />
          )),
        )}
        {animals.map((m, pi) =>
          facings.map((f, fi) => (
            <Actor
              key={`${m.id}${f}`}
              member={m}
              action="talk"
              facing={f}
              x={110 + pi * 470 + fi * 140}
              y={1010}
              scale={m.kind === "dog" ? 0.75 : 1}
              seed={pi * 3 + fi}
              label={fi === 1 ? m.name : undefined}
              talking
            />
          )),
        )}
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- Close-up (faces, hands, animals at large scale) ---------- */

type CloseupProps = {
  ids: string[];
  action: CartoonAction;
  facing: Facing;
  scale: number;
  holding?: HandheldProp;
  expression?: Expression;
};

const Closeup: React.FC<CloseupProps> = ({ ids, action, facing, scale, holding, expression }) => {
  const members = ids.map(byId);
  const step = W / members.length;
  return (
    <AbsoluteFill>
      <Backdrop groundY={1040} />
      <svg width={W} height={H} style={{ position: "absolute" }}>
        {members.map((m, i) => (
          <Actor
            key={i}
            member={m}
            action={action}
            facing={facing}
            holding={holding}
            expression={expression}
            x={step * (i + 0.5)}
            y={1030}
            scale={m.kind === "person" ? scale : scale * 1.6}
            seed={i * 5 + 1}
            talking
          />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

export const CharactersPreviews: React.FC = () => (
  <>
    <Composition
      id="Cartoon-Characters-Cast"
      component={CastLineup}
      width={W}
      height={H}
      fps={30}
      durationInFrames={150}
    />
    <Composition
      id="Cartoon-Characters-Actions"
      component={ActionSheet}
      defaultProps={{ kind: "person" as CastMember["kind"] }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Characters-Actions-Dog"
      component={ActionSheet}
      defaultProps={{ kind: "dog" as CastMember["kind"] }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Characters-Actions-Cat"
      component={ActionSheet}
      defaultProps={{ kind: "cat" as CastMember["kind"] }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Characters-Actions-Bird"
      component={ActionSheet}
      defaultProps={{ kind: "bird" as CastMember["kind"] }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Characters-Actions-Owl"
      component={ActionSheet}
      defaultProps={{ kind: "owl" as CastMember["kind"] }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
    <Composition
      id="Cartoon-Characters-Expressions"
      component={ExpressionSheet}
      width={W}
      height={H}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Characters-Facing"
      component={FacingSheet}
      width={W}
      height={H}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Characters-Closeup"
      component={Closeup}
      defaultProps={{
        ids: ["dog", "cat", "bird"],
        action: "talk" as CartoonAction,
        facing: "right" as Facing,
        scale: 2.4,
      }}
      width={W}
      height={H}
      fps={30}
      durationInFrames={120}
    />
  </>
);
