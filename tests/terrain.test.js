import { describe, it, expect } from "vitest";
import { createTerrain, makeGroundHeight } from "../src/track/terrain.js";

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

  describe("terrain mesh resolves hills (no grass above the road)", () => {
    // A hilly straight: 6 m sine swells over ~150 m wavelength — the shape
    // that made the coarse single-plane grid poke through the asphalt on Spa.
    const hilly = Array.from({ length: 60 }, (_, i) => ({
      pos: { x: i * 3, y: 8 + 6 * Math.sin(i / 8), z: 0 },
      lift: 0,
    }));

    // Bilinear-sample a heightfield plane's vertex grid at world (x, z).
    function meshHeightSampler(plane) {
      const p = plane.geometry.parameters;
      const segs = p.widthSegments;
      const pos = plane.geometry.attributes.position;
      const grid = (r, c) => pos.getY(r * (segs + 1) + c);
      return (x, z) => {
        const lx = x - plane.position.x + p.width / 2;
        const lz = z - plane.position.z + p.height / 2;
        const gc = (lx / p.width) * segs;
        const gr = (lz / p.height) * p.heightSegments;
        const c0 = Math.floor(gc);
        const r0 = Math.floor(gr);
        const fc = gc - c0;
        const fr = gr - r0;
        return (
          grid(r0, c0) * (1 - fc) * (1 - fr) +
          grid(r0, c0 + 1) * fc * (1 - fr) +
          grid(r0 + 1, c0) * (1 - fc) * fr +
          grid(r0 + 1, c0 + 1) * fc * fr
        );
      };
    }

    it("keeps the rendered ground at or below the road surface on hills", () => {
      const { mesh } = createTerrain({ samples: hilly }, { grass: 0x4c9e4a });
      const inner = mesh.children.find(
        (m) => m.geometry?.parameters?.widthSegments > 1
      );
      const at = meshHeightSampler(inner);
      // Interior samples only: the open-ended fixture has one-sided IDW at
      // its ends, an artifact real (closed-loop) tracks don't have. The old
      // coarse grid overshot by ~0.2 m here; 0.05 m is visually invisible
      // (the ground already sits 0.08 m below the road).
      for (const s of hilly.slice(8, 52)) {
        const diff = at(s.pos.x, s.pos.z) - s.pos.y;
        expect(diff).toBeLessThan(0.05);
      }
    });

    it("covers the horizon without projecting distant faces under the road", () => {
      const { mesh } = createTerrain({ samples: hilly }, { grass: 0x4c9e4a });
      const [inner, far] = mesh.children;
      expect(far).toBeDefined();
      expect(far.geometry.parameters.width).toBeGreaterThan(4000);
      expect(far.position.y).toBeLessThan(-0.08);
      const { index, attributes: { position } } = far.geometry;
      const { width, height } = inner.geometry.parameters;
      let area = 0;
      for (let i = 0; i < index.count; i += 3) {
        const points = [0,1,2].map(j => index.getX(i+j));
        const x = points.map(j => position.getX(j)), z = points.map(j => position.getZ(j));
        expect([1,-1].some(sign =>
          x.every(v => sign*v >= width/2-12.001) || z.every(v => sign*v >= height/2-12.001)
        )).toBe(true);
        area += Math.abs((x[1]-x[0])*(z[2]-z[0]) - (x[2]-x[0])*(z[1]-z[0]))/2;
      }
      const outer = far.geometry.parameters;
      expect(area).toBeCloseTo(outer.width*outer.height - (width-24)*(height-24), 1);
    });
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
