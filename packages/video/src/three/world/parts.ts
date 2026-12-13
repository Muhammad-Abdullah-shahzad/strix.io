/**
 * Composite set pieces built from the look-aware shapes (trees, rocks, houses, columns, lamps...).
 * Each adds static geometry to the ShapeKit and may register glows, lamps, flags or moving parts in c.out.
 */
import * as THREE from "three";
import { type ShapeKit, T, mat, type V3 } from "./builder";
import { C } from "./palette";
import type { SetCtx } from "./types";

type Col = string;

export const shade = (c: Col, k: number): string => "#" + new THREE.Color(c).multiplyScalar(k).getHexString();
export const mixc = (a: Col, b: Col, t: number): string =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/* ---------------- nature ---------------- */

export type TreeKind = "round" | "pine" | "palm" | "cypress" | "birch" | "dead";

export function tree(
  k: ShapeKit,
  x: number,
  z: number,
  h: number,
  kind: TreeKind = "round",
  leaf?: Col,
  key = `${x}:${z}`,
): void {
  const lk = k.look;
  const trunk = kind === "birch" ? "#E8E2D6" : kind === "palm" ? "#A07A4E" : C.wood;
  const v = 0.9 + k.rnd(`tv:${key}`) * 0.2;
  if (kind === "pine") {
    const g = leaf ?? C.pine;
    k.cyl(x, 0, z, h * 0.05, h * 0.3, C.woodDark, { top: 0.7 });
    const tiers = lk === "blocky" ? 3 : 3;
    for (let i = 0; i < tiers; i++) {
      const s = 1 - i * 0.24;
      k.cone(x, h * (0.18 + i * 0.24), z, h * 0.26 * s, h * 0.42 * s, shade(g, v * (1 + i * 0.06)), { key });
    }
    return;
  }
  if (kind === "cypress") {
    const g = leaf ?? "#3E6E3A";
    k.cyl(x, 0, z, h * 0.04, h * 0.2, C.woodDark);
    if (lk === "blocky") {
      k.box(x, h * 0.12, z, h * 0.2, h * 0.7, h * 0.2, shade(g, v));
      k.box(x, h * 0.82, z, h * 0.12, h * 0.18, h * 0.12, shade(g, v * 1.05));
    } else k.blob(x, h * 0.1, z, h * 0.22, h * 0.9, h * 0.22, shade(g, v));
    return;
  }
  if (kind === "palm") {
    const g = leaf ?? "#4E9E3E";
    const lean = (k.rnd(`pl:${key}`) - 0.5) * 0.5;
    const segs = lk === "blocky" ? 4 : 5;
    let px = x;
    let py = 0;
    for (let i = 0; i < segs; i++) {
      const nx = x + lean * h * Math.pow((i + 1) / segs, 2) * 0.35;
      const ny = (h * (i + 1)) / segs;
      k.rod([px, py, z], [nx, ny, z], h * 0.045 * (1 - i * 0.08), shade(trunk, i % 2 ? 0.92 : 1));
      px = nx;
      py = ny;
    }
    const n = lk === "blocky" ? 6 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k.rnd(`pa:${key}`);
      const droop = 0.35 + (i % 2) * 0.2;
      const L = h * 0.5;
      const cx = px + Math.sin(a) * Math.cos(droop) * L * 0.5;
      const cz = z + Math.cos(a) * Math.cos(droop) * L * 0.5;
      const cy = py - Math.sin(droop) * L * 0.5 + 0.05;
      if (lk === "toon")
        k.blob(cx, cy - 0.06, cz, h * 0.12, 0.08, L, shade(g, 0.95 + (i % 3) * 0.05), { ry: a, rx: droop });
      else k.boxC(cx, cy, cz, h * 0.11, 0.05, L, shade(g, 0.95 + (i % 3) * 0.05), { ry: a, rx: droop });
    }
    k.blob(px, py - 0.25, z, 0.4, 0.3, 0.4, "#7A5A30");
    return;
  }
  if (kind === "dead") {
    k.cyl(x, 0, z, h * 0.05, h * 0.75, "#6B5640", { top: 0.6 });
    k.rod([x, h * 0.5, z], [x + h * 0.25, h * 0.8, z], h * 0.025, "#6B5640");
    k.rod([x, h * 0.6, z], [x - h * 0.2, h * 0.85, z + 0.1], h * 0.02, "#6B5640");
    return;
  }
  // round / birch
  const g = leaf ?? C.leaf;
  k.cyl(x, 0, z, h * 0.055, h * 0.5, trunk, { top: 0.75 });
  if (lk === "toon") {
    k.blob(x, h * 0.36, z, h * 0.52, h * 0.46, h * 0.52, shade(g, v));
    k.blob(x - h * 0.16, h * 0.5, z + 0.05, h * 0.36, h * 0.34, h * 0.36, shade(g, v * 1.07));
    k.blob(x + h * 0.14, h * 0.56, z - 0.05, h * 0.32, h * 0.32, h * 0.32, shade(g, v * 1.12));
  } else if (lk === "lowpoly") {
    k.blob(x, h * 0.34, z, h * 0.56, h * 0.6, h * 0.56, shade(g, v));
  } else {
    k.box(x, h * 0.36, z, h * 0.56, h * 0.36, h * 0.56, shade(g, v));
    k.box(x, h * 0.72, z, h * 0.38, h * 0.2, h * 0.38, shade(g, v * 1.08));
  }
}

export function bush(k: ShapeKit, x: number, z: number, s: number, color: Col = C.leafDark): void {
  k.blob(x, -0.05, z, s * 1.3, s * 0.9, s, color);
}

export function rock(
  k: ShapeKit,
  x: number,
  z: number,
  s: number,
  color: Col = C.rock,
  key = `${x}:${z}`,
): void {
  const r = k.rnd(`rk:${key}`);
  k.blob(x, -s * 0.15, z, s * (1.1 + r * 0.5), s * 0.85, s * (0.9 + r * 0.3), color, { ry: r * 3 });
}

/** A hill rising out of the ground (top at y = h). */
export function hill(k: ShapeKit, x: number, z: number, w: number, h: number, d: number, color: Col): void {
  if (k.look === "blocky") {
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const s = 1 - i * 0.22;
      k.box(x, (h / tiers) * i, z, w * s, h / tiers, d * s, shade(color, 1 + i * 0.03), {
        noAo: true,
        shell: true,
      });
    }
    return;
  }
  k.blob(x, -h * 0.9, z, w, h * 1.9, d, color, { noAo: true, shell: true });
}

/** Mountain peak with an optional snow cap. */
export function mountain(
  k: ShapeKit,
  x: number,
  z: number,
  w: number,
  h: number,
  color: Col,
  snow = true,
  key = `${x}:${z}`,
): void {
  if (k.look === "blocky") {
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const s = 1 - i / tiers;
      const top = i >= tiers - 2 && snow;
      k.box(
        x,
        (h / tiers) * i,
        z,
        w * s,
        h / tiers,
        w * s * 0.8,
        top ? C.snow : shade(color, 1 + i * 0.025),
        { noAo: true, shell: true },
      );
    }
    return;
  }
  const sides = k.look === "lowpoly" ? 6 + Math.floor(k.rnd(`ms:${key}`) * 3) : 28;
  const segs = k.look === "lowpoly" ? 4 : 10;
  const t = mountainTemplate(sides, segs, k.look === "toon");
  const m = mat(x, h / 2, z, w, h, w * 0.8, 0, k.rnd(`mr:${key}`) * 6, 0);
  const snowLine = snow ? h * (0.62 + k.rnd(`sl:${key}`) * 0.1) : Infinity;
  const pos = t.pos;
  const nor = t.nor;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const base = new THREE.Color(color);
  const white = new THREE.Color(C.snow);
  const jit = k.look === "lowpoly" ? 0.07 : 0;
  const seed = Math.floor(k.rnd(`mj:${key}`) * 1000);
  for (let i = 0; i < pos.length; i += 9) {
    const tri: number[] = [];
    for (let j = 0; j < 3; j++) {
      let px = pos[i + j * 3] as number;
      let py = pos[i + j * 3 + 1] as number;
      let pz = pos[i + j * 3 + 2] as number;
      if (jit > 0 && py > -0.49 && py < 0.49) {
        px += (hashv(px, py, pz, seed) - 0.5) * jit * 2;
        py += (hashv(px, py, pz, seed + 5) - 0.5) * jit;
        pz += (hashv(px, py, pz, seed + 9) - 0.5) * jit * 2;
      }
      v.set(px, py, pz).applyMatrix4(m);
      tri.push(v.x, v.y, v.z);
      v.set(nor[i + j * 3] as number, nor[i + j * 3 + 1] as number, nor[i + j * 3 + 2] as number)
        .applyMatrix3(nm)
        .normalize();
      normals.push(v.x, v.y, v.z);
    }
    const cy = ((tri[1] as number) + (tri[4] as number) + (tri[7] as number)) / 3;
    const fv = k.look === "lowpoly" ? 0.94 + hashv(i, cy, 0, seed) * 0.12 : 1;
    const col = (cy > snowLine ? white : base)
      .clone()
      .multiplyScalar(fv * (0.85 + 0.15 * Math.min(1, cy / h + 0.3)));
    for (let j = 0; j < 3; j++) colors.push(col.r, col.g, col.b);
    positions.push(...tri);
  }
  k.shellB.addRaw(positions, colors, normals);
}

function hashv(x: number, y: number, z: number, s: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 13.3) * 43758.5453;
  return h - Math.floor(h);
}

const MOUNTAIN_T = new Map<string, { pos: Float32Array; nor: Float32Array }>();
function mountainTemplate(sides: number, segs: number, smooth: boolean) {
  const key = `${sides}:${segs}:${smooth}`;
  let t = MOUNTAIN_T.get(key);
  if (!t) {
    // Lathe profile: a slightly concave cone with a rounded (toon) or sharp tip.
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const r = smooth
        ? 0.5 * Math.pow(1 - f, 1.15) * (1 - 0.15 * Math.sin(f * Math.PI))
        : 0.5 * (1 - f) * (1 - 0.12 * Math.sin(f * Math.PI));
      pts.push(new THREE.Vector2(Math.max(r, smooth && i === segs ? 0.0 : 0), f - 0.5));
    }
    let g: THREE.BufferGeometry = new THREE.LatheGeometry(pts, sides);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    t = {
      pos: Float32Array.from(g.getAttribute("position").array),
      nor: Float32Array.from(g.getAttribute("normal").array),
    };
    MOUNTAIN_T.set(key, t);
  }
  return t;
}

/* ---------------- architecture ---------------- */

/** A window on a facade facing +z: frame, pane (lit at night), optional halo. */
export function windowPane(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  o: {
    frame?: Col;
    litChance?: number;
    halo?: boolean;
    ry?: number;
    key?: string;
    glass?: Col;
    warm?: Col;
  } = {},
): void {
  const key = o.key ?? `${x.toFixed(2)}:${y.toFixed(2)}:${z.toFixed(2)}`;
  const ry = o.ry ?? 0;
  const lit = c.lit && k.rnd(`win:${key}`) < (o.litChance ?? 0.7);
  const fx = Math.sin(ry) * 0.02;
  const fz = Math.cos(ry) * 0.02;
  if (o.frame) k.boxC(x, y, z, w + 0.12, h + 0.12, 0.06, o.frame, { ry, noAo: true });
  const warm = o.warm ?? (c.night ? "#FFC56E" : "#FFD08A");
  const pane = lit ? warm : (o.glass ?? (c.time === "sunset" ? "#C98F86" : c.night ? "#253150" : C.glassDay));
  k.quad(x + fx * 2.2, y, z + fz * 2.2, w, h, pane, { ry, glow: lit });
  if (lit && o.halo)
    c.out.halos.push({
      x: x + fx * 6,
      y,
      z: z + fz * 6,
      size: Math.max(w, h) * 2.6,
      color: warm,
      strength: 0.45,
    });
}

/** Grid of windows on the +z face of a block. */
export function facadeWindows(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y0: number,
  z: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  o: { frame?: Col; litChance?: number; ww?: number; wh?: number; ry?: number; glass?: Col } = {},
): void {
  const cw = w / cols;
  const rh = h / rows;
  const ry = o.ry ?? 0;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const lx = -w / 2 + cw * (i + 0.5);
      const wx = x + Math.cos(ry) * lx;
      const wz = z - Math.sin(ry) * lx;
      windowPane(k, c, wx, y0 + rh * (j + 0.5), wz, cw * (o.ww ?? 0.55), rh * (o.wh ?? 0.55), {
        frame: o.frame,
        litChance: o.litChance,
        ry,
        glass: o.glass,
        key: `${x.toFixed(1)}:${z.toFixed(1)}:${i}:${j}`,
      });
    }
  }
}

export type HouseOpts = {
  roof?: Col;
  roofKind?: "gable" | "flat" | "hip" | "dome";
  door?: Col;
  windows?: number;
  floors?: number;
  chimney?: boolean;
  trim?: Col;
  ry?: number;
  timber?: boolean;
  awning?: Col;
};

/** A house or building facing +z, footprint centred at (x, z). */
export function house(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  wall: Col,
  o: HouseOpts = {},
): void {
  const ry = o.ry ?? 0;
  const front = (dist: number): [number, number] => [x + Math.sin(ry) * dist, z + Math.cos(ry) * dist];
  k.box(x, 0, z, w, h, d, wall, { ry });
  const roof = o.roof ?? C.roofRed;
  const kind = o.roofKind ?? "gable";
  if (kind === "gable") k.roof(x, h, z, w + 0.3, Math.min(w, d) * 0.45, d + 0.35, roof, { ry });
  else if (kind === "hip") k.pyramid(x, h, z, w + 0.3, Math.min(w, d) * 0.4, d + 0.3, roof, { ry });
  else if (kind === "dome") k.dome(x, h, z, Math.min(w, d) * 0.42, roof);
  else k.box(x, h, z, w + 0.12, 0.18, d + 0.12, o.trim ?? shade(wall, 0.85), { ry });
  if (o.trim && kind !== "flat") k.box(x, h - 0.12, z, w + 0.1, 0.14, d + 0.1, o.trim, { ry, noAo: true });
  if (o.timber) {
    // Half-timbering: dark beams on the front.
    const [fx, fz] = front(d / 2 + 0.03);
    const beam = C.woodDark;
    k.boxC(fx, h * 0.5, fz, w, 0.1, 0.06, beam, { ry, noAo: true });
    k.boxC(fx, h - 0.1, fz, w, 0.1, 0.06, beam, { ry, noAo: true });
    for (const s of [-0.48, 0.48])
      k.boxC(fx + Math.cos(ry) * w * s, h / 2, fz - Math.sin(ry) * w * s, 0.1, h, 0.06, beam, {
        ry,
        noAo: true,
      });
  }
  const floors = o.floors ?? Math.max(1, Math.round(h / 3));
  const doorW = Math.min(0.9, w * 0.28);
  if (o.door !== undefined || floors >= 1) {
    const [dx, dz] = front(d / 2 + 0.02);
    const doorX = dx - Math.cos(ry) * (o.windows && o.windows > 1 ? 0 : w * 0.18);
    const doorZ = dz + Math.sin(ry) * (o.windows && o.windows > 1 ? 0 : w * 0.18);
    k.box(doorX, 0, doorZ, doorW, Math.min(2.0, h * 0.62), 0.06, o.door ?? C.woodDark, { ry });
  }
  const n = o.windows ?? Math.max(1, Math.round(w / 1.6));
  const [wx, wz] = front(d / 2 + 0.035);
  for (let f = 0; f < floors; f++) {
    const fy = f === 0 ? Math.min(h * 0.55, 1.55) : (h / floors) * (f + 0.5);
    for (let i = 0; i < n; i++) {
      const lx = -w / 2 + (w / n) * (i + 0.5);
      if (f === 0 && Math.abs(lx) < doorW * 0.9 && n > 1) continue;
      if (f === 0 && n === 1) {
        windowPane(k, c, wx + Math.cos(ry) * w * 0.22, fy, wz - Math.sin(ry) * w * 0.22, 0.6, 0.65, {
          ry,
          frame: o.trim ?? C.cream,
        });
        continue;
      }
      windowPane(
        k,
        c,
        wx + Math.cos(ry) * lx,
        fy,
        wz - Math.sin(ry) * lx,
        Math.min(0.75, (w / n) * 0.5),
        Math.min(0.85, (h / floors) * 0.4),
        {
          ry,
          frame: o.trim ?? C.cream,
        },
      );
    }
  }
  if (o.awning) {
    const [ax, az] = front(d / 2 + 0.45);
    stripedAwning(k, ax, Math.min(2.3, h * 0.7), az, w * 0.9, 0.9, o.awning, C.white, ry);
  }
  if (o.chimney) {
    const cx = x + Math.cos(ry) * w * 0.28;
    const cz = z - Math.sin(ry) * w * 0.28;
    k.box(cx, h, cz, 0.35, Math.min(w, d) * 0.5, 0.35, shade(C.brick, 0.9), { ry });
    c.out.smoke.push({ x: cx, y: h + Math.min(w, d) * 0.5, z: cz, size: 0.5 });
  }
}

/** Sloped striped awning (market stalls, shop fronts), centred at (x, y = front edge, z = front edge). */
export function stripedAwning(
  k: ShapeKit,
  x: number,
  y: number,
  z: number,
  w: number,
  depth: number,
  a: Col,
  b: Col,
  ry = 0,
): void {
  const stripes = Math.max(3, Math.round(w / 0.4));
  const sw = w / stripes;
  const slope = 0.32;
  for (let i = 0; i < stripes; i++) {
    const lx = -w / 2 + sw * (i + 0.5);
    const cx = x + Math.cos(ry) * lx - Math.sin(ry) * depth * 0.5;
    const cz = z - Math.sin(ry) * lx - Math.cos(ry) * depth * 0.5;
    k.boxC(cx, y + Math.sin(slope) * depth * 0.5, cz, sw, 0.05, depth, i % 2 ? b : a, {
      ry,
      rx: -slope,
      noAo: true,
    });
  }
  // Scalloped edge.
  for (let i = 0; i < stripes; i++) {
    const lx = -w / 2 + sw * (i + 0.5);
    k.boxC(x + Math.cos(ry) * lx, y - 0.08, z - Math.sin(ry) * lx, sw * 0.92, 0.16, 0.04, i % 2 ? b : a, {
      ry,
      noAo: true,
    });
  }
}

/** Classical column, base at y. */
export function column(
  k: ShapeKit,
  x: number,
  z: number,
  h: number,
  r: number,
  color: Col = C.marble,
  y = 0,
): void {
  k.box(x, y, z, r * 2.6, h * 0.05, r * 2.6, shade(color, 0.95));
  k.cyl(x, y + h * 0.05, z, r, h * 0.88, color, { top: 0.88, sides: k.look === "lowpoly" ? 8 : 20 });
  k.box(x, y + h * 0.93, z, r * 2.7, h * 0.07, r * 2.7, shade(color, 0.97), { noAo: true });
}

/** Temple facade: steps, columns, architrave, pediment. Front faces +z. */
export function temple(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  z: number,
  w: number,
  h: number,
  cols: number,
  color: Col = C.marble,
  roof: Col = C.terracotta,
): void {
  const d = w * 0.7;
  for (let i = 0; i < 3; i++)
    k.box(
      x,
      i * 0.25,
      z + 0.3 * (2 - i) * 0.5,
      w + 0.9 - i * 0.3,
      0.25,
      d + 0.9 - i * 0.3,
      shade(color, 0.92 + i * 0.03),
    );
  const base = 0.75;
  const ch = h * 0.66;
  const r = Math.min(0.42, (w / cols) * 0.18);
  for (let i = 0; i < cols; i++) {
    const cx = x - w / 2 + r * 1.6 + ((w - r * 3.2) / (cols - 1)) * i;
    column(k, cx, z + d / 2 - r * 1.4, ch, r, color, base);
  }
  // Cella wall behind the columns, with a dark doorway.
  k.box(x, base, z - d * 0.1, w * 0.8, ch, d * 0.6, shade(color, 0.88));
  k.box(x, base, z + d * 0.2 + 0.01, w * 0.16, ch * 0.62, 0.05, "#3A2E2A");
  const top = base + ch;
  k.box(x, top, z, w + 0.2, h * 0.08, d + 0.2, shade(color, 0.97), { noAo: true });
  k.box(x, top + h * 0.08, z, w + 0.3, h * 0.05, d + 0.3, c.theme.accent, { noAo: true });
  k.roof(x, top + h * 0.13, z, w + 0.3, h * 0.2, d + 0.3, roof, { ry: Math.PI / 2 });
  // Pediment face (triangle) in front.
  k.roof(x, top + h * 0.13, z + d / 2 + 0.12, w + 0.1, h * 0.19, 0.12, shade(color, 1.02), {
    ry: Math.PI / 2,
  });
}

/* ---------------- lights ---------------- */

/** Street lamp; at night the head glows with a halo. */
export function lampPost(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  z: number,
  h = 3.6,
  color: Col = "#3A3F4A",
  light = false,
): void {
  k.cyl(x, 0, z, 0.07, h, color, { sides: 8 });
  k.box(x, 0, z, 0.26, 0.3, 0.26, shade(color, 0.9));
  k.rod([x, h - 0.05, z], [x + 0.45, h + 0.05, z], 0.04, color);
  const lampY = h - 0.15;
  k.box(x + 0.5, lampY, z, 0.34, 0.14, 0.26, color, { noAo: true });
  const warm = "#FFD58A";
  k.box(x + 0.5, lampY - 0.08, z, 0.26, 0.08, 0.2, c.lit ? warm : "#E8E4D8", { glow: c.lit });
  if (c.lit) {
    c.out.halos.push({ x: x + 0.5, y: lampY - 0.1, z, size: 2.2, color: warm, strength: 0.6 });
    if (light)
      c.out.lamps.push({ x: x + 0.5, y: lampY - 0.3, z: z + 0.3, color: warm, intensity: 14, distance: 9 });
  }
}

/** Flame that flickers (moving part) with a halo; registers a flickering lamp when `light`. */
export function flame(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  s: number,
  light = false,
): void {
  const key = `fl:${x.toFixed(2)}:${z.toFixed(2)}`;
  const ph = k.rnd(key) * 10;
  c.out.dyn.push({
    key,
    build: (kk) => {
      kk.cone(0, 0, 0, s * 0.45, s * 1.2, "#FF8A2A", { glow: true, sides: 7 });
      kk.cone(0, 0, 0, s * 0.26, s * 0.8, "#FFE08A", { glow: true, sides: 7 });
    },
    at: (t) => {
      const f = 0.85 + 0.15 * Math.sin(t * 17 + ph) * Math.sin(t * 7.3 + ph * 2);
      return {
        p: [x, y, z],
        s: [1 + 0.08 * Math.sin(t * 11 + ph), f, 1 + 0.08 * Math.cos(t * 13 + ph)],
        r: [0, t * 2 + ph, Math.sin(t * 9 + ph) * 0.08],
      };
    },
  });
  c.out.halos.push({
    x,
    y: y + s * 0.5,
    z,
    size: s * (c.lit ? 7 : 3.5),
    color: "#FFA040",
    strength: c.lit ? 0.75 : 0.35,
  });
  if (light && c.lit)
    c.out.lamps.push({
      x,
      y: y + s,
      z: z + 0.2,
      color: "#FF9A40",
      intensity: 16,
      distance: 8,
      flicker: true,
    });
}

/** Standing torch: pole, bowl and flame. */
export function torch(k: ShapeKit, c: SetCtx, x: number, z: number, h = 2.2, light = false): void {
  k.cyl(x, 0, z, 0.06, h, C.woodDark, { sides: 6 });
  k.cyl(x, h, z, 0.16, 0.18, "#5A4A3A", { top: 1.5, sides: 8 });
  flame(k, c, x, h + 0.16, z, 0.32, light);
}

/** Hanging lantern (glows at night). */
export function lantern(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  color: Col = "#E0503A",
): void {
  k.box(x, y, z, 0.24, 0.3, 0.24, c.lit ? "#FFC870" : color, { glow: c.lit, noAo: true });
  k.box(x, y + 0.3, z, 0.28, 0.05, 0.28, C.woodDark, { noAo: true });
  if (c.lit) c.out.halos.push({ x, y: y + 0.15, z, size: 1.4, color: "#FFB050", strength: 0.55 });
}

/* ---------------- props of the sets ---------------- */

export function fence(
  k: ShapeKit,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  color: Col = C.woodLight,
  h = 0.9,
): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(2, Math.round(len / 1.4) + 1);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    k.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, 0.12, h, 0.12, shade(color, 0.92));
  }
  const ry = Math.atan2(x1 - x0, z1 - z0);
  for (const y of [h * 0.4, h * 0.8])
    k.boxC((x0 + x1) / 2, y, (z0 + z1) / 2, 0.06, 0.1, len, color, { ry, noAo: true });
}

export function crate(k: ShapeKit, x: number, z: number, s = 0.6, y = 0, color: Col = C.woodLight): void {
  k.box(x, y, z, s, s, s, color);
  k.box(x, y + s * 0.45, z + s / 2 + 0.005, s * 0.98, s * 0.1, 0.02, shade(color, 0.8), { noAo: true });
}

export function barrel(k: ShapeKit, x: number, z: number, s = 0.5, y = 0): void {
  k.cyl(x, y, z, s * 0.5, s * 1.2, C.wood, { sides: k.look === "lowpoly" ? 8 : 16 });
  for (const f of [0.18, 0.82])
    k.cyl(x, y + s * 1.2 * f - 0.03, z, s * 0.52, 0.06, "#4A4A4A", {
      sides: k.look === "lowpoly" ? 8 : 16,
      noAo: true,
    });
}

export function table(
  k: ShapeKit,
  x: number,
  z: number,
  w: number,
  d: number,
  h = 0.76,
  top: Col = C.wood,
  legs: Col = C.woodDark,
  ry = 0,
): void {
  k.box(x, h - 0.06, z, w, 0.06, d, top, { ry });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const lx = sx * (w / 2 - 0.06);
      const lz = sz * (d / 2 - 0.06);
      k.box(
        x + Math.cos(ry) * lx + Math.sin(ry) * lz,
        0,
        z - Math.sin(ry) * lx + Math.cos(ry) * lz,
        0.06,
        h - 0.06,
        0.06,
        legs,
        { ry },
      );
    }
}

export function chair(k: ShapeKit, x: number, z: number, color: Col = C.wood, ry = 0): void {
  k.box(x, 0.42, z, 0.44, 0.06, 0.42, color, { ry });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const lx = sx * 0.18;
      const lz = sz * 0.17;
      k.box(
        x + Math.cos(ry) * lx + Math.sin(ry) * lz,
        0,
        z - Math.sin(ry) * lx + Math.cos(ry) * lz,
        0.05,
        0.42,
        0.05,
        shade(color, 0.85),
        { ry },
      );
    }
  k.box(x - Math.sin(ry) * 0.2, 0.48, z - Math.cos(ry) * 0.2, 0.44, 0.5, 0.05, color, { ry });
}

/** Shelf of books against a wall facing +z. */
export function bookshelf(
  k: ShapeKit,
  x: number,
  z: number,
  w: number,
  h: number,
  wood: Col = C.wood,
  key = `${x}:${z}`,
): void {
  const d = 0.36;
  k.box(x, 0, z, w, h, d, shade(wood, 0.8));
  const shelves = Math.max(2, Math.round(h / 0.45));
  const colors = ["#B8453A", "#3A6EA5", "#E0B040", "#4E8A4A", "#7A4A8A", "#D9824A", "#2E4E6E", "#C8C0A8"];
  for (let s = 0; s < shelves; s++) {
    const y = 0.08 + s * ((h - 0.1) / shelves);
    k.box(x, y - 0.04, z + 0.02, w - 0.06, 0.04, d - 0.02, wood, { noAo: true });
    let bx = x - w / 2 + 0.06;
    let i = 0;
    while (bx < x + w / 2 - 0.12) {
      const bw = 0.05 + k.rnd(`bw:${key}:${s}:${i}`) * 0.06;
      const bh = ((h - 0.1) / shelves) * (0.6 + k.rnd(`bh:${key}:${s}:${i}`) * 0.3);
      if (k.rnd(`gap:${key}:${s}:${i}`) > 0.12)
        k.box(
          bx + bw / 2,
          y,
          z + 0.04,
          bw,
          bh,
          d * 0.75,
          colors[Math.floor(k.rnd(`bc:${key}:${s}:${i}`) * colors.length)] as string,
          { noAo: true },
        );
      bx += bw + 0.005;
      i++;
    }
  }
}

export function pottedPlant(k: ShapeKit, x: number, z: number, h = 1.2, pot: Col = "#C86E4A"): void {
  k.cyl(x, 0, z, h * 0.16, h * 0.3, pot, { top: 1.2 });
  k.blob(x, h * 0.28, z, h * 0.5, h * 0.55, h * 0.5, C.leaf);
  if (k.look === "toon") k.blob(x + h * 0.12, h * 0.55, z, h * 0.3, h * 0.35, h * 0.3, shade(C.leaf, 1.1));
}

/** Wall clock facing +z with hands; the second hand is a moving part. */
export function wallClock(k: ShapeKit, c: SetCtx, x: number, y: number, z: number, r = 0.32): void {
  k.cyl(x, y, z, r, 0.06, "#F4F0E6", { rx: Math.PI / 2, noAo: true, sides: k.look === "lowpoly" ? 10 : 24 });
  k.cyl(x, y, z - 0.01, r * 1.12, 0.05, C.ink, {
    rx: Math.PI / 2,
    noAo: true,
    sides: k.look === "lowpoly" ? 10 : 24,
  });
  c.out.dyn.push({
    key: `clock:${x}:${y}`,
    build: (kk) => {
      kk.boxC(0, r * 0.32, 0, 0.03, r * 0.64, 0.01, C.ink, { noAo: true });
      kk.boxC(0.0, 0.0, 0.01, r * 0.5, 0.03, 0.01, C.ink, { noAo: true });
    },
    at: (t) => ({ p: [x, y, z + 0.04], r: [0, 0, -t * 0.6] }),
  });
}

/** Rug / carpet flat on the floor. */
export function rug(k: ShapeKit, x: number, z: number, w: number, d: number, color: Col, border: Col): void {
  k.box(x, 0, z, w, 0.012, d, border, { noAo: true });
  k.box(x, 0.004, z, w * 0.86, 0.012, d * 0.8, color, { noAo: true });
}

/** A screen (monitor/TV) facing +z; glows by night or when `on`. */
export function screen(
  k: ShapeKit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  on: Col | null,
  frame: Col = "#2A2D34",
): void {
  k.box(x, y, z, w + 0.06, h + 0.06, 0.05, frame, { noAo: true });
  if (on) k.quad(x, y + h / 2 + 0.03, z + 0.03, w, h, on, { glow: true });
}

/** Distant city skyline block (simple boxes with window grids). */
export function skyline(
  k: ShapeKit,
  c: SetCtx,
  x0: number,
  x1: number,
  z: number,
  hMin: number,
  hMax: number,
  palette: readonly Col[],
  key = "sky",
): void {
  let x = x0;
  let i = 0;
  while (x < x1) {
    const w = k.range(`${key}:w:${i}`, 3, 7);
    const h = k.range(`${key}:h:${i}`, hMin, hMax);
    const col = palette[i % palette.length] as Col;
    const d = k.range(`${key}:d:${i}`, 3, 6);
    const zz = z - k.range(`${key}:z:${i}`, 0, 6);
    k.box(x + w / 2, 0, zz, w, h, d, col, { noAo: true });
    if (k.rnd(`${key}:top:${i}`) > 0.6)
      k.box(x + w / 2, h, zz, w * 0.5, h * 0.12, d * 0.5, shade(col, 0.9), { noAo: true });
    const cols = Math.max(2, Math.round(w / 1.3));
    const rows = Math.max(3, Math.round(h / 2.6));
    facadeWindows(k, c, x + w / 2, 1, zz + d / 2 + 0.01, w * 0.86, h - 2, cols, rows, {
      litChance: c.night ? 0.45 : 0.6,
      ww: 0.6,
      wh: 0.5,
      glass: shade(col, 0.75),
    });
    x += w + k.range(`${key}:gap:${i}`, 0.3, 1.6);
    i++;
  }
}

/** Banner hanging on a wall (theme accent), facing +z. Waves when `wave`. */
export function banner(
  k: ShapeKit,
  c: SetCtx,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: Col,
  wave = false,
): void {
  k.rod([x - w / 2 - 0.08, y, z + 0.06], [x + w / 2 + 0.08, y, z + 0.06], 0.035, C.gold);
  if (wave) c.out.flags.push({ x, y, z: z + 0.07, w, h, color, ry: 0, phase: x * 0.7, hang: true });
  else {
    k.box(x, y - h, z + 0.04, w, h, 0.03, color, { noAo: true });
    k.box(x, y - h * 0.32, z + 0.06, w * 0.4, w * 0.4, 0.02, C.gold, { noAo: true, rz: Math.PI / 4 });
  }
}

export const pointOn = (v: V3): V3 => v;
export { T };
