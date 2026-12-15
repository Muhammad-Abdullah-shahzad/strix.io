/**
 * Building blocks shared by the 3D characters and props: one geometry and one material per (look, shape,
 * size, colour), cached at module level and shared by every instance, plus small mesh components whose
 * shape follows the look:
 *   blocky:  bricks with slightly bevelled edges, balls become boxes, toy colours, satin plastic
 *   lowpoly: few segments + flatShading (every facet shows), natural colours, matte
 *   toon:    smooth, rounded edges, MeshToonMaterial with a 3-step gradient
 * Nothing here is rebuilt per frame: sizes are constants of the model, motion is position/rotation/scale.
 */
import React, { createContext, useContext } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Look3D } from "../types";

export type V3 = [number, number, number];

export const LookCtx = createContext<Look3D>("toon");
export const useLook = (): Look3D => useContext(LookCtx);
/**
 * Whether meshes receive shadows (default true). Round-look characters switch it off: a 1–2 cm shadow
 * map draws their own limbs onto them as hard, jagged blotches (blocky bodies keep it).
 */
export const ReceiveShadowCtx = createContext<boolean>(true);

export const DEG = Math.PI / 180;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const fract = (x: number) => x - Math.floor(x);
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
export const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* ---------- Colour ---------- */

const hexToRgb = (hex: string): [number, number, number] => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

const tintCache = new Map<string, string>();
/** The look's version of a natural colour: toy-bright for blocky, soft for lowpoly, clean for toon. */
export function tint(look: Look3D, color: string): string {
  const key = `${look}|${color}`;
  const hit = tintCache.get(key);
  if (hit) return hit;
  const [r, g, b] = hexToRgb(color);
  const [h, s, l] = rgbToHsl(r, g, b);
  const [ds, dl] = look === "blocky" ? [1.18, 1.04] : look === "lowpoly" ? [0.9, 1.02] : [1.08, 1.03];
  const out = new THREE.Color().setHSL(h, clamp(s * ds), clamp(l * dl));
  const hex = `#${out.getHexString()}`;
  tintCache.set(key, hex);
  return hex;
}

/** Mix two colours (t = 0 → a). Returns hex. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  return `#${ca.lerp(cb, clamp(t)).getHexString()}`;
}

/* ---------- Geometry ---------- */

const geoCache = new Map<string, THREE.BufferGeometry>();
export function geom<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const hit = geoCache.get(key);
  if (hit) return hit as T;
  const g = make();
  geoCache.set(key, g);
  return g;
}

const q = (v: number) => Math.round(v * 1000) / 1000;

/** A box of exact size, edges rounded per look. */
export function boxGeo(look: Look3D, w: number, h: number, d: number, round?: number): THREE.BufferGeometry {
  const m = Math.min(w, h, d);
  const r =
    round ?? (look === "blocky" ? Math.min(0.025, m * 0.18) : look === "toon" ? Math.min(0.07, m * 0.28) : 0);
  if (r <= 0.0005) return geom(`box|${q(w)}|${q(h)}|${q(d)}`, () => new THREE.BoxGeometry(w, h, d));
  const seg = look === "toon" ? 3 : 1;
  return geom(`rbox|${q(w)}|${q(h)}|${q(d)}|${q(r)}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, r));
}

export const segs = (look: Look3D, smoothN: number, lowN: number, blockyN = smoothN) =>
  look === "toon" ? smoothN : look === "lowpoly" ? lowN : blockyN;

/** Unit sphere (diameter 1). Lowpoly: a faceted icosphere. */
export function ballGeo(look: Look3D, detail?: number): THREE.BufferGeometry {
  if (look === "lowpoly")
    return geom(`ico|${detail ?? 1}`, () => new THREE.IcosahedronGeometry(0.5, detail ?? 1));
  return geom(
    `sph|${look}`,
    () => new THREE.SphereGeometry(0.5, look === "toon" ? 28 : 16, look === "toon" ? 20 : 12),
  );
}

/** Unit cylinder (diameter 1, height 1, centred), optional taper (top/bottom radius ratio). */
export function cylGeo(look: Look3D, taper = 1, seg?: number, open = false): THREE.BufferGeometry {
  const n = seg ?? segs(look, 24, 7, 12);
  return geom(
    `cyl|${q(taper)}|${n}|${open}`,
    () => new THREE.CylinderGeometry(0.5 * taper, 0.5, 1, n, 1, open),
  );
}

export function coneGeo(look: Look3D, seg?: number): THREE.BufferGeometry {
  const n = seg ?? segs(look, 24, 6, 4);
  return geom(`cone|${n}`, () => new THREE.ConeGeometry(0.5, 1, n));
}

/** Capsule along y, diameter d, total length len (cached by size). */
export function capGeo(look: Look3D, d: number, len: number): THREE.BufferGeometry {
  const r = d / 2;
  const mid = Math.max(0.001, len - d);
  if (look === "lowpoly")
    return geom(`capL|${q(d)}|${q(len)}`, () => new THREE.CapsuleGeometry(r, mid, 2, 6));
  return geom(`cap|${q(d)}|${q(len)}`, () => new THREE.CapsuleGeometry(r, mid, 6, 16));
}

export function torusGeo(look: Look3D, tube: number, arc = Math.PI * 2): THREE.BufferGeometry {
  const radial = segs(look, 10, 4, 6);
  const tubular = segs(look, 32, 9, 16);
  return geom(
    `tor|${q(tube)}|${q(arc)}|${look}`,
    () => new THREE.TorusGeometry(0.5, tube, radial, tubular, arc),
  );
}

/** Upper half sphere (dome), unit diameter, base at y = 0. */
export function domeGeo(look: Look3D, frac = 0.5): THREE.BufferGeometry {
  const ws = segs(look, 28, 8, 16);
  const hs = segs(look, 12, 3, 8);
  return geom(
    `dome|${look}|${q(frac)}`,
    () => new THREE.SphereGeometry(0.5, ws, hs, 0, Math.PI * 2, 0, Math.PI * frac),
  );
}

/** Frustum (unit diameter at the bottom, `taper` at the top, height 1, centred). Blocky: square. */
export function frustumGeo(look: Look3D, taper: number, open = false): THREE.BufferGeometry {
  if (look === "blocky")
    return geom(`sqfr|${q(taper)}|${open}`, () => {
      const g = new THREE.CylinderGeometry(0.5 * taper, 0.5, 1, 4, 1, open);
      g.rotateY(Math.PI / 4);
      g.scale(Math.SQRT2, 1, Math.SQRT2);
      const flat = g.toNonIndexed();
      flat.computeVertexNormals();
      return flat;
    });
  return cylGeo(look, taper, undefined, open);
}

/** A radially symmetric profile (r, y) turned about y; `n` segments. */
export function latheGeo(key: string, pts: Array<[number, number]>, n: number): THREE.BufferGeometry {
  return geom(
    `lathe|${key}|${n}`,
    () =>
      new THREE.LatheGeometry(
        pts.map(([r, y]) => new THREE.Vector2(r, y)),
        n,
      ),
  );
}

/** A flat extruded 2D shape (cached by key). */
export function shapeGeo(
  key: string,
  depth: number,
  draw: (s: THREE.Shape) => void,
  bevel = 0,
): THREE.BufferGeometry {
  return geom(`shape|${key}|${q(depth)}|${q(bevel)}`, () => {
    const s = new THREE.Shape();
    draw(s);
    const g = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
      curveSegments: 10,
    });
    g.translate(0, 0, -depth / 2);
    return g;
  });
}

/* ---------- Materials ---------- */

let toonRamp: THREE.DataTexture | null = null;
function ramp(): THREE.DataTexture {
  if (toonRamp) return toonRamp;
  const data = new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  toonRamp = t;
  return t;
}

export type MatOpts = {
  /** Emissive strength (own colour, or `glowColor`). */
  glow?: number;
  glowColor?: string;
  /** 0..1 metallic sheen (kept low: there is no environment map). */
  metal?: number;
  rough?: number;
  opacity?: number;
  double?: boolean;
  map?: THREE.Texture;
  /** Keep the colour exactly (no per-look tint). */
  raw?: boolean;
  /** Unlit (always full colour). */
  basic?: boolean;
  additive?: boolean;
  /** Draw on top of a coplanar surface (decals; transparent with alpha test). */
  decal?: boolean;
  /** Use the geometry's vertex colours (shaded hair shells). */
  vc?: boolean;
};

const matCache = new Map<string, THREE.Material>();
export function mat(look: Look3D, color: string, o: MatOpts = {}): THREE.Material {
  const glow = o.glow ? Math.round(o.glow * 20) / 20 : 0;
  const key = `${look}|${color}|${glow}|${o.glowColor ?? ""}|${o.metal ?? 0}|${o.rough ?? ""}|${o.opacity ?? 1}|${o.double ? 1 : 0}|${o.map?.uuid ?? ""}|${o.raw ? 1 : 0}|${o.basic ? 1 : 0}|${o.additive ? 1 : 0}|${o.decal ? 1 : 0}|${o.vc ? 1 : 0}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  const c = o.raw ? color : tint(look, color);
  const transparent = (o.opacity ?? 1) < 1 || !!o.decal || !!o.additive;
  const common = {
    color: c,
    transparent,
    opacity: o.opacity ?? 1,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    ...(o.map ? { map: o.map } : {}),
    ...(o.decal ? { alphaTest: 0.04 } : {}),
    ...(o.vc ? { vertexColors: true } : {}),
    ...(o.decal ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}),
    ...((o.opacity ?? 1) < 1 || o.additive ? { depthWrite: false } : {}),
    ...(o.additive ? { blending: THREE.AdditiveBlending } : {}),
  };
  let m: THREE.Material;
  if (o.basic || o.additive) {
    m = new THREE.MeshBasicMaterial({ ...common, toneMapped: false });
  } else {
    const emissive =
      glow > 0
        ? { emissive: new THREE.Color(o.glowColor ? tint(look, o.glowColor) : c), emissiveIntensity: glow }
        : {};
    if (look === "toon") m = new THREE.MeshToonMaterial({ ...common, ...emissive, gradientMap: ramp() });
    else
      m = new THREE.MeshStandardMaterial({
        ...common,
        ...emissive,
        flatShading: look === "lowpoly",
        roughness: o.rough ?? (look === "blocky" ? 0.68 : 0.88),
        metalness: o.metal ?? 0,
      });
  }
  matCache.set(key, m);
  return m;
}

/* ---------- Mesh components ---------- */

type Base = {
  p?: V3;
  r?: V3;
  c: string;
  o?: MatOpts;
  /** Cast shadows (default true; never for see-through or additive materials). */
  shadow?: boolean;
  /** Receive shadows (default from ReceiveShadowCtx: true, except on round-look characters). */
  receive?: boolean;
  visible?: boolean;
  renderOrder?: number;
};

/** A mesh with a given geometry and colour. `s` is a scale. */
export const M: React.FC<Base & { g: THREE.BufferGeometry; s?: V3 | number }> = ({
  g,
  p,
  r,
  s,
  c,
  o,
  shadow = true,
  receive,
  visible,
  renderOrder,
}) => {
  const look = useLook();
  const receiveDefault = useContext(ReceiveShadowCtx);
  return (
    <mesh
      geometry={g}
      material={mat(look, c, o)}
      position={p}
      rotation={r}
      scale={s}
      castShadow={shadow && !(o?.opacity !== undefined && o.opacity < 1) && !o?.additive}
      receiveShadow={(receive ?? receiveDefault) && !o?.additive}
      visible={visible}
      renderOrder={renderOrder}
    />
  );
};

/** Box of exact size [w, h, d], centred at p. */
export const Box: React.FC<Base & { s: V3; round?: number }> = ({ s, round, ...rest }) => {
  const look = useLook();
  return <M g={boxGeo(look, s[0], s[1], s[2], round)} {...rest} />;
};

/** Ellipsoid with diameters s. Blocky: a box. */
export const Ball: React.FC<Base & { s: V3 | number; detail?: number; round?: boolean }> = ({
  s,
  detail,
  round,
  ...rest
}) => {
  const look = useLook();
  const d: V3 = typeof s === "number" ? [s, s, s] : s;
  if (look === "blocky" && !round) return <M g={boxGeo(look, d[0], d[1], d[2])} {...rest} />;
  return <M g={ballGeo(look === "blocky" ? "toon" : look, detail)} s={d} {...rest} />;
};

/** Cylinder: diameter s[0] (x), height s[1], depth s[2]; taper = top/bottom. Blocky: round unless `square`. */
export const Cyl: React.FC<
  Base & { s: V3; taper?: number; seg?: number; square?: boolean; open?: boolean }
> = ({ s, taper = 1, seg, square, open, ...rest }) => {
  const look = useLook();
  if (look === "blocky" && square && taper === 1) return <M g={boxGeo(look, s[0], s[1], s[2])} {...rest} />;
  return <M g={cylGeo(look, taper, square && look === "blocky" ? 4 : seg, open)} s={s} {...rest} />;
};

/** Frustum: bottom size s[0] × s[2], height s[1], top = taper × bottom. Blocky: square. */
export const Frustum: React.FC<Base & { s: V3; taper: number; open?: boolean }> = ({
  s,
  taper,
  open,
  ...rest
}) => {
  const look = useLook();
  return <M g={frustumGeo(look, taper, open)} s={s} {...rest} />;
};

export const Cone: React.FC<Base & { s: V3; seg?: number }> = ({ s, seg, ...rest }) => {
  const look = useLook();
  return <M g={coneGeo(look, seg)} s={s} {...rest} />;
};

/** Capsule along y: diameter d, length len. Blocky: a box. */
export const Cap: React.FC<Base & { d: number; len: number; dz?: number }> = ({ d, len, dz, ...rest }) => {
  const look = useLook();
  if (look === "blocky") return <M g={boxGeo(look, d, len, dz ?? d)} {...rest} />;
  const k = dz ? dz / d : 1;
  return <M g={capGeo(look, d, len)} s={[1, 1, k]} {...rest} />;
};

/** Ring (torus) of diameter s[0] in the xy plane, tube = fraction of the diameter. */
export const Ring: React.FC<Base & { s: V3 | number; tube: number; arc?: number }> = ({
  s,
  tube,
  arc,
  ...rest
}) => {
  const look = useLook();
  return <M g={torusGeo(look, tube, arc)} s={typeof s === "number" ? [s, s, s] : s} {...rest} />;
};

/** Dome (upper part of a sphere), base at y = 0, diameter s[0]/s[2], height = s[1] × the sphere fraction. */
export const Dome: React.FC<Base & { s: V3; frac?: number }> = ({ s, frac, ...rest }) => {
  const look = useLook();
  if (look === "blocky") {
    const h = s[1] * (frac ?? 0.5);
    return (
      <M
        g={boxGeo(look, s[0], h, s[2])}
        {...rest}
        p={[rest.p?.[0] ?? 0, (rest.p?.[1] ?? 0) + h / 2, rest.p?.[2] ?? 0]}
      />
    );
  }
  return <M g={domeGeo(look, frac)} s={s} {...rest} />;
};

/** A soft additive halo (light glow). Invisible when strength ≤ 0. */
export const Halo: React.FC<{ p?: V3; size: number; color: string; strength: number }> = ({
  p,
  size,
  color,
  strength,
}) => {
  const look = useLook();
  if (strength <= 0.01) return null;
  const k = Math.round(clamp(strength) * 20) / 20;
  return (
    <group position={p}>
      <mesh
        geometry={ballGeo("toon")}
        material={mat(look, color, { additive: true, opacity: 0.22 * k, raw: true })}
        scale={size}
      />
      <mesh
        geometry={ballGeo("toon")}
        material={mat(look, color, { additive: true, opacity: 0.3 * k, raw: true })}
        scale={size * 0.55}
      />
    </group>
  );
};
