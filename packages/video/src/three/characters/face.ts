/**
 * Faces: canvas-drawn decals in two layers, so expression, blink and lip sync only redraw what changes:
 *   upper: eyes, brows, sweat, shock lines, tears (expression × blink × gaze)
 *   lower: mouth, blush, stubble (expression × mouth openness)
 * Each layer is cached and 1024 px wide, sharp enough for a face filling 40% of a frame.
 *   blocky:  flat planes on the cube head's front face; the owner's face library (glossy outlined eyes,
 *            thick brows, D smiles, gritted teeth, O mouths, sweat drops, tears; blink = closed arcs or a
 *            skin-coloured eyelid patch)
 *   lowpoly: faceted sphere patches aligned with the head's facets
 *   toon:    smooth sphere patches, big eyes with irises and highlights
 * Deterministic: blink and mouth are quantised; nothing is drawn twice.
 */
import * as THREE from "three";
import type { Expression } from "@strix/shared";
import type { Look3D } from "../types";
import { clamp, geom } from "./parts";

export const INK = "#2B2233";
const MOUTH_IN = "#5B1F2A";
const TONGUE = "#E2716F";

export type FaceVariant = "person" | "owl" | "dog" | "cat" | "bird";
export type FaceLayer = "upper" | "lower";

type Spec = {
  browY: number;
  browTilt: number;
  browAsym: number;
  eyeOpen: number;
  smile: number;
  eyeScale: number;
  pupil: number;
  mouth: "smile" | "grin" | "flat" | "frown" | "o" | "smirk" | "wavy";
  curve: number;
  width: number;
  open: number;
  blush: number;
};

export const EXPR: Record<Expression, Spec> = {
  neutral: {
    browY: 0,
    browTilt: 0,
    browAsym: 0,
    eyeOpen: 1,
    smile: 0,
    eyeScale: 1,
    pupil: 1,
    mouth: "smile",
    curve: 0.3,
    width: 0.75,
    open: 0,
    blush: 0,
  },
  happy: {
    browY: 0.2,
    browTilt: 6,
    browAsym: 0,
    eyeOpen: 1,
    smile: 0.34,
    eyeScale: 1,
    pupil: 1,
    mouth: "grin",
    curve: 1,
    width: 1.05,
    open: 0.32,
    blush: 0.6,
  },
  sad: {
    browY: 0.1,
    browTilt: 24,
    browAsym: 0,
    eyeOpen: 0.78,
    smile: 0,
    eyeScale: 1,
    pupil: 1,
    mouth: "frown",
    curve: -0.9,
    width: 0.75,
    open: 0,
    blush: 0,
  },
  angry: {
    browY: -0.3,
    browTilt: -26,
    browAsym: 0,
    eyeOpen: 0.82,
    smile: 0.08,
    eyeScale: 1,
    pupil: 0.85,
    mouth: "flat",
    curve: -0.45,
    width: 0.9,
    open: 0,
    blush: 0,
  },
  surprised: {
    browY: 0.6,
    browTilt: 6,
    browAsym: 0,
    eyeOpen: 1,
    smile: 0,
    eyeScale: 1.2,
    pupil: 0.72,
    mouth: "o",
    curve: 0,
    width: 0.6,
    open: 0.4,
    blush: 0,
  },
  worried: {
    browY: 0.28,
    browTilt: 22,
    browAsym: 0,
    eyeOpen: 0.95,
    smile: 0,
    eyeScale: 1.04,
    pupil: 0.9,
    mouth: "wavy",
    curve: -0.4,
    width: 0.7,
    open: 0,
    blush: 0,
  },
  smug: {
    browY: 0.05,
    browTilt: -8,
    browAsym: 0.4,
    eyeOpen: 0.56,
    smile: 0.12,
    eyeScale: 1,
    pupil: 1,
    mouth: "smirk",
    curve: 0.8,
    width: 0.9,
    open: 0,
    blush: 0.25,
  },
};

/** Design-space layout for the round looks (units: 256 = the patch height; x squeezed by `sx` so circles stay round). */
type Layout = {
  sx: number;
  eyeX: number;
  eyeY: number;
  rx: number;
  ry: number;
  browGap: number;
  browLen: number;
  browW: number;
  mouthY: number;
  mouthW: number;
  line: number;
  sclera: boolean;
  /** Design y where the upper layer ends and the lower one starts. */
  split: number;
};

const LAYOUT: Record<Look3D, Layout> = {
  // Blocky numbers are only used for anchors (glasses, beard); its face is drawn by paintBlocky in 512 space.
  blocky: {
    sx: 1,
    eyeX: 44,
    eyeY: 119,
    rx: 20,
    ry: 26,
    browGap: 15,
    browLen: 40,
    browW: 11,
    mouthY: 172,
    mouthW: 82,
    line: 9,
    sclera: true,
    split: 153.6,
  },
  lowpoly: {
    sx: 1.13,
    eyeX: 37,
    eyeY: 96,
    rx: 13,
    ry: 17,
    browGap: 13,
    browLen: 34,
    browW: 9,
    mouthY: 178,
    mouthW: 56,
    line: 7,
    sclera: false,
    split: 128,
  },
  toon: {
    sx: 0.76,
    eyeX: 54,
    eyeY: 120,
    rx: 25,
    ry: 31,
    browGap: 14,
    browLen: 36,
    browW: 10,
    mouthY: 196,
    mouthW: 64,
    line: 6,
    sclera: true,
    split: 168,
  },
};
export const LAYOUT_PUBLIC: Readonly<Record<Look3D, Readonly<Layout>>> = LAYOUT;

/** The sphere patch under the round looks' decals (degrees; head-sphere space). */
export const SHELL = {
  toon: { phi0: 30, phiLen: 120, th0: 40, thLen: 95 },
  lowpoly: { phi0: 36, phiLen: 108, th0: (180 / 7) * 2, thLen: (180 / 7) * 4 },
} as const;

/** Decal geometry for one layer. Blocky: a unit plane (scale it to the face). Round looks: a unit-sphere patch. */
export function faceShell(look: Look3D, layer: FaceLayer): THREE.BufferGeometry {
  if (look === "blocky") return geom("face-plane", () => new THREE.PlaneGeometry(1, 1));
  const L = LAYOUT[look];
  const s = SHELL[look];
  const D = Math.PI / 180;
  const y0 = layer === "upper" ? 0 : L.split;
  const y1 = layer === "upper" ? L.split : 256;
  const th0 = s.th0 + (y0 / 256) * s.thLen;
  const thLen = ((y1 - y0) / 256) * s.thLen;
  return geom(`face-shell|${look}|${layer}`, () =>
    look === "toon"
      ? new THREE.SphereGeometry(
          0.506,
          24,
          Math.max(4, Math.round(thLen / 5)),
          s.phi0 * D,
          s.phiLen * D,
          th0 * D,
          thLen * D,
        )
      : new THREE.SphereGeometry(
          0.512,
          3,
          Math.round(thLen / (180 / 7)),
          s.phi0 * D,
          s.phiLen * D,
          th0 * D,
          thLen * D,
        ),
  );
}

/** Blocky: where the upper face layer ends (fraction of the face height from the top). */
export const BLOCKY_SPLIT = 0.6;

/**
 * Blocky decal for one layer: the front of a rounded box (W × H × D, edge radius r, centred at the origin)
 * between its layer's fractions of the face height, wrapped over the rounded edges, UVs 0..1 over the band.
 */
export function blockyFaceBand(
  W: number,
  H: number,
  D: number,
  r: number,
  layer: FaceLayer,
): THREE.BufferGeometry {
  const f = (v: number) => v.toFixed(4);
  return geom(`face-band|${f(W)}|${f(H)}|${f(D)}|${f(r)}|${layer}`, () => {
    const y0 = layer === "upper" ? 0 : BLOCKY_SPLIT;
    const y1 = layer === "upper" ? BLOCKY_SPLIT : 1;
    const nx = 40;
    const ny = Math.max(6, Math.round(40 * (y1 - y0)));
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const hx = W / 2 - r;
    const hy = H / 2 - r;
    for (let j = 0; j <= ny; j++) {
      const fy = y0 + ((y1 - y0) * j) / ny;
      const y = H / 2 - fy * H;
      for (let i = 0; i <= nx; i++) {
        const x = -W / 2 + (W * i) / nx;
        let dx = Math.max(0, Math.abs(x) - hx);
        let dy = Math.max(0, Math.abs(y) - hy);
        const dist = Math.hypot(dx, dy);
        const lim = r * 0.995;
        if (dist > lim) {
          dx *= lim / dist;
          dy *= lim / dist;
        }
        const dz = Math.sqrt(Math.max(0, r * r - dx * dx - dy * dy));
        const n = new THREE.Vector3(Math.sign(x) * dx, Math.sign(y) * dy, r > 0 ? dz : 1).normalize();
        const px = Math.sign(x) * (Math.min(Math.abs(x), hx) + dx);
        const py = Math.sign(y) * (Math.min(Math.abs(y), hy) + dy);
        const pz = D / 2 - r + dz;
        pos.push(px + n.x * 0.0015, py + n.y * 0.0015, pz + n.z * 0.0015);
        nor.push(n.x, n.y, n.z);
        uv.push(i / nx, 1 - j / ny);
      }
    }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i;
        const b = a + 1;
        const c = a + nx + 1;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  });
}

export type FaceKey = {
  look: Look3D;
  variant: FaceVariant;
  expression: Expression;
  /** 0 open .. 1 closed. */
  blink: number;
  /** Mouth openness 0..1 (on top of the expression). */
  mouth: number;
  lookX: number;
  lookY: number;
  brow: string;
  iris: string;
  /** Skin colour (eyelid patches). */
  skin: string;
  /** Stubble tint (hair colour) or null. */
  stubble: string | null;
  /** Extra brow raise from the action (-1..1). */
  browAdd: number;
  /** Eyelashes (feminine characters). */
  lashes: boolean;
};

const texCache = new Map<string, THREE.CanvasTexture>();
const q = (v: number, steps: number) => Math.round(clamp(v) * steps) / steps;

/** Effective (quantised) mouth openness for a key. */
export const mouthLevel = (k: FaceKey) => {
  const spec = EXPR[k.expression];
  return q(clamp(spec.open + k.mouth * (1 - spec.open * 0.4)), 4);
};

export function faceTexture(k: FaceKey, layer: FaceLayer): THREE.CanvasTexture {
  const blinkQ = q(k.blink, 2);
  const mouthQ = mouthLevel(k);
  const lx = Math.round(clamp(k.lookX, -1, 1));
  const ly = Math.round(clamp(k.lookY, -1, 1));
  const browQ = Math.round(clamp(k.browAdd, -1, 1) * 2) / 2;
  const key =
    layer === "upper"
      ? `U|${k.look}|${k.variant}|${k.expression}|${blinkQ}|${lx}|${ly}|${k.brow}|${k.iris}|${k.skin}|${browQ}|${k.lashes ? 1 : 0}`
      : `L|${k.look}|${k.variant}|${k.expression}|${mouthQ}|${k.stubble ?? ""}|${k.skin}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  if (k.look === "blocky") {
    const y0 = layer === "upper" ? 0 : BLOCKY_SPLIT;
    const y1 = layer === "upper" ? BLOCKY_SPLIT : 1;
    canvas.width = 1024;
    canvas.height = Math.round((y1 - y0) * 1024);
    ctx.scale(2, 2);
    ctx.translate(0, -y0 * 512);
    if (k.variant === "person") paintBlocky(ctx, k, layer, blinkQ, mouthQ, lx, ly, browQ);
    else paintBlockyAnimal(ctx, k, layer, blinkQ, mouthQ, lx, ly);
  } else {
    const L = LAYOUT[k.look];
    const y0 = layer === "upper" ? 0 : L.split;
    const y1 = layer === "upper" ? L.split : 256;
    canvas.width = 1024;
    canvas.height = Math.round((y1 - y0) * 4);
    ctx.scale(4, 4);
    ctx.translate(0, -y0);
    paintRound(ctx, k, layer, EXPR[k.expression], blinkQ, mouthQ, lx, ly, browQ);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  texCache.set(key, tex);
  return tex;
}

/* ================= Blocky: the owner's face library, adapted ================= */

const B_INK = "#2b2b36";
const B_MOUTH = "#6e2232";
const B_TONGUE = "#f07c93";

function paintBlocky(
  g: CanvasRenderingContext2D,
  k: FaceKey,
  layer: FaceLayer,
  blink: number,
  m: number,
  lx: number,
  ly: number,
  browAdd: number,
) {
  const upper = layer === "upper";
  const e = k.expression;
  const brow = k.brow;
  const skin = k.skin;
  g.lineCap = "round";
  g.lineJoin = "round";
  // Features fill the face: wider eyes and mouths read from far away.
  g.translate(0, 26);
  g.translate(256, 300);
  g.scale(1.32, 1.12);
  g.translate(-256, -300);
  const Lx = 170;
  const Rx = 342;
  const EY = 222;
  const px = lx * 7;
  const py = -ly * 6;
  const by = -browAdd * 10;

  const eye = (x: number, rx = 30, ry = 42, ox = 0, oy = 4, pr = 20) => {
    g.fillStyle = "#ffffff";
    g.strokeStyle = B_INK;
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(x, EY, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.save();
    g.beginPath();
    g.ellipse(x, EY, rx - 3, ry - 3, 0, 0, Math.PI * 2);
    g.clip();
    const cx = x + ox + px;
    const cy = EY + oy + py;
    g.fillStyle = k.variant === "person" ? B_INK : "#2a2423";
    g.beginPath();
    g.ellipse(cx, cy, pr, pr * 1.18, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(cx + pr * 0.38, cy - pr * 0.45, pr * 0.34, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(cx - pr * 0.35, cy + pr * 0.42, pr * 0.16, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  const dotEye = (x: number, rx = 19, ry = 28) => {
    const cx = x + px * 0.6;
    const cy = EY + py * 0.6;
    g.fillStyle = B_INK;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(cx + rx * 0.3, cy - ry * 0.36, rx * 0.36, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(cx - rx * 0.3, cy + ry * 0.36, rx * 0.15, 0, Math.PI * 2);
    g.fill();
  };
  const arcEye = (x: number, up: boolean, w = 30, lw = 12) => {
    g.strokeStyle = B_INK;
    g.lineWidth = lw;
    g.beginPath();
    if (up) g.arc(x, EY + 18, w, 1.12 * Math.PI, 1.88 * Math.PI);
    else g.arc(x, EY - 10, w, 0.12 * Math.PI, 0.88 * Math.PI);
    g.stroke();
  };
  const brow2 = (x: number, y: number, tilt: number, w = 40, lw = 15, arch = 10) => {
    g.strokeStyle = brow;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(x - w, y + tilt + by);
    g.quadraticCurveTo(x, y - arch + by, x + w, y - tilt + by);
    g.stroke();
  };
  /** Half-closed eyelid: a skin patch over the top of the eye and a lid line. */
  const lid = (x: number, rx: number, ry: number, frac: number) => {
    const yl = EY - ry + 2 * ry * frac;
    g.fillStyle = skin;
    g.fillRect(x - rx - 8, EY - ry - 10, rx * 2 + 16, yl - (EY - ry - 10));
    g.strokeStyle = B_INK;
    g.lineWidth = 9;
    const half = rx * Math.sqrt(Math.max(0, 1 - ((yl - EY) / ry) ** 2));
    g.beginPath();
    g.moveTo(x - half - 3, yl);
    g.lineTo(x + half + 3, yl);
    g.stroke();
  };
  const lashes = (x: number, s: number, ry: number) => {
    if (!k.lashes) return;
    g.strokeStyle = B_INK;
    g.lineWidth = 6;
    for (const i of [0, 1]) {
      g.beginPath();
      g.moveTo(x + s * 22, EY - ry * 0.7 + i * 10);
      g.lineTo(x + s * (40 - i * 4), EY - ry * 0.95 + i * 6);
      g.stroke();
    }
  };
  const blush = (a = 0.45) => {
    g.fillStyle = `rgba(255,110,130,${a})`;
    for (const x of [118, 394]) {
      g.beginPath();
      g.ellipse(x, 300, 34, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  const openMouth = (cx: number, cy: number, w: number, h: number, teeth = true, tg = true) => {
    g.fillStyle = B_MOUTH;
    g.strokeStyle = B_INK;
    g.lineWidth = 7;
    g.beginPath();
    g.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.save();
    g.beginPath();
    g.ellipse(cx, cy, w - 3, h - 3, 0, 0, Math.PI * 2);
    g.clip();
    if (teeth) {
      g.fillStyle = "#ffffff";
      g.fillRect(cx - w, cy - h, w * 2, h * 0.32);
    }
    if (tg) {
      g.fillStyle = B_TONGUE;
      g.beginPath();
      g.ellipse(cx, cy + h * 0.75, w * 0.62, h * 0.45, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  };
  const dMouth = (cx: number, top: number, w: number, depth: number) => {
    g.fillStyle = B_MOUTH;
    g.strokeStyle = B_INK;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx - w, top);
    g.quadraticCurveTo(cx, top + depth * 2, cx + w, top);
    g.closePath();
    g.fill();
    g.stroke();
    g.save();
    g.clip();
    g.fillStyle = "#ffffff";
    g.fillRect(cx - w, top, w * 2, depth * 0.34);
    g.fillStyle = B_TONGUE;
    g.beginPath();
    g.ellipse(cx, top + depth * 1.05, w * 0.5, depth * 0.38, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  const shockLines = () => {
    g.strokeStyle = "rgba(70,90,170,0.55)";
    g.lineWidth = 7;
    for (const x of [210, 256, 302]) {
      g.beginPath();
      g.moveTo(x, 70);
      g.lineTo(x, 120);
      g.stroke();
    }
  };
  const tears = (wide: number, len: number, both = true) => {
    g.fillStyle = "rgba(110,190,255,0.9)";
    g.strokeStyle = "#4a9be0";
    g.lineWidth = 4;
    for (const x of both ? [Lx, Rx] : [Rx]) {
      g.beginPath();
      g.moveTo(x - wide / 2, EY + 22);
      g.quadraticCurveTo(x - wide, EY + len * 0.6, x - wide * 0.8, EY + len);
      g.lineTo(x + wide * 0.8, EY + len);
      g.quadraticCurveTo(x + wide, EY + len * 0.6, x + wide / 2, EY + 22);
      g.closePath();
      g.fill();
      g.stroke();
    }
  };
  const sweat = () => {
    g.fillStyle = "#a9dcff";
    g.strokeStyle = "#5ea6df";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(404, 104);
    g.quadraticCurveTo(438, 168, 404, 182);
    g.quadraticCurveTo(370, 168, 404, 104);
    g.fill();
    g.stroke();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(396, 158, 6, 0, Math.PI * 2);
    g.fill();
  };
  const stubble = () => {
    if (!k.stubble) return;
    g.save();
    g.fillStyle = k.stubble;
    g.globalAlpha = 0.22;
    g.beginPath();
    g.ellipse(256, 372, 150, 96, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.55;
    for (let i = 0; i < 160; i++) {
      const a = (i * 137.5 * Math.PI) / 180;
      const r = Math.sqrt(i / 160);
      const x = 256 + Math.cos(a) * r * 140;
      const y = 380 + Math.sin(a) * r * 80;
      if (y < 300) continue;
      g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    g.restore();
  };

  if (upper) {
    // Blink: closed arcs. Half blink: eyelid patches over the open eyes.
    const closed = blink >= 0.99 && e !== "surprised";
    const half = blink > 0.01 && blink < 0.99;
    switch (e) {
      case "surprised": {
        shockLines();
        eye(Lx, 46, 54, 0, 0, 13);
        eye(Rx, 46, 54, 0, 0, 13);
        if (blink > 0.01) {
          lid(Lx, 46, 54, blink * 0.9);
          lid(Rx, 46, 54, blink * 0.9);
        }
        brow2(Lx, 120, 14, 42, 15, 22);
        brow2(Rx, 120, -14, 42, 15, 22);
        lashes(Lx, -1, 54);
        lashes(Rx, 1, 54);
        sweat();
        break;
      }
      case "angry": {
        if (closed) {
          arcEye(Lx, false, 26, 11);
          arcEye(Rx, false, 26, 11);
        } else {
          eye(Lx, 32, 30, 4, 6, 15);
          eye(Rx, 32, 30, -4, 6, 15);
          g.fillStyle = skin;
          g.beginPath();
          g.moveTo(120, 150);
          g.lineTo(212, 150);
          g.lineTo(212, 228);
          g.lineTo(120, 196);
          g.fill();
          g.beginPath();
          g.moveTo(392, 150);
          g.lineTo(300, 150);
          g.lineTo(300, 228);
          g.lineTo(392, 196);
          g.fill();
          if (half) {
            lid(Lx, 32, 30, 0.6);
            lid(Rx, 32, 30, 0.6);
          }
        }
        g.strokeStyle = brow;
        g.lineWidth = 20;
        g.beginPath();
        g.moveTo(120, 164 + by);
        g.lineTo(222, 206 + by);
        g.moveTo(392, 164 + by);
        g.lineTo(290, 206 + by);
        g.stroke();
        g.strokeStyle = "#d9384b";
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(392, 70);
        g.lineTo(412, 92);
        g.moveTo(426, 70);
        g.lineTo(406, 92);
        g.moveTo(392, 108);
        g.lineTo(412, 86);
        g.moveTo(426, 108);
        g.lineTo(406, 86);
        g.stroke();
        break;
      }
      case "sad": {
        if (closed) {
          arcEye(Lx, false, 30, 12);
          arcEye(Rx, false, 30, 12);
        } else {
          eye(Lx, 32, 40, 0, 12, 19);
          eye(Rx, 32, 40, 0, 12, 19);
          lid(Lx, 32, 40, half ? 0.65 : 0.3);
          lid(Rx, 32, 40, half ? 0.65 : 0.3);
        }
        brow2(Lx, 152, -18, 40, 14, -6);
        brow2(Rx, 152, 18, 40, 14, -6);
        tears(18, 120, false);
        break;
      }
      case "worried": {
        if (closed) {
          arcEye(Lx, false, 28, 11);
          arcEye(Rx, false, 28, 11);
        } else {
          eye(Lx, 34, 46, 0, 8, 19);
          eye(Rx, 34, 46, 0, 8, 19);
          if (half) {
            lid(Lx, 34, 46, 0.55);
            lid(Rx, 34, 46, 0.55);
          }
        }
        brow2(Lx, 150, -18, 40, 14, -6);
        brow2(Rx, 150, 18, 40, 14, -6);
        lashes(Lx, -1, 46);
        lashes(Rx, 1, 46);
        g.fillStyle = "#a9dcff";
        g.beginPath();
        g.moveTo(108, 160);
        g.quadraticCurveTo(124, 196, 108, 204);
        g.quadraticCurveTo(92, 196, 108, 160);
        g.fill();
        break;
      }
      case "smug": {
        if (closed) {
          arcEye(Lx, false, 20, 10);
          arcEye(Rx, false, 20, 10);
        } else {
          dotEye(Lx, 20, 28);
          dotEye(Rx, 20, 28);
          lid(Lx, 20, 28, half ? 0.75 : 0.45);
          lid(Rx, 20, 28, half ? 0.75 : 0.4);
        }
        brow2(Lx, 168, 4, 28, 12, 6);
        brow2(Rx, 150, -6, 28, 12, 16);
        lashes(Lx, -1, 28);
        lashes(Rx, 1, 28);
        break;
      }
      case "happy": {
        if (closed) {
          arcEye(Lx, true, 24, 12);
          arcEye(Rx, true, 24, 12);
        } else {
          dotEye(Lx, 20, 30);
          dotEye(Rx, 20, 30);
          if (half) {
            lid(Lx, 20, 30, 0.55);
            lid(Rx, 20, 30, 0.55);
          }
        }
        brow2(Lx, 160, 4, 28, 12, 10);
        brow2(Rx, 160, -4, 28, 12, 10);
        lashes(Lx, -1, 30);
        lashes(Rx, 1, 30);
        break;
      }
      case "neutral":
      default: {
        if (closed) {
          arcEye(Lx, false, 20, 10);
          arcEye(Rx, false, 20, 10);
        } else {
          dotEye(Lx);
          dotEye(Rx);
          if (half) {
            lid(Lx, 19, 28, 0.55);
            lid(Rx, 19, 28, 0.55);
          }
        }
        brow2(Lx, 168, 2, 26, 11, 6);
        brow2(Rx, 168, -2, 26, 11, 6);
        lashes(Lx, -1, 28);
        lashes(Rx, 1, 28);
      }
    }
    return;
  }

  // Lower layer: mouth (opens with the voice), blush, stubble, the lower part of tears.
  stubble();
  switch (e) {
    case "happy": {
      blush(0.34);
      dMouth(256, 316, 46, 20 + m * 26);
      break;
    }
    case "surprised": {
      openMouth(256, 358, 26 + m * 12, 30 + m * 26, m > 0.6, true);
      break;
    }
    case "angry": {
      if (m < 0.3) {
        g.fillStyle = "#ffffff";
        g.strokeStyle = B_INK;
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(182, 318);
        g.lineTo(330, 318);
        g.lineTo(322, 368);
        g.lineTo(190, 368);
        g.closePath();
        g.fill();
        g.stroke();
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(186, 343);
        g.lineTo(326, 343);
        g.stroke();
        for (const x of [216, 246, 276, 302]) {
          g.beginPath();
          g.moveTo(x, 320);
          g.lineTo(x, 366);
          g.stroke();
        }
      } else {
        // Shouting: a wide open trapezoid with top and bottom teeth.
        const h = 30 + m * 46;
        g.fillStyle = B_MOUTH;
        g.strokeStyle = B_INK;
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(176, 316);
        g.lineTo(336, 316);
        g.lineTo(318, 316 + h);
        g.lineTo(194, 316 + h);
        g.closePath();
        g.fill();
        g.save();
        g.clip();
        g.fillStyle = "#ffffff";
        g.fillRect(170, 312, 172, 16);
        g.fillRect(170, 316 + h - 14, 172, 16);
        g.fillStyle = B_TONGUE;
        g.beginPath();
        g.ellipse(256, 316 + h, 50, 18, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.stroke();
      }
      break;
    }
    case "sad": {
      tears(18, 120, false);
      if (m < 0.12) {
        g.strokeStyle = B_INK;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(212, 356);
        g.quadraticCurveTo(256, 322, 300, 356);
        g.stroke();
      } else openMouth(256, 350, 34 + m * 8, 14 + m * 30, false, true);
      break;
    }
    case "worried": {
      if (m < 0.12) {
        g.strokeStyle = B_INK;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(206, 354);
        g.quadraticCurveTo(231, 334, 256, 350);
        g.quadraticCurveTo(281, 366, 306, 344);
        g.stroke();
      } else openMouth(256, 350, 26 + m * 8, 12 + m * 28, false, true);
      break;
    }
    case "smug": {
      blush(0.3);
      g.fillStyle = "#ffffff";
      g.strokeStyle = B_INK;
      g.lineWidth = 7;
      const open = m * 26;
      g.beginPath();
      g.moveTo(206, 318);
      g.quadraticCurveTo(262, 352 + open, 318, 306);
      g.quadraticCurveTo(262, 334 - open * 0.2, 206, 318);
      g.fill();
      g.stroke();
      if (open > 4) {
        g.fillStyle = B_MOUTH;
        g.beginPath();
        g.moveTo(220, 324);
        g.quadraticCurveTo(262, 346 + open, 306, 316);
        g.quadraticCurveTo(262, 334, 220, 324);
        g.fill();
      }
      break;
    }
    case "neutral":
    default: {
      if (m < 0.12) {
        g.strokeStyle = B_INK;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(226, 330);
        g.quadraticCurveTo(256, 346, 286, 330);
        g.stroke();
      } else dMouth(256, 326, 30 + m * 6, 8 + m * 22);
    }
  }
}

/** Blocky animals: dot eyes (owl: big orange eyes), expressive brows; the cat's nose, mouth and whiskers. 512 design space. */
function paintBlockyAnimal(
  g: CanvasRenderingContext2D,
  k: FaceKey,
  layer: FaceLayer,
  blink: number,
  m: number,
  lx: number,
  ly: number,
) {
  const e = k.expression;
  const spec = EXPR[e];
  const owl = k.variant === "owl";
  g.lineCap = "round";
  g.lineJoin = "round";
  const EY = owl ? 250 : 236;
  const xs = owl ? [150, 362] : [168, 344];
  if (layer === "upper") {
    const big = e === "surprised" ? 1.18 : 1;
    for (const [i, x] of xs.entries()) {
      const s = i === 0 ? -1 : 1;
      const open = clamp(spec.eyeOpen * (1 - blink) + (e === "smug" && s === 1 ? 0.1 : 0));
      const rx = (owl ? 78 : 30) * big;
      const ry = (owl ? 78 : 40) * big;
      if (open < 0.2) {
        g.strokeStyle = B_INK;
        g.lineWidth = owl ? 16 : 12;
        g.beginPath();
        g.arc(x, EY - ry * 0.3, rx * 0.8, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      } else {
        g.save();
        g.beginPath();
        g.rect(x - rx - 10, EY - ry + 2 * ry * (1 - open), rx * 2 + 20, ry * 2 + 20);
        g.clip();
        const cx = x + lx * rx * 0.25;
        const cy = EY - ly * ry * 0.2;
        if (owl) {
          g.fillStyle = "#FFFFFF";
          g.strokeStyle = B_INK;
          g.lineWidth = 9;
          g.beginPath();
          g.arc(x, EY, rx, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = "#F6A821";
          g.beginPath();
          g.arc(cx, cy, rx * 0.7, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "#140C06";
          g.beginPath();
          g.arc(cx, cy, rx * 0.38 * spec.pupil, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillStyle = "#2a2423";
          g.beginPath();
          g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#FFFFFF";
        g.beginPath();
        g.arc(cx + rx * 0.28, cy - ry * 0.32, rx * 0.26, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(cx - rx * 0.28, cy + ry * 0.3, rx * 0.11, 0, Math.PI * 2);
        g.fill();
        g.restore();
        if (open < 0.98) {
          const yl = EY - ry + 2 * ry * (1 - open);
          g.strokeStyle = B_INK;
          g.lineWidth = 8;
          g.beginPath();
          g.moveTo(x - rx * 0.9, yl);
          g.lineTo(x + rx * 0.9, yl);
          g.stroke();
        }
      }
      // brow
      const raise = spec.browY * 40;
      const tilt = spec.browTilt * 1.6;
      const by = EY - ry - (owl ? 26 : 30) - raise - (s === 1 ? spec.browAsym * 24 : 0);
      const len = owl ? 70 : 44;
      g.strokeStyle = k.brow;
      g.lineWidth = owl ? 22 : 15;
      g.beginPath();
      g.moveTo(x - len, by + (s === -1 ? tilt : -tilt) * 0.5);
      g.lineTo(x + len, by - (s === -1 ? tilt : -tilt) * 0.5);
      g.stroke();
    }
    if (spec.blush > 0 && !owl) {
      g.fillStyle = "rgba(255,110,130,0.4)";
      for (const x of xs) {
        g.beginPath();
        g.ellipse(x, EY + 62, 30, 15, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    return;
  }
  if (k.variant !== "cat") return;
  // cat: pink nose, "w" mouth (opens with the voice), whiskers
  const cy = 348;
  g.fillStyle = "#E88A9A";
  g.strokeStyle = B_INK;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(232, cy - 16);
  g.lineTo(280, cy - 16);
  g.lineTo(256, cy + 8);
  g.closePath();
  g.fill();
  g.stroke();
  if (m > 0.08) {
    g.fillStyle = B_MOUTH;
    g.beginPath();
    g.ellipse(256, cy + 40 + m * 10, 26, 10 + m * 26, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = B_TONGUE;
    g.beginPath();
    g.ellipse(256, cy + 52 + m * 22, 16, 6 + m * 8, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(214, cy + 30);
  g.quadraticCurveTo(234, cy + 46, 256, cy + 10);
  g.quadraticCurveTo(278, cy + 46, 298, cy + 30);
  g.stroke();
  g.lineWidth = 5;
  for (const s of [-1, 1]) {
    for (const i of [-1, 0, 1]) {
      g.beginPath();
      g.moveTo(256 + s * 70, cy + 10 + i * 14);
      g.lineTo(256 + s * 200, cy - 4 + i * 28);
      g.stroke();
    }
  }
}

/* ================= Round looks (lowpoly, toon) and animals ================= */

function paintRound(
  ctx: CanvasRenderingContext2D,
  k: FaceKey,
  layer: FaceLayer,
  spec: Spec,
  blink: number,
  m: number,
  lx: number,
  ly: number,
  browAdd: number,
) {
  const L = LAYOUT[k.look];
  ctx.save();
  ctx.translate(128, 0);
  ctx.scale(L.sx, 1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const v = k.variant;
  const isOwl = v === "owl";
  const animal = v !== "person";
  const eyeK = isOwl ? 1.55 : animal ? 1.1 : 1;
  const rx = L.rx * spec.eyeScale * eyeK;
  const ry = L.ry * spec.eyeScale * eyeK;
  const eyeX = isOwl ? L.eyeX * 1.25 : v === "cat" || v === "dog" ? L.eyeX * 1.08 : L.eyeX;
  const eyeY = isOwl ? L.eyeY + 4 : L.eyeY;

  // Blush sits across the split: both layers draw it.
  const blush = spec.blush;
  if (blush > 0 && v !== "bird" && !isOwl) {
    ctx.fillStyle = "#F07C7C";
    ctx.globalAlpha = 0.32 * blush;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * (eyeX + rx * 0.4), eyeY + ry + 16, rx * 0.95, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (layer === "lower") {
    if (k.stubble && !animal) {
      ctx.fillStyle = k.stubble;
      ctx.globalAlpha = 0.15;
      ctx.beginPath();
      ctx.ellipse(0, L.mouthY + 18, L.mouthW * 1.05, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 90; i++) {
        const a = (i * 137.5 * Math.PI) / 180;
        const r = Math.sqrt(i / 90);
        const x = Math.cos(a) * r * L.mouthW * 0.95;
        const y = L.mouthY + 16 + Math.sin(a) * r * 44;
        if (Math.abs(y - L.mouthY) < 10 && Math.abs(x) < L.mouthW * 0.55) continue;
        ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
    }
    if (v === "cat") drawCatMouth(ctx, L, m);
    else if (v === "person") drawMouth(ctx, k.look, L, spec, m);
    ctx.restore();
    return;
  }

  // Eyes.
  const open = clamp(spec.eyeOpen * (1 - blink));
  for (const s of [-1, 1] as const) {
    const cx = s * eyeX;
    const smug = k.expression === "smug" && s === 1 ? 0.15 : 0;
    const o = clamp(open + smug);
    drawEye(ctx, k, L, cx, eyeY, rx, ry, o, spec.smile, lx, ly, spec.pupil, isOwl);
    if (k.lashes && !animal && o > 0.15) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = L.line * 0.9;
      const lidY = eyeY - ry + 2 * ry * (1 - o);
      const ex = cx + s * rx * 0.82;
      const ey = Math.max(lidY, eyeY - ry * 0.55);
      for (const i of [0, 1]) {
        ctx.beginPath();
        ctx.moveTo(ex - s * i * rx * 0.3, ey + i * ry * -0.18);
        ctx.lineTo(ex + s * rx * (0.42 - i * 0.12), ey - ry * (0.34 + i * 0.2));
        ctx.stroke();
      }
    }
  }
  // Sweat drop (surprised, worried) and a tear (sad), like the blocky face library.
  if (!animal && (k.expression === "surprised" || k.expression === "worried")) {
    const x = eyeX + rx * 1.6;
    const y = eyeY - ry * 1.4;
    ctx.fillStyle = "#a9dcff";
    ctx.strokeStyle = "#5ea6df";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.quadraticCurveTo(x + 10, y + 6, x, y + 10);
    ctx.quadraticCurveTo(x - 10, y + 6, x, y - 14);
    ctx.fill();
    ctx.stroke();
  }
  if (!animal && k.expression === "sad" && blink < 0.99) {
    const x = eyeX + rx * 0.1;
    const y = eyeY + ry * 0.9;
    ctx.fillStyle = "rgba(110,190,255,0.9)";
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.quadraticCurveTo(x - 7, y + 14, x, y + 20);
    ctx.quadraticCurveTo(x + 7, y + 14, x + 4, y);
    ctx.fill();
  }

  // Brows.
  if (v !== "bird") {
    ctx.strokeStyle = k.brow;
    ctx.lineWidth = L.browW * (isOwl ? 1.5 : 1);
    for (const s of [-1, 1] as const) {
      const raise = (spec.browY + browAdd * 0.5) * ry * 0.75 + (s === 1 ? spec.browAsym * ry * 0.6 : 0);
      const by = eyeY - ry - L.browGap - raise;
      const len = L.browLen * (isOwl ? 1.6 : 1);
      const ang = (s * spec.browTilt * Math.PI) / 180;
      ctx.save();
      ctx.translate(s * eyeX, by);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-len / 2, 2);
      ctx.quadraticCurveTo(0, -4, len / 2, 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  k: FaceKey,
  L: Layout,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  open: number,
  smile: number,
  lx: number,
  ly: number,
  pupil: number,
  owl: boolean,
) {
  const lw = L.line;
  const sclera = L.sclera || owl;
  if (open < 0.15) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 1.1;
    ctx.beginPath();
    if (smile > 0.2) {
      ctx.moveTo(cx - rx, cy + ry * 0.25);
      ctx.quadraticCurveTo(cx, cy - ry * 0.7, cx + rx, cy + ry * 0.25);
    } else {
      ctx.moveTo(cx - rx, cy + ry * 0.05);
      ctx.quadraticCurveTo(cx, cy + ry * 0.55, cx + rx, cy + ry * 0.05);
    }
    ctx.stroke();
    return;
  }
  ctx.save();
  const lidY = cy - ry + 2 * ry * (1 - open);
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(cx - rx - 4, lidY, rx * 2 + 8, ry * 2 + 8);
  ctx.clip();
  if (smile > 0.01) {
    const yS = cy + ry - 2 * ry * smile * 0.45;
    const yM = cy + ry - 2 * ry * smile * 1.25;
    ctx.beginPath();
    ctx.moveTo(cx - rx - 4, cy - ry - 4);
    ctx.lineTo(cx + rx + 4, cy - ry - 4);
    ctx.lineTo(cx + rx + 4, yS);
    ctx.quadraticCurveTo(cx, yM - (yS - yM), cx - rx - 4, yS);
    ctx.closePath();
    ctx.clip();
  }
  if (sclera) {
    ctx.fillStyle = owl ? "#F6A821" : "#FFFFFF";
    ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4);
    const px = cx + lx * rx * 0.28;
    const py = cy - ly * ry * 0.22 + ry * 0.06;
    if (owl) {
      ctx.strokeStyle = "#C27A0E";
      ctx.lineWidth = rx * 0.16;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#140C06";
      ctx.beginPath();
      ctx.ellipse(px, py, rx * 0.48 * pupil, ry * 0.48 * pupil, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = k.iris;
      ctx.beginPath();
      ctx.ellipse(px, py, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#120C10";
      ctx.beginPath();
      ctx.ellipse(px, py, rx * 0.36 * pupil, ry * 0.36 * pupil, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(px - rx * 0.26, py - ry * 0.3, rx * 0.2, ry * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(px + rx * 0.24, py + ry * 0.26, rx * 0.09, ry * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 1.3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#1C1620";
    ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4);
    const px = cx + lx * rx * 0.25;
    const py = cy - ly * ry * 0.2;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(px - rx * 0.28, py - ry * 0.34, rx * 0.3, ry * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (open < 0.97) {
    const lidY2 = cy - ry + 2 * ry * (1 - open);
    const half = rx * Math.sqrt(Math.max(0, 1 - ((lidY2 - cy) / ry) ** 2));
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw * 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - half - 1, lidY2);
    ctx.lineTo(cx + half + 1, lidY2);
    ctx.stroke();
  }
}

function drawMouth(ctx: CanvasRenderingContext2D, look: Look3D, L: Layout, spec: Spec, m: number) {
  const w = L.mouthW * spec.width;
  const cx = 0;
  const cy = L.mouthY;
  const lw = L.line;
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  if (m < 0.08) {
    ctx.beginPath();
    switch (spec.mouth) {
      case "o":
        ctx.fillStyle = MOUTH_IN;
        ctx.ellipse(cx, cy, w * 0.18, w * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        return;
      case "smirk":
        ctx.moveTo(cx - w * 0.42, cy + 4);
        ctx.quadraticCurveTo(cx + w * 0.12, cy + 10, cx + w * 0.46, cy - 12);
        break;
      case "wavy":
        ctx.moveTo(cx - w * 0.45, cy + 4);
        ctx.bezierCurveTo(cx - w * 0.2, cy - 10, cx + w * 0.05, cy + 14, cx + w * 0.45, cy - 2);
        break;
      default: {
        const c = spec.curve * w * 0.22;
        ctx.moveTo(cx - w / 2, cy - c * 0.5);
        ctx.quadraticCurveTo(cx, cy + c * 1.2, cx + w / 2, cy - c * 0.5);
      }
    }
    ctx.stroke();
    return;
  }
  const h = m * w * 0.62;
  const c = spec.curve * w * 0.12;
  let top: number;
  let bottom: number;
  const shape = () => {
    ctx.beginPath();
    if (spec.mouth === "o") {
      ctx.ellipse(cx, cy + h * 0.1, w * (0.2 + m * 0.08), w * 0.14 + h * 0.42, 0, 0, Math.PI * 2);
    } else if (spec.mouth === "frown" || spec.mouth === "wavy") {
      ctx.moveTo(cx - w * 0.42, cy + h * 0.45);
      ctx.quadraticCurveTo(cx, cy - h * 0.85, cx + w * 0.42, cy + h * 0.45);
      ctx.quadraticCurveTo(cx, cy + h * 0.25, cx - w * 0.42, cy + h * 0.45);
    } else if (spec.mouth === "flat") {
      ctx.roundRect(cx - w * 0.42, cy - h * 0.4, w * 0.84, Math.max(6, h * 0.9), Math.min(10, h / 2));
    } else {
      const sk = spec.mouth === "smirk" ? -8 : 0;
      ctx.moveTo(cx - w / 2, cy - c);
      ctx.quadraticCurveTo(cx, cy + c * 0.8, cx + w / 2, cy - c + sk);
      ctx.quadraticCurveTo(cx + w * 0.1, cy + h * 1.6, cx - w / 2, cy - c);
    }
    ctx.closePath();
  };
  if (spec.mouth === "o") {
    const ry = w * 0.14 + h * 0.42;
    top = cy + h * 0.1 - ry;
    bottom = cy + h * 0.1 + ry;
  } else if (spec.mouth === "frown" || spec.mouth === "wavy") {
    top = cy - h * 0.2;
    bottom = cy + h * 0.45;
  } else if (spec.mouth === "flat") {
    top = cy - h * 0.4;
    bottom = top + Math.max(6, h * 0.9);
  } else {
    top = cy - c;
    bottom = cy - c * 0.5 + h * 0.8;
  }
  const H = Math.max(4, bottom - top);
  shape();
  ctx.fillStyle = MOUTH_IN;
  ctx.fill();
  ctx.save();
  shape();
  ctx.clip();
  ctx.fillStyle = TONGUE;
  ctx.beginPath();
  ctx.ellipse(cx, bottom - H * 0.12, w * 0.26, H * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  if (spec.mouth !== "o" || m > 0.5) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(cx - w, top - 6, w * 2, H * 0.26 + 6);
    if (spec.mouth === "flat") ctx.fillRect(cx - w, bottom - H * 0.22, w * 2, H * 0.3);
  }
  ctx.restore();
  shape();
  ctx.stroke();
}

function drawCatMouth(ctx: CanvasRenderingContext2D, L: Layout, m: number) {
  const cy = L.mouthY - 26;
  ctx.fillStyle = "#E88A9A";
  ctx.beginPath();
  ctx.moveTo(-10, cy - 6);
  ctx.lineTo(10, cy - 6);
  ctx.lineTo(0, cy + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = L.line * 0.8;
  if (m > 0.08) {
    ctx.fillStyle = MOUTH_IN;
    ctx.beginPath();
    ctx.ellipse(0, cy + 14 + m * 6, 11, 5 + m * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-18, cy + 12);
  ctx.quadraticCurveTo(-9, cy + 20, 0, cy + 6);
  ctx.quadraticCurveTo(9, cy + 20, 18, cy + 12);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.85;
  for (const s of [-1, 1]) {
    for (const i of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 24, cy + 4 + i * 6);
      ctx.lineTo(s * 70, cy - 2 + i * 12);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
