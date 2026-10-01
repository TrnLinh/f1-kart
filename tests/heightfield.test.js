import { describe, expect, it } from "vitest";
import { rasterHeightAt, roadGroundHeight } from "../src/track/heightfield.js";
import data from "../src/track/data/spa-2026.json";
import * as THREE from "three";

describe("projected terrain", () => {
  const field = { columns: 2, rows: 2, cellSize: 10, minX: 100, minZ: -20,
    heights: [10, 20, 30, 50] };
  it("keeps north/south row order and interpolates between raster samples", () => {
    const height = rasterHeightAt(field);
    expect(height(100, -20)).toBe(10);
    expect(height(110, -10)).toBe(50);
    expect(height(105, -15)).toBe(27.5);
    expect(height(100, -15)).toBe(20);
  });
  it("clamps outside the known crop without wrapping its opposite edge", () => {
    const height = rasterHeightAt(field);
    expect(height(0, -100)).toBe(10);
    expect(height(1000, 1000)).toBe(50);
  });
  it("rejects missing and non-finite terrain data", () => {
    expect(() => rasterHeightAt({ ...field, heights: [1, 2] })).toThrow();
    expect(() => rasterHeightAt({ ...field, heights: [1, 2, 3, NaN] })).toThrow();
  });
  it("joins a sloping road while preserving measured terrain outside the corridor", () => {
    const samples = [{ pos: { x: 0, y: 10, z: 0 } }, { pos: { x: 100, y: 30, z: 0 } }];
    const height = roadGroundHeight(samples, () => 80, 6);
    expect(height(50, 0)).toBe(20);
    expect(height(50, 7)).toBe(20);
    expect(height(50, 18)).toBeCloseTo(50);
    expect(height(50, 100)).toBe(80);
  });
  it("keeps geographic terrain beneath an elevated bridge deck", () => {
    const samples = [
      { pos: { x: 0, y: 16, z: 0 }, lift: 6, groundY: 10 },
      { pos: { x: 100, y: 26, z: 0 }, lift: 6, groundY: 20 },
    ];
    const height = roadGroundHeight(samples, () => 5, 6);
    expect(height(50, 0)).toBe(15);
    expect(height(50, 100)).toBe(5);
  });
});

describe("Spa geography bake", () => {
  it("uses metre coordinates and stays close to the official circuit length", () => {
    expect(data.coordinates.metresPerUnit).toBe(1);
    expect(data.coordinates.horizontalCrs).toBe("EPSG:3812");
    const curve = new THREE.CatmullRomCurve3(data.points.map(p => new THREE.Vector3(...p)), true, "centripetal");
    curve.arcLengthDivisions = data.points.length * 12;
    expect(Math.abs(curve.getLength() - data.referenceLength)).toBeLessThan(35);
  });
  it("has a complete terrain crop around every road point and realistic elevation range", () => {
    const { terrain } = data;
    expect(terrain.heights.length).toBe(terrain.columns * terrain.rows);
    expect(terrain.heights.every(Number.isFinite)).toBe(true);
    for (const [x, y, z] of data.points) {
      expect(x).toBeGreaterThan(terrain.minX + 250);
      expect(x).toBeLessThan(terrain.minX + (terrain.columns - 1) * terrain.cellSize - 250);
      expect(z).toBeGreaterThan(terrain.minZ + 250);
      expect(z).toBeLessThan(terrain.minZ + (terrain.rows - 1) * terrain.cellSize - 250);
      expect(Number.isFinite(y)).toBe(true);
    }
    const heights = data.points.map(p => p[1]);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(95);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(115);
  });
});
