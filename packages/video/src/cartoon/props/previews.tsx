import React from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame, useVideoConfig } from "remotion";
import {
  HANDHELD_PROPS,
  SCENE_PROPS,
  THEMES,
  type HandheldProp,
  type SceneProp,
  type Theme,
  type TimeOfDay,
} from "@strix/shared";
import { CHARACTER_HEIGHT } from "../types";
import { HELD_HAND_BEHIND, HeldProp, PROP_LAYER, PROP_SIZE, PropArt } from "./index";
import { INK } from "./paint";

/** Studio previews for cartoon/props. */

const THEME: Theme = THEMES[0]!;
const LABEL_FONT = "Inter, sans-serif";

const BG: Record<TimeOfDay, { sky: string; ground: string; text: string; line: string }> = {
  day: { sky: "#E9F1F7", ground: "#D8CDB8", text: "#2B2233", line: "#B5A88F" },
  sunset: { sky: "#F6D7C3", ground: "#CDB49A", text: "#2B2233", line: "#A88F76" },
  night: { sky: "#1C2140", ground: "#2A2C44", text: "#E6E4F0", line: "#4A4D6E" },
};

/** Neutral 400-unit person silhouette for scale. */
const Person: React.FC<{ night?: boolean }> = ({ night }) => (
  <g>
    <path
      d="M -48,-300 Q 0,-318 48,-300 L 58,-170 L 38,-168 L 34,0 L 6,0 L 4,-150 L -4,-150 L -6,0 L -34,0 L -38,-168 L -58,-170 Z"
      fill={night ? "#6E6A86" : "#A29CB4"}
      stroke={INK}
      strokeWidth={4}
      strokeLinejoin="round"
    />
    <circle cx={0} cy={-354} r={44} fill={night ? "#6E6A86" : "#A29CB4"} stroke={INK} strokeWidth={4} />
  </g>
);

type Item = { kind: SceneProp | "person"; w: number; h: number };

/** Packs items into rows (tallest first) at the largest scale that fits the canvas. */
function packSheet(width: number, height: number, items: Item[], labelPx: number, margin: number) {
  for (let s = 0.7; s > 0.05; s *= 0.97) {
    const avail = (width - margin * 2) / s;
    const gap = 30 / s;
    const rows: { items: (Item & { x: number })[]; h: number }[] = [];
    let row: (Item & { x: number })[] = [];
    let x = 0;
    let rowH = 0;
    for (const it of items) {
      if (row.length && x + it.w > avail) {
        rows.push({ items: row, h: rowH });
        row = [];
        x = 0;
        rowH = 0;
      }
      row.push({ ...it, x: x + it.w / 2 });
      x += it.w + gap;
      rowH = Math.max(rowH, it.h);
    }
    if (row.length) rows.push({ items: row, h: rowH });
    const total = rows.reduce((a, r) => a + r.h * s + labelPx + 26, 0);
    if (total <= height - margin * 2) return { s, rows };
  }
  return { s: 0.05, rows: [] };
}

const SceneSheet: React.FC<{ time: TimeOfDay }> = ({ time }) => {
  const { width, height, fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const bg = BG[time];
  const sorted = [...SCENE_PROPS].sort((a, b) => PROP_SIZE[b].height - PROP_SIZE[a].height);
  // A person at the start of each size band for scale.
  const items: Item[] = [];
  sorted.forEach((k, i) => {
    if (i === 0 || i === 10 || i === 22) items.push({ kind: "person", w: 116, h: CHARACTER_HEIGHT });
    items.push({ kind: k, w: PROP_SIZE[k].width, h: PROP_SIZE[k].height });
  });
  const labelPx = 18;
  const margin = 24;
  const { s, rows } = packSheet(width, height, items, labelPx, margin);
  let y = margin;
  return (
    <AbsoluteFill style={{ background: bg.sky }}>
      <svg width={width} height={height}>
        {rows.map((r, ri) => {
          y += r.h * s;
          const gy = y;
          y += labelPx + 26;
          return (
            <g key={ri}>
              <rect x={0} y={gy} width={width} height={labelPx + 22} fill={bg.ground} />
              <line x1={0} x2={width} y1={gy} y2={gy} stroke={bg.line} strokeWidth={2} />
              {r.items.map((it, i) => (
                <g key={i}>
                  <g transform={`translate(${margin + it.x * s} ${gy}) scale(${s})`}>
                    {it.kind === "person" ? (
                      <Person night={time === "night"} />
                    ) : (
                      <PropArt
                        kind={it.kind}
                        frame={frame + 20}
                        fps={fps}
                        seed={7 + i}
                        theme={THEME}
                        time={time}
                      />
                    )}
                  </g>
                  <text
                    x={margin + it.x * s}
                    y={gy + labelPx + 2}
                    fontSize={labelPx * 0.8}
                    fontFamily={LABEL_FONT}
                    fontWeight={600}
                    textAnchor="middle"
                    fill={bg.text}
                  >
                    {it.kind === "person" ? "person 400" : it.kind}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** A simple skin-tone fist + forearm around the grip point (0,0). */
const Hand: React.FC<{ part: "arm" | "fist" }> = ({ part }) =>
  part === "arm" ? (
    <path
      d="M -12,10 L -18,74 Q 0,82 18,74 L 12,10 Z"
      fill="#D9A27E"
      stroke={INK}
      strokeWidth={4}
      strokeLinejoin="round"
    />
  ) : (
    <g>
      <rect x={-15} y={-15} width={30} height={30} rx={11} fill="#E8B58F" stroke={INK} strokeWidth={4} />
      <path d="M -15,-5 H -4 M -15,4 H -4" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
      <path d="M 15,-6 Q 6,-6 6,2" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );

const HeldSheet: React.FC = () => {
  const { width, height, fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const tall: HandheldProp[] = ["spear", "flag", "sword", "torch", "scroll", "test-tube", "book"];
  const short = HANDHELD_PROPS.filter((k) => !tall.includes(k));
  const s = 1.45;
  const rows: [HandheldProp[], number][] = [
    [tall, 420],
    [short, 900],
  ];
  return (
    <AbsoluteFill style={{ background: BG.day.sky }}>
      <svg width={width} height={height}>
        {rows.map(([kinds, gy]) =>
          kinds.map((k, i) => {
            const cx = (width / (kinds.length + 0.5)) * (i + 0.75);
            const behind = HELD_HAND_BEHIND[k];
            return (
              <g key={k}>
                <g transform={`translate(${cx} ${gy}) scale(${s})`}>
                  <Hand part="arm" />
                  {behind ? <Hand part="fist" /> : null}
                  <HeldProp kind={k} frame={frame + 20} fps={fps} seed={i + 3} theme={THEME} />
                  {behind ? null : <Hand part="fist" />}
                </g>
                <text
                  x={cx}
                  y={gy + 150}
                  fontSize={26}
                  fontFamily={LABEL_FONT}
                  fontWeight={600}
                  textAnchor="middle"
                  fill={BG.day.text}
                >
                  {k}
                </text>
              </g>
            );
          }),
        )}
      </svg>
    </AbsoluteFill>
  );
};

/** Animated props, each fitted to a cell (not to scale). */
const MOTION: SceneProp[] = [
  "fire",
  "torch",
  "flag",
  "rocket",
  "clock",
  "hourglass",
  "lightbulb",
  "computer",
  "planet",
  "wheat",
  "tree",
  "house",
  "test-tubes",
  "globe",
  "map",
];

const MotionSheet: React.FC<{ time: TimeOfDay }> = ({ time }) => {
  const { width, height, fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const bg = BG[time];
  const cols = 5;
  const rowsN = Math.ceil(MOTION.length / cols);
  const cw = width / cols;
  const ch = height / rowsN;
  return (
    <AbsoluteFill style={{ background: bg.sky }}>
      <svg width={width} height={height}>
        {MOTION.map((k, i) => {
          const cx = cw * (i % cols) + cw / 2;
          const gy = ch * Math.floor(i / cols) + ch - 34;
          const sz = PROP_SIZE[k];
          const s = Math.min((cw - 40) / (sz.width * 1.3), (ch - 70) / (sz.height * 1.3));
          return (
            <g key={k}>
              <line
                x1={cx - cw / 2 + 12}
                x2={cx + cw / 2 - 12}
                y1={gy}
                y2={gy}
                stroke={bg.line}
                strokeWidth={2}
              />
              <g transform={`translate(${cx} ${gy}) scale(${s})`}>
                <PropArt kind={k} frame={frame} fps={fps} seed={i * 5} theme={THEME} time={time} />
              </g>
              <text
                x={cx}
                y={gy + 24}
                fontSize={18}
                fontFamily={LABEL_FONT}
                fontWeight={600}
                textAnchor="middle"
                fill={bg.text}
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

/** One prop per frame, large, day (left) and night (right), with its PROP_SIZE box (dashed). */
const ZOOM: (SceneProp | HandheldProp)[] = [...SCENE_PROPS, ...HANDHELD_PROPS];

const ZoomSheet: React.FC = () => {
  const { width, height, fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const idx = Math.min(ZOOM.length - 1, frame);
  const held = idx >= SCENE_PROPS.length;
  const kind = ZOOM[idx]!;
  const half = width / 2;
  const box = held ? { width: 140, height: 340 } : PROP_SIZE[kind as SceneProp];
  const s = Math.min((half - 80) / box.width, (height - 120) / box.height, held ? 2.4 : 3);
  const panel = (time: TimeOfDay, x0: number) => {
    const bg = BG[time];
    const gy = held ? height * 0.62 : height - 60;
    const cx = x0 + half / 2;
    return (
      <g>
        <rect x={x0} y={0} width={half} height={height} fill={bg.sky} />
        <line x1={x0} x2={x0 + half} y1={gy} y2={gy} stroke={bg.line} strokeWidth={2} />
        <g transform={`translate(${cx} ${gy}) scale(${s})`}>
          {held ? (
            <g>
              <Hand part="arm" />
              {HELD_HAND_BEHIND[kind as HandheldProp] ? <Hand part="fist" /> : null}
              <HeldProp kind={kind as HandheldProp} frame={40} fps={fps} seed={1} theme={THEME} />
              {HELD_HAND_BEHIND[kind as HandheldProp] ? null : <Hand part="fist" />}
            </g>
          ) : (
            <g>
              <rect
                x={-box.width / 2}
                y={-box.height}
                width={box.width}
                height={box.height}
                fill="none"
                stroke={time === "night" ? "#7FD1FF" : "#3A8DDE"}
                strokeWidth={1.5 / s}
                strokeDasharray={`${6 / s} ${4 / s}`}
              />
              <PropArt kind={kind as SceneProp} frame={40} fps={fps} seed={1} theme={THEME} time={time} />
            </g>
          )}
        </g>
        <text x={x0 + 20} y={40} fontSize={26} fontFamily={LABEL_FONT} fontWeight={700} fill={bg.text}>
          {held ? `held: ${kind}` : `${kind} · ${box.width}×${box.height} · ${PROP_LAYER[kind as SceneProp]}`}{" "}
          · {time}
        </text>
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <svg width={width} height={height}>
        {panel("day", 0)}
        {panel("night", half)}
      </svg>
    </AbsoluteFill>
  );
};

const DaySheet: React.FC = () => <SceneSheet time="day" />;
const NightSheet: React.FC = () => <SceneSheet time="night" />;
const MotionDay: React.FC = () => <MotionSheet time="day" />;

export const PropsPreviews: React.FC = () => (
  <>
    <Still id="Cartoon-Props-Sheet-Day" component={DaySheet} width={1920} height={1080} />
    <Still id="Cartoon-Props-Sheet-Night" component={NightSheet} width={1920} height={1080} />
    <Still id="Cartoon-Props-Held" component={HeldSheet} width={1920} height={1080} />
    <Composition
      id="Cartoon-Props-Motion"
      component={MotionDay}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={90}
    />
    <Composition
      id="Cartoon-Props-Zoom"
      component={ZoomSheet}
      width={1600}
      height={900}
      fps={30}
      durationInFrames={ZOOM.length}
    />
  </>
);
