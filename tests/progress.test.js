import { describe, it, expect } from "vitest";
import { TrackLocator } from "../src/progress.js";

// Synthetic circular track: radius 100, N samples, counterclockwise in XZ.
// Left normal convention matches the builder: n = (-t.z, 0, t.x).
function circleSamples(N = 100, R = 100) {
  const C = 2 * Math.PI * R;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 2 * Math.PI;
    const t = { x: -Math.sin(a), y: 0, z: Math.cos(a) };
    samples.push({
      pos: { x: R * Math.cos(a), y: 0, z: R * Math.sin(a) },
      tangent: t,
      normal: { x: -t.z, y: 0, z: t.x },
      dist: (i / N) * C,
      curvature: 1 / R,
    });
  }
  return { samples, length: C };
}

describe("TrackLocator", () => {
  it("finds the nearest sample near the previous index", () => {
    const { samples, length } = circleSamples();
    const loc = new TrackLocator(samples, length);
    loc.reset(0);
    const a = (10 / 100) * 2 * Math.PI;
    const res = loc.update({ x: 100 * Math.cos(a), y: 0, z: 100 * Math.sin(a) });
    expect(res.index).toBe(10);
    expect(res.dist).toBeCloseTo(samples[10].dist, 5);
  });

  it("converges to a far position over repeated updates (windowed search)", () => {
    const { samples, length } = circleSamples();
    const loc = new TrackLocator(samples, length);
    loc.reset(0);
    const a = (50 / 100) * 2 * Math.PI;
    const p = { x: 100 * Math.cos(a), y: 0, z: 100 * Math.sin(a) };
    let res;
    for (let k = 0; k < 5; k++) res = loc.update(p);
    expect(res.index).toBe(50);
  });

  it("signs lateral offset along the left normal", () => {
    const { samples, length } = circleSamples();
    const loc = new TrackLocator(samples, length);
    loc.reset(0);
    // At angle 0 the left normal points toward the circle center (-1, 0, 0).
    // Radius 90 (inside) is 10 units along the normal -> lateral +10.
    let res = loc.update({ x: 90, y: 0, z: 0 });
    // The projected polygonal centerline lies just inside the ideal circle.
    expect(res.lateral).toBeCloseTo(10, 1);
    // Radius 110 (outside) -> lateral -10.
    res = loc.update({ x: 110, y: 0, z: 0 });
    expect(res.lateral).toBeCloseTo(-10, 5);
  });

  it("wraps the search window across the start/finish seam", () => {
    const { samples, length } = circleSamples();
    const loc = new TrackLocator(samples, length);
    loc.reset(98);
    const a = (2 / 100) * 2 * Math.PI;
    const res = loc.update({ x: 100 * Math.cos(a), y: 0, z: 100 * Math.sin(a) });
    expect(res.index).toBe(2);
  });

  it("disambiguates a figure-8 crossover by staying near the previous index", () => {
    // Two branches crossing at the origin with the same XZ but different
    // heights and far-apart indices, like Suzuka's bridge.
    const mk = (x, y, z, dist) => ({
      pos: { x, y, z },
      tangent: { x: 1, y: 0, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
      dist,
      curvature: 0,
    });
    const samples = [];
    for (let i = 0; i < 50; i++) samples.push(mk(i - 25, 0, 0, i * 10)); // ground branch along x
    for (let i = 0; i < 50; i++) samples.push(mk(0, 7, i - 25, 500 + i * 10)); // bridge branch along z
    const loc = new TrackLocator(samples, 1000);

    loc.reset(25); // on the ground branch at the crossing
    let res = loc.update({ x: 0.1, y: 0, z: 0 });
    expect(res.index).toBeLessThan(50);
    expect(res.height).toBe(0);

    loc.reset(75); // on the bridge at the crossing
    res = loc.update({ x: 0, y: 7, z: 0.1 });
    expect(res.index).toBeGreaterThanOrEqual(50);
    expect(res.height).toBe(7);
  });

  it("follows a ramp continuously as the nearest sample changes", () => {
    const samples = [[0, 0, 0], [10, 2, 0], [20, 4, 0], [20, 4, 10], [0, 0, 10]]
      .map(([x, y, z], i) => ({ pos: { x, y, z }, dist: i * 10,
        tangent: { x: 1, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 }, grade: 0.2 }));
    const loc = new TrackLocator(samples, 50);
    const a = loc.update({ x: 4.9, z: 0 });
    const b = loc.update({ x: 5.1, z: 0 });
    expect(a.index).toBe(0);
    expect(b.index).toBe(1);
    expect(a.height).toBeCloseTo(0.98);
    expect(b.height).toBeCloseTo(1.02);
    expect(b.dist - a.dist).toBeCloseTo(0.2);
    expect(b.center.x).toBeCloseTo(5.1);
    expect(b.grade).toBeCloseTo(0.2);
  });

  it("interpolates the closing segment's height and wraps lap distance", () => {
    const { samples, length } = circleSamples();
    samples[99].pos.y = 8;
    samples[0].pos.y = 2;
    const a = samples[99].pos, b = samples[0].pos;
    const loc = new TrackLocator(samples, length);
    loc.reset(99);
    const mid = loc.update({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
    expect(mid.height).toBeCloseTo(5);
    expect(mid.dist).toBeCloseTo(length * 0.995);
    const line = loc.update(b);
    expect(line.dist).toBeCloseTo(0);
    expect(line.height).toBeCloseTo(2);
  });
});
