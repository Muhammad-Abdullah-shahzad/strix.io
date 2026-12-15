/**
 * cartoon-story sets: the place behind the actors (SetBackdrop) and a few things in front of them at the
 * frame edges (SetForeground). 18 places × 3 times of day, any frame shape, parallax camera, ambient motion.
 *
 * Layers and parallax depth (1 = moves with the actors):
 *   sky 0.1 · far 0.3 · middle 0.6 (interiors: back wall 0.75) · ground 1 · foreground 1
 * Each layer is one SVG in frame px, drawn over a world box larger than the frame so pans of ±15% of the
 * width and zoom 0.9–1.25 never show an edge. Static geometry is built once per (set, time, size, seed, theme).
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import type { Camera, SetProps } from "../types";
import { commonDefs, draw, type Drawn } from "./anim";
import { makeGeo, makePalette, makeRng, mixHex, type Geo } from "./kit";
import type { Ctx } from "./shapes";
import { SET_BUILDERS } from "./registry";
import type { Built } from "./types";

const INTERIOR_SETS = new Set<string>(["palace", "office", "classroom", "lab", "factory", "home"]);

export const LAYER_DEPTH = { sky: 0.1, far: 0.3, mid: 0.6, ground: 1, fore: 1 } as const;

/**
 * CSS transform for content at parallax `depth` (1 = the actors' plane), applied with
 * `transformOrigin: "50% 50%"` on a box the size of the frame. Screen = centre + s·(world − pan·depth − centre),
 * s = 1 + (zoom − 1)·depth. The stage should place actors and props with depth 1 so they stay glued to the ground.
 */
export function cameraTransform(camera: Camera, depth = 1): string {
  const s = 1 + (camera.zoom - 1) * depth;
  return `scale(${s.toFixed(5)}) translate(${(-camera.x * depth).toFixed(2)}px, ${(-camera.y * depth).toFixed(2)}px)`;
}

/**
 * How the set is lit, so the stage can tint actors and props to sit in it: multiply the actors by
 * `multiply` (CSS mix-blend-mode multiply overlay or SVG feColorMatrix) at `strength`, and use `rim`
 * for a subtle edge light. Day is neutral.
 */
export function setLighting(
  time: SetProps["time"],
  set?: SetProps["set"],
): { multiply: string; strength: number; rim: string } {
  const inside = set !== undefined && INTERIOR_SETS.has(set);
  if (time === "night")
    return inside
      ? { multiply: "#B8B4D0", strength: 0.3, rim: "#FFE2B0" }
      : { multiply: "#5A6AA8", strength: 0.45, rim: "#BFD0FF" };
  if (time === "sunset")
    return inside
      ? { multiply: "#FFE0C8", strength: 0.25, rim: "#FFD08A" }
      : { multiply: "#FFC7A0", strength: 0.35, rim: "#FFD08A" };
  return { multiply: "#FFFFFF", strength: 0, rim: "#FFFFFF" };
}

/* ---------------------------------------------------------------- build cache */

type Entry = { c: Ctx; b: Built; key: string };
const CACHE = new Map<string, Entry>();
const CACHE_MAX = 40;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

function getEntry(p: SetProps): Entry {
  const key = [
    p.set,
    p.time,
    p.width,
    p.height,
    Math.round(p.groundY),
    Math.round(p.personPx),
    p.seed,
    p.theme.accent,
    p.theme.accentAlt,
  ].join("|");
  const hit = CACHE.get(key);
  if (hit) return hit;
  const g = makeGeo(p.width, p.height, p.groundY, p.personPx);
  const c: Ctx = {
    set: p.set,
    time: p.time,
    g,
    P: makePalette(p.time, INTERIOR_SETS.has(p.set)),
    Po: makePalette(p.time),
    r: makeRng(p.set, p.seed),
    accent: p.theme.accent,
    accent2: mixHex(p.theme.accentAlt, p.theme.accent, 0.3),
    uid: `st${hash(key)}`,
  };
  const builder = SET_BUILDERS[p.set] ?? SET_BUILDERS.countryside;
  const entry: Entry = { c, b: builder(c), key };
  CACHE.set(key, entry);
  if (CACHE.size > CACHE_MAX) {
    const first = CACHE.keys().next().value;
    if (first !== undefined) CACHE.delete(first);
  }
  return entry;
}

/* ---------------------------------------------------------------- layers */

const Layer: React.FC<{
  g: Geo;
  camera: Camera;
  depth: number;
  bottom?: number;
  defs: React.ReactNode;
  children: React.ReactNode;
}> = ({ g, camera, depth, bottom, defs, children }) => {
  const w = Math.ceil(g.x1 - g.x0);
  const h = Math.ceil(Math.min(g.y1, bottom ?? g.y1) - g.y0);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: g.W,
        height: g.H,
        transformOrigin: "50% 50%",
        transform: cameraTransform(camera, depth),
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`${g.x0.toFixed(1)} ${g.y0.toFixed(1)} ${w} ${h}`}
        style={{ position: "absolute", left: g.x0, top: g.y0, overflow: "hidden" }}
      >
        {defs}
        {children}
      </svg>
    </div>
  );
};

const renderLayer = (
  e: Entry,
  d: Drawn | undefined,
  depth: number,
  camera: Camera,
  f: number,
  fps: number,
  name: string,
  bottom?: number,
) => {
  if (d === undefined) return null;
  return (
    <Layer key={name} g={e.c.g} camera={camera} depth={depth} bottom={bottom} defs={commonDefs(e.c)}>
      {draw(d, f, fps)}
    </Layer>
  );
};

/** The place behind the actors: sky, far, middle and ground layers with parallax and ambient motion. */
export const SetBackdrop: React.FC<SetProps> = (props) => {
  const e = getEntry(props);
  const { b } = e;
  const f = props.absFrame;
  const fps = props.fps;
  const cam = props.camera;
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: e.c.P.sky[2] }}>
      {renderLayer(e, b.sky, LAYER_DEPTH.sky, cam, f, fps, "sky", b.clip?.sky)}
      {renderLayer(e, b.far, b.depth?.far ?? LAYER_DEPTH.far, cam, f, fps, "far", b.clip?.far)}
      {renderLayer(e, b.mid, b.depth?.mid ?? LAYER_DEPTH.mid, cam, f, fps, "mid", b.clip?.mid)}
      {renderLayer(e, b.ground, LAYER_DEPTH.ground, cam, f, fps, "ground")}
    </AbsoluteFill>
  );
};

/** Near-camera elements in front of the actors, at the frame edges only (never the middle 70% of the width). */
export const SetForeground: React.FC<SetProps> = (props) => {
  const e = getEntry(props);
  if (!e.b.fore) return null;
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      {renderLayer(e, e.b.fore, LAYER_DEPTH.fore, props.camera, props.absFrame, props.fps, "fore")}
    </AbsoluteFill>
  );
};

/**
 * Recommended ground line and person size for a frame (the stage may use its own). Portrait leaves the
 * upper half for the overlay card and sky; landscape shows more of the place sideways.
 */
export function suggestedStageMetrics(width: number, height: number): { groundY: number; personPx: number } {
  const r = width / height;
  if (r < 0.85) return { groundY: Math.round(height * 0.8), personPx: Math.round(height * 0.24) };
  if (r > 1.2) return { groundY: Math.round(height * 0.86), personPx: Math.round(height * 0.4) };
  return { groundY: Math.round(height * 0.84), personPx: Math.round(height * 0.36) };
}
