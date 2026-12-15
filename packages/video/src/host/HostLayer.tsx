import React, { useId } from "react";
import { random, useVideoConfig } from "remotion";
import type { HostPose, Theme, WordTiming } from "@strix/shared";
import type { Layout, Rect } from "../layout";
import { alpha } from "../lib/color";
import { useSceneFrame } from "../lib/frame";
import { lerp, springAt, variantOf } from "../lib/motion";
import { Branch, Owl, OWL_BOX } from "./Owl";
import { IDLE, leftWingInFront, mixRig, poseRig, type Rig } from "./rig";

/** Frames the owl takes to move into a pose, and to settle back to idle before the next cut. */
const POSE_IN = 12;
const POSE_OUT = 9;

/**
 * Narration level 0..1 at an absolute frame: from the measured voice envelope when the engine
 * supplies one, otherwise syllable-ish pulses inside each spoken word.
 */
export function voiceLevelAt(
  absFrame: number,
  fps: number,
  levels: readonly number[] | null | undefined,
  words: readonly WordTiming[],
): number {
  if (levels && levels.length > 0) {
    const at = (f: number) => (levels[Math.max(0, Math.min(levels.length - 1, f))] ?? 0) / 100;
    return Math.min(1, at(absFrame) * 0.6 + at(absFrame - 1) * 0.25 + at(absFrame + 1) * 0.15);
  }
  const ms = (absFrame / fps) * 1000;
  const w = words.find((x) => ms >= x.startMs && ms < x.endMs);
  if (!w) return 0;
  const phase = (ms - w.startMs) / Math.max(1, w.endMs - w.startMs);
  const syllables = Math.max(1, Math.round(w.text.replace(/[^a-z]/gi, "").length / 3));
  return 0.25 + 0.55 * Math.abs(Math.sin(phase * Math.PI * syllables));
}

/** Blink amount (0 open … 1 closed) at an absolute frame: one blink every ~2.5–4.5 s, sometimes double. */
export function blinkAt(absFrame: number, fps: number, seed: number): number {
  const window = Math.round(fps * 3.4);
  const w = Math.floor(absFrame / window);
  let closed = 0;
  for (const k of [w - 1, w]) {
    if (k < 0) continue;
    const start = k * window + Math.floor(random(`blink:${seed}:${k}`) * (window - 10)) + 4;
    const starts = random(`blink2:${seed}:${k}`) < 0.25 ? [start, start + 9] : [start];
    for (const s of starts) {
      const d = absFrame - s;
      if (d >= 0 && d < 6) closed = Math.max(closed, [0.5, 1, 1, 0.6, 0.25, 0][d] ?? 0);
    }
  }
  return closed;
}

/** Slow idle gaze drift so the owl never looks frozen. */
const gazeDrift = (t: number, seed: number) => ({
  x: Math.sin(t * 0.41 + seed * 0.7) * 0.16 + Math.sin(t * 0.13 + seed) * 0.1,
  y: Math.sin(t * 0.33 + seed * 1.3) * 0.08,
});

export type HostFigureProps = {
  rig: Rig;
  theme: Theme;
  rect: Rect;
  layout: Layout;
  t: number;
  level: number;
  blink: number;
  leftWingFront: boolean;
  /** Entrance progress 0..1 (1 = settled). */
  enter?: number;
  /** Extra vertical offset in owl units (hops). */
  hop?: number;
};

/** Owl + branch + glow fitted into a rect. Shared by the video and the thumbnail. */
export const HostFigure: React.FC<HostFigureProps> = ({
  rig,
  theme,
  rect,
  layout,
  t,
  level,
  blink,
  leftWingFront,
  enter = 1,
  hop = 0,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const s = Math.min((rect.height * 0.97) / (OWL_BOX.feetY - 14), (rect.width * 0.92) / 360);
  const feetY = rect.y + rect.height - 10 * layout.scale - 16 * s;
  const cx = rect.x + rect.width / 2;
  const branchW = Math.min(rect.width * 0.94, 820 * s);
  const ox = cx - OWL_BOX.centerX * s;
  const oy = feetY - OWL_BOX.feetY * s;
  const lift = (1 - enter) * 140 + hop;
  return (
    <svg
      width={layout.width}
      height={layout.height}
      style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
    >
      <defs>
        <radialGradient id={`${uid}-glow`}>
          <stop offset="0%" stopColor={alpha(theme.accent, 0.26)} />
          <stop offset="55%" stopColor={alpha(theme.accent, 0.09)} />
          <stop offset="100%" stopColor={alpha(theme.accent, 0)} />
        </radialGradient>
      </defs>
      <g opacity={Math.min(1, enter * 1.6)}>
        <ellipse cx={cx} cy={feetY - 230 * s} rx={300 * s} ry={260 * s} fill={`url(#${uid}-glow)`} />
        <Branch x={cx - branchW / 2} y={feetY + 8 * s} width={branchW} s={s} theme={theme} />
        <g
          transform={`translate(${ox} ${oy + lift * s}) translate(${OWL_BOX.centerX * s} ${OWL_BOX.feetY * s}) scale(${s * (0.86 + 0.14 * enter)}) translate(${-OWL_BOX.centerX} ${-OWL_BOX.feetY})`}
        >
          <Owl
            rig={rig}
            theme={theme}
            t={t}
            level={level}
            blink={blink}
            leftWingFront={leftWingFront}
            id={uid}
          />
        </g>
      </g>
    </svg>
  );
};

/** The host for one scene: moves into the scene's pose, talks with the narration, settles before the cut. */
export const HostLayer: React.FC<{
  pose: HostPose;
  startFrame: number;
  durationInFrames: number;
  sceneIndex: number;
  isFirst: boolean;
  isLast: boolean;
  theme: Theme;
  layout: Layout;
  seed: number;
  words: readonly WordTiming[];
  voiceLevels: readonly number[] | null | undefined;
}> = ({
  pose,
  startFrame,
  durationInFrames,
  sceneIndex,
  isFirst,
  isLast,
  theme,
  layout,
  seed,
  words,
  voiceLevels,
}) => {
  const frame = useSceneFrame();
  const { fps } = useVideoConfig();
  if (!layout.host) return null;
  const abs = startFrame + frame;
  const t = abs / fps;
  const side = layout.orientation === "portrait" ? "up" : "left";
  const mirror = variantOf(seed, sceneIndex, "host-mirror", 2) === 1;
  const target = poseRig(pose, side, mirror);
  const into = springAt(frame, fps, isFirst ? 8 : 0, "snappy");
  const outOf = isLast ? 0 : lerp(frame, [durationInFrames - POSE_OUT, durationInFrames - 1], [0, 1]);
  const weight = Math.max(0, Math.min(1, into * (1 - outOf)));
  const rig = mixRig(IDLE, target, weight);
  const drift = gazeDrift(t, seed);
  rig.lookX += drift.x * (1 - weight * 0.7);
  rig.lookY += drift.y * (1 - weight * 0.7);
  const level = voiceLevelAt(abs, fps, voiceLevels, words);
  const blink = blinkAt(abs, fps, seed);
  const enter = isFirst ? springAt(frame, fps, 0, "pop") : 1;
  const hop =
    pose === "surprised"
      ? -Math.sin(Math.PI * Math.min(1, frame / Math.min(POSE_IN, durationInFrames))) * 26
      : 0;
  return (
    <HostFigure
      rig={rig}
      theme={theme}
      rect={layout.host}
      layout={layout}
      t={t}
      level={level}
      blink={blink}
      leftWingFront={leftWingInFront(pose)}
      enter={enter}
      hop={hop}
    />
  );
};
