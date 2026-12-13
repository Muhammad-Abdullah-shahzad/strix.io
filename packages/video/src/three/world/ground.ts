/**
 * The ground: one grid, fine near the stage (tiles) and coarse far away, coloured per tile, per triangle
 * (lowpoly facets) or per vertex (toon), with an optional height field (hills, shores, dunes). The stage
 * strip always stays flat.
 */
import { gradeColor } from "./palette";
import * as THREE from "three";
import type { Look3D } from "../types";
import { hash3, MeshBuilder } from "./builder";
import type { GroundSpec } from "./types";

/** Axis stops: tiles of `step` inside [-inner, inner] (or [lo, hi]), growing outward to the extent. */
function stops(lo: number, hi: number, innerLo: number, innerHi: number, step: number): number[] {
  const out: number[] = [];
  // Snap the fine region to the tile grid so tile edges fall on whole tiles.
  const a = Math.floor(innerLo / step) * step;
  const b = Math.ceil(innerHi / step) * step;
  const left: number[] = [];
  let x = a;
  let s = step;
  while (x > lo) {
    s = Math.min(s * 1.35, 24);
    x = Math.max(lo, x - s);
    left.push(x);
  }
  out.push(...left.reverse());
  for (let v = a; v <= b + 1e-6; v += step) out.push(Math.round(v * 1000) / 1000);
  x = b;
  s = step;
  while (x < hi) {
    s = Math.min(s * 1.35, 24);
    x = Math.min(hi, x + s);
    out.push(x);
  }
  return out;
}

export function buildGround(spec: GroundSpec, look: Look3D, seed: number): THREE.BufferGeometry {
  const [tx, tz] = spec.tile ?? [1, 1];
  const xs = stops(-170, 170, -20, 20, tx);
  const zs = stops(-230, 30, -22, 14, tz);
  const height = spec.height ?? (() => 0);
  const mode = spec.mode === "cell" || look === "blocky" ? "cell" : look === "lowpoly" ? "tri" : "vertex";
  const b = new MeshBuilder();
  const c = new THREE.Color();
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];

  // Lowpoly: shift grid points a little (outside the stage area) for irregular facets.
  const jitter = (x: number, z: number): [number, number] => {
    if (look !== "lowpoly") return [x, z];
    const far = Math.abs(x) > 6 || z < -6 || z > 6;
    if (!far) return [x, z];
    const amt = Math.min(2.5, Math.max(0.3, Math.hypot(x, z) * 0.04));
    return [x + (hash3(x, z, 1, seed) - 0.5) * amt, z + (hash3(x, z, 2, seed) - 0.5) * amt];
  };
  const P = (x: number, z: number): [number, number, number] => {
    const [jx, jz] = jitter(x, z);
    return [jx, height(jx, jz), jz];
  };
  const colorAt = (x: number, z: number, ix: number, iz: number, out: THREE.Color) =>
    gradeColor(look, out.set(spec.color(x, z, ix, iz)));

  // Index of the tile under (x, z) for checker patterns, relative to the origin.
  const ixOf = (x: number) => Math.floor(x / tx);
  const izOf = (z: number) => Math.floor(z / tz);

  for (let j = 0; j < zs.length - 1; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const x0 = xs[i] as number;
      const x1 = xs[i + 1] as number;
      const z0 = zs[j] as number;
      const z1 = zs[j + 1] as number;
      const a = P(x0, z1);
      const bb = P(x1, z1);
      const cc = P(x1, z0);
      const d = P(x0, z0);
      const tris: [number, number, number][][] =
        (i + j) % 2 === 0
          ? [
              [a, bb, cc],
              [a, cc, d],
            ]
          : [
              [a, bb, d],
              [bb, cc, d],
            ];
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      for (const t of tris) {
        if (mode === "cell") colorAt(cx, cz, ixOf(cx), izOf(cz), c);
        else if (mode === "tri") {
          const mx = (t[0]![0] + t[1]![0] + t[2]![0]) / 3;
          const mz = (t[0]![2] + t[1]![2] + t[2]![2]) / 3;
          colorAt(mx, mz, ixOf(mx), izOf(mz), c);
          c.multiplyScalar(0.96 + hash3(mx, mz, 3, seed) * 0.08);
        }
        // Face normal.
        const [p0, p1, p2] = t as [
          [number, number, number],
          [number, number, number],
          [number, number, number],
        ];
        const ux = p1[0] - p0[0];
        const uy = p1[1] - p0[1];
        const uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0];
        const vy = p2[1] - p0[1];
        const vz = p2[2] - p0[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;
        if (ny < 0) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        for (const p of t) {
          pos.push(p[0], p[1], p[2]);
          if (mode === "vertex") {
            colorAt(p[0], p[2], ixOf(p[0]), izOf(p[2]), c);
            // Smooth normal from the height field.
            const e = 0.5;
            const hx = height(p[0] + e, p[2]) - height(p[0] - e, p[2]);
            const hz = height(p[0], p[2] + e) - height(p[0], p[2] - e);
            const n = new THREE.Vector3(-hx, 2 * e, -hz).normalize();
            nor.push(n.x, n.y, n.z);
          } else nor.push(nx, ny, nz);
          col.push(c.r, c.g, c.b);
        }
      }
    }
  }
  // Ensure counter-clockwise winding seen from above (normals up): fix any downward-facing triangles.
  for (let i = 0; i < pos.length; i += 9) {
    const ux = (pos[i + 3] as number) - (pos[i] as number);
    const uz = (pos[i + 5] as number) - (pos[i + 2] as number);
    const vx = (pos[i + 6] as number) - (pos[i] as number);
    const vz = (pos[i + 8] as number) - (pos[i + 2] as number);
    const ny = uz * vx - ux * vz;
    if (ny < 0) {
      for (let k = 0; k < 3; k++) {
        const t1 = pos[i + 3 + k] as number;
        pos[i + 3 + k] = pos[i + 6 + k] as number;
        pos[i + 6 + k] = t1;
        const c1 = col[i + 3 + k] as number;
        col[i + 3 + k] = col[i + 6 + k] as number;
        col[i + 6 + k] = c1;
        const n1 = nor[i + 3 + k] as number;
        nor[i + 3 + k] = nor[i + 6 + k] as number;
        nor[i + 6 + k] = n1;
      }
    }
  }
  b.addRaw(pos, col, nor);
  return b.build();
}
