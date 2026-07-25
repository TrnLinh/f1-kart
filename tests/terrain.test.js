import { describe, it, expect } from "vitest";
import { makeGroundHeight } from "../src/track/terrain.js";

// A straight 180 m line of samples along +x at ground height 8.
function lineSamples({ y = 8, lift = 0, count = 60, spacing = 3, z = 0 } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    pos: { x: i * spacing, y: y + lift, z },
    lift,
  }));
}

// Two parallel roads along +x: one at y=0/z=0, a neighbour `gap` meters away
// and 6 m higher — the stacked-switchback shape that stressed the corridor
// clamp (e.g. Monaco).
function roadPair(gap) {
  return makeGroundHeight([
    ...lineSamples({ y: 0 }),
    ...lineSamples({ y: 6, z: gap }),
  ]);
}

describe("makeGroundHeight", () => {
  it("matches track ground height on and near the track", () => {
    const h = makeGroundHeight(lineSamples());
    expect(h(90, 0)).toBeCloseTo(8, 1);
    expect(h(90, 30)).toBeCloseTo(8, 1);
  });
  it("fades to zero far from the track", () => {
    const h = makeGroundHeight(lineSamples());
    expect(h(90, 500)).toBe(0);
    const mid = h(90, 180);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(8);
  });
  it("fades monotonically", () => {
    const h = makeGroundHeight(lineSamples());
    expect(h(90, 150)).toBeGreaterThan(h(90, 200));
    expect(h(90, 200)).toBeGreaterThanOrEqual(h(90, 235));
  });
  it("ignores bridge lift — ground follows terrain, not the deck", () => {
    const h = makeGroundHeight(lineSamples({ y: 0, lift: 6 }));
    expect(h(90, 0)).toBeCloseTo(0, 5);
  });

  describe("parallel roads at different heights (corridor clamp)", () => {
    it("keeps the ground at the lower road at the lower road's height", () => {
      for (const gap of [12, 30]) {
        const h = roadPair(gap);
        expect(Math.abs(h(90, 0))).toBeLessThan(0.05);
      }
    });
    it("has no step at the old corridor-window cliff locations", () => {
      // Hard 9 m corridor cutoffs used to step 0.44 m across z=9 (gap 30,
      // where the clamp switched off) and 0.56 m across z=3 (gap 12, where
      // the neighbour road entered the window).
      const eps = 0.02;
      const h30 = roadPair(30);
      expect(Math.abs(h30(90, 9 + eps / 2) - h30(90, 9 - eps / 2))).toBeLessThan(0.05);
      const h12 = roadPair(12);
      expect(Math.abs(h12(90, 3 + eps / 2) - h12(90, 3 - eps / 2))).toBeLessThan(0.05);
    });
    it("transitions continuously everywhere between the roads", () => {
      for (const gap of [12, 30]) {
        const h = roadPair(gap);
        let maxStep = 0;
        let prev = h(90, -2);
        for (let z = -2 + 0.02; z <= gap + 2; z += 0.02) {
          const cur = h(90, z);
          maxStep = Math.max(maxStep, Math.abs(cur - prev));
          prev = cur;
        }
        // Steepest legitimate slope measured ~0.024 m per 2 cm (the bank
        // midway between roads 12 m apart); a reintroduced cliff is >0.4 m.
        expect(maxStep).toBeLessThan(0.05);
      }
    });
  });
});
