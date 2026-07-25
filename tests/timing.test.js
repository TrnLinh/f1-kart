import { describe, it, expect } from "vitest";
import {
  formatTime,
  LapTimer,
  loadBest,
  saveBest,
} from "../src/timing.js";

describe("formatTime", () => {
  it("formats zero", () => {
    expect(formatTime(0)).toBe("0:00.000");
  });
  it("formats minutes, seconds, millis", () => {
    expect(formatTime(83456)).toBe("1:23.456");
  });
  it("pads seconds and millis", () => {
    expect(formatTime(61007)).toBe("1:01.007");
  });
  it("renders placeholder for null/undefined/Infinity", () => {
    expect(formatTime(null)).toBe("--:--.---");
    expect(formatTime(undefined)).toBe("--:--.---");
    expect(formatTime(Infinity)).toBe("--:--.---");
  });
});

describe("LapTimer", () => {
  const L = 3000; // lap length in meters

  function runSequence(timer, steps) {
    // steps: [dist, dtMs] applied in order; collects all events
    const events = [];
    for (const [dist, dt] of steps) events.push(...timer.update(dist, dt));
    return events;
  }

  it("accumulates current time", () => {
    const t = new LapTimer(L);
    t.update(10, 500);
    t.update(20, 250);
    expect(t.currentMs).toBe(750);
  });

  it("emits sector events at 1/3 and 2/3 of lap length", () => {
    const t = new LapTimer(L);
    const events = runSequence(t, [
      [100, 1000],
      [999, 1000],
      [1100, 1000], // crossed L/3 = 1000
      [1900, 1000],
      [2100, 1000], // crossed 2L/3 = 2000
    ]);
    expect(events).toEqual([
      { type: "sector", index: 0, time: 3000 },
      { type: "sector", index: 1, time: 5000 },
    ]);
  });

  it("emits lap event on wrap with total time and resets", () => {
    const t = new LapTimer(L);
    const events = runSequence(t, [
      [999, 20000],
      [1100, 500], // S1
      [1999, 20000],
      [2100, 500], // S2
      [2900, 19000],
      [50, 1000], // wrap: 2900 -> 50
    ]);
    const lap = events.find((e) => e.type === "lap");
    expect(lap).toEqual({ type: "lap", time: 61000 });
    expect(t.lastLapMs).toBe(61000);
    expect(t.currentMs).toBe(0);
  });

  it("does not count a lap when reversing back and forth over the line", () => {
    const t = new LapTimer(L);
    // creep forward past the line region boundary is never reached;
    // reverse across start: dist jumps 50 -> 2950 (backward), then forward again
    const events = runSequence(t, [
      [50, 1000],
      [2950, 1000], // reversed over the line (no sectors seen)
      [50, 1000], // forward over the line again (still no sectors seen)
    ]);
    expect(events.filter((e) => e.type === "lap")).toEqual([]);
  });

  it("requires both sectors before a wrap counts as a lap", () => {
    const t = new LapTimer(L);
    t.update(2900, 1000); // spawn near the line, no sectors crossed
    const events = t.update(50, 1000);
    expect(events.filter((e) => e.type === "lap")).toEqual([]);
    // then a real lap works (crossings via plausible per-frame steps)
    const more = runSequence(t, [
      [500, 1000],
      [990, 1000],
      [1100, 1000],
      [1600, 1000],
      [1990, 1000],
      [2100, 1000],
      [2600, 1000],
      [2990, 1000],
      [40, 1000],
    ]);
    expect(more.filter((e) => e.type === "lap")).toHaveLength(1);
  });
});

describe("best lap persistence", () => {
  function memStore() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => m.set(k, String(v)),
    };
  }

  it("returns null when unset", () => {
    expect(loadBest("monza", memStore())).toBeNull();
  });

  it("saves and loads a best", () => {
    const s = memStore();
    saveBest("monza", 81234, s);
    expect(loadBest("monza", s)).toBe(81234);
  });

  it("only overwrites when faster", () => {
    const s = memStore();
    saveBest("monza", 81234, s);
    saveBest("monza", 90000, s);
    expect(loadBest("monza", s)).toBe(81234);
    saveBest("monza", 79999, s);
    expect(loadBest("monza", s)).toBe(79999);
  });

  it("is keyed per track", () => {
    const s = memStore();
    saveBest("monza", 81234, s);
    expect(loadBest("suzuka", s)).toBeNull();
  });
});
