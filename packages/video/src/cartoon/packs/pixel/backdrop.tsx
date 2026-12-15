/**
 * Pixel sets: SetBackdrop draws the place's parallax layers (sky 0.1 · far 0.3 · mid 0.6, interiors 0.75 ·
 * ground 1) on the actors' art-pixel grid, plus the small per-tick animations. Static layers are built once
 * per (set, time, frame size, ground line, person size, seed, accent) and kept as one path per colour.
 */
import React from "react";
import { AbsoluteFill } from "remotion";
import type { Camera, SetProps } from "../../types";
import { SKY } from "./palette";
import { PLACES, type Built, type Layers } from "./places";
import { gridPaths, Lru, PixelPaths, type PathPart } from "./raster";
import { makeCtx, makeGeo, type Geo } from "./setkit";
import { tickOf } from "./poses";
import type { Grid } from "./raster";

export const PIXEL_LAYER_DEPTH = { sky: 0.1, far: 0.3, mid: 0.6, ground: 1 } as const;
type LayerName = keyof Layers;
const ORDER: LayerName[] = ["sky", "far", "mid", "ground"];

type Entry = { geo: Geo; built: Built; paths: Partial<Record<LayerName, PathPart[]>>; key: string };
const CACHE = new Lru<Entry>(24);
const ANIM = new Lru<Partial<Record<LayerName, PathPart[]>>>(48);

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
  const geo = makeGeo(p.width, p.height, p.groundY, p.personPx);
  const ctx = makeCtx(geo, p.time, `${p.set}:${p.seed % 997}`, p.theme.accent, p.theme.accentAlt);
  const built = (PLACES[p.set] ?? PLACES.countryside)(ctx);
  const paths: Entry["paths"] = {};
  for (const n of [...ORDER, "fore", "glow"] as LayerName[]) {
    const g = built[n] as Grid | undefined;
    if (g) paths[n] = gridPaths(g);
  }
  return CACHE.set(key, { geo, built, paths, key });
}

function animOf(e: Entry, tick: number): Partial<Record<LayerName, PathPart[]>> {
  if (!e.built.anim) return {};
  const k = `${e.key}|${tick}`;
  const hit = ANIM.get(k);
  if (hit) return hit;
  const l = e.built.anim(tick);
  const out: Partial<Record<LayerName, PathPart[]>> = {};
  for (const n of Object.keys(l) as LayerName[]) {
    const g = l[n];
    if (g) out[n] = gridPaths(g);
  }
  return ANIM.set(k, out);
}

const camT = (cam: Camera, depth: number) => {
  const s = 1 + (cam.zoom - 1) * depth;
  return `scale(${s.toFixed(5)}) translate(${(-cam.x * depth).toFixed(2)}px, ${(-cam.y * depth).toFixed(2)}px)`;
};

const Layer: React.FC<{ geo: Geo; p: SetProps; depth: number; children: React.ReactNode }> = ({
  geo,
  p,
  depth,
  children,
}) => {
  const { P, x0, x1, y0, y1 } = geo;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: p.width,
        height: p.height,
        transformOrigin: "50% 50%",
        transform: camT(p.camera, depth),
      }}
    >
      <svg
        width={(x1 - x0) * P}
        height={(y1 - y0) * P}
        viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        style={{ position: "absolute", left: x0 * P, top: p.groundY + y0 * P, overflow: "visible" }}
      >
        {children}
      </svg>
    </div>
  );
};

export const PixelSetBackdrop: React.FC<SetProps> = (p) => {
  const e = entryOf(p);
  const tick = tickOf(p.absFrame, p.fps);
  const anim = animOf(e, tick);
  const depth = (n: LayerName) =>
    n === "far"
      ? (e.built.depth?.far ?? PIXEL_LAYER_DEPTH.far)
      : n === "mid"
        ? (e.built.depth?.mid ?? PIXEL_LAYER_DEPTH.mid)
        : n === "sky"
          ? PIXEL_LAYER_DEPTH.sky
          : PIXEL_LAYER_DEPTH.ground;
  const bg = SKY[p.time][SKY[p.time].length - 1];
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: bg }}>
      {ORDER.map((n) => {
        const st = e.paths[n];
        const an = anim[n];
        if (!st && !an) return null;
        return (
          <Layer key={n} geo={e.geo} p={p} depth={depth(n)}>
            {st ? <PixelPaths parts={st} /> : null}
            {an ? <PixelPaths parts={an} /> : null}
            {n === "mid" && e.paths.glow ? (
              <g opacity={p.time === "night" ? 0.32 : 0.2} style={{ mixBlendMode: "screen" }}>
                <PixelPaths parts={e.paths.glow} />
              </g>
            ) : null}
          </Layer>
        );
      })}
    </AbsoluteFill>
  );
};

/** The pixel sets keep the actors' band clear, so nothing is drawn in front of them. */
export const PixelSetForeground: React.FC<SetProps> = () => null;
