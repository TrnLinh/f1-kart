import { describe, it, expect } from "vitest";
import { roadTile } from "../src/track/builder.js";

describe("roadTile", () => {
  it("divides the lap length into an integer number of tiles", () => {
    for (const length of [997.3, 5432.1, 3000]) {
      const tile = roadTile(length);
      expect(length / tile).toBeCloseTo(Math.round(length / tile), 6);
    }
  });

  it("stays close to the target tile size", () => {
    const tile = roadTile(5000, 16);
    expect(tile).toBeGreaterThan(14);
    expect(tile).toBeLessThan(18);
  });

  it("handles laps shorter than one tile", () => {
    expect(roadTile(3, 16)).toBe(3); // one tile spanning the whole loop
  });
});
