/**
 * The geometry and motion of the wave-text rings beside log-in, sign-up and onboarding (wave-rings.tsx
 * draws them). Plain math, no canvas, so it can be tested.
 *
 * Concentric rings of uppercase mono text about Strix. Inner rings are small and faint, outer ones larger
 * and brighter. Each ring turns slowly, neighbours in opposite directions. A soft wave runs outward through
 * them, nudging every letter's radius and brightness. On first view the letters fly in from scattered
 * places and settle on their rings; now and then a short run of letters drifts off and comes back.
 */

/** Short lines about Strix, read around the rings. */
export const RING_PHRASES = [
  "ONE SENTENCE IN",
  "A FINISHED VIDEO OUT",
  "POSTS ITSELF TO YOUTUBE",
  "PASTE A PRODUCT LINK",
  "A MONTH OF SHORTS",
  "SEVEN STYLES",
  "YOUR OWN AI",
  "SCRIPT · VOICE · SCENES",
  "THE CALENDAR FILLS ITSELF",
  "MADE WHILE YOU SLEEP",
] as const;

const SEPARATOR = "  ·  ";

export interface Ring {
  /** Resting radius (CSS px). */
  radius: number;
  /** 0 (innermost) to 1 (outermost). */
  depth: number;
  fontSize: number;
  /** Resting opacity of its letters. */
  alpha: number;
  /** Turn speed in rad/s; the sign alternates ring to ring. */
  spin: number;
  /** Its text, one entry per letter slot (spaces included), evenly spaced around the ring. */
  chars: string[];
  /** Where the first letter sits (rad). */
  offset: number;
}

export interface Letter {
  ring: number;
  /** Its slot on the ring. */
  index: number;
  /** Where it starts before assembling: offset from home (CSS px) and a spin (rad). */
  sx: number;
  sy: number;
  spin: number;
  /** Its own delay into the assembly (s). */
  delay: number;
}

/** A run of letters that drifts off its ring and returns. */
export interface Drift {
  ring: number;
  from: number;
  count: number;
  start: number;
  duration: number;
  /** How far out it goes (CSS px) and which way it leans (rad). */
  reach: number;
  lean: number;
}

/** Seeded random numbers in [0, 1), so a layout is the same on every draw. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The phrases read in a loop from `start`, joined with dots, long enough for `slots` letters. */
export function ringText(slots: number, start: number, phrases: readonly string[] = RING_PHRASES): string[] {
  if (slots <= 0 || phrases.length === 0) return [];
  let text = "";
  for (let i = 0; text.length < slots; i++) text += phrases[(start + i) % phrases.length] + SEPARATOR;
  // End on a separator where one falls near the end, so the ring doesn't break mid-word where it meets its
  // own start; the letters then spread a little wider to close the circle.
  const cut = text.lastIndexOf(SEPARATOR, slots - SEPARATOR.length);
  return [...(cut >= slots * 0.85 ? text.slice(0, cut + SEPARATOR.length) : text.slice(0, slots))];
}

/**
 * Rings for a `width` x `height` panel. `measure(size)` is the advance of one mono letter at that font size.
 * The outermost rings reach past the panel's corners so the pattern fills it.
 */
export function buildRings(
  width: number,
  height: number,
  measure: (fontSize: number) => number,
  count = 11,
): Ring[] {
  if (width <= 0 || height <= 0) return [];
  const reach = Math.hypot(width, height) * 0.56;
  const inner = Math.min(width, height) * 0.07;
  const rand = seeded(7);
  const rings: Ring[] = [];
  for (let i = 0; i < count; i++) {
    const depth = count === 1 ? 1 : i / (count - 1);
    // Rings spread wider apart outward.
    const radius = inner + (reach - inner) * Math.pow(depth, 1.25);
    const fontSize = 6.5 + 7.5 * depth;
    const advance = measure(fontSize) + fontSize * 0.32;
    const slots = Math.max(8, Math.floor((2 * Math.PI * radius) / advance));
    rings.push({
      radius,
      depth,
      fontSize,
      alpha: 0.1 + 0.55 * Math.pow(depth, 1.1),
      spin: (i % 2 === 0 ? 1 : -1) * (0.05 - 0.03 * depth),
      chars: ringText(slots, i * 3),
      offset: rand() * Math.PI * 2,
    });
  }
  return rings;
}

/** Every letter of the rings, with where it starts and when it assembles. */
export function buildLetters(rings: Ring[], width: number, height: number, seed = 11): Letter[] {
  const rand = seeded(seed);
  const letters: Letter[] = [];
  rings.forEach((ring, r) => {
    for (let i = 0; i < ring.chars.length; i++) {
      if (ring.chars[i] === " ") continue;
      letters.push({
        ring: r,
        index: i,
        sx: (rand() - 0.5) * width * 0.9,
        sy: (rand() - 0.5) * height * 0.9,
        spin: (rand() - 0.5) * Math.PI * 3,
        // Inner rings settle first; within a ring, letters arrive over a short spread.
        delay: ring.depth * 0.9 + rand() * 0.7,
      });
    }
  });
  return letters;
}

/** How long a letter takes to fly home (s). */
export const ASSEMBLE = 1.5;
/** When every letter is home (s). */
export const ASSEMBLED = 0.9 + 0.7 + ASSEMBLE;

export const easeOutCubic = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);

/** A letter's way home at time `t`: 0 scattered, 1 on its ring. */
export function assembly(letter: Pick<Letter, "delay">, t: number): number {
  return easeOutCubic((t - letter.delay) / ASSEMBLE);
}

/**
 * The outward wave at a radius and angle, -1..1. It travels from the centre outwards; a slow wobble
 * along the ring keeps it from looking like perfect circles.
 */
export function wave(radius: number, angle: number, t: number): number {
  return Math.sin(radius / 70 - t * 1.1 + 0.7 * Math.sin(angle * 3 + t * 0.35));
}

/** How far a drifting letter is from its ring, 0..1, at `u` (0..1 through the drift): out, then back. */
export function driftEnvelope(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  return Math.pow(Math.sin(Math.PI * u), 2);
}

/** A new drift: a short run of letters on one of the outer rings. */
export function nextDrift(rings: Ring[], t: number, rand: () => number): Drift | null {
  if (rings.length === 0) return null;
  const ring = Math.min(rings.length - 1, Math.floor(rings.length * (0.4 + rand() * 0.6)));
  const slots = rings[ring]!.chars.length;
  return {
    ring,
    from: Math.floor(rand() * slots),
    count: 3 + Math.floor(rand() * 6),
    start: t,
    duration: 2.6 + rand() * 1.6,
    reach: 22 + rand() * 40,
    lean: (rand() - 0.5) * 1.2,
  };
}

/** Where letter `index` of `ring` is within a drift (0..1 through it, along the run), or null if not in it. */
export function inDrift(d: Drift, ring: number, index: number, slots: number): number | null {
  if (d.ring !== ring) return null;
  const k = (index - d.from + slots) % slots;
  return k < d.count ? (d.count === 1 ? 0 : k / (d.count - 1)) : null;
}
