import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildTrack } from "../src/track/builder.js";
import { addCornerVerges } from "../src/track/corner-verges.js";
import { trackById } from "../src/track/layouts.js";

vi.mock("../src/track/textures.js", () => ({ makeNoiseTexture: () => null }));
beforeAll(() => vi.stubGlobal("document", {
  createElement: () => ({ getContext: () => ({ fillRect() {} }) }),
}));
afterAll(() => vi.unstubAllGlobals());

// X/Z probes on the actual splines, in lap order. A change of lap origin
// must not silently attach the profiles to different corners.
const probes = {
  suzuka: [
    [912, 542, "left"], [-29, 79, "left"], [-197, 88, "left"], [-994, -346, "right", "paved"],
  ],
  bahrain: [[777, -377, "left"]],
  qatar: [
    [-139, -472, "left"], [98, -411, "right"], [114, -617, "left"], [426, -879, "left"],
    [489, -741, "left"], [372, -532, "right"], [389, -209, "right"], [968, -72, "left"],
    [1030, 79, "left"], [937, 228, "left"], [590, 210, "right"], [316, 561, "left"],
  ],
  cota: [[-191, 520, "right"], [-175, -269, "right", "paved"], [-583, -82, "right", "paved"]],
  silverstone: [
    [-200, 111, "left", "paved"], [251, -8, "left", "paved"], [-352, -426, "left"],
    [358, -703, "left"], [484, -139, "left"], [381, 262, "left"], [18, 923, "left", "paved"],
    [-112, 961, "left"], [-374, 640, "right"], [-448, 672, "left"], [-517, 527, "left"],
  ],
  monza: [
    [55, -618, "left", "paved"], [792, -1253, "right", "paved"], [829, -1293, "left", "paved"],
    [1208, -1053, "left"], [363, -411, "right"],
  ],
  interlagos: [[-97, 598, "right", "paved"], [1, 555, "left", "paved"]],
  singapore: [[568, -429, "right", "paved"]],
  jeddah: [[91, 456, "right", "paved"]],
};

describe("functional corner verges", () => {
  it.each(Object.keys(probes))("%s: named edges match positive bounds and continuous upward faces", id => {
    const layout = trackById(id);
    const track = buildTrack(layout);
    // Use the builder's frame but exercise this module in isolation, including
    // both wider and narrower sections even on a constant-width layout.
    const samples = track.samples.map(({ pos, normal, dist, lift, bound, halfWidth }, i) => {
      const delta = 0.6 * Math.sin(i * 0.07);
      return { pos, normal, dist, lift, bound: bound + delta, halfWidth: (halfWidth ?? track.halfWidth) + delta };
    });
    const original = samples.map(s => s.bound), group = new THREE.Group();
    addCornerVerges(group, layout, samples);
    expect(samples.map(s => s.bound)).toEqual(original);
    expect(group.children).toHaveLength(probes[id].length);
    for (const [x, z, edge, surface = "gravel"] of probes[id]) {
      const probe = samples.find(s => Math.hypot(s.pos.x - x, s.pos.z - z) < 2);
      expect(probe?.[edge + "Surface"], `at ${x},${z}`).toBe(surface);
    }

    const vertices = new Set();
    for (const mesh of group.children) {
      const { attributes: { position, color, uv }, index } = mesh.geometry;
      expect(mesh.material.map.isDataTexture).toBe(true);
      expect(color.count).toBe(position.count);
      expect(uv.count).toBe(position.count);
      const point = i => new THREE.Vector3().fromBufferAttribute(position, i);
      for (let i = 0; i < position.count; i++) vertices.add(point(i).toArray().join());
      let minArea = Infinity;
      for (let i = 0; i < index.count; i += 3) {
        const a = point(index.getX(i)), b = point(index.getX(i + 1)), c = point(index.getX(i + 2));
        minArea = Math.min(minArea, b.sub(a).cross(c.sub(a)).y);
      }
      expect(minArea, mesh.name).toBeGreaterThan(0);
    }

    for (const [edge, sign] of [["left", -1], ["right", 1]]) {
      let previous = samples[0].bound;
      for (const s of samples) {
        const limit = s[edge + "Bound"] ?? s.bound;
        if (!s[edge + "Surface"]) {
          if (s[edge + "Bound"] !== undefined) throw Error(`Orphan wall override at ${s.dist}`);
        } else {
          expect(s.lift).toBe(0);
          expect(limit).toBeGreaterThan(s.halfWidth + 1.4);
          expect(Math.abs(limit - previous)).toBeLessThan(1.6);
          if (id === "qatar") expect(s[edge + "Bound"]).toBeUndefined();
          const offsets = [s.halfWidth, s.halfWidth + 1.4, limit];
          if (id === "qatar") offsets.push(s.halfWidth + 3.4);
          for (const off of offsets) {
            const v = s.pos.clone().addScaledVector(s.normal, sign * off);
            expect(vertices.has(v.toArray().map(Math.fround).join()), `${edge} at ${s.dist}`).toBe(true);
          }
        }
        previous = limit;
      }
    }
    expect(samples[0].leftSurface ?? samples[0].rightSurface).toBeUndefined();
    if (id === "suzuka") {
      const deck = samples.filter(s => s.lift > 0);
      const degner = samples.filter(s => s.leftSurface && s.dist > 2200);
      for (const s of degner) {
        const wall = s.pos.clone().addScaledVector(s.normal, -(s.leftBound ?? s.bound));
        expect(deck.every(q => Math.hypot(q.pos.x - wall.x, q.pos.z - wall.z) > 25)).toBe(true);
      }
    }
  });

  it("flares only the outside wall and returns to the original boundary at each end", () => {
    const samples = [1340, 1350, 1370, 1450, 1530, 1550, 1560].map(dist => ({
      pos: new THREE.Vector3(dist, 4, 0), normal: new THREE.Vector3(0, 0, 1),
      dist, halfWidth: 7.6, bound: 19.6, lift: 0,
    }));
    addCornerVerges(new THREE.Group(), { id: "bahrain", roadWidth: 14 }, samples);
    const limits = samples.map(s => s.leftBound ?? s.bound);
    expect(limits.slice(0, 2)).toEqual([19.6, 19.6]);
    expect(limits[2]).toBeGreaterThan(19.6);
    expect(limits[2]).toBeLessThan(limits[3]);
    expect(limits[3]).toBeCloseTo(7.6 + 19);
    expect(limits).toEqual([...limits].reverse());
    expect(samples.every(s => s.rightBound === undefined && s.rightSurface === undefined)).toBe(true);
    expect(samples.filter(s => s.leftSurface).map(s => s.dist)).toEqual([1350, 1370, 1450, 1530, 1550]);
  });

  it("skips an unknown layout or a profile interrupted by a bridge", () => {
    const group = new THREE.Group();
    const samples = [1360, 1363, 1366].map((dist, i) => ({
      pos: new THREE.Vector3(dist, 4, 0), normal: new THREE.Vector3(0, 0, 1),
      dist, bound: 19, halfWidth: 7, lift: i === 1 ? 1 : 0,
    }));
    const original = samples.map(s => ({ ...s }));
    addCornerVerges(group, { id: "bahrain" }, samples);
    expect(samples).toEqual(original);
    const flat = samples.map(s => ({ ...s, lift: 0 }));
    addCornerVerges(group, { id: "unmapped" }, flat);
    expect(flat.every(s => s.leftSurface === undefined && s.rightSurface === undefined)).toBe(true);
    expect(group.children).toHaveLength(0);
  });
});
