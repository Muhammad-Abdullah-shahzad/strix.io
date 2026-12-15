/**
 * Stick-story sets: 18 places × 3 times of day in a moody 2.5D flat-shaded style (dusk by default).
 * Layers and parallax depth (1 = the actors' plane): sky 0.1 · far 0.3 · mid 0.6 (interiors' wall 0.75) ·
 * ground 1 · foreground 1. Each layer is one SVG in frame px over a world box larger than the frame, so pans
 * and zooms never show an edge. Static geometry is built once per (set, time, size, seed, accent); ambient
 * motion (clouds of smoke, water shimmer, fireflies, gears) is a few elements per frame.
 */
import React from "react";
import { withEverydaySets } from "@strix/shared";
import { AbsoluteFill } from "remotion";
import type { CartoonSet } from "@strix/shared";
import type { Camera, SetProps } from "../../types";
import { Grads, mix, rnd } from "./draw";
import { type Builder, type Built, makeGeo, MOODS, type SC, wallTone, WALLS } from "./setkit";
import { classroom, factory, home, lab, office, palace } from "./sets_in";
import {
  ancientCity,
  battlefield,
  countryside,
  desert,
  forest,
  harbor,
  market,
  modernCity,
  mountains,
  ocean,
  space,
  village,
} from "./sets_out";

const BUILDERS: Record<CartoonSet, Builder> = withEverydaySets({
  "ancient-city": ancientCity,
  palace,
  battlefield,
  countryside,
  village,
  desert,
  ocean,
  harbor,
  forest,
  mountains,
  market,
  "modern-city": modernCity,
  office,
  classroom,
  lab,
  factory,
  space,
  home,
});

const INSIDE = new Set<CartoonSet>(["palace", "office", "classroom", "lab", "factory", "home"]);
const DEPTH = { sky: 0.1, far: 0.3, mid: 0.6, ground: 1, fore: 1 } as const;

/** CSS transform for a frame-sized box at parallax `depth` (origin at the frame centre), as in the flat sets. */
function cameraTransform(camera: Camera, depth: number): string {
  const s = 1 + (camera.zoom - 1) * depth;
  return `scale(${s.toFixed(5)}) translate(${(-camera.x * depth).toFixed(2)}px, ${(-camera.y * depth).toFixed(2)}px)`;
}

type Entry = { c: SC; b: Built; defs: React.ReactElement; bg: string; uid: string };
const CACHE = new Map<string, Entry>();

const hashStr = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};

function entryOf(p: SetProps): Entry {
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
  const inside = INSIDE.has(p.set);
  const uid = `sks${hashStr(key)}`;
  const g = new Grads(uid);
  const m = MOODS[p.time];
  let i = 0;
  const c: SC = {
    set: p.set,
    geo: makeGeo(p.width, p.height, p.groundY, p.personPx, inside),
    m,
    g,
    r: () => rnd(p.seed, i++, 17),
    seed: Math.abs(p.seed | 0) % 100000,
    accent: p.theme.accent,
    accent2: mix(p.theme.accentAlt, p.theme.accent, 0.3),
  };
  const b = (BUILDERS[p.set] ?? countryside)(c);
  const wall = WALLS[p.set];
  const bg = wall ? wallTone(c, wall.wall) : (m.sky[m.sky.length - 1]?.[1] ?? "#000000");
  const e: Entry = { c, b, defs: g.node(), bg, uid };
  CACHE.set(key, e);
  if (CACHE.size > 48) {
    const first = CACHE.keys().next().value;
    if (first !== undefined) CACHE.delete(first);
  }
  return e;
}

const Layer: React.FC<{ e: Entry; camera: Camera; depth: number; children: React.ReactNode }> = ({
  e,
  camera,
  depth,
  children,
}) => {
  const { geo } = e.c;
  const w = Math.ceil(geo.x1 - geo.x0);
  const h = Math.ceil(geo.y1 - geo.y0);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: geo.W,
        height: geo.H,
        transformOrigin: "50% 50%",
        transform: cameraTransform(camera, depth),
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`${geo.x0.toFixed(1)} ${geo.y0.toFixed(1)} ${w} ${h}`}
        style={{ position: "absolute", left: geo.x0, top: geo.y0, overflow: "hidden" }}
      >
        {e.defs}
        {children}
      </svg>
    </div>
  );
};

/** The place behind the actors: sky, far, middle and ground layers with parallax and ambient motion. */
export const StickSetBackdrop: React.FC<SetProps> = (p) => {
  const e = entryOf(p);
  const { b } = e;
  const a = b.anim ? b.anim(p.absFrame / Math.max(1, p.fps)) : {};
  const layer = (name: "sky" | "far" | "mid" | "ground", node: React.ReactNode, depth: number) =>
    node || a[name] ? (
      <Layer key={name} e={e} camera={p.camera} depth={depth}>
        {node}
        {a[name]}
      </Layer>
    ) : null;
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: e.bg }}>
      {layer("sky", b.sky, DEPTH.sky)}
      {layer("far", b.far, b.depth?.far ?? DEPTH.far)}
      {layer("mid", b.mid, b.depth?.mid ?? DEPTH.mid)}
      {layer("ground", b.ground, DEPTH.ground)}
    </AbsoluteFill>
  );
};

/** In front of the actors: edge-only foreground pieces, motes, and the vignette that frames the shot. */
export const StickSetForeground: React.FC<SetProps> = (p) => {
  const e = entryOf(p);
  const { b, c } = e;
  const a = b.anim ? b.anim(p.absFrame / Math.max(1, p.fps)) : {};
  const v = c.m.vignette;
  const vid = `${e.uid}vg`;
  const tone = c.m.time === "night" ? "#03061A" : c.m.time === "sunset" ? "#1A0820" : "#0A1A2A";
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      {b.fore || a.fore ? (
        <Layer e={e} camera={p.camera} depth={DEPTH.fore}>
          {b.fore}
          {a.fore}
        </Layer>
      ) : null}
      <svg width={p.width} height={p.height} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <radialGradient id={vid} cx="50%" cy="46%" r="75%">
            <stop offset="0.55" stopColor={tone} stopOpacity={0} />
            <stop offset="1" stopColor={tone} stopOpacity={v} />
          </radialGradient>
        </defs>
        <rect width={p.width} height={p.height} fill={`url(#${vid})`} />
      </svg>
    </AbsoluteFill>
  );
};
