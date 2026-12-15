/**
 * Glittering particle marks (akai.run's model logos and footer wordmark), rebuilt for Strix.
 *
 * A shape is sampled once into dots held in typed arrays (`Dots`). Every frame each dot twinkles, and a
 * small spring simulation runs on it: the cursor pushes nearby dots away (force falling off with distance
 * inside a radius), a spring pulls each dot back to its home and damping makes it glide and settle. On
 * first view the dots assemble: they fly in from a scattered cloud to their homes, eased out, staggered.
 *
 * The Models field draws all six icons on one canvas from one shared requestAnimationFrame loop, and stops
 * when off screen or the tab is hidden. The footer wordmark (footer-wordmark.tsx) uses the same `Dots`.
 */

/** A logo drawn into a `size` x `size` square, in white, on a cleared canvas. */
export type IconDraw = (ctx: CanvasRenderingContext2D, size: number) => void;

/** Dots of one shape: home (in the shape's own units), physics offset and velocity in CSS px, looks. */
export class Dots {
  readonly n: number;
  readonly hx: Float32Array;
  readonly hy: Float32Array;
  readonly ox: Float32Array;
  readonly oy: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  /** Where the dot starts before it assembles (offset from home, CSS px). */
  readonly sx: Float32Array;
  readonly sy: Float32Array;
  /** Its own delay into the assembly (s). */
  readonly delay: Float32Array;
  readonly r: Float32Array;
  readonly a: Float32Array;
  readonly phase: Float32Array;
  readonly speed: Float32Array;
  /** Colour as 0xBBGGRR (white unless the mark is tinted). */
  readonly rgb: Uint32Array;

  constructor(n: number) {
    this.n = n;
    const f = () => new Float32Array(n);
    this.hx = f();
    this.hy = f();
    this.ox = f();
    this.oy = f();
    this.vx = f();
    this.vy = f();
    this.sx = f();
    this.sy = f();
    this.delay = f();
    this.r = f();
    this.a = f();
    this.phase = f();
    this.speed = f();
    this.rgb = new Uint32Array(n).fill(0xffffff);
  }

  /** Gives every dot a start in a cloud `near`..`far` px away and a delay up to `spread` s. */
  scatter(rand: () => number, near: number, far: number, spread: number) {
    for (let i = 0; i < this.n; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = near + (far - near) * Math.sqrt(rand());
      this.sx[i] = Math.cos(ang) * dist;
      this.sy[i] = Math.sin(ang) * dist * 0.8;
      this.delay[i] = rand() * spread;
    }
  }
}

/** How the dots answer the cursor: repel radius (px), peak push (px/s²), spring (1/s²), damping (1/s). */
export type Physics = { radius: number; force: number; spring: number; damping: number };

/**
 * One physics step. A dot's home on screen is `(cx + hx * scale, cy + hy * scale)`; the pointer is in
 * the same space (or NaN when away). Returns true while any dot is still moving.
 */
export function stepDots(
  d: Dots,
  cx: number,
  cy: number,
  scale: number,
  px: number,
  py: number,
  dt: number,
  phys: Physics,
): boolean {
  const { radius, force, spring, damping } = phys;
  const r2 = radius * radius;
  const keep = Math.exp(-damping * dt);
  const near = !Number.isNaN(px);
  let moving = false;
  for (let i = 0; i < d.n; i++) {
    let ox = d.ox[i]!;
    let oy = d.oy[i]!;
    let vx = d.vx[i]!;
    let vy = d.vy[i]!;
    if (near) {
      const dx = cx + d.hx[i]! * scale + ox - px;
      const dy = cy + d.hy[i]! * scale + oy - py;
      const q = dx * dx + dy * dy;
      if (q < r2) {
        const dist = Math.sqrt(q) || 0.001;
        const fall = 1 - dist / radius;
        const push = (force * fall * fall) / dist;
        vx += dx * push * dt;
        vy += dy * push * dt;
      }
    }
    if (ox === 0 && oy === 0 && vx === 0 && vy === 0) continue;
    vx = (vx - ox * spring * dt) * keep;
    vy = (vy - oy * spring * dt) * keep;
    ox += vx * dt;
    oy += vy * dt;
    // Settled: snap home so idle dots cost nothing.
    if (Math.abs(ox) < 0.02 && Math.abs(oy) < 0.02 && Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) {
      ox = oy = vx = vy = 0;
    } else moving = true;
    d.ox[i] = ox;
    d.oy[i] = oy;
    d.vx[i] = vx;
    d.vy[i] = vy;
  }
  return moving;
}

/** Eased progress (0..1) of dot `i`'s assembly, `elapsed` s after it began, over `dur` s. */
export function assembled(d: Dots, i: number, elapsed: number, dur: number): number {
  const p = (elapsed - d.delay[i]!) / dur;
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const q = 1 - p;
  return 1 - q * q * q;
}

const SAMPLE = 220;

/** How a mark is sampled: outline-only keeps just the dots along its edges (akai's dotted outlines);
 * `tint` gives a dot's colour (0xBBGGRR) from its home (-0.5..0.5). */
export type SampleOptions = { outline?: boolean; tint?: (x: number, y: number) => number };

/** Samples a logo into dots on a jittered grid, keeping edges more than fills. Homes run -0.5..0.5. */
export function sampleIcon(draw: IconDraw, seed: number, opts: SampleOptions = {}): Dots {
  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE;
  canvas.height = SAMPLE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return new Dots(0);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  draw(ctx, SAMPLE);
  const data = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
  const at = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= SAMPLE || y >= SAMPLE) return 0;
    return data[(y * SAMPLE + x) * 4 + 3]!;
  };
  const rand = mulberry32(seed);
  const out: number[] = [];
  const step = opts.outline ? 2.3 : 3.4;
  for (let gy = 0; gy < SAMPLE; gy += step) {
    for (let gx = 0; gx < SAMPLE; gx += step) {
      const x = Math.round(gx + (rand() - 0.5) * step);
      const y = Math.round(gy + (rand() - 0.5) * step);
      if (at(x, y) < 128) continue;
      const k = opts.outline ? 3 : 4;
      const edge = at(x - k, y) < 128 || at(x + k, y) < 128 || at(x, y - k) < 128 || at(x, y + k) < 128;
      if (!edge && (opts.outline || rand() > 0.42)) continue;
      out.push(
        x / SAMPLE - 0.5,
        y / SAMPLE - 0.5,
        // Outlines are drawn with fewer, so slightly bigger and brighter, dots.
        edge ? (opts.outline ? 1.1 : 0.75) + rand() * 0.6 : 0.55 + rand() * 0.5,
        edge ? (opts.outline ? 0.9 : 0.8) + rand() * 0.2 : 0.4 + rand() * 0.4,
        rand() * Math.PI * 2,
        1.2 + rand() * 3.2,
      );
    }
  }
  const d = new Dots(out.length / 6);
  for (let i = 0; i < d.n; i++) {
    d.hx[i] = out[i * 6]!;
    d.hy[i] = out[i * 6 + 1]!;
    d.r[i] = out[i * 6 + 2]!;
    d.a[i] = out[i * 6 + 3]!;
    d.phase[i] = out[i * 6 + 4]!;
    d.speed[i] = out[i * 6 + 5]!;
    if (opts.tint) d.rgb[i] = opts.tint(d.hx[i]!, d.hy[i]!);
  }
  d.scatter(rand, 60, 260, 0.35);
  return d;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An icon placed on a field: centre and size in CSS px, plus its hover glow and focus breathing. */
export type Placed = {
  cx: number;
  cy: number;
  size: number;
  dots: Dots;
  seed: number;
  /** Hovered or focused: a touch brighter (0..1). */
  lit: number;
  /** Keyboard focus: dots breathe outwards and back (0..1). */
  breathe: number;
};

/** Icons: repel ~55px, a quick spring with a little overshoot. */
/** A gentle push (owner, 2026-12-15): the marks ripple under the cursor but keep their shape. */
const ICON_PHYS: Physics = { radius: 44, force: 1500, spring: 110, damping: 11 };
const ASSEMBLE = 1.2;
const STAGGER = 0.14;

type Field = {
  canvas: HTMLCanvasElement;
  icons: Placed[];
  stars: { x: number; y: number; a: number; phase: number }[];
  visible: boolean;
  still: boolean;
  /** Pointer in client coordinates, NaN when away. */
  px: number;
  py: number;
  /** When the dots began to assemble (s), NaN until the field is first seen. */
  born: number;
  /** Smoothed breathing per icon. */
  breath: Float32Array;
  last: number;
  pixels: Pixels;
};

const fields = new Set<Field>();
let raf = 0;

function frame(now: number) {
  raf = 0;
  const t = now / 1000;
  let any = false;
  for (const f of fields) {
    if (!f.visible) continue;
    any = true;
    paint(f, t);
  }
  if (any && !document.hidden) raf = requestAnimationFrame(frame);
}

function kick() {
  if (!raf && typeof window !== "undefined" && !document.hidden) raf = requestAnimationFrame(frame);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", kick);
}

/**
 * Draws white square dots straight into a pixel buffer and uploads it once a frame. For thousands of
 * tiny dots of varying alpha this is far cheaper than a fillRect (and an alpha change) per dot, and it
 * holds 60fps for the 16k-speck wordmark. Overlapping dots keep the brighter one.
 */
export class Pixels {
  private img: ImageData | null = null;
  private buf = new Uint32Array(0);
  private ctx: CanvasRenderingContext2D | null = null;
  w = 0;
  h = 0;
  private dpr = 1;

  /** Fits `canvas` to its box at the device pixel ratio (capped at `maxDpr`) and clears the buffer. */
  begin(canvas: HTMLCanvasElement, maxDpr = 2): boolean {
    this.ctx ??= canvas.getContext("2d");
    if (!this.ctx) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.w = canvas.clientWidth;
    this.h = canvas.clientHeight;
    const W = Math.max(1, Math.round(this.w * dpr));
    const H = Math.max(1, Math.round(this.h * dpr));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    if (!this.img || this.img.width !== W || this.img.height !== H) {
      this.img = this.ctx.createImageData(W, H);
      this.buf = new Uint32Array(this.img.data.buffer);
    } else this.buf.fill(0);
    this.dpr = dpr;
    return true;
  }

  /** A square of side `size` (CSS px) centred on (x, y), at `alpha` (0..1), white or `rgb` (0xBBGGRR). */
  dot(x: number, y: number, size: number, alpha: number, rgb = 0xffffff) {
    const img = this.img;
    if (!img) return;
    const W = img.width;
    const side = size * this.dpr;
    const s = side < 1 ? 1 : Math.round(side);
    // Sub-pixel dots dim instead of shrinking.
    const a = Math.round(Math.min(1, alpha * (side < 1 ? side : 1)) * 255);
    if (a <= 2) return;
    const x0 = Math.round(x * this.dpr - s / 2);
    const y0 = Math.round(y * this.dpr - s / 2);
    if (x0 < 0 || y0 < 0 || x0 + s > W || y0 + s > img.height) return;
    // Little-endian RGBA: alpha is the top byte.
    const v = ((a << 24) | rgb) >>> 0;
    const buf = this.buf;
    for (let yy = 0; yy < s; yy++) {
      const row = (y0 + yy) * W + x0;
      for (let xx = 0; xx < s; xx++) {
        if (buf[row + xx]! >>> 24 < a) buf[row + xx] = v;
      }
    }
  }

  /** Puts the frame on the canvas. */
  end() {
    if (this.ctx && this.img) this.ctx.putImageData(this.img, 0, 0);
  }
}

function paint(f: Field, t: number) {
  const px2 = f.pixels;
  if (!px2.begin(f.canvas)) return;
  const { w, h } = px2;
  const still = f.still;
  const dt = Math.min(1 / 30, Math.max(0, t - f.last));
  f.last = t;

  for (const s of f.stars) {
    px2.dot(s.x * w, s.y * h, 1, still ? s.a : s.a * (0.55 + 0.45 * Math.sin(t * 0.8 + s.phase)));
  }

  // The pointer relative to the canvas (read each frame, as smooth scrolling moves the canvas under it).
  let px = NaN;
  let py = NaN;
  if (!still && !Number.isNaN(f.px)) {
    const box = f.canvas.getBoundingClientRect();
    px = f.px - box.left;
    py = f.py - box.top;
  }
  const since = Number.isNaN(f.born) ? -1 : t - f.born;

  f.icons.forEach((icon, k) => {
    const p = icon.seed;
    // A gentle drift of a px or two, every ~9s, out of step between icons, so the grid still reads even.
    const loop = still ? 0 : (t / 9) * Math.PI * 2 + p;
    const ox = icon.cx + (still ? 0 : Math.cos(loop) * 1.6);
    const oy = icon.cy + (still ? 0 : Math.sin(loop) * 1.4);
    const pulse = still ? 1 : 0.86 + 0.14 * Math.cos((t / 4.2) * Math.PI * 2 + p);
    const glow = pulse + icon.lit * 0.18;
    const sz = icon.size;
    const d = icon.dots;

    // Focus breathing eases in and out; it adds a soft outward swell, not a push.
    f.breath[k] = f.breath[k]! + (icon.breathe - f.breath[k]!) * Math.min(1, dt * 6);
    const swell = still ? 0 : f.breath[k]! * (0.05 + 0.04 * Math.sin(t * 2.4));

    if (!still) stepDots(d, ox, oy, sz, px, py, dt, ICON_PHYS);
    const local = since - k * STAGGER;
    const done = still || local > ASSEMBLE + 0.4;
    if (!still && local < 0 && !done) return;

    for (let i = 0; i < d.n; i++) {
      const e = done ? 1 : assembled(d, i, local, ASSEMBLE);
      if (e <= 0) continue;
      const hx = d.hx[i]! * (1 + swell);
      const hy = d.hy[i]! * (1 + swell);
      const x = ox + hx * sz + d.ox[i]! + d.sx[i]! * (1 - e);
      const y = oy + hy * sz + d.oy[i]! + d.sy[i]! * (1 - e);
      const tw = still ? 1 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * d.speed[i]! + d.phase[i]!));
      // Displaced dots flare a little.
      const off = Math.abs(d.ox[i]!) + Math.abs(d.oy[i]!);
      const flare = off > 0 ? Math.min(0.6, off / 30) : 0;
      px2.dot(x, y, d.r[i]! * (1 + flare * 0.5), Math.min(1, d.a[i]! * (tw + flare) * glow * e), d.rgb[i]!);
    }
  });
  px2.end();
}

/** Starts drawing `icons` on `canvas`; returns controls and a stop function. */
export function mountField(canvas: HTMLCanvasElement, icons: Placed[], still: boolean) {
  const rand = mulberry32(7);
  const stars = Array.from({ length: 110 }, () => ({
    x: rand(),
    y: rand(),
    a: 0.08 + rand() * 0.22,
    phase: rand() * Math.PI * 2,
  }));
  const field: Field = {
    canvas,
    icons,
    stars,
    visible: false,
    still,
    px: NaN,
    py: NaN,
    born: NaN,
    breath: new Float32Array(icons.length),
    last: performance.now() / 1000,
    pixels: new Pixels(),
  };
  fields.add(field);
  const io = new IntersectionObserver(
    ([entry]) => {
      field.visible = !!entry?.isIntersecting;
      // The marks assemble once, when a good part of the field is on screen.
      if (entry && entry.intersectionRatio >= 0.3 && Number.isNaN(field.born))
        field.born = performance.now() / 1000;
      if (field.visible) {
        field.last = performance.now() / 1000;
        if (field.still) paint(field, 0);
        else kick();
      }
    },
    { threshold: [0, 0.3] },
  );
  io.observe(canvas);
  const ro = new ResizeObserver(() => paint(field, performance.now() / 1000));
  ro.observe(canvas);
  return {
    /** Redraw once (for still fields, after a layout or hover change). */
    redraw: () => (field.still ? paint(field, 0) : kick()),
    /** The pointer in client coordinates; call with NaN when it leaves. */
    point: (x: number, y: number) => {
      field.px = x;
      field.py = y;
    },
    stop: () => {
      io.disconnect();
      ro.disconnect();
      fields.delete(field);
    },
  };
}
