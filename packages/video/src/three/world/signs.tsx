/**
 * In-world signs, screens and billboards with bold (glowing) text. Textures are drawn in code on a
 * canvas (no image files) and cached by content.
 */
import React, { useMemo } from "react";
import * as THREE from "three";

export type SignSpec = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  text: string;
  /** Second, smaller line. */
  sub?: string;
  bg: string;
  fg: string;
  /** Glowing letters (neon / screen). */
  glow?: boolean;
  /** Rotation about y (radians); signs face +z. */
  ry?: number;
  /** Brightness multiplier (day signs a touch under white). */
  bright?: number;
};

const cache = new Map<string, THREE.CanvasTexture>();

function signTexture(s: SignSpec): THREE.CanvasTexture {
  const key = `${s.text}|${s.sub ?? ""}|${s.bg}|${s.fg}|${s.glow ? 1 : 0}|${(s.w / s.h).toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 512;
  const H = Math.max(64, Math.min(1024, Math.round((W * s.h) / s.w)));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d") as CanvasRenderingContext2D;
  g.fillStyle = s.bg;
  g.fillRect(0, 0, W, H);
  const border = Math.max(6, Math.round(Math.min(W, H) * 0.06));
  g.strokeStyle = s.fg;
  g.globalAlpha = 0.55;
  g.lineWidth = border * 0.5;
  g.strokeRect(border, border, W - border * 2, H - border * 2);
  g.globalAlpha = 1;
  const lines = s.sub ? 2 : 1;
  let px = Math.round((H - border * 4) / (lines === 2 ? 1.7 : 1.15));
  const font = (size: number) => `900 ${size}px "Anton", "Arial Black", Impact, sans-serif`;
  g.font = font(px);
  const maxW = W - border * 5;
  const tw = g.measureText(s.text).width;
  if (tw > maxW) px = Math.floor((px * maxW) / tw);
  g.font = font(px);
  g.textAlign = "center";
  g.textBaseline = "middle";
  const cy = lines === 2 ? H * 0.42 : H / 2 + px * 0.04;
  if (s.glow) {
    g.shadowColor = s.fg;
    g.shadowBlur = px * 0.35;
  }
  g.fillStyle = s.fg;
  g.fillText(s.text, W / 2, cy);
  if (s.glow) g.fillText(s.text, W / 2, cy);
  if (s.sub) {
    const sp = Math.round(px * 0.36);
    g.font = font(sp);
    g.shadowBlur = s.glow ? sp * 0.3 : 0;
    g.fillStyle = s.fg;
    g.globalAlpha = 0.85;
    g.fillText(s.sub, W / 2, H * 0.78);
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

const plane = new THREE.PlaneGeometry(1, 1);

const Sign: React.FC<{ s: SignSpec }> = ({ s }) => {
  const material = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ map: signTexture(s), fog: !s.glow, toneMapped: false });
    m.color.setScalar(s.bright ?? 1);
    return m;
  }, [s]);
  return (
    <mesh
      geometry={plane}
      material={material}
      position={[s.x, s.y, s.z]}
      rotation={[0, s.ry ?? 0, 0]}
      scale={[s.w, s.h, 1]}
    />
  );
};

export const Signs: React.FC<{ signs: readonly SignSpec[] }> = ({ signs }) => (
  <>
    {signs.map((s, i) => (
      <Sign key={i} s={s} />
    ))}
  </>
);
