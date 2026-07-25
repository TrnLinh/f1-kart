import { describe, it, expect } from "vitest";
import { makeGroundHeight } from "../src/track/terrain.js";

// A straight 180 m line of samples along +x at ground height 8.
function lineSamples({ y = 8, lift = 0, count = 60, spacing = 3 } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    pos: { x: i * spacing, y: y + lift, z: 0 },
    lift,
  }));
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
});
