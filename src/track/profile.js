// src/track/profile.js
// Cleanup for baked elevation profiles. Profiles are closed laps, so both
// filters treat the array as circular.

// Median of each point and its two neighbors — kills single-point DEM spikes
// (e.g. a building roof caught by the surface model).
export function medianFilter3(values) {
  const n = values.length;
  return values.map((_, i) => {
    const a = values[(i - 1 + n) % n];
    const b = values[i];
    const c = values[(i + 1) % n];
    return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
  });
}

// Centered circular moving average; window is an odd point count. The
// half-window (floor(window / 2)) must be smaller than the array length —
// larger windows would wrap negative indices.
export function smoothCircular(values, window) {
  const n = values.length;
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    let sum = 0;
    for (let k = -half; k <= half; k++) sum += values[(i + k + n) % n];
    return sum / (2 * half + 1);
  });
}

// Gentle binomial filter for the geographic road's 10m control points.
// Suppresses terrain-query chatter without flattening the circuit's hills.
export function smoothRoadHeights(values) {
  const weights = [1, 4, 6, 4, 1];
  return values.map((_, i) => weights.reduce((sum, w, k) =>
    sum + w * values[((i + k - 2) % values.length + values.length) % values.length], 0) / 16);
}
