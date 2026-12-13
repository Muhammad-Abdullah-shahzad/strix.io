/**
 * Materials per look, created once and shared (module-level caches: a material is cheap to keep and
 * recompiling shaders per scene is not).
 *   blocky:  MeshLambertMaterial (flat boxes, toy-bright)
 *   lowpoly: MeshLambertMaterial with flatShading (faceted)
 *   toon:    MeshToonMaterial with a 3-step gradient made in code
 */
import * as THREE from "three";
import type { Look3D } from "../types";

let toonRamp: THREE.DataTexture | null = null;

/** 3-band ramp for MeshToonMaterial (generated, no image file). */
export function toonGradient(): THREE.DataTexture {
  if (!toonRamp) {
    const steps = [92, 176, 255];
    const data = new Uint8Array(steps.length * 4);
    steps.forEach((v, i) => {
      data[i * 4] = v;
      data[i * 4 + 1] = v;
      data[i * 4 + 2] = v;
      data[i * 4 + 3] = 255;
    });
    toonRamp = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
    toonRamp.minFilter = THREE.NearestFilter;
    toonRamp.magFilter = THREE.NearestFilter;
    toonRamp.generateMipmaps = false;
    toonRamp.colorSpace = THREE.NoColorSpace;
    toonRamp.needsUpdate = true;
  }
  return toonRamp;
}

const SOLID = new Map<string, THREE.Material>();

/** Lit, vertex-coloured material for a look. */
export function solidMaterial(
  look: Look3D,
  opts: { flat?: boolean; transparent?: boolean; opacity?: number; side?: THREE.Side } = {},
): THREE.Material {
  const key = `${look}:${opts.flat ? 1 : 0}:${opts.transparent ? (opts.opacity ?? 1) : 0}:${opts.side ?? 0}`;
  let m = SOLID.get(key);
  if (!m) {
    const common = {
      vertexColors: true,
      transparent: Boolean(opts.transparent),
      opacity: opts.opacity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      depthWrite: !opts.transparent,
    };
    if (look === "toon") m = new THREE.MeshToonMaterial({ ...common, gradientMap: toonGradient() });
    else
      m = new THREE.MeshLambertMaterial({ ...common, flatShading: look === "lowpoly" || Boolean(opts.flat) });
    SOLID.set(key, m);
  }
  return m;
}

const GLOW = new Map<string, THREE.Material>();

/** Unlit vertex-coloured material (windows at night, screens, flames, lamps). */
export function glowMaterial(
  opts: { transparent?: boolean; opacity?: number; additive?: boolean; fog?: boolean } = {},
): THREE.Material {
  const key = `${opts.transparent ? 1 : 0}:${opts.opacity ?? 1}:${opts.additive ? 1 : 0}:${opts.fog === false ? 0 : 1}`;
  let m = GLOW.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: Boolean(opts.transparent || opts.additive),
      opacity: opts.opacity ?? 1,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !(opts.transparent || opts.additive),
      fog: opts.fog !== false,
      toneMapped: false,
    });
    GLOW.set(key, m);
  }
  return m;
}

/** A lit material in one colour (clouds, smoke, water). */
export function plainMaterial(
  look: Look3D,
  color: string,
  opts: {
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    flat?: boolean;
  } = {},
): THREE.Material {
  const common = {
    color: new THREE.Color(color),
    emissive: new THREE.Color(opts.emissive ?? "#000000"),
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1,
    depthWrite: !opts.transparent,
  };
  if (look === "toon") return new THREE.MeshToonMaterial({ ...common, gradientMap: toonGradient() });
  return new THREE.MeshLambertMaterial({ ...common, flatShading: look === "lowpoly" || Boolean(opts.flat) });
}
