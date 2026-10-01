// Converts real circuit GeoJSON centerlines (scratch/*.geojson, from
// github.com/bacinger/f1-circuits) into game-space control points in
// src/track/layoutPoints.js: equirectangular projection to meters, uniform
// resample, scale to a game target length, and baked bridge elevation for
// Suzuka's figure-8 crossover.
// Spa's 2026 pilot is baked separately by scripts/bake-spa.py; layouts.js
// loads its geographic data instead of the legacy arcade Spa points below.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { medianFilter3, smoothCircular } from "../src/track/profile.js";

const CIRCUITS = [
  { id: "monza", file: "it-1922", targetLength: 3400, reverse: false },
  { id: "monaco", file: "mc-1929", targetLength: 2300, reverse: false },
  { id: "silverstone", file: "gb-1948", targetLength: 3500, reverse: false },
  { id: "suzuka", file: "jp-1962", targetLength: 3400, reverse: false, bridge: true },
  { id: "spa", file: "be-1925", targetLength: 3800, reverse: false },
  { id: "singapore", file: "sg-2008", targetLength: 2800, reverse: true },
  { id: "bahrain", file: "bh-2002", targetLength: 3200, reverse: false },
  { id: "interlagos", file: "br-1940", targetLength: 2900, reverse: false },
];

const SPACING = 25; // meters between control points (game scale)
const BRIDGE_HEIGHT = 6;
const BRIDGE_RAMP = 110; // meters of ramp either side of the crossing

const ELEV_URL = "https://api.opentopodata.org/v1/mapzen";

// Global (module-level) throttle so consecutive API requests stay >=1.1 s
// apart across tracks, not just within one track's batches.
let lastRequestAt = 0;
async function throttledFetch(url) {
  const wait = lastRequestAt + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt = Date.now();
  return fetch(url);
}

// Fingerprint of the exact locations a cache was fetched for, so any change
// to the request — reverse, geojson edits, targetLength — invalidates it.
// (Point count alone is blind to e.g. reversing the layout.)
function latlonsKey(latlons) {
  const h = createHash("sha256");
  for (const [lat, lon] of latlons) h.update(`${lat.toFixed(6)},${lon.toFixed(6)};`);
  return h.digest("hex").slice(0, 16);
}

// One-time bake with a committed cache: scratch/elev-<id>.json, stored as
// { key, values } where key fingerprints the request latlons. Batches of
// <=100 locations, >=1s apart (public API limits). Fails loudly rather than
// baking a flat or partial profile.
async function fetchElevations(id, latlons) {
  const cachePath = `scratch/elev-${id}.json`;
  const key = latlonsKey(latlons);
  if (existsSync(cachePath)) {
    const cached = JSON.parse(readFileSync(cachePath, "utf8"));
    // Only a keyed { key, values } entry whose key matches the current request
    // fingerprint is trusted; anything else (stale key, legacy bare array) is
    // refetched, and the refetch overwrites the file.
    if (cached?.key === key && cached.values?.length === latlons.length) {
      return cached.values;
    }
    console.log(`${id}: cache is stale, refetching`);
  }
  const out = [];
  for (let i = 0; i < latlons.length; i += 100) {
    const batch = latlons.slice(i, i + 100);
    const locs = batch
      .map(([lat, lon]) => `${lat.toFixed(6)},${lon.toFixed(6)}`)
      .join("|");
    const res = await throttledFetch(`${ELEV_URL}?locations=${locs}`);
    if (!res.ok) throw new Error(`${id}: elevation API HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== "OK") throw new Error(`${id}: elevation API ${data.status}`);
    if (data.results.length !== batch.length)
      throw new Error(
        `${id}: elevation API returned ${data.results.length} results for ${batch.length} locations`
      );
    for (const r of data.results) {
      if (r.elevation == null || Number.isNaN(r.elevation))
        throw new Error(`${id}: null elevation at ${r.location.lat},${r.location.lng}`);
      out.push(r.elevation);
    }
  }
  writeFileSync(cachePath, JSON.stringify({ key, values: out }));
  return out;
}

function project(coords) {
  const lat0 = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const lon0 = coords.reduce((s, c) => s + c[0], 0) / coords.length;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const kz = 110540;
  // north = -z so an SVG with y=z reads like a map
  const pts = coords.map(([lon, lat]) => [(lon - lon0) * kx, -(lat - lat0) * kz]);
  const toLatLon = (x, z) => [lat0 - z / kz, lon0 + x / kx];
  return { pts, toLatLon };
}

function polylineLength(pts, closed = true) {
  let len = 0;
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return len;
}

function resample(pts, spacing) {
  const n = pts.length;
  const total = polylineLength(pts);
  const count = Math.round(total / spacing);
  const step = total / count;
  const out = [];
  let target = 0;
  let acc = 0;
  let i = 0;
  while (out.length < count) {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + seg >= target && out.length < count) {
      const t = (target - acc) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      target += step;
    }
    acc += seg;
    i++;
  }
  return out;
}

function segIntersect(p, p2, q, q2) {
  const d1 = [p2[0] - p[0], p2[1] - p[1]];
  const d2 = [q2[0] - q[0], q2[1] - q[1]];
  const denom = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(denom) < 1e-12) return null;
  const dp = [q[0] - p[0], q[1] - p[1]];
  const t = (dp[0] * d2[1] - dp[1] * d2[0]) / denom;
  const u = (dp[0] * d1[1] - dp[1] * d1[0]) / denom;
  if (t > 0 && t < 1 && u > 0 && u < 1) return { t, u };
  return null;
}

function findCrossing(pts) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // adjacent across the seam
      const hit = segIntersect(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]);
      if (hit) return { i: i + hit.t, j: j + hit.u };
    }
  }
  return null;
}

const output = {};
const liftsOut = {};
for (const c of CIRCUITS) {
  const geo = JSON.parse(readFileSync(`scratch/${c.file}.geojson`, "utf8"));
  const feature = geo.features[0];
  let coords = feature.geometry.coordinates.slice();
  // LineString may repeat the first point at the end
  const [f, l] = [coords[0], coords[coords.length - 1]];
  if (f[0] === l[0] && f[1] === l[1]) coords.pop();
  if (c.reverse) coords = [coords[0], ...coords.slice(1).reverse()];

  let { pts, toLatLon } = project(coords);
  const realLen = polylineLength(pts);
  const scale = c.targetLength / realLen;
  pts = pts.map(([x, z]) => [x * scale, z * scale]);
  pts = resample(pts, SPACING);

  // Real terrain elevation at each control point, cleaned and game-scaled.
  const latlons = pts.map(([x, z]) => toLatLon(x / scale, z / scale));
  let terrain = await fetchElevations(c.id, latlons);
  terrain = medianFilter3(terrain);
  terrain = smoothCircular(terrain, 5); // ~125 m window at 25 m spacing
  const minH = Math.min(...terrain);
  terrain = terrain.map((h) => (h - minH) * scale * (c.verticalScale ?? 1));
  console.log(
    `${c.id}: elevation range ${Math.max(...terrain).toFixed(1)} m (game scale)`
  );

  // Bridge lift in meters above local terrain, cosine ramp both sides.
  const lifts = new Array(pts.length).fill(0);
  if (c.bridge) {
    const crossing = findCrossing(pts);
    if (!crossing) throw new Error(`${c.id}: expected a figure-8 crossing`);
    // The later-in-lap branch (index j) carries the bridge, like real Suzuka.
    const under = Math.round(crossing.i) % pts.length;
    const over = Math.round(crossing.j) % pts.length;
    // The deck must clear the road below by BRIDGE_HEIGHT even on real terrain.
    const amp = Math.max(
      BRIDGE_HEIGHT,
      BRIDGE_HEIGHT + terrain[under] - terrain[over]
    );
    const center = crossing.j;
    for (let k = 0; k < pts.length; k++) {
      let d = Math.abs(k - center);
      d = Math.min(d, pts.length - d) * SPACING;
      if (d < BRIDGE_RAMP)
        lifts[k] = amp * 0.5 * (1 + Math.cos((Math.PI * d) / BRIDGE_RAMP));
    }
    liftsOut[c.id] = lifts.map((v) => Number(v.toFixed(2)));
    console.log(
      `${c.id}: crossing under=${crossing.i.toFixed(1)} over=${crossing.j.toFixed(1)} of ${pts.length}, lift amp ${amp.toFixed(1)} m`
    );
  }

  const heights = terrain.map((h, k) => h + lifts[k]);

  output[c.id] = pts.map(([x, z], k) => [
    Number(x.toFixed(1)),
    Number(heights[k].toFixed(2)),
    Number(z.toFixed(1)),
  ]);
  console.log(
    `${c.id}: real ${Math.round(realLen)} m -> game ${Math.round(
      polylineLength(pts)
    )} m, ${pts.length} control points`
  );
}

const body = Object.entries(output)
  .map(([id, pts]) => `  ${id}: ${JSON.stringify(pts)},`)
  .join("\n");
const liftsBody = Object.entries(liftsOut)
  .map(([id, l]) => `  ${id}: ${JSON.stringify(l)},`)
  .join("\n");
writeFileSync(
  "src/track/layoutPoints.js",
  `// Generated by scripts/generate-layouts.mjs from real circuit centerlines\n// (github.com/bacinger/f1-circuits GeoJSON). Do not edit by hand.\n// Points are [x, elevation, z] in game meters; north is -z.\nexport const POINTS = {\n${body}\n};\n\n// Bridge lift in meters above local terrain, per control point (only tracks\n// with a crossover). The builder tightens rails and adds skirts/pillars here.\nexport const LIFTS = {\n${liftsBody}\n};\n`
);
console.log("wrote src/track/layoutPoints.js");
