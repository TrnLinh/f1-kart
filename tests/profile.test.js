// tests/profile.test.js
import { describe, it, expect } from "vitest";
import { medianFilter3, smoothCircular, smoothRoadHeights } from "../src/track/profile.js";
import spa from "../src/track/data/spa-2026.json";

describe("medianFilter3", () => {
  it("removes an isolated spike", () => {
    expect(medianFilter3([5, 5, 30, 5, 5])).toEqual([5, 5, 5, 5, 5]);
  });
  it("treats the array as circular (spike at the seam)", () => {
    expect(medianFilter3([40, 5, 5, 5, 5])).toEqual([5, 5, 5, 5, 5]);
  });
  it("keeps a gentle plateau ramp unchanged", () => {
    expect(medianFilter3([1, 1, 2, 3, 3, 3])).toEqual([1, 1, 2, 3, 3, 3]);
  });
  it("does not mutate its input", () => {
    const input = [5, 5, 30, 5, 5];
    medianFilter3(input);
    expect(input).toEqual([5, 5, 30, 5, 5]);
  });
});

it("reduces Spa's short road bumps while retaining its measured hills", () => {
  const source = spa.points.map(p => p[1]);
  const smooth = smoothRoadHeights(source);
  const roughness = a => Math.sqrt(a.reduce((sum, v, i) =>
    sum + (a[(i + 1) % a.length] - 2 * v + a[(i - 1 + a.length) % a.length]) ** 2, 0) / a.length);
  expect(roughness(smooth)).toBeLessThan(roughness(source) * 0.65);
  expect(Math.max(...smooth.map((v, i) => Math.abs(v - source[i])))).toBeLessThan(0.15);
  const range = a => Math.max(...a) - Math.min(...a);
  expect(Math.abs(range(smooth) - range(source))).toBeLessThan(0.1);
  expect(spa.points.map(p => p[1])).toEqual(source);
});

describe("smoothCircular", () => {
  it("keeps a constant profile unchanged", () => {
    expect(smoothCircular([4, 4, 4, 4], 3)).toEqual([4, 4, 4, 4]);
  });
  it("averages over the window, wrapping the seam", () => {
    expect(smoothCircular([0, 6, 0, 0, 0, 0], 3)).toEqual([2, 2, 2, 0, 0, 0]);
  });
  it("preserves the mean of the profile", () => {
    const vals = [3, 9, 1, 7, 5, 5];
    const out = smoothCircular(vals, 5);
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean(out)).toBeCloseTo(mean(vals), 10);
  });
});
