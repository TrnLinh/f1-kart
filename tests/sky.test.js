// tests/sky.test.js
import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { deriveSkyColors } from "../src/render/sky.js";

describe("deriveSkyColors", () => {
  it("passes explicit skyTop/skyHorizon through untouched", () => {
    const { top, horizon } = deriveSkyColors({
      sky: 0x8ecdf5,
      skyTop: 0x05070e,
      skyHorizon: 0x1b2540,
    });
    expect(top.getHex()).toBe(0x05070e);
    expect(horizon.getHex()).toBe(0x1b2540);
  });

  it("derives a darker zenith and lighter horizon from sky", () => {
    const { top, horizon } = deriveSkyColors({ sky: 0x8ecdf5 });
    const t = {}, h = {}, base = {};
    top.getHSL(t);
    horizon.getHSL(h);
    new THREE.Color(0x8ecdf5).getHSL(base);
    expect(t.l).toBeLessThan(base.l);
    expect(h.l).toBeGreaterThan(base.l);
  });

  it("preserves the hue family", () => {
    const { top, horizon } = deriveSkyColors({ sky: 0x8ecdf5 });
    const t = {}, h = {}, base = {};
    top.getHSL(t);
    horizon.getHSL(h);
    new THREE.Color(0x8ecdf5).getHSL(base);
    expect(Math.abs(t.h - base.h)).toBeLessThan(0.03);
    expect(Math.abs(h.h - base.h)).toBeLessThan(0.03);
  });

  it("does not mutate the theme", () => {
    const theme = { sky: 0x8ecdf5 };
    deriveSkyColors(theme);
    expect(theme).toEqual({ sky: 0x8ecdf5 });
  });
});
