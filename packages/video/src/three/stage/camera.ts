/**
 * 3D camera for a stage (pure maths, no React).
 *
 * The camera looks straight down -z (verticals stay vertical, like a cartoon stage) and uses a lens shift
 * (setViewOffset) to place the horizon and the stage centre where the 2D cartoon layout wants them:
 *   - an adult (PERSON_HEIGHT_M) standing on z = 0 is `personPx` tall,
 *   - feet stand on `groundY`,
 *   - the stage band (STAGE_X positions) spans the layout's band.
 * Moves (zoom, pan, focus) are slow, eased dolly/truck/pedestal moves that keep a pivot low on the actors'
 * bodies in place, so feet never sink into the caption band.
 */
import * as THREE from "three";
import { Easing } from "remotion";
import type { Stage } from "@strix/shared";
import type { StageBand, StageFrame } from "../../layout";
import { PERSON_HEIGHT_M } from "../types";

export type Rig = {
  width: number;
  height: number;
  /** Vertical field of view, degrees. */
  fov: number;
  x: number;
  y: number;
  z: number;
  /** View offset in px (lens shift). */
  offX: number;
  offY: number;
  /** Point the camera looks at; none: straight down -z (the stage camera). */
  look?: [number, number, number] | null;
  /** Near plane (m); close-ups need a small one. */
  near?: number;
};

export type StageCamera = {
  base: Rig;
  /** px per metre on the z = 0 plane at the base rig. */
  ppm: number;
  /** Screen x (px) of world x = 0 at the base rig. */
  axisPx: number;
  /** World x (m) of a screen x on the z = 0 plane at the base rig. */
  worldX: (px: number) => number;
};

/** Height (m) the pivot sits at: zooms keep it fixed on screen. */
const PIVOT_Y = 0.35;

/**
 * Base rig for a stage frame. `cameraBand`: the band the camera centres on (defaults to sf.band; a 16:9
 * overlay scene keeps the plain band so the set doesn't jump, and its actors stand in the left band).
 */
export function stageCamera(
  width: number,
  height: number,
  sf: StageFrame,
  cameraBand?: StageBand,
  horizon?: number,
): StageCamera {
  const portrait = height > width * 1.2;
  const landscape = width > height * 1.2;
  const fov = portrait ? 38 : landscape ? 30 : 34;
  const s = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const zs = (PERSON_HEIGHT_M * height) / (2 * sf.personPx);
  const z = zs / s;
  // Horizon: a little above the middle (sky for the overlay card and the scenery's skyline).
  const horizonPx = horizon ?? height * (portrait ? 0.43 : landscape ? 0.44 : 0.42);
  const y = ((sf.groundY - horizonPx) / (height / 2)) * zs;
  const band = cameraBand ?? sf.band;
  const axisPx = (band.x0 + band.x1) / 2;
  const ppm = sf.personPx / PERSON_HEIGHT_M;
  const base: Rig = {
    width,
    height,
    fov,
    x: 0,
    y,
    z,
    offX: width / 2 - axisPx,
    offY: height / 2 - horizonPx,
  };
  return { base, ppm, axisPx, worldX: (px) => (px - axisPx) / ppm };
}

const ease = Easing.bezier(0.42, 0, 0.4, 1);

/**
 * Dolly in by `m` (apparent zoom at the stage plane) keeping world point (px, PIVOT_Y, 0) still on screen,
 * then truck so that it sits `shiftPx` further along x.
 */
function dolly(b: Rig, m: number, pivotX: number, ppm: number, shiftPx = 0): Rig {
  const z = b.z / m;
  // Pedestal so the pivot's height on screen stays put.
  const y = PIVOT_Y + (b.y - PIVOT_Y) / m;
  // Truck so the pivot's x on screen stays put (plus the shift).
  const x = pivotX - (pivotX - b.x) / m - shiftPx / (ppm * m);
  return { ...b, x, y, z };
}

/** Rig at a frame for a stage camera move. focusX: world x of the speaker (focus). */
export function rigAt(
  kind: Stage["camera"],
  frame: number,
  durationInFrames: number,
  cam: StageCamera,
  focusX: number | null,
  centreX = 0,
): Rig {
  const t = ease(Math.max(0, Math.min(1, frame / Math.max(1, durationInFrames - 1))));
  const { base, ppm } = cam;
  switch (kind) {
    case "zoom-in":
      return dolly(base, 1 + 0.13 * t, centreX, ppm);
    case "zoom-out":
      return dolly(base, 1.14 - 0.14 * t, centreX, ppm);
    case "pan-left":
    case "pan-right": {
      const dir = kind === "pan-right" ? 1 : -1;
      const amp = base.width * 0.05;
      // Camera trucks right for pan-right: the world slides left, with real parallax.
      return dolly(base, 1.06, centreX, ppm, -dir * amp * (2 * t - 1));
    }
    case "focus": {
      const fx = focusX ?? centreX;
      const m = 1 + 0.17 * t;
      const sx = cam.axisPx + fx * ppm;
      const target = sx + (base.width / 2 - sx) * 0.65 * t;
      return dolly(base, m, fx, ppm, target - sx);
    }
    default:
      // "static": a barely-there push so the 3D never looks frozen.
      return dolly(base, 1 + 0.025 * t, centreX, ppm);
  }
}

/** Apply a rig to a three.js camera. */
export function applyRig(camera: THREE.PerspectiveCamera, r: Rig): void {
  camera.fov = r.fov;
  camera.aspect = r.width / r.height;
  camera.near = r.near ?? 0.25;
  camera.far = 600;
  camera.position.set(r.x, r.y, r.z);
  camera.rotation.set(0, 0, 0);
  if (r.look) camera.lookAt(r.look[0], r.look[1], r.look[2]);
  camera.setViewOffset(r.width, r.height, r.offX, r.offY, r.width, r.height);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

const projCam = new THREE.PerspectiveCamera();
const v = new THREE.Vector3();

/** World point → screen px for a rig (depth: distance in front of the camera, along its view axis). */
export function project(r: Rig, x: number, y: number, z: number): { x: number; y: number; depth: number } {
  applyRig(projCam, r);
  v.set(x, y, z).applyMatrix4(projCam.matrixWorldInverse);
  const depth = -v.z;
  v.applyMatrix4(projCam.projectionMatrix);
  return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height, depth };
}

/** px per metre at a distance from the camera. */
export const ppmAtDistance = (r: Rig, dist: number): number =>
  r.height / 2 / (Math.tan(THREE.MathUtils.degToRad(r.fov / 2)) * Math.max(0.05, dist));

/** World x (m) at the left and right frame edges on the plane z = 0 (straight stage camera). */
export function frameEdges(r: Rig): { left: number; right: number } {
  const ppm = ppmAtDistance(r, r.z);
  const axis = r.width / 2 - r.offX;
  return { left: r.x + (0 - axis) / ppm, right: r.x + (r.width - axis) / ppm };
}
