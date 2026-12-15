import { describe, expect, it } from "vitest";
import { Dots, assembled, mulberry32, stepDots, type Physics } from "./particle-field";

const PHYS: Physics = { radius: 50, force: 4000, spring: 70, damping: 9 };

/** One dot whose home is the origin. */
function oneDot(): Dots {
  return new Dots(1);
}

describe("stepDots", () => {
  it("leaves dots at rest when the pointer is away", () => {
    const d = oneDot();
    expect(stepDots(d, 0, 0, 1, Number.NaN, Number.NaN, 1 / 60, PHYS)).toBe(false);
    expect([d.ox[0], d.oy[0]]).toEqual([0, 0]);
  });

  it("pushes a dot away from a nearby pointer", () => {
    const d = oneDot();
    // Pointer 10px to the left of the dot: the dot moves right.
    expect(stepDots(d, 0, 0, 1, -10, 0, 1 / 60, PHYS)).toBe(true);
    expect(d.vx[0]!).toBeGreaterThan(0);
    expect(d.ox[0]!).toBeGreaterThan(0);
  });

  it("ignores a pointer outside the repel radius", () => {
    const d = oneDot();
    stepDots(d, 0, 0, 1, -80, 0, 1 / 60, PHYS);
    expect(d.vx[0]).toBe(0);
  });

  it("springs a pushed dot back home and snaps it once settled", () => {
    const d = oneDot();
    d.ox[0] = 20;
    let moving = true;
    for (let f = 0; f < 600 && moving; f++)
      moving = stepDots(d, 0, 0, 1, Number.NaN, Number.NaN, 1 / 60, PHYS);
    expect(moving).toBe(false);
    expect([d.ox[0], d.oy[0], d.vx[0], d.vy[0]]).toEqual([0, 0, 0, 0]);
  });
});

describe("assembled", () => {
  it("eases from 0 to 1 after the dot's own delay", () => {
    const d = oneDot();
    d.delay[0] = 0.2;
    expect(assembled(d, 0, 0.1, 1)).toBe(0);
    const mid = assembled(d, 0, 0.7, 1);
    expect(mid).toBeGreaterThan(0.5); // ease-out: past halfway at the midpoint
    expect(mid).toBeLessThan(1);
    expect(assembled(d, 0, 1.2, 1)).toBe(1);
  });
});

describe("Dots.scatter", () => {
  it("starts every dot within the given distance band", () => {
    const d = new Dots(200);
    d.scatter(mulberry32(7), 60, 260, 0.35);
    for (let i = 0; i < d.n; i++) {
      // y is squashed by 0.8, so the distance sits between 0.8·near and far.
      const dist = Math.hypot(d.sx[i]!, d.sy[i]!);
      expect(dist).toBeGreaterThanOrEqual(60 * 0.8 - 1e-3);
      expect(dist).toBeLessThanOrEqual(260 + 1e-3);
      expect(d.delay[i]!).toBeGreaterThanOrEqual(0);
      expect(d.delay[i]!).toBeLessThan(0.35);
    }
  });
});
