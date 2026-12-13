import * as THREE from 'three';

// Canvas textures, built once and cached by key.
const cache = new Map<string, THREE.CanvasTexture>();
export const canvasTex = (
  key: string, w: number, h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
};

export const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
};

// soft seam border so plain boxes read as Roblox parts
export const seam = (g: CanvasRenderingContext2D, w: number, h: number, col: string, px = 6) => {
  g.strokeStyle = shade(col, 0.82);
  g.lineWidth = px;
  g.strokeRect(px / 2, px / 2, w - px, h - px);
};
