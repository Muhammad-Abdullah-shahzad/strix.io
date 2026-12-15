import React from "react";
import { AbsoluteFill, Composition, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CARTOON_SETS, STAGE_X, THEMES, type CartoonSet, type Theme, type TimeOfDay } from "@strix/shared";
import type { Camera, SetProps } from "../types";
import { SetBackdrop, SetForeground, cameraTransform, suggestedStageMetrics } from "./index";

const TIMES: TimeOfDay[] = ["day", "sunset", "night"];
const THEME: Theme = THEMES[0]!;

/** Grey stand-ins at personPx on the ground line, so scale and the clean actors' band can be judged. */
const Ghosts: React.FC<{
  width: number;
  groundY: number;
  personPx: number;
  camera: Camera;
  height: number;
}> = ({ width, height, groundY, personPx, camera }) => {
  const p = personPx;
  const sw = Math.max(2, p / 100);
  const xs = Object.values(STAGE_X);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        transformOrigin: "50% 50%",
        transform: cameraTransform(camera, 1),
      }}
    >
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
      >
        {xs.map((fx, i) => {
          const x = fx * width;
          const k = i === 3 ? 0.62 : i === 1 ? 0.92 : 1;
          const h = p * k;
          const y = groundY;
          return (
            <g key={i} opacity={0.55} stroke="#2B2233" strokeWidth={sw} strokeLinejoin="round">
              <ellipse cx={x} cy={y} rx={h * 0.22} ry={h * 0.035} fill="#000" opacity={0.25} stroke="none" />
              <rect
                x={x - h * 0.1}
                y={y - h * 0.46}
                width={h * 0.08}
                height={h * 0.46}
                rx={h * 0.03}
                fill="#B9B4C2"
              />
              <rect
                x={x + h * 0.02}
                y={y - h * 0.46}
                width={h * 0.08}
                height={h * 0.46}
                rx={h * 0.03}
                fill="#B9B4C2"
              />
              <rect
                x={x - h * 0.15}
                y={y - h * 0.8}
                width={h * 0.3}
                height={h * 0.4}
                rx={h * 0.08}
                fill="#D9D5DF"
              />
              <circle cx={x} cy={y - h * 0.89} r={h * 0.11} fill="#ECE9F0" />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const Label: React.FC<{ text: string; width: number }> = ({ text, width }) => (
  <div
    style={{
      position: "absolute",
      left: 16,
      top: 12,
      padding: "6px 14px",
      borderRadius: 10,
      background: "rgba(0,0,0,0.55)",
      color: "#fff",
      fontFamily: "Inter, sans-serif",
      fontSize: Math.round(width / 36),
      fontWeight: 700,
    }}
  >
    {text}
  </div>
);

const Stage: React.FC<{
  set: CartoonSet;
  time: TimeOfDay;
  camera: Camera;
  absFrame: number;
  label?: string;
  ghosts?: boolean;
}> = ({ set, time, camera, absFrame, label, ghosts = true }) => {
  const { width, height, fps } = useVideoConfig();
  const { groundY, personPx } = suggestedStageMetrics(width, height);
  const props: SetProps = {
    set,
    time,
    width,
    height,
    groundY,
    personPx,
    camera,
    frame: absFrame,
    fps,
    absFrame,
    seed: 7,
    theme: THEME,
  };
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <SetBackdrop {...props} />
      {ghosts ? (
        <Ghosts width={width} height={height} groundY={groundY} personPx={personPx} camera={camera} />
      ) : null}
      <SetForeground {...props} />
      {label ? <Label text={label} width={Math.min(width, height)} /> : null}
    </AbsoluteFill>
  );
};

/** Gallery: frame n shows set ⌊n/3⌋ at time n mod 3 (render frames 0..53 as stills). */
const Gallery: React.FC = () => {
  const frame = useCurrentFrame();
  const set = CARTOON_SETS[Math.floor(frame / 3) % CARTOON_SETS.length]!;
  const time = TIMES[frame % 3]!;
  return (
    <Stage set={set} time={time} camera={{ x: 0, y: 0, zoom: 1 }} absFrame={120} label={`${set} · ${time}`} />
  );
};

type CameraPreviewProps = { set?: CartoonSet; time?: TimeOfDay; move?: "pan-zoom" | "static" };
const SEG = 90;

/** Camera test: each set for 3 s, panning −15% → +15% of the width while zooming 0.9 → 1.25. */
const CameraPreview: React.FC<CameraPreviewProps> = ({ set, time, move = "pan-zoom" }) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const i = Math.floor(frame / SEG);
  const local = frame % SEG;
  const s = set ?? CARTOON_SETS[i % CARTOON_SETS.length]!;
  const tod = time ?? TIMES[i % 3]!;
  const p = interpolate(local, [0, SEG - 1], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camera: Camera =
    move === "static"
      ? { x: 0, y: 0, zoom: 1 }
      : { x: (p * 2 - 1) * 0.15 * width, y: 0, zoom: 0.9 + 0.35 * p };
  return <Stage set={s} time={tod} camera={camera} absFrame={frame} label={`${s} · ${tod}`} />;
};

const sizes = [
  { tag: "9x16", width: 1080, height: 1920 },
  { tag: "16x9", width: 1920, height: 1080 },
  { tag: "1x1", width: 1080, height: 1080 },
] as const;

/** Studio previews for cartoon/sets. */
export const SetsPreviews: React.FC = () => (
  <>
    {sizes.map((s) => (
      <Composition
        key={`g${s.tag}`}
        id={`Cartoon-Sets-Gallery-${s.tag}`}
        component={Gallery}
        width={s.width}
        height={s.height}
        fps={30}
        durationInFrames={CARTOON_SETS.length * 3}
      />
    ))}
    {sizes.slice(0, 2).map((s) => (
      <Composition
        key={`c${s.tag}`}
        id={`Cartoon-Sets-Camera-${s.tag}`}
        component={CameraPreview}
        width={s.width}
        height={s.height}
        fps={30}
        durationInFrames={CARTOON_SETS.length * SEG}
        defaultProps={{} as CameraPreviewProps}
        calculateMetadata={({ props }) => ({ durationInFrames: props.set ? 150 : CARTOON_SETS.length * SEG })}
      />
    ))}
  </>
);
