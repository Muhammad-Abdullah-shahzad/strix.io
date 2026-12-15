import React from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import {
  CARTOON_ACTIONS,
  HANDHELD_PROPS,
  type CartoonAction,
  type CastMember,
  type Expression,
  type HandheldProp,
  type SceneProp,
  type Theme,
  type TimeOfDay,
} from "@strix/shared";
import { HeldProp3D, PROP3D_SIZE, Prop3D } from "../props";
import type { Look3D } from "../types";
import { Character3D, headMetrics3D, personHeights } from ".";
import { makeDims } from "./rig";

/** Studio previews for three/characters (and three/props): lineups, actions, expressions, props. */

const THEME: Theme = {
  id: "preview-3d",
  background: "#0F172A",
  backgroundAlt: "#1E293B",
  surface: "#1E293B",
  text: "#F8FAFC",
  textMuted: "#94A3B8",
  accent: "#F59E0B",
  accentAlt: "#38BDF8",
  fontDisplay: "Anton",
  fontBody: "Inter",
};

const P = (id: string, p: Partial<CastMember>): CastMember => ({
  id,
  name: id,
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
  ...p,
});

export const CAST: Record<string, CastMember> = {
  hero: P("hero", { skin: "fair", hair: "short", hairColor: "brown", outfit: "casual", outfitColor: "blue" }),
  emperor: P("emperor", {
    build: "broad",
    skin: "fair",
    hair: "short",
    hairColor: "gray",
    outfit: "toga",
    outfitColor: "white",
    headwear: "laurel",
    accessory: "cape",
  }),
  soldier: P("soldier", {
    skin: "tan",
    hair: "short",
    hairColor: "black",
    outfit: "armor",
    outfitColor: "red",
    headwear: "helmet",
    facialHair: "stubble",
  }),
  peasant: P("peasant", {
    build: "slim",
    skin: "light",
    hair: "braids",
    hairColor: "blonde",
    outfit: "peasant",
    outfitColor: "green",
    headwear: "headscarf",
  }),
  scientist: P("scientist", {
    skin: "brown",
    hair: "curly",
    hairColor: "black",
    outfit: "lab-coat",
    outfitColor: "teal",
    accessory: "glasses",
  }),
  astronaut: P("astronaut", {
    skin: "fair",
    hair: "short",
    hairColor: "brown",
    outfit: "spacesuit",
    outfitColor: "blue",
    headwear: "space-helmet",
  }),
  king: P("king", {
    build: "elder",
    skin: "light",
    hair: "short",
    hairColor: "white",
    outfit: "royal",
    outfitColor: "purple",
    headwear: "crown",
    facialHair: "beard",
    accessory: "necklace",
  }),
  business: P("business", {
    build: "slim",
    skin: "dark",
    hair: "bald",
    hairColor: "black",
    outfit: "suit",
    outfitColor: "gray",
    facialHair: "mustache",
  }),
  girl: P("girl", {
    build: "child",
    skin: "tan",
    hair: "ponytail",
    hairColor: "red",
    outfit: "dress",
    outfitColor: "pink",
    accessory: "scarf",
  }),
  monk: P("monk", {
    build: "average",
    skin: "tan",
    hair: "bald",
    hairColor: "brown",
    outfit: "robe",
    outfitColor: "orange",
    headwear: "hood",
    accessory: "sash",
  }),
  worker: P("worker", {
    build: "broad",
    skin: "brown",
    hair: "short",
    hairColor: "black",
    outfit: "casual",
    outfitColor: "orange",
    headwear: "hard-hat",
    facialHair: "beard",
  }),
  officer: P("officer", {
    skin: "fair",
    hair: "short",
    hairColor: "blonde",
    outfit: "uniform",
    outfitColor: "blue",
    headwear: "cap",
  }),
  merchant: P("merchant", {
    build: "broad",
    skin: "brown",
    hair: "short",
    hairColor: "black",
    outfit: "tunic",
    outfitColor: "gold",
    headwear: "turban",
    facialHair: "beard",
  }),
  farmer: P("farmer", {
    build: "elder",
    skin: "tan",
    hair: "short",
    hairColor: "gray",
    outfit: "peasant",
    outfitColor: "brown",
    headwear: "hat",
    facialHair: "stubble",
  }),
  lady: P("lady", {
    skin: "dark",
    hair: "bun",
    hairColor: "black",
    outfit: "dress",
    outfitColor: "teal",
    accessory: "necklace",
  }),
  dog: P("dog", { kind: "dog", hairColor: "brown", outfitColor: "red" }),
  cat: P("cat", { kind: "cat", hairColor: "gray", outfitColor: "teal" }),
  bird: P("bird", { kind: "bird", hairColor: "blonde", outfitColor: "blue" }),
  owl: P("owl", { kind: "owl" }),
  elder: P("elder", {
    build: "elder",
    skin: "light",
    hair: "bald",
    hairColor: "gray",
    outfit: "suit",
    outfitColor: "brown",
    facialHair: "beard",
    accessory: "glasses",
  }),
};

/* ---------- Preview scene ---------- */

export const Lights: React.FC<{ night?: boolean }> = ({ night }) => (
  <>
    <hemisphereLight
      args={[night ? "#6E7FB8" : "#EAF4FF", night ? "#1A1A2A" : "#8C7A66", night ? 0.45 : 1.1]}
    />
    <directionalLight
      position={[-5, 9, 7]}
      intensity={night ? 0.7 : 2.3}
      color={night ? "#A9B8FF" : "#FFF4E2"}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-camera-left={-14}
      shadow-camera-right={14}
      shadow-camera-top={10}
      shadow-camera-bottom={-6}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
    />
  </>
);

const Ground: React.FC<{ color?: string }> = ({ color = "#CFE3C0" }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[80, 80]} />
    <meshStandardMaterial color={color} roughness={1} />
  </mesh>
);

type CamProps = {
  position: [number, number, number];
  target: [number, number, number];
  fov?: number;
  zoom?: number;
  ortho?: boolean;
};

export const Canvas3D: React.FC<{
  cam: CamProps;
  bg?: string;
  night?: boolean;
  children: React.ReactNode;
  ground?: string | null;
}> = ({ cam, bg = "#BFE2F7", night, children, ground }) => {
  const { width, height } = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows
      orthographic={cam.ortho}
      camera={
        cam.ortho
          ? { position: cam.position, zoom: cam.zoom ?? 100, near: 0.1, far: 200 }
          : { position: cam.position, fov: cam.fov ?? 30, near: 0.1, far: 200 }
      }
      onCreated={(s) => s.camera.lookAt(cam.target[0], cam.target[1], cam.target[2])}
    >
      <color attach="background" args={[bg]} />
      <Lights night={night} />
      {ground === null ? null : <Ground color={ground ?? (night ? "#3B4A5E" : "#CFE3C0")} />}
      {children}
    </ThreeCanvas>
  );
};

const Label: React.FC<{ x: number; y: number; text: string; size?: number; color?: string }> = ({
  x,
  y,
  text,
  size = 22,
  color = "#1B2433",
}) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      transform: "translate(-50%, 0)",
      fontFamily: "Inter, sans-serif",
      fontWeight: 700,
      fontSize: size,
      color,
      whiteSpace: "nowrap",
      textShadow: "0 1px 0 rgba(255,255,255,0.6)",
    }}
  >
    {text}
  </div>
);

type LookProps = { look: Look3D };

/* ---------- Cast lineup ---------- */

const LINEUP: Array<[string, Expression, string]> = [
  ["emperor", "smug", "idle"],
  ["soldier", "angry", "idle"],
  ["peasant", "happy", "idle"],
  ["scientist", "neutral", "idle"],
  ["astronaut", "happy", "idle"],
  ["king", "neutral", "idle"],
  ["business", "neutral", "idle"],
  ["girl", "happy", "idle"],
  ["monk", "neutral", "idle"],
  ["worker", "neutral", "idle"],
  ["officer", "neutral", "idle"],
  ["merchant", "happy", "idle"],
  ["farmer", "neutral", "idle"],
  ["lady", "happy", "idle"],
  ["dog", "happy", "idle"],
  ["cat", "neutral", "idle"],
  ["bird", "happy", "idle"],
  ["owl", "happy", "idle"],
];

const LineupScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const perRow = 9;
  const gap = 1.2;
  const rows = [LINEUP.slice(0, perRow), LINEUP.slice(perRow)];
  return (
    <AbsoluteFill>
      <Canvas3D cam={{ ortho: true, position: [0, 6.2, 22], target: [0, 1.75, 0], zoom: 168 }} ground={null}>
        {rows.map((row, ri) => {
          const y = ri === 0 ? 2.05 : 0;
          const z = ri === 0 ? -1.6 : 1.4;
          return (
            <group key={ri} position={[0, y, z]}>
              <mesh position={[0, -0.05, 0]} receiveShadow>
                <boxGeometry args={[perRow * gap + 0.6, 0.1, 1.6]} />
                <meshStandardMaterial color={ri === 0 ? "#D9E6CC" : "#CFE0BF"} />
              </mesh>
              {row.map(([id, expr], i) => (
                <group key={id} position={[(i - (row.length - 1) / 2) * gap, 0, 0]}>
                  <Character3D
                    look={look}
                    member={CAST[id]!}
                    action="idle"
                    expression={expr}
                    facing="front"
                    mouth={0}
                    blink={0}
                    frame={frame}
                    fps={fps}
                    durationInFrames={120}
                    seed={i + ri * 10}
                    theme={THEME}
                  />
                </group>
              ))}
            </group>
          );
        })}
      </Canvas3D>
      <Label x={width / 2} y={12} text={`${look} · cast lineup`} size={26} />
    </AbsoluteFill>
  );
};

/** The five archetypes that must read at a glance, close up. */
const HeroScene: React.FC<LookProps & { action?: string }> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const ids = ["emperor", "soldier", "peasant", "scientist", "astronaut"];
  const ex: Expression[] = ["smug", "angry", "happy", "neutral", "happy"];
  return (
    <AbsoluteFill>
      <Canvas3D cam={{ position: [0, 1.5, look === "blocky" ? 9 : 7.4], target: [0, 0.95, 0], fov: 30 }}>
        {ids.map((id, i) => (
          <group key={id} position={[(i - 2) * (look === "blocky" ? 1.5 : 1.15), 0, 0]}>
            <Character3D
              look={look}
              member={CAST[id]!}
              action="idle"
              expression={ex[i]!}
              facing="front"
              mouth={0}
              blink={0}
              frame={frame}
              fps={fps}
              durationInFrames={120}
              seed={i}
              theme={THEME}
            />
          </group>
        ))}
      </Canvas3D>
      <Label
        x={width / 2}
        y={12}
        text={`${look} · emperor · soldier · peasant woman · scientist · astronaut`}
        size={26}
      />
    </AbsoluteFill>
  );
};

/* ---------- Faces: 7 expressions × (closed, talking, blinking) ---------- */

const EXPRS: Expression[] = ["neutral", "happy", "sad", "angry", "surprised", "worried", "smug"];
const FACE_ROWS: Array<{ id: string; mouth: number; blink: number; label: string }> = [
  { id: "hero", mouth: 0, blink: 0, label: "mouth closed" },
  { id: "lady", mouth: 0.75, blink: 0, label: "talking (mouth 0.75)" },
  { id: "king", mouth: 0.35, blink: 0.5, label: "half blink, mouth 0.35" },
  { id: "elder", mouth: 0.2, blink: 0, label: "glasses" },
];

const FacesScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const d = makeDims(look, "average");
  const hc = personHeights(look, "average").headTop - d.headH * 0.55;
  const cw = Math.max(d.headW * 2.1, d.headH * 1.9);
  const rh = d.headH * 2.4;
  const zoom = Math.min(width / (EXPRS.length * cw), (height - 60) / (FACE_ROWS.length * rh));
  const cy = hc;
  return (
    <AbsoluteFill>
      <Canvas3D
        cam={{ ortho: true, position: [0, cy + 0.6, 30], target: [0, cy, 0], zoom }}
        ground={null}
        bg="#E4EEF6"
      >
        {FACE_ROWS.map((row, r) =>
          EXPRS.map((e, i) => (
            <group
              key={`${r}${e}`}
              position={[
                (i - (EXPRS.length - 1) / 2) * cw,
                -(r - (FACE_ROWS.length - 1) / 2) * rh -
                  (personHeights(look, CAST[row.id]!.build).headTop - personHeights(look, "average").headTop),
                r * 3,
              ]}
            >
              <Character3D
                look={look}
                member={CAST[row.id]!}
                action="idle"
                expression={e}
                facing="front"
                mouth={row.mouth}
                blink={row.blink}
                frame={frame}
                fps={fps}
                durationInFrames={120}
                seed={0}
                theme={THEME}
              />
            </group>
          )),
        )}
      </Canvas3D>
      {EXPRS.map((e, i) => (
        <Label key={e} x={((i + 0.5) / EXPRS.length) * width} y={8} text={e} size={22} />
      ))}
    </AbsoluteFill>
  );
};

/** One face filling ~40% of the frame (what the stage's close-ups show). */
const CloseupScene: React.FC<
  LookProps & { id: string; expression: Expression; mouth: number; facing?: "front" | "left" | "right" }
> = ({ look, id, expression, mouth, facing = "front" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = CAST[id]!;
  const d = makeDims(look, m.build);
  const hc = personHeights(look, m.build).headTop - d.headH * 0.5;
  const dist = (d.headH / 0.4 / (2 * Math.tan((15 * Math.PI) / 180))) * 1.0;
  return (
    <AbsoluteFill>
      <Canvas3D
        cam={{ position: [0.35 * dist * 0.3, hc + 0.05, dist], target: [0, hc - d.headH * 0.12, 0], fov: 30 }}
      >
        <Character3D
          look={look}
          member={m}
          action="talk"
          expression={expression}
          facing={facing}
          mouth={mouth}
          blink={0}
          frame={frame}
          fps={fps}
          durationInFrames={120}
          seed={2}
          theme={THEME}
        />
      </Canvas3D>
    </AbsoluteFill>
  );
};

/* ---------- Animals ---------- */

const ANIMAL_ACTIONS = ["idle", "walk-in", "talk", "wave", "shocked", "sit"] as const;
const ANIMALS = ["dog", "cat", "bird", "owl"];

const AnimalScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const cw = 1.25;
  const rh = 1.05;
  const zoom = Math.min(width / (ANIMAL_ACTIONS.length * cw), (height - 40) / (ANIMALS.length * rh));
  return (
    <AbsoluteFill>
      <Canvas3D cam={{ ortho: true, position: [0, 2.2 + 3, 30], target: [0, 1.6, 0], zoom }} ground={null}>
        {ANIMALS.map((id, r) =>
          ANIMAL_ACTIONS.map((a, i) => (
            <group
              key={`${id}${a}`}
              position={[(i - (ANIMAL_ACTIONS.length - 1) / 2) * cw, (ANIMALS.length - 1 - r) * rh, r * 2]}
            >
              <mesh position={[0, -0.03, 0]} receiveShadow>
                <cylinderGeometry args={[0.5, 0.5, 0.06, 32]} />
                <meshStandardMaterial color="#DDE8D0" />
              </mesh>
              <Character3D
                look={look}
                member={CAST[id]!}
                action={a}
                expression={a === "shocked" ? "surprised" : a === "wave" ? "happy" : "neutral"}
                facing={a === "walk-in" ? "right" : "front"}
                mouth={a === "talk" ? 0.5 + 0.5 * Math.sin(frame * 0.9) : 0}
                blink={frame % 70 > 66 ? 1 : 0}
                frame={a === "walk-in" ? frame % 40 : frame}
                fps={fps}
                durationInFrames={120}
                seed={r * 7 + i}
                theme={THEME}
              />
            </group>
          )),
        )}
      </Canvas3D>
      {ANIMAL_ACTIONS.map((a, i) => (
        <Label key={a} x={((i + 0.5) / ANIMAL_ACTIONS.length) * width} y={8} text={a} size={20} />
      ))}
    </AbsoluteFill>
  );
};

/* ---------- Props: all 36 at relative scale next to a person, day and night ---------- */

const PROP_ROWS: SceneProp[][] = [
  ["tower", "rocket", "ship", "house", "tree"],
  ["tent", "gate", "wall", "column", "statue", "planet"],
  ["cart", "throne", "table", "computer", "chart-board", "map", "globe", "flag", "torch", "clock"],
  [
    "sword",
    "rock",
    "barrel",
    "fire",
    "test-tubes",
    "lightbulb",
    "scroll",
    "treasure-chest",
    "coin-pile",
    "money-bag",
    "books",
    "crown",
    "shield",
    "hourglass",
    "wheat",
  ],
];

const TILT = (10 * Math.PI) / 180;

const PropsScene: React.FC<LookProps & { time: TimeOfDay }> = ({ look, time }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const gap = 0.45;
  const personW = 0.9;
  const rows = PROP_ROWS.map((row) => {
    let x = personW + gap;
    const items = row.map((k) => {
      const w = PROP3D_SIZE[k].width;
      const it = { k, x: x + w / 2 };
      x += w + gap;
      return it;
    });
    return { items, w: x - gap, h: Math.max(1.75, ...row.map((k) => PROP3D_SIZE[k].height)) };
  });
  const maxW = Math.max(...rows.map((r) => r.w));
  // Rows from the top: each row's ground at y, later rows nearer the camera.
  let yTop = 0;
  const placed = rows.map((r, i) => {
    const y = yTop - r.h - 0.3;
    yTop -= r.h + 0.55;
    return { ...r, y, z: i * 2 };
  });
  const cos = Math.cos(TILT);
  const sin = Math.sin(TILT);
  const ups = placed.flatMap((r) => [
    (r.y - 0.1) * cos - (r.z + 0.8) * sin,
    (r.y + r.h + 0.1) * cos - (r.z - 0.8) * sin,
  ]);
  const minUp = Math.min(...ups) - 0.35;
  const maxUp = Math.max(...ups);
  const midUp = (minUp + maxUp) / 2;
  const zoom = Math.min(width / (maxW + 0.6), height / (maxUp - minUp + 0.2));
  const ty = midUp / cos;
  const D = 40;
  const night = time === "night";
  const toScreen = (x: number, y: number, z: number) => {
    const up = y * cos - z * sin;
    return [width / 2 + (x - maxW / 2) * zoom, height / 2 - (up - midUp) * zoom] as const;
  };
  return (
    <AbsoluteFill>
      <Canvas3D
        cam={{ ortho: true, position: [maxW / 2, ty + D * sin, D * cos], target: [maxW / 2, ty, 0], zoom }}
        ground={null}
        bg={night ? "#1B2438" : "#DCEBF5"}
        night={night}
      >
        {placed.map((r, ri) => (
          <group key={ri} position={[0, r.y, r.z]}>
            <mesh position={[r.w / 2, -0.04, 0]} receiveShadow>
              <boxGeometry args={[r.w + 0.3, 0.08, 1.6]} />
              <meshStandardMaterial color={night ? "#3B4A5E" : "#CFE0BF"} />
            </mesh>
            <group position={[personW / 2, 0, 0]}>
              <Character3D
                look={look}
                member={CAST.hero!}
                action="idle"
                expression="neutral"
                facing="front"
                mouth={0}
                blink={0}
                frame={frame}
                fps={fps}
                durationInFrames={120}
                seed={ri}
                theme={THEME}
              />
            </group>
            {r.items.map((it, i) => (
              <group key={it.k} position={[it.x, 0, 0]}>
                <Prop3D
                  look={look}
                  kind={it.k}
                  frame={frame}
                  fps={fps}
                  seed={i + ri * 11}
                  theme={THEME}
                  time={time}
                />
              </group>
            ))}
          </group>
        ))}
      </Canvas3D>
      {placed.flatMap((r) =>
        r.items.map((it) => {
          const [x, y] = toScreen(it.x, r.y - 0.08, r.z + 0.8);
          return <Label key={it.k} x={x} y={y} text={it.k} size={15} color={night ? "#E6EEF8" : "#1B2433"} />;
        }),
      )}
    </AbsoluteFill>
  );
};

const HeldScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const cols = 7;
  const cw = 0.75;
  const rh = 1.25;
  return (
    <AbsoluteFill>
      <Canvas3D
        cam={{ ortho: true, position: [0, 3.2, 30], target: [0, 0.75, 0], zoom: width / (cols * cw + 0.4) }}
        ground={null}
      >
        {HANDHELD_PROPS.map((k, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          const big = k === "spear" || k === "flag" ? 0.75 : k === "sword" ? 1.1 : 1.8;
          return (
            <group key={k} position={[(c - (cols - 1) / 2) * cw, (1 - r) * rh, r * 2]}>
              <mesh position={[0, -0.03, 0]} receiveShadow>
                <cylinderGeometry args={[0.28, 0.28, 0.06, 32]} />
                <meshStandardMaterial color="#DDE8D0" />
              </mesh>
              <group position={[0, 0.06, 0]} scale={big}>
                <HeldProp3D look={look} kind={k} frame={frame} fps={fps} seed={i} theme={THEME} />
              </group>
            </group>
          );
        })}
      </Canvas3D>
      {HANDHELD_PROPS.map((k, i) => (
        <Label
          key={k}
          x={((i % cols) + 0.5) * (width / cols)}
          y={Math.floor(i / cols) === 0 ? 300 : 640}
          text={k}
          size={18}
        />
      ))}
    </AbsoluteFill>
  );
};

/* ---------- Action sheet ---------- */

const ACTION_CAST = ["soldier", "peasant", "scientist", "business", "emperor"];
const HOLD: Partial<Record<string, HandheldProp>> = { fight: "sword", give: "money-bag", wave: undefined };

const ActionScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const cols = 5;
  const cw = 1.9;
  const rh = 2.25;
  const zoom = Math.min(width / (cols * cw), height / (4 * rh + 0.4));
  return (
    <AbsoluteFill>
      <Canvas3D cam={{ ortho: true, position: [0, 4.6 + 2, 30], target: [0, 4.6, 0], zoom }}>
        {CARTOON_ACTIONS.map((a, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          const x = (c - (cols - 1) / 2) * cw;
          const y = (3 - r) * rh;
          const z = r * 2.4;
          const member = CAST[ACTION_CAST[i % ACTION_CAST.length]!]!;
          const travel = a === "walk-in" || a === "run" || a === "walk-out";
          const fr = travel ? frame % (a === "walk-out" ? durationInFrames : 40) : frame;
          return (
            <group key={a} position={[x, y - z * 0.0, z]}>
              <mesh position={[0, -0.03, 0]} receiveShadow>
                <cylinderGeometry args={[0.8, 0.8, 0.06, 32]} />
                <meshStandardMaterial color="#DDE8D0" />
              </mesh>
              <Character3D
                look={look}
                member={member}
                action={a}
                expression={
                  a === "sad"
                    ? "sad"
                    : a === "angry" || a === "fight"
                      ? "angry"
                      : a === "shocked"
                        ? "surprised"
                        : a === "cheer"
                          ? "happy"
                          : a === "think"
                            ? "worried"
                            : "neutral"
                }
                facing={
                  travel || a === "point" || a === "give" || a === "fight" || a === "bow" ? "right" : "front"
                }
                holding={HOLD[a] ?? (a === "talk" ? undefined : undefined)}
                mouth={a === "talk" || a === "explain" ? 0.5 + 0.5 * Math.sin(frame * 0.9) : 0}
                blink={frame % 70 > 66 ? 1 : 0}
                frame={a === "walk-out" ? Math.min(fr, 30) : fr}
                fps={fps}
                durationInFrames={a === "walk-out" ? 200 : durationInFrames}
                seed={i}
                theme={THEME}
              />
            </group>
          );
        })}
      </Canvas3D>
      {CARTOON_ACTIONS.map((a, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const zoomA = Math.min(width / (cols * 1.9), height / (4 * 2.25 + 0.4));
        return (
          <Label
            key={a}
            x={((c + 0.5) / cols) * width}
            y={height / 2 - ((3 - r) * 2.25 - 4.6) * zoomA + 14}
            text={a}
            size={20}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- Gestures at close-up framing: hands must keep off the face ---------- */

const GESTURE_ROWS: Array<{
  id: string;
  facing: "front" | "right" | "left";
  actions: Array<[CartoonAction, Expression, HandheldProp?]>;
}> = [
  {
    id: "hero",
    facing: "front",
    actions: [
      ["shocked", "surprised"],
      ["think", "worried"],
      ["sad", "sad"],
      ["angry", "angry"],
      ["fight", "angry"],
    ],
  },
  {
    id: "hero",
    facing: "right",
    actions: [
      ["shocked", "surprised"],
      ["think", "worried"],
      ["sad", "sad"],
      ["angry", "angry"],
      ["fight", "angry"],
    ],
  },
  {
    id: "lady",
    facing: "front",
    actions: [
      ["point", "happy"],
      ["wave", "happy"],
      ["cheer", "happy"],
      ["explain", "neutral"],
      ["talk", "happy", "test-tube"],
    ],
  },
  {
    id: "lady",
    facing: "left",
    actions: [
      ["point", "happy"],
      ["wave", "happy"],
      ["cheer", "happy"],
      ["give", "happy", "coin"],
      ["shocked", "surprised", "torch"],
    ],
  },
  {
    id: "elder",
    facing: "front",
    actions: [
      ["talk", "smug"],
      ["think", "worried"],
      ["shocked", "surprised"],
      ["angry", "angry"],
      ["idle", "neutral"],
    ],
  },
  {
    id: "elder",
    facing: "right",
    actions: [
      ["talk", "smug"],
      ["think", "worried"],
      ["shocked", "surprised"],
      ["angry", "angry"],
      ["idle", "neutral"],
    ],
  },
  {
    id: "elder",
    facing: "left",
    actions: [
      ["talk", "smug"],
      ["think", "worried"],
      ["shocked", "surprised"],
      ["angry", "angry"],
      ["idle", "neutral"],
    ],
  },
];

const GestureScene: React.FC<LookProps> = ({ look }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const rows = GESTURE_ROWS.length;
  const rowH = Math.floor(height / rows);
  const cw = look === "blocky" ? 1.6 : 1.25;
  return (
    <AbsoluteFill style={{ backgroundColor: "#BFE2F7" }}>
      {GESTURE_ROWS.map((row, r) => {
        const member = CAST[row.id]!;
        const hm = headMetrics3D(look, member, row.facing);
        const zoom = width / (row.actions.length * cw);
        const yc = hm.center[1] - 0.12;
        return (
          <div
            key={r}
            style={{ position: "absolute", left: 0, top: r * rowH, width, height: rowH, overflow: "hidden" }}
          >
            <ThreeCanvas
              width={width}
              height={rowH}
              shadows
              orthographic
              camera={{ position: [0, yc, 30], zoom, near: 0.1, far: 200 }}
              onCreated={(st) => st.camera.lookAt(0, yc, 0)}
            >
              <color attach="background" args={[r % 2 ? "#CFE8F8" : "#BFE2F7"]} />
              <Lights />
              {row.actions.map(([a, ex, held], i) => (
                <group key={a + i} position={[(i - (row.actions.length - 1) / 2) * cw, 0, 0]}>
                  <Character3D
                    look={look}
                    member={member}
                    action={a}
                    expression={ex}
                    facing={row.facing}
                    holding={held}
                    mouth={a === "talk" || a === "explain" || a === "shocked" ? 0.6 : 0.1}
                    blink={0}
                    frame={frame}
                    fps={fps}
                    durationInFrames={120}
                    seed={i + r}
                    theme={THEME}
                  />
                  {/* bubble anchor from headMetrics3D */}
                  <mesh
                    position={
                      headMetrics3D(look, member, row.facing, a, {
                        frame,
                        fps,
                        durationInFrames: 120,
                        seed: i + r,
                        holding: held,
                      }).face
                    }
                  >
                    <sphereGeometry args={[0.018, 8, 6]} />
                    <meshBasicMaterial color="#FF2E88" />
                  </mesh>
                </group>
              ))}
            </ThreeCanvas>
            {row.actions.map(([a, , held], i) => (
              <Label
                key={a + i}
                x={((i + 0.5) / row.actions.length) * width}
                y={6}
                text={`${a}${held ? ` + ${held}` : ""} (${row.facing})`}
                size={18}
              />
            ))}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/* ---------- Registration ---------- */

const LOOKS: Look3D[] = ["blocky", "lowpoly", "toon"];

export const Characters3DPreviews: React.FC = () => (
  <>
    {LOOKS.map((look) => (
      <React.Fragment key={look}>
        <Still
          id={`ThreeD-Chars-Lineup-${look}`}
          component={LineupScene}
          width={1920}
          height={1080}
          defaultProps={{ look }}
        />
        <Still
          id={`ThreeD-Chars-Hero-${look}`}
          component={HeroScene}
          width={1920}
          height={1080}
          defaultProps={{ look }}
        />
        <Composition
          id={`ThreeD-Chars-Actions-${look}`}
          component={ActionScene}
          width={1600}
          height={1800}
          fps={30}
          durationInFrames={120}
          defaultProps={{ look }}
        />
        <Still
          id={`ThreeD-Chars-Faces-${look}`}
          component={FacesScene}
          width={1920}
          height={1080}
          defaultProps={{ look }}
        />
        <Composition
          id={`ThreeD-Chars-Gestures-${look}`}
          component={GestureScene}
          width={1600}
          height={2800}
          fps={30}
          durationInFrames={120}
          defaultProps={{ look }}
        />
        <Still
          id={`ThreeD-Chars-Closeup-${look}`}
          component={CloseupScene}
          width={1080}
          height={1080}
          defaultProps={{ look, id: "hero", expression: "happy" as Expression, mouth: 0.5 }}
        />
        <Still
          id={`ThreeD-Chars-CloseupElder-${look}`}
          component={CloseupScene}
          width={1080}
          height={1080}
          defaultProps={{
            look,
            id: "elder",
            expression: "smug" as Expression,
            mouth: 0.3,
            facing: "right" as const,
          }}
        />
        <Composition
          id={`ThreeD-Chars-Animals-${look}`}
          component={AnimalScene}
          width={1500}
          height={1100}
          fps={30}
          durationInFrames={120}
          defaultProps={{ look }}
        />
        <Composition
          id={`ThreeD-Props-Day-${look}`}
          component={PropsScene}
          width={1920}
          height={1500}
          fps={30}
          durationInFrames={120}
          defaultProps={{ look, time: "day" as TimeOfDay }}
        />
        <Composition
          id={`ThreeD-Props-Night-${look}`}
          component={PropsScene}
          width={1920}
          height={1500}
          fps={30}
          durationInFrames={120}
          defaultProps={{ look, time: "night" as TimeOfDay }}
        />
        <Composition
          id={`ThreeD-Props-Held-${look}`}
          component={HeldScene}
          width={1500}
          height={760}
          fps={30}
          durationInFrames={90}
          defaultProps={{ look }}
        />
      </React.Fragment>
    ))}
  </>
);
