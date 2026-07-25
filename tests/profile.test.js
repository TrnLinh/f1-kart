// tests/profile.test.js
import { describe, it, expect } from "vitest";
import { medianFilter3, smoothCircular } from "../src/track/profile.js";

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
