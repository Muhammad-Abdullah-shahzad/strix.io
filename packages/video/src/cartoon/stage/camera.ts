/**
 * Camera moves (pure). Slow and eased over the whole scene. Zooms pivot low on the actors' bodies so the
 * feet barely move (they never sink into the caption band) while heads rise a little.
 */
import { Easing } from "remotion";
import type { Stage } from "@strix/shared";
import type { Camera } from "../types";

export type CameraContext = {
  width: number;
  height: number;
  groundY: number;
  personPx: number;
  /** World x the camera centres on for zooms (the stage band's centre). */
  centreX: number;
  /** World x of the speaker for "focus" (null: the centre). */
  focusX: number | null;
  /** Pan travel as a share of the frame width each way (smaller beside a side card). Default 0.045. */
  panAmp?: number;
  /** Screen x range the stage may use (e.g. left of a side card). Default: the whole width. */
  view?: { x0: number; x1: number };
  /** World x ranges to keep on screen (see StagePlan.keep); the move is limited to keep them. */
  keep?: { hard: { min: number; max: number }; soft: { min: number; max: number } } | null;
};

export const STATIC_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

const ease = Easing.bezier(0.42, 0, 0.4, 1);

/** Camera offset that keeps world point (fx, fy) at screen point (sx, sy) for a zoom. */
export function hold(
  fx: number,
  fy: number,
  sx: number,
  sy: number,
  zoom: number,
  w: number,
  h: number,
): Camera {
  const cx = w / 2;
  const cy = h / 2;
  return { x: fx - cx - (sx - cx) / zoom, y: fy - cy - (sy - cy) / zoom, zoom };
}

export function cameraAt(
  kind: Stage["camera"],
  frame: number,
  durationInFrames: number,
  ctx: CameraContext,
): Camera {
  if (kind === "static") return STATIC_CAMERA;
  return keepInView(rawCamera(kind, frame, durationInFrames, ctx), ctx);
}

/** Limit a camera so the standing actors stay in view (zoom capped to what fits, pan clamped). */
export function keepInView(cam: Camera, ctx: Pick<CameraContext, "width" | "keep" | "view">): Camera {
  const keep = ctx.keep;
  if (!keep) return cam;
  // Never push a standing actor out of the frame: cap the zoom to what fits, then clamp the pan (with a
  // margin around arms and props when that fits, else just the bodies).
  const w = ctx.width;
  const view = ctx.view ?? { x0: 0, x1: w };
  const fit = (view.x1 - view.x0) / Math.max(1, keep.hard.max - keep.hard.min);
  const zoom = Math.max(1, Math.min(cam.zoom, fit));
  const base =
    zoom === cam.zoom
      ? cam
      : { ...cam, zoom, y: (cam.y * (1 - 1 / zoom)) / Math.max(1e-6, 1 - 1 / cam.zoom) };
  const bounds = (r: { min: number; max: number }, m: number) => ({
    hi: r.min - w / 2 - (view.x0 + m - w / 2) / zoom,
    lo: r.max - w / 2 - (view.x1 - m - w / 2) / zoom,
  });
  let b = bounds(keep.soft, w * 0.03);
  if (b.lo > b.hi) b = bounds(keep.hard, 0);
  const x = b.lo <= b.hi ? Math.min(b.hi, Math.max(b.lo, base.x)) : (b.lo + b.hi) / 2;
  return { ...base, x };
}

function rawCamera(
  kind: Stage["camera"],
  frame: number,
  durationInFrames: number,
  ctx: CameraContext,
): Camera {
  const t = ease(Math.max(0, Math.min(1, frame / Math.max(1, durationInFrames - 1))));
  const { width: w, height: h, groundY, personPx, centreX } = ctx;
  const pivotY = groundY - personPx * 0.2;
  const zoomAbout = (zoom: number, px: number) => hold(px, pivotY, px, pivotY, zoom, w, h);
  switch (kind) {
    case "zoom-in":
      return zoomAbout(1 + 0.12 * t, centreX);
    case "zoom-out":
      return zoomAbout(1.13 - 0.13 * t, centreX);
    case "pan-left":
    case "pan-right": {
      const amp = w * (ctx.panAmp ?? 0.045);
      const dir = kind === "pan-right" ? 1 : -1;
      const base = zoomAbout(1.06, centreX);
      return { ...base, x: base.x + dir * amp * (2 * t - 1) };
    }
    case "focus": {
      const fx = ctx.focusX ?? centreX;
      const zoom = 1 + 0.16 * t;
      // The subject drifts most of the way toward the centre of the stage (not all: the edges stay put).
      const sx = fx + (centreX - fx) * 0.65 * t;
      return hold(fx, pivotY, sx, pivotY, zoom, w, h);
    }
    default:
      return STATIC_CAMERA;
  }
}

/** World point → screen point. */
export const toScreen = (cam: Camera, w: number, h: number, x: number, y: number) => ({
  x: (x - w / 2 - cam.x) * cam.zoom + w / 2,
  y: (y - h / 2 - cam.y) * cam.zoom + h / 2,
});

/** Screen point → world point. */
export const toWorld = (cam: Camera, w: number, h: number, sx: number, sy: number) => ({
  x: (sx - w / 2) / cam.zoom + w / 2 + cam.x,
  y: (sy - h / 2) / cam.zoom + h / 2 + cam.y,
});

/** SVG transform that applies the camera to world coordinates. */
export const cameraTransform = (cam: Camera, w: number, h: number) =>
  `translate(${w / 2} ${h / 2}) scale(${cam.zoom}) translate(${-w / 2 - cam.x} ${-h / 2 - cam.y})`;
