// tests/settings.test.js
import { describe, it, expect } from "vitest";
import { loadQuality, saveQuality, QUALITIES } from "../src/settings.js";

const memStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    dump: () => Object.fromEntries(m),
  };
};

describe("quality settings", () => {
  it("exposes exactly the two tiers", () => {
    expect(QUALITIES).toEqual(["high", "low"]);
  });

  it("defaults to high on an empty store", () => {
    expect(loadQuality(memStore())).toBe("high");
  });

  it("round-trips low", () => {
    const store = memStore();
    saveQuality("low", store);
    expect(loadQuality(store)).toBe("low");
  });

  it("falls back to high on a corrupt value", () => {
    expect(loadQuality(memStore({ "f1kart:quality": "ultra" }))).toBe("high");
  });

  it("survives a throwing store", () => {
    const broken = { getItem() { throw new Error("nope"); }, setItem() { throw new Error("nope"); } };
    expect(loadQuality(broken)).toBe("high");
    expect(() => saveQuality("low", broken)).not.toThrow();
  });

  it("refuses to save an invalid tier", () => {
    const store = memStore();
    saveQuality("ultra", store);
    expect(store.dump()).toEqual({});
  });
});
