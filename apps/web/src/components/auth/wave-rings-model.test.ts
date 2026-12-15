import { describe, expect, it } from "vitest";
import {
  ASSEMBLED,
  assembly,
  buildLetters,
  buildRings,
  driftEnvelope,
  inDrift,
  nextDrift,
  RING_PHRASES,
  ringText,
  seeded,
  wave,
} from "./wave-rings-model";

/** A mono letter is about 0.6 of its size wide. */
const measure = (size: number) => size * 0.6;

describe("ringText", () => {
  it("reads the phrases in order, joined with dots", () => {
    const text = ringText(200, 0).join("");
    expect(text.startsWith(`${RING_PHRASES[0]}  ·  ${RING_PHRASES[1]}`)).toBe(true);
  });

  it("never has more letters than the ring has slots, and ends on a separator when it can", () => {
    for (const slots of [40, 97, 180, 333]) {
      const chars = ringText(slots, 2);
      expect(chars.length).toBeLessThanOrEqual(slots);
      expect(chars.length).toBeGreaterThanOrEqual(Math.floor(slots * 0.85));
    }
    expect(ringText(333, 2).join("").endsWith("·  ")).toBe(true);
  });

  it("is empty for an empty ring", () => {
    expect(ringText(0, 0)).toEqual([]);
  });
});

describe("buildRings", () => {
  const rings = buildRings(720, 900, measure);

  it("grows outward: bigger, brighter, further apart", () => {
    expect(rings.length).toBe(11);
    for (let i = 1; i < rings.length; i++) {
      const [a, b] = [rings[i - 1]!, rings[i]!];
      expect(b.radius).toBeGreaterThan(a.radius);
      expect(b.fontSize).toBeGreaterThan(a.fontSize);
      expect(b.alpha).toBeGreaterThan(a.alpha);
    }
    const gap = (i: number) => rings[i + 1]!.radius - rings[i]!.radius;
    expect(gap(rings.length - 2)).toBeGreaterThan(gap(0));
  });

  it("turns neighbouring rings in opposite directions", () => {
    for (let i = 1; i < rings.length; i++)
      expect(Math.sign(rings[i]!.spin)).toBe(-Math.sign(rings[i - 1]!.spin));
  });

  it("spaces letters so they never touch", () => {
    for (const r of rings) {
      const spacing = (2 * Math.PI * r.radius) / r.chars.length;
      expect(spacing).toBeGreaterThanOrEqual(measure(r.fontSize));
    }
  });

  it("reaches past the panel's corners", () => {
    expect(rings.at(-1)!.radius).toBeGreaterThan(Math.hypot(360, 450));
  });

  it("is empty for a panel with no size", () => {
    expect(buildRings(0, 900, measure)).toEqual([]);
  });
});

describe("letters", () => {
  const rings = buildRings(720, 900, measure);
  const letters = buildLetters(rings, 720, 900);

  it("has one letter per non-space slot", () => {
    const slots = rings.reduce((n, r) => n + r.chars.filter((c) => c !== " ").length, 0);
    expect(letters.length).toBe(slots);
  });

  it("starts scattered and is home once assembled", () => {
    for (const l of letters) {
      expect(assembly(l, 0)).toBe(0);
      expect(assembly(l, ASSEMBLED)).toBe(1);
    }
  });

  it("settles the inner rings first", () => {
    const inner = letters.filter((l) => l.ring === 0);
    const outer = letters.filter((l) => l.ring === rings.length - 1);
    const mean = (ls: typeof letters) => ls.reduce((s, l) => s + l.delay, 0) / ls.length;
    expect(mean(inner)).toBeLessThan(mean(outer));
  });
});

describe("motion", () => {
  it("keeps the wave within -1..1", () => {
    const rand = seeded(3);
    for (let i = 0; i < 200; i++) {
      const w = wave(rand() * 900, rand() * 7, rand() * 60);
      expect(Math.abs(w)).toBeLessThanOrEqual(1);
    }
  });

  it("drifts out and comes back", () => {
    expect(driftEnvelope(0)).toBe(0);
    expect(driftEnvelope(0.5)).toBeCloseTo(1);
    expect(driftEnvelope(1)).toBe(0);
    expect(driftEnvelope(1.4)).toBe(0);
  });

  it("finds the letters of a drift, wrapping round the ring", () => {
    const d = { ring: 2, from: 98, count: 4, start: 0, duration: 3, reach: 30, lean: 0 };
    expect(inDrift(d, 2, 98, 100)).toBe(0);
    expect(inDrift(d, 2, 1, 100)).toBe(1);
    expect(inDrift(d, 2, 2, 100)).toBeNull();
    expect(inDrift(d, 3, 98, 100)).toBeNull();
  });

  it("drifts on the outer rings only", () => {
    const rings = buildRings(720, 900, measure);
    const rand = seeded(5);
    for (let i = 0; i < 50; i++) {
      const d = nextDrift(rings, 10, rand)!;
      expect(d.ring).toBeGreaterThanOrEqual(Math.floor(rings.length * 0.4));
      expect(d.ring).toBeLessThan(rings.length);
    }
    expect(nextDrift([], 10, rand)).toBeNull();
  });
});
