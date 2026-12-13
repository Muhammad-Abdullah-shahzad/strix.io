/**
 * Geometry builder for the 3D sets. A set is described once with look-independent shapes (box, blob, cone,
 * cylinder, roof, ...); the builder turns each shape into the look's geometry (blocky: boxes and steps,
 * lowpoly: few-sided jittered solids, toon: smooth rounded solids) and merges everything into a few
 * vertex-coloured BufferGeometries, so a whole set is ~2 draw calls.
 *
 * Deterministic: variation comes from remotion's random(seed string).
 */
import { gradeColor } from "./palette";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { random } from "remotion";
import type { Look3D } from "../types";

export type V3 = [number, number, number];

/** Non-indexed unit geometry (centred at the origin, size 1). */
type Template = { pos: Float32Array; nor: Float32Array };

const TEMPLATES = new Map<string, Template>();

function template(key: string, make: () => THREE.BufferGeometry): Template {
  let t = TEMPLATES.get(key);
  if (!t) {
    let g = make();
    if (g.index) g = g.toNonIndexed();
    g.computeVertexNormals();
    t = {
      pos: Float32Array.from(g.getAttribute("position").array),
      nor: Float32Array.from(g.getAttribute("normal").array),
    };
    g.dispose();
    TEMPLATES.set(key, t);
  }
  return t;
}

/** A triangular prism (gable roof), ridge along x, base on y = -0.5, unit size. */
function prismGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.5);
  s.lineTo(0.5, -0.5);
  s.lineTo(0, 0.5);
  s.lineTo(-0.5, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2);
  return g;
}

export const T = {
  box: () => template("box", () => new THREE.BoxGeometry(1, 1, 1)),
  quad: () => template("quad", () => new THREE.PlaneGeometry(1, 1)),
  ico: (detail: 0 | 1) => template(`ico${detail}`, () => new THREE.IcosahedronGeometry(0.5, detail)),
  sphere: (w = 18, h = 12) => template(`sph${w}x${h}`, () => new THREE.SphereGeometry(0.5, w, h)),
  dome: (w = 18, h = 7) =>
    template(`dome${w}x${h}`, () =>
      new THREE.SphereGeometry(0.5, w, h, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, -0.25, 0),
    ),
  cyl: (sides: number, top = 1) => {
    const t = Math.round(top * 20) / 20;
    return template(`cyl${sides}:${t}`, () => new THREE.CylinderGeometry(0.5 * t, 0.5, 1, sides));
  },
  cone: (sides: number) => template(`cone${sides}`, () => new THREE.ConeGeometry(0.5, 1, sides)),
  prism: () => template("prism", prismGeometry),
  torus: (arc: number, tube: number, sides: number) => {
    const a = Math.round(arc * 100) / 100;
    const k = Math.round(tube * 100) / 100;
    return template(
      `torus${a}:${k}:${sides}`,
      () => new THREE.TorusGeometry(0.5, k, Math.max(4, Math.round(sides / 2)), sides, a),
    );
  },
  roundBox: (w: number, h: number, d: number, r: number) => {
    const q = (v: number) => Math.round(v * 50) / 50;
    const key = `rb${q(w)}:${q(h)}:${q(d)}:${q(r)}`;
    return template(key, () => {
      const g = new RoundedBoxGeometry(
        q(w),
        q(h),
        q(d),
        2,
        Math.min(q(r), q(w) / 2 - 0.001, q(h) / 2 - 0.001, q(d) / 2 - 0.001),
      );
      g.scale(1 / q(w), 1 / q(h), 1 / q(d));
      return g;
    });
  },
};

const tmpM = new THREE.Matrix4();
const tmpN = new THREE.Matrix3();
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpC = new THREE.Color();

/** Cheap deterministic hash → [0, 1). */
export function hash3(x: number, y: number, z: number, seed: number): number {
  let h =
    Math.imul(Math.round(x * 997) ^ 0x9e3779b1, 0x85ebca6b) ^
    Math.imul(Math.round(y * 991) + 0x632be5ab, 0xc2b2ae35);
  h ^= Math.imul(Math.round(z * 983) ^ (seed | 0), 0x27d4eb2f);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export type AddOpts = {
  /** Lowpoly: move each vertex by up to this share of the unit size (shared vertices move together). */
  jitter?: number;
  /** Per-triangle brightness variation (0..1). */
  faceVar?: number;
  /** Darken vertices near the ground (fake contact occlusion). */
  ao?: boolean;
  /** Vertical gradient: multiply the colour at the top by (1 + topLight). */
  topLight?: number;
  seed?: number;
};

/** Axis-aligned box (world metres) of a solid near the stage, for camera placement checks. */
export type Collider = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number };

/** Region around the stage where solids are recorded as colliders (cameras for shots live here). */
const COLLIDE = { x: 14, zMin: -7, zMax: 16, yMax: 8 };

/** Accumulates transformed, coloured triangles; build() returns one BufferGeometry. */
export class MeshBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  /** Boxes of the shapes added near the stage (when `colliders` is set). */
  colliders: Collider[] | null = null;
  /** Colour grade applied to every added colour (the look's albedo grade). */
  grade: ((c: THREE.Color) => THREE.Color) | null = null;

  get vertexCount(): number {
    return this.pos.length / 3;
  }

  add(t: Template, m: THREE.Matrix4, color: THREE.ColorRepresentation, o: AddOpts = {}): void {
    tmpN.getNormalMatrix(m);
    tmpC.set(color);
    if (this.grade) this.grade(tmpC);
    const { r, g, b } = tmpC;
    const n = t.pos.length / 3;
    const seed = o.seed ?? 0;
    const jit = o.jitter ?? 0;
    const fv = o.faceVar ?? 0;
    let face = 1;
    for (let i = 0; i < n; i++) {
      let x = t.pos[i * 3] as number;
      let y = t.pos[i * 3 + 1] as number;
      let z = t.pos[i * 3 + 2] as number;
      if (jit > 0) {
        // Keep the base flat so jittered solids still sit on the ground.
        const base = y < -0.49;
        const jx = (hash3(x, y, z, seed) - 0.5) * 2 * jit;
        const jy = base ? 0 : (hash3(x, y, z, seed + 7) - 0.5) * 2 * jit;
        const jz = (hash3(x, y, z, seed + 13) - 0.5) * 2 * jit;
        x += jx;
        y += jy;
        z += jz;
      }
      tmpV.set(x, y, z).applyMatrix4(m);
      this.pos.push(tmpV.x, tmpV.y, tmpV.z);
      const wy = tmpV.y;
      tmpV
        .set(t.nor[i * 3] as number, t.nor[i * 3 + 1] as number, t.nor[i * 3 + 2] as number)
        .applyMatrix3(tmpN)
        .normalize();
      this.nor.push(tmpV.x, tmpV.y, tmpV.z);
      if (i % 3 === 0) face = fv > 0 ? 1 + (hash3(i, seed, n, 3) - 0.5) * 2 * fv : 1;
      let k = face;
      if (o.ao !== false) k *= 0.7 + 0.3 * Math.min(1, Math.max(0, wy / 0.55));
      if (o.topLight) k *= 1 + o.topLight * (y + 0.5);
      this.col.push(r * k, g * k, b * k);
    }
    if (this.colliders && n > 0) {
      const start = this.pos.length - n * 3;
      let x0 = Infinity,
        y0 = Infinity,
        z0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity,
        z1 = -Infinity;
      for (let i = start; i < this.pos.length; i += 3) {
        const px = this.pos[i] as number,
          py = this.pos[i + 1] as number,
          pz = this.pos[i + 2] as number;
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
        if (pz < z0) z0 = pz;
        if (pz > z1) z1 = pz;
      }
      const thin = Math.min(x1 - x0, y1 - y0, z1 - z0);
      const big = Math.max(x1 - x0, y1 - y0, z1 - z0);
      if (
        x1 > -COLLIDE.x &&
        x0 < COLLIDE.x &&
        z1 > COLLIDE.zMin &&
        z0 < COLLIDE.zMax &&
        y0 < COLLIDE.yMax &&
        y1 > 0.05 &&
        (big > 0.12 || thin > 0.05)
      ) {
        this.colliders.push({ x0, y0, z0, x1, y1, z1 });
      }
    }
  }

  /** Raw triangles (world space) with one colour per vertex. */
  addRaw(positions: readonly number[], colors: readonly number[], normals?: readonly number[]): void {
    for (const v of positions) this.pos.push(v);
    for (const v of colors) this.col.push(v);
    if (normals) for (const v of normals) this.nor.push(v);
    else {
      // Flat normals per triangle.
      for (let i = 0; i < positions.length; i += 9) {
        const a = new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2]);
        const b = new THREE.Vector3(positions[i + 3], positions[i + 4], positions[i + 5]);
        const c = new THREE.Vector3(positions[i + 6], positions[i + 7], positions[i + 8]);
        const nn = b.sub(a).cross(c.sub(a)).normalize();
        for (let k = 0; k < 3; k++) this.nor.push(nn.x, nn.y, nn.z);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Matrix for a unit template centred at (x, y, z), scaled (w, h, d), rotated (rx, ry, rz). */
export function mat(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Matrix4 {
  tmpE.set(rx, ry, rz, "YXZ");
  tmpQ.setFromEuler(tmpE);
  tmpS.set(w, h, d);
  tmpP.set(x, y, z);
  return tmpM.compose(tmpP, tmpQ, tmpS);
}

export type ShapeOpts = {
  rx?: number;
  ry?: number;
  rz?: number;
  /** Unlit (emissive) part: windows at night, lamps, screens. */
  glow?: boolean;
  /** Receives shadows but casts none (walls, ceilings, far scenery). */
  shell?: boolean;
  /** No contact darkening (floating or high parts). */
  noAo?: boolean;
  /** Sides of round shapes (lowpoly); the look decides otherwise. */
  sides?: number;
  /** Variation key. */
  key?: string;
};

/**
 * Look-aware shape vocabulary. Coordinates are metres; (x, z) is the footprint centre and y the base,
 * unless a shape says otherwise.
 */
export class ShapeKit {
  readonly solid = new MeshBuilder();
  readonly glowB = new MeshBuilder();
  readonly shellB = new MeshBuilder();
  /** Near-stage solids and walls (shared by solid and shell), for shot cameras. */
  readonly colliders: Collider[] = [];
  private n = 0;

  constructor(
    readonly look: Look3D,
    readonly seedKey: string,
  ) {
    this.solid.colliders = this.colliders;
    this.shellB.colliders = this.colliders;
    const grade = (c: THREE.Color) => gradeColor(look, c);
    this.solid.grade = grade;
    this.shellB.grade = grade;
    this.glowB.grade = grade;
  }

  /** Deterministic random in [0, 1) for a key. */
  rnd(key: string): number {
    return random(`${this.seedKey}:${key}`);
  }

  /** Random in [a, b). */
  range(key: string, a: number, b: number): number {
    return a + (b - a) * this.rnd(key);
  }

  pick<T>(key: string, list: readonly T[]): T {
    return list[Math.floor(this.rnd(key) * list.length) % list.length] as T;
  }

  private target(o?: ShapeOpts) {
    return o?.glow ? this.glowB : o?.shell ? this.shellB : this.solid;
  }

  private opts(o: ShapeOpts | undefined, extra: AddOpts = {}): AddOpts {
    this.n++;
    const lp = this.look === "lowpoly";
    const bl = this.look === "blocky";
    return { faceVar: lp ? 0.05 : bl ? 0 : 0, ao: !(o?.noAo || o?.glow), seed: this.n * 31, ...extra };
  }

  /** Per-shape brightness variation for blocky (each block a slightly different tone). */
  private tone(color: THREE.ColorRepresentation, amount: number): THREE.Color {
    const c = new THREE.Color(color);
    if (amount <= 0) return c;
    const k = 1 + (random(`${this.seedKey}:tone:${this.n}`) - 0.5) * 2 * amount;
    return c.multiplyScalar(k);
  }

  /** Box; base at y. Toon: rounded edges. */
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    const m = mat(x, y + h / 2, z, w, h, d, o?.rx, o?.ry, o?.rz);
    if (this.look === "toon" && !o?.glow && Math.min(w, h, d) > 0.04) {
      const r = Math.min(0.12, Math.min(w, h, d) * 0.22);
      this.target(o).add(T.roundBox(w, h, d, r), m, color, this.opts(o));
    } else {
      this.target(o).add(T.box(), m, this.look === "blocky" ? this.tone(color, 0.05) : color, this.opts(o));
    }
  }

  /** Box centred at (x, y, z) (not base-anchored). */
  boxC(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    this.box(x, y - h / 2, z, w, h, d, color, o);
  }

  /** Flat quad facing +z (rotate with ry); centre at (x, y, z). */
  quad(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    const m = mat(x, y, z, w, h, 1, o?.rx, o?.ry, o?.rz);
    this.target(o).add(T.quad(), m, color, this.opts(o, { ao: false }));
  }

  /** Ellipsoid "blob" (bushes, rocks, crowns, clouds); base at y. */
  blob(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    if (this.look === "blocky") {
      // A chunky block with a smaller block on top: reads as a voxel blob.
      this.box(x, y, z, w * 0.9, h * 0.72, d * 0.9, color, o);
      this.box(x + w * 0.05, y + h * 0.72, z - d * 0.04, w * 0.62, h * 0.28, d * 0.62, color, o);
      return;
    }
    const m = mat(x, y + h / 2, z, w, h, d, o?.rx, o?.ry, o?.rz);
    if (this.look === "lowpoly") {
      const big = Math.max(w, h, d) > 1.6;
      this.target(o).add(T.ico(big ? 1 : 0), m, color, this.opts(o, { jitter: big ? 0.06 : 0.09 }));
    } else {
      this.target(o).add(T.sphere(20, 14), m, color, this.opts(o));
    }
  }

  /** Cylinder; base at y. rTop as a share of r (1 = straight). */
  cyl(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts & { top?: number },
  ): void {
    if (this.look === "blocky") {
      const top = o?.top ?? 1;
      if (top < 0.8 && h > r) {
        // Tapered: two blocks.
        this.box(x, y, z, r * 2, h * 0.5, r * 2, color, o);
        this.box(x, y + h * 0.5, z, r * 2 * (0.5 + top / 2), h * 0.5, r * 2 * (0.5 + top / 2), color, o);
      } else this.box(x, y, z, r * 2, h, r * 2, color, o);
      return;
    }
    const sides = o?.sides ?? (this.look === "lowpoly" ? 7 : 18);
    const m = mat(x, y + h / 2, z, r * 2, h, r * 2, o?.rx, o?.ry, o?.rz);
    this.target(o).add(T.cyl(sides, o?.top ?? 1), m, color, this.opts(o));
  }

  /** Cylinder lying between two points (pipes, logs, beams). */
  rod(a: V3, b: V3, r: number, color: THREE.ColorRepresentation, o?: ShapeOpts): void {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    if (len < 1e-4) return;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
      q,
      new THREE.Vector3(r * 2, len, r * 2),
    );
    const t = this.look === "blocky" ? T.box() : T.cyl(o?.sides ?? (this.look === "lowpoly" ? 6 : 12));
    this.target(o).add(t, m, color, this.opts(o));
  }

  /** Cone; base at y. Blocky: stepped tiers. */
  cone(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    if (this.look === "blocky") {
      const tiers = h > 3 ? 4 : 3;
      for (let i = 0; i < tiers; i++) {
        const s = 1 - i / tiers;
        this.box(x, y + (h / tiers) * i, z, r * 2 * s, h / tiers, r * 2 * s, color, o);
      }
      return;
    }
    const sides = o?.sides ?? (this.look === "lowpoly" ? 6 : 20);
    const m = mat(x, y + h / 2, z, r * 2, h, r * 2, o?.rx, o?.ry, o?.rz);
    this.target(o).add(T.cone(sides), m, color, this.opts(o, { jitter: this.look === "lowpoly" ? 0.05 : 0 }));
  }

  /** Four-sided pyramid; base at y. */
  pyramid(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    if (this.look === "blocky") {
      const tiers = Math.max(4, Math.min(9, Math.round(h / 1.5)));
      for (let i = 0; i < tiers; i++) {
        const s = 1 - i / tiers;
        this.box(x, y + (h / tiers) * i, z, w * s, h / tiers, d * s, color, o);
      }
      return;
    }
    const m = mat(x, y + h / 2, z, w * Math.SQRT2, h, d * Math.SQRT2, 0, Math.PI / 4 + (o?.ry ?? 0), 0);
    this.target(o).add(T.cone(4), m, color, this.opts(o));
  }

  /** Gable roof: ridge along x (or rotated with ry); base at y. */
  roof(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    if (this.look === "blocky") {
      const tiers = 3;
      for (let i = 0; i < tiers; i++) {
        const s = 1 - i / tiers;
        const ry = o?.ry ?? 0;
        // Stepped along the depth (across the ridge).
        const ww = ry ? w * s : w;
        const dd = ry ? d : d * s;
        this.box(x, y + (h / tiers) * i, z, ww, h / tiers, dd, color, o);
      }
      return;
    }
    const m = mat(x, y + h / 2, z, w, h, d, 0, o?.ry ?? 0, 0);
    this.target(o).add(T.prism(), m, color, this.opts(o, { ao: false }));
  }

  /** Half sphere; base at y. */
  dome(
    x: number,
    y: number,
    z: number,
    r: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts & { h?: number },
  ): void {
    const h = o?.h ?? r;
    if (this.look === "blocky") {
      this.box(x, y, z, r * 2, h * 0.45, r * 2, color, o);
      this.box(x, y + h * 0.45, z, r * 1.6, h * 0.3, r * 1.6, color, o);
      this.box(x, y + h * 0.75, z, r * 1.0, h * 0.25, r * 1.0, color, o);
      return;
    }
    const m = mat(x, y + h / 4, z, r * 2, h * 2, r * 2);
    const t = this.look === "lowpoly" ? T.dome(8, 3) : T.dome(22, 8);
    this.target(o).add(t, m, color, this.opts(o, { ao: false }));
  }

  /** Arch (half ring) in the xy plane, centred at (x, y = spring line, z). */
  arch(
    x: number,
    y: number,
    z: number,
    r: number,
    thick: number,
    depth: number,
    color: THREE.ColorRepresentation,
    o?: ShapeOpts,
  ): void {
    if (this.look === "blocky") {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI;
        const a1 = ((i + 1) / n) * Math.PI;
        const am = (a0 + a1) / 2;
        const cx = x + Math.cos(am) * r;
        const cy = y + Math.sin(am) * r;
        const len = r * (a1 - a0) * 1.1;
        this.boxC(
          cx,
          cy,
          z,
          Math.abs(Math.sin(am)) * len + thick * Math.abs(Math.cos(am)),
          thick + Math.abs(Math.cos(am)) * len * 0.6,
          depth,
          color,
          o,
        );
      }
      return;
    }
    const sides = this.look === "lowpoly" ? 7 : 20;
    // Unit torus: ring radius 0.5, tube k → scaled by 2r the tube radius is k·2r = thick/2.
    const k = Math.max(0.02, Math.min(0.24, thick / (4 * r)));
    const m = mat(x, y, z, r * 2, r * 2, depth / (2 * k));
    this.target(o).add(T.torus(Math.PI, k, sides), m, color, this.opts(o, { ao: false }));
  }

  get glowCount(): number {
    return this.glowB.vertexCount;
  }
}
