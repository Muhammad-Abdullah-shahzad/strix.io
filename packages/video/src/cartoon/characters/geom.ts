/** Small 2D helpers for the character rigs. Pure. */

export type Pt = { x: number; y: number };

export const P = (x: number, y: number): Pt => ({ x, y });
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
export const len = (a: Pt): number => Math.hypot(a.x, a.y);
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
export const lerpN = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const RAD = Math.PI / 180;

/**
 * Direction of a limb angle in the rig's convention: 0 = straight down, 90 = forward (toward +x when
 * sx = 1), 180 = straight up, negative = backward.
 */
export const dirOf = (deg: number, sx = 1): Pt => ({ x: sx * Math.sin(deg * RAD), y: Math.cos(deg * RAD) });

/** Inverse of dirOf: the limb angle (deg) of a vector. */
export const angleOf = (v: Pt, sx = 1): number => Math.atan2(sx * v.x, v.y) / RAD;

/** Rotate a vector by an SVG angle (deg, clockwise on screen). */
export const rot = (v: Pt, deg: number): Pt => {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
};

/**
 * Two-bone IK: joint position for a chain root → joint → end of lengths a, b reaching toward target.
 * `bend` picks which side the joint goes (the candidate further along it wins).
 */
export function ik2(root: Pt, target: Pt, a: number, b: number, bend: Pt): { joint: Pt; end: Pt } {
  const v = sub(target, root);
  const dRaw = len(v);
  const d = clamp(dRaw, Math.abs(a - b) + 0.01, a + b - 0.01);
  const u = dRaw > 1e-6 ? mul(v, 1 / dRaw) : P(0, 1);
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const ang = Math.acos(cosA) / RAD;
  const j1 = add(root, mul(rot(u, ang), a));
  const j2 = add(root, mul(rot(u, -ang), a));
  const pick = j1.x * bend.x + j1.y * bend.y >= j2.x * bend.x + j2.y * bend.y ? j1 : j2;
  const end = add(root, mul(u, d));
  return { joint: pick, end };
}

/** Convex hull (monotone chain), counter-clockwise on screen. */
export function hull(points: Pt[]): Pt[] {
  const pts = [...points].sort((p, q) => p.x - q.x || p.y - q.y);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0)
      lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0)
      upper.pop();
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

const f = (n: number) => (Math.round(n * 10) / 10).toString();
export const fp = (p: Pt) => `${f(p.x)},${f(p.y)}`;

/** Closed path through polygon corners, each corner rounded with a quadratic of radius r (clamped). */
export function roundedPoly(pts: Pt[], r: number): string {
  const n = pts.length;
  if (n < 3) return "";
  let d = "";
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n]!;
    const cur = pts[i]!;
    const next = pts[(i + 1) % n]!;
    const a = sub(prev, cur);
    const b = sub(next, cur);
    const ra = Math.min(r, len(a) / 2);
    const rb = Math.min(r, len(b) / 2);
    const p1 = add(cur, mul(a, ra / Math.max(1e-6, len(a))));
    const p2 = add(cur, mul(b, rb / Math.max(1e-6, len(b))));
    d += `${i === 0 ? "M" : "L"} ${fp(p1)} Q ${fp(cur)} ${fp(p2)} `;
  }
  return d + "Z";
}

/** Smooth closed path through points (Catmull-Rom → cubic Béziers). */
export function smoothClosed(pts: Pt[], tension = 1): string {
  const n = pts.length;
  if (n < 3) return "";
  let d = `M ${fp(pts[0]!)} `;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const c1 = add(p1, mul(sub(p2, p0), tension / 6));
    const c2 = sub(p2, mul(sub(p3, p1), tension / 6));
    d += `C ${fp(c1)} ${fp(c2)} ${fp(p2)} `;
  }
  return d + "Z";
}

/** Smooth open path through points. */
export function smoothOpen(pts: Pt[], tension = 1): string {
  const n = pts.length;
  if (n < 2) return "";
  let d = `M ${fp(pts[0]!)} `;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(n - 1, i + 2)]!;
    const c1 = add(p1, mul(sub(p2, p0), tension / 6));
    const c2 = sub(p2, mul(sub(p3, p1), tension / 6));
    d += `C ${fp(c1)} ${fp(c2)} ${fp(p2)} `;
  }
  return d;
}

export const polyline = (pts: Pt[]): string => pts.map((p, i) => `${i ? "L" : "M"} ${fp(p)}`).join(" ");

/** Ellipse as a path (for clip paths and shading, which need a `d`). */
export const ellipsePath = (cx: number, cy: number, rx: number, ry: number): string =>
  `M ${f(cx - rx)},${f(cy)} A ${f(rx)},${f(ry)} 0 1 0 ${f(cx + rx)},${f(cy)} A ${f(rx)},${f(ry)} 0 1 0 ${f(cx - rx)},${f(cy)} Z`;

/* ---------- Easing ---------- */

export const easeInOut = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
export const easeOut = (t: number): number => 1 - (1 - clamp(t, 0, 1)) ** 2;
export const easeIn = (t: number): number => clamp(t, 0, 1) ** 2;
/** Fractional part, always in [0, 1). */
export const fract = (x: number): number => x - Math.floor(x);
