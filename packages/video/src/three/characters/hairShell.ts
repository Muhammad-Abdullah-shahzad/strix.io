/**
 * Sculpted hair shells (after the owner's blocky avatar): ONE surface per head, a rounded box a little bigger
 * than the head, its lower edge cut into a fringe of rounded rolls above the brows, shallow dark creases between
 * the rolls, peaks along the front top edge for spiky styles, sides to the temples. Vertex colours paint the
 * shading. Never a pile of spheres stuck on a head.
 *
 * Units: the blocky head (rounded box, half-size 0.65 × 0.625 × 0.625, centred at the origin). Cached per style.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ShellStyle =
  "tufts" | "spiky" | "volume" | "swoop" | "flat" | "bob" | "ponytail" | "bun" | "long" | "curly" | "braids";

type HairSpec = {
  lobes: number;
  tipY: number;
  drop: number;
  sideY: number;
  backY: number;
  crown: number;
  peaks: Array<[number, number, number]>;
  skew?: number;
  /** Curl bumps over the whole surface. */
  curl?: number;
};

const PEAKS_FRONT: Array<[number, number, number]> = [
  [-0.46, 0.36, 0.15],
  [-0.17, 0.44, 0.19],
  [0.13, 0.42, 0.17],
  [0.43, 0.34, 0.15],
];

const SPEC: Record<ShellStyle, HairSpec> = {
  tufts: { lobes: 5, tipY: 0.27, drop: 0.06, sideY: 0.02, backY: -0.22, crown: 0.0, peaks: PEAKS_FRONT },
  spiky: {
    lobes: 5,
    tipY: 0.28,
    drop: 0.06,
    sideY: 0.05,
    backY: -0.15,
    crown: 0.02,
    peaks: PEAKS_FRONT.map(([x, z, h]) => [x, z, h * 2.1] as [number, number, number]),
  },
  volume: { lobes: 5, tipY: 0.27, drop: 0.07, sideY: 0.0, backY: -0.25, crown: 0.13, peaks: [] },
  swoop: { lobes: 3, tipY: 0.22, drop: 0.16, sideY: 0.02, backY: -0.22, crown: 0.06, peaks: [], skew: 1.2 },
  flat: { lobes: 5, tipY: 0.3, drop: 0.04, sideY: 0.05, backY: -0.18, crown: -0.02, peaks: [] },
  bob: { lobes: 5, tipY: 0.24, drop: 0.06, sideY: -0.42, backY: -0.5, crown: 0.04, peaks: [] },
  ponytail: { lobes: 5, tipY: 0.25, drop: 0.06, sideY: -0.1, backY: -0.3, crown: 0.02, peaks: [] },
  bun: { lobes: 5, tipY: 0.26, drop: 0.06, sideY: -0.05, backY: -0.28, crown: 0.0, peaks: [] },
  long: { lobes: 4, tipY: 0.24, drop: 0.07, sideY: -0.5, backY: -0.58, crown: 0.05, peaks: [] },
  curly: { lobes: 7, tipY: 0.26, drop: 0.07, sideY: -0.05, backY: -0.3, crown: 0.16, peaks: [], curl: 0.045 },
  braids: { lobes: 5, tipY: 0.25, drop: 0.05, sideY: -0.12, backY: -0.32, crown: 0.02, peaks: [] },
};

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const HX = 0.72;
const HY = 0.64;
const HZ = 0.7;
const CY = 0.06;
const PW = 6;

/** Small deterministic PRNG (mulberry32). */
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function shellGeo(S: HairSpec, seed: number, detail: number): THREE.BufferGeometry {
  const r = rng(seed);
  const jit = Array.from({ length: 8 }, () => r() - 0.5);
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const g = mergeVertices(raw);
  const P = g.attributes.position as THREE.BufferAttribute;
  const n = P.count;
  const col = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  const lw = 1.3 / S.lobes;
  const edge = (x: number, z: number) => {
    const th = Math.atan2(x, z);
    let u = ((x + 0.65) / lw) % 1;
    if (u < 0) u += 1;
    const k = Math.floor((x + 0.65) / lw);
    if (S.skew) u = Math.pow(u, 1 + S.skew);
    const tip = Math.sqrt(Math.max(0, 1 - Math.pow(u * 2 - 1, 2)));
    const front = S.tipY + S.drop * (1 - tip) + jit[(k + 8) % 8]! * 0.025;
    const side = S.sideY + (S.backY - S.sideY) * sstep(1.45, 2.7, Math.abs(th));
    return front + (side - front) * sstep(0.62, 1.05, Math.abs(th));
  };
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const d = v.clone();
    const s = Math.pow(
      Math.pow(Math.abs(d.x / HX), PW) +
        Math.pow(Math.abs(d.y / (HY + Math.max(0, d.y) * S.crown)), PW) +
        Math.pow(Math.abs(d.z / HZ), PW),
      -1 / PW,
    );
    v.multiplyScalar(s);
    v.y += CY;
    const frontness = sstep(-0.5, 0.4, v.z) * sstep(0.05, 0.3, v.y);
    let u = ((v.x + 0.65) / lw) % 1;
    if (u < 0) u += 1;
    if (S.skew) u = Math.pow(u, 1 + S.skew);
    const groove = Math.exp(-Math.pow((Math.min(u, 1 - u) * lw) / 0.034, 2));
    const bulge = Math.sin(u * Math.PI);
    let off = frontness * (0.05 * Math.pow(bulge, 0.6) - 0.045 * groove);
    let curlShade = 0;
    if (S.curl) {
      const b = Math.sin(v.x * 19 + 0.7) * Math.sin(v.y * 17 + 1.3) * Math.sin(v.z * 19 + 2.1);
      off += S.curl * (0.6 + b) * sstep(-0.3, 0.1, v.y);
      curlShade = b * 0.12;
    }
    let peak = 0;
    for (const [px, pz, ph] of S.peaks) {
      const dd = Math.hypot(v.x - px, v.z - pz) / 0.17;
      if (dd < 1 && v.y > 0.45) peak = Math.max(peak, ph * Math.pow(1 - dd, 1.7));
    }
    const nrm = new THREE.Vector3(v.x / HX, (v.y - CY) / HY, v.z / HZ).normalize();
    v.addScaledVector(nrm, off);
    v.y += peak;
    v.z += peak * 0.25;
    const yb = edge(v.x, v.z);
    let shade =
      (0.86 + 0.22 * sstep(0.3, 0.72, v.y)) * (1 - 0.58 * groove * frontness) +
      0.1 * Math.min(1, peak * 8) +
      curlShade;
    if (v.y < yb) {
      const below = yb - v.y;
      v.y = yb - 0.06 * Math.min(1, below / 0.25);
      const k = 1 - 0.13 * Math.min(1, below / 0.06);
      v.x *= k;
      v.z *= k;
      shade *= 0.72;
    } else shade *= 1 - 0.28 * Math.max(0, 1 - (v.y - yb) / 0.07);
    for (let it = 0; it < 6; it++) {
      const qx = Math.abs(v.x) - 0.45;
      const qy = Math.abs(v.y) - 0.425;
      const qz = Math.abs(v.z) - 0.425;
      const out =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
        Math.min(Math.max(qx, qy, qz), 0) -
        0.2;
      if (out > 0.022) break;
      v.multiplyScalar(1.015);
    }
    P.setXYZ(i, v.x, v.y, v.z);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1.08, shade);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const withColor = (geo: THREE.BufferGeometry, shade = 1) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute("uv");
  g.setAttribute(
    "color",
    new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(shade), 3),
  );
  return g;
};
const placed = (
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rx = 0,
  rz = 0,
) => {
  const g = geo.clone();
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)),
      new THREE.Vector3(sx, sy, sz),
    ),
  );
  return g;
};

const cache = new Map<string, THREE.BufferGeometry>();

/**
 * The hair geometry for a style (head units). `smooth` builds a finer shell for the toon look.
 * Ponytail, bun, long and braids add their pieces to the same geometry.
 */
export function hairGeo(
  style: ShellStyle,
  seed: number,
  smooth = false,
  extrasOnly = false,
): THREE.BufferGeometry | null {
  const key = `${style}|${seed}|${smooth}|${extrasOnly}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  if (!extrasOnly) {
    const shell = shellGeo(SPEC[style], seed, smooth ? 28 : 20);
    parts.push(shell.index ? shell.toNonIndexed() : shell);
  }
  const ball = new THREE.SphereGeometry(1, 24, 16);
  const unit = new RoundedBoxGeometry(1, 1, 1, 3, 0.22);
  if (style === "bun" && !extrasOnly) parts.push(withColor(placed(ball, 0, 0.98, -0.32, 0.34, 0.32, 0.34)));
  if (style === "ponytail") {
    parts.push(withColor(placed(ball, 0, 0.42, -0.78, 0.17, 0.17, 0.17), 0.85));
    parts.push(withColor(placed(ball, 0, -0.05, -0.88, 0.22, 0.5, 0.2, 0.15)));
  }
  if (style === "long") {
    parts.push(withColor(placed(unit, 0, -0.55, -0.48, 1.36, 1.1, 0.42), 0.92));
    parts.push(withColor(placed(unit, -0.62, -0.5, -0.05, 0.22, 0.95, 0.75), 0.88));
    parts.push(withColor(placed(unit, 0.62, -0.5, -0.05, 0.22, 0.95, 0.75), 0.88));
  }
  if (style === "braids") {
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        parts.push(
          withColor(placed(ball, sx * 0.6, -0.5 - i * 0.2, 0.22, 0.15, 0.13, 0.15), i % 2 ? 0.86 : 1),
        );
    }
  }
  if (parts.length === 0) return null;
  const out = mergeGeometries(
    parts
      .map((p) => (p.index ? p.toNonIndexed() : p))
      .map((p) => {
        if (p.attributes.uv) p.deleteAttribute("uv");
        if (!p.attributes.normal) p.computeVertexNormals();
        return p;
      }),
  )!;
  out.computeBoundingSphere();
  cache.set(key, out);
  return out;
}

/** Which shell a cast member's hair uses: "short" picks one of five cuts from the member id, so crowds vary but a character never changes. */
export function shellFor(hair: string, id: string): ShellStyle | null {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  switch (hair) {
    case "bald":
      return null;
    case "short":
      return (["tufts", "spiky", "flat", "swoop", "volume"] as const)[h % 5]!;
    case "long":
      return "long";
    case "bun":
      return "bun";
    case "curly":
      return "curly";
    case "ponytail":
      return "ponytail";
    case "braids":
      return "braids";
    default:
      return "tufts";
  }
}

export const hashId = (id: string) => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  return h;
};
