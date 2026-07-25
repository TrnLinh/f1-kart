# More Tracks + Real Elevation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add four new circuits (Spa-Francorchamps, Singapore, Bahrain, Interlagos) each with a full scenery theme, and bake real DEM elevation into all 8 circuits.

**Architecture:** Everything flows through the existing bake pipeline: real GeoJSON centerlines in `scratch/` → `scripts/generate-layouts.mjs` → generated `src/track/layoutPoints.js` → metadata in `src/track/layouts.js`. Elevation is fetched once from the Open Topo Data public API and baked into the generated points; the runtime engine gains a terrain heightfield (replacing the flat ground plane) and an explicit bridge mask (replacing the "elevated = bridge" heuristic). `src/track/scenery.js` is split into per-theme modules before the four new themes are added.

**Tech Stack:** Vite + Three.js (r166), Vitest, playwright-core (needs Chrome installed), Node ≥ 20 (built-in `fetch`; repo dev machine has v25).

**Spec:** `docs/superpowers/specs/2026-07-26-more-tracks-and-elevation-design.md`

## Global Constraints

- All geometry stays procedural — no downloaded 3D assets. Only data files (GeoJSON centerlines, cached DEM elevations) enter `scratch/`.
- Elevation API etiquette: `https://api.opentopodata.org/v1/mapzen`, batches of ≤100 locations, ≥1 s between requests, responses cached in `scratch/elev-<id>.json` (bake must work offline from cache).
- Vertical scale = the track's horizontal scale factor × optional per-track `verticalScale` (default 1).
- Suzuka's bridge clearance at the crossover: ≥ 6 m (`BRIDGE_HEIGHT`).
- Browser-based checks run against a dev server on port 5199: start it with `npm run dev -- --port 5199` (background it; scripts `lap.mjs`, `shot.mjs`, `final-check.mjs` all assume `http://localhost:5199`).
- `src/track/layoutPoints.js` is generated — never hand-edit it; change the generator and re-run `node scripts/generate-layouts.mjs`.
- Commit after every task. Run `npm test` before every commit.

---

### Task 1: Elevation profile cleaning utilities

Pure functions used by the generator (Task 4) to clean noisy DEM profiles. Circular because track profiles are closed loops.

**Files:**
- Create: `src/track/profile.js`
- Test: `tests/profile.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `medianFilter3(values: number[]): number[]` — circular median filter, window 3. `smoothCircular(values: number[], window: number): number[]` — circular centered moving average; `window` is an odd integer count of points.

- [ ] **Step 1: Write the failing tests**

```js
// tests/profile.test.js
import { describe, it, expect } from "vitest";
import { medianFilter3, smoothCircular } from "../src/track/profile.js";

describe("medianFilter3", () => {
  it("removes an isolated spike", () => {
    expect(medianFilter3([5, 5, 30, 5, 5])).toEqual([5, 5, 5, 5, 5]);
  });
  it("treats the array as circular (spike at the seam)", () => {
    expect(medianFilter3([40, 5, 5, 5, 5])).toEqual([5, 5, 5, 5, 5]);
  });
  it("keeps a gentle plateau ramp unchanged", () => {
    expect(medianFilter3([1, 1, 2, 3, 3, 3])).toEqual([1, 1, 2, 3, 3, 3]);
  });
  it("does not mutate its input", () => {
    const input = [5, 5, 30, 5, 5];
    medianFilter3(input);
    expect(input).toEqual([5, 5, 30, 5, 5]);
  });
});

describe("smoothCircular", () => {
  it("keeps a constant profile unchanged", () => {
    expect(smoothCircular([4, 4, 4, 4], 3)).toEqual([4, 4, 4, 4]);
  });
  it("averages over the window, wrapping the seam", () => {
    expect(smoothCircular([0, 6, 0, 0, 0, 0], 3)).toEqual([2, 2, 2, 0, 0, 0]);
  });
  it("preserves the mean of the profile", () => {
    const vals = [3, 9, 1, 7, 5, 5];
    const out = smoothCircular(vals, 5);
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean(out)).toBeCloseTo(mean(vals), 10);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/profile.test.js`
Expected: FAIL — cannot resolve `../src/track/profile.js`.

- [ ] **Step 3: Write the implementation**

```js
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

// Centered circular moving average; window is an odd point count.
export function smoothCircular(values, window) {
  const n = values.length;
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    let sum = 0;
    for (let k = -half; k <= half; k++) sum += values[(i + k + n) % n];
    return sum / (2 * half + 1);
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/profile.test.js`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/track/profile.js tests/profile.test.js
git commit -m "feat: circular median/smoothing utilities for elevation profiles"
```

---

### Task 2: Explicit bridge-lift mask (replace the y>0 heuristic)

Today the builder infers "on the bridge" from `pos.y` (`src/track/builder.js:56`), which breaks once every hill has y > 0. The generator will emit the bridge lift explicitly, and the builder will consume it. After this task the generated `POINTS` must be byte-identical — only a new `LIFTS` export appears.

**Files:**
- Modify: `scripts/generate-layouts.mjs` (bridge block, lines ~103–120, and the file-writing block, lines ~134–141)
- Modify: `src/track/layouts.js` (import + suzuka entry)
- Modify: `src/track/builder.js:53-59` (boundary block) and `:226-284` (bridge dressing)
- Modify: `scripts/preview-layouts.mjs:28` (bridge highlight)

**Interfaces:**
- Consumes: nothing new.
- Produces: `layoutPoints.js` exports `LIFTS` — `{ [trackId]: number[] }`, per-control-point bridge lift in **meters** above local terrain (only tracks with a crossover have an entry). `layouts.js` track entries gain optional `lift: number[]`. Builder samples gain `sample.lift` (meters, 0 off-bridge) and `sample.groundY` (`pos.y - lift`), used by Tasks 3–4.

- [ ] **Step 1: Refactor the generator to compute lifts separately from heights**

In `scripts/generate-layouts.mjs`, add `const liftsOut = {};` next to `const output = {};`. Replace the `heights` block (from `const heights = new Array(pts.length).fill(0);` through the `console.log` after the crossing) with:

```js
  // Terrain elevation per control point — zeros until Task 4 bakes real DEM data.
  const terrain = new Array(pts.length).fill(0);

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
```

Then extend the file-writing block to emit both exports:

```js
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
```

- [ ] **Step 2: Regenerate and verify POINTS unchanged**

Run: `node scripts/generate-layouts.mjs && git diff --stat src/track/layoutPoints.js`
Expected: log line shows `lift amp 6.0 m` for suzuka. `git diff src/track/layoutPoints.js` shows **only** the added `LIFTS` block/comment — every `POINTS` line unchanged. If POINTS changed, the refactor altered the math — fix before proceeding.

- [ ] **Step 3: Wire lifts through layouts.js**

In `src/track/layouts.js`: change the import to `import { POINTS, LIFTS } from "./layoutPoints.js";` and add one line to the suzuka entry after `points: POINTS.suzuka,`:

```js
    lift: LIFTS.suzuka,
```

- [ ] **Step 4: Consume the mask in the builder**

In `src/track/builder.js`, replace the boundary block (lines 53–59, the comment plus `for (const s of samples)` loop) with:

```js
  // Per-sample bridge lift (meters), interpolated from the layout's
  // control-point lift mask. Zero everywhere on tracks without a crossover.
  // Both the control points and the spaced samples are uniform in arc length,
  // so sample i maps to control-point position (i / n) * P.
  const ctrlLift = layout.lift;
  const P = pts.length;
  for (let i = 0; i < n; i++) {
    let liftM = 0;
    if (ctrlLift) {
      const p = (i / n) * P;
      const a = Math.floor(p) % P;
      liftM = THREE.MathUtils.lerp(ctrlLift[a], ctrlLift[(a + 1) % P], p - Math.floor(p));
    }
    samples[i].lift = liftM;
    samples[i].groundY = samples[i].pos.y - liftM;
  }

  // Physics boundary per sample: tight rails on the bridge, open run-off
  // (or Monaco armco) elsewhere.
  for (const s of samples) {
    const rail = THREE.MathUtils.clamp(s.lift / 4, 0, 1);
    s.bound = halfWidth + THREE.MathUtils.lerp(layout.boundary, BRIDGE_RAIL, rail);
  }
```

Then in the bridge-dressing section (lines ~226–284), switch every height test from `pos.y` to `lift`:

- `const elevated = samples.some((s) => s.pos.y > 0.5);` → `const elevated = samples.some((s) => s.lift > 0.5);`
- `allIdx.filter((i) => samples[i].pos.y > 0.15)` → `allIdx.filter((i) => samples[i].lift > 0.15)`
- In the pillar loop: `if (s.pos.y < 1.6) continue;` → `if (s.lift < 1.6) continue;`, `const h = s.pos.y - 0.8;` → `const h = s.lift - 0.8;`, and `pillar.position.set(s.pos.x, h / 2, s.pos.z);` → `pillar.position.set(s.pos.x, s.groundY + h / 2, s.pos.z);`

- [ ] **Step 5: Update the preview script's bridge highlight**

In `scripts/preview-layouts.mjs`, the loop reads `if (p[1] > 0.3) bridge += ...` — once real elevation lands, every hill would render orange. Change to use the lift mask:

```js
    if ((track.lift?.[i % pts.length] ?? 0) > 0.3)
      bridge += `${bridge === "" ? "M" : "L"}${X(p[0])},${Z(p[2])} `;
```

- [ ] **Step 6: Verify — tests, previews, and a Suzuka lap**

```bash
npm test
node scripts/preview-layouts.mjs
npm run dev -- --port 5199 &   # if not already running
node scripts/lap.mjs suzuka 150 scratch/t11-suzuka
```
Expected: tests pass; `scratch/layout-suzuka.svg` still shows the orange bridge section (and only suzuka does); `LAP COMPLETE suzuka` with a time near the previous baseline. Look at `scratch/t11-suzuka-done.png` — bridge, rails, skirts, pillars all present.

- [ ] **Step 7: Commit**

```bash
git add scripts/generate-layouts.mjs scripts/preview-layouts.mjs src/track/layoutPoints.js src/track/layouts.js src/track/builder.js
git commit -m "feat: explicit bridge-lift mask replaces elevation heuristic"
```

---

### Task 3: Terrain heightfield ground

Replace the flat ground disc with a heightfield that follows the track's ground elevation (track height minus bridge lift), fading to flat far away. With today's all-flat data this is visually a no-op — it's verified by unit tests and by confirming nothing regressed.

**Files:**
- Create: `src/track/terrain.js`
- Test: `tests/terrain.test.js`
- Modify: `src/game.js:29-39` (scenery + ground block)
- Modify: `src/track/scenery.js` (signature + 4 placement sites)

**Interfaces:**
- Consumes: builder samples with `pos`, `lift`, `groundY` (Task 2).
- Produces: `makeGroundHeight(samples): (x, z) => number` (pure, no THREE types needed on samples beyond `{pos:{x,y,z}, lift}`). `createTerrain(trackData, theme): { mesh: THREE.Mesh, heightAt: (x, z) => number }`. `addScenery(layout, trackData, terrain)` — third parameter, optional.

- [ ] **Step 1: Write the failing tests**

```js
// tests/terrain.test.js
import { describe, it, expect } from "vitest";
import { makeGroundHeight } from "../src/track/terrain.js";

// A straight 180 m line of samples along +x at ground height 8.
function lineSamples({ y = 8, lift = 0, count = 60, spacing = 3 } = {}) {
  return Array.from({ length: count }, (_, i) => ({
    pos: { x: i * spacing, y: y + lift, z: 0 },
    lift,
  }));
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
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/terrain.test.js`
Expected: FAIL — cannot resolve `../src/track/terrain.js`.

- [ ] **Step 3: Implement terrain.js**

```js
// src/track/terrain.js
import * as THREE from "three";

// Ground that follows the track: inverse-distance-weighted blend of nearby
// centerline ground heights (track height minus bridge lift), eased to a
// flat world beyond FADE_END. Keeps grass meeting the road on hills without
// modelling real off-track terrain.
const NEAR = 240; // samples beyond this distance don't influence a point
const FADE_START = 140;
const FADE_END = 240;
const CELL = 14; // target grid cell size in meters
const MARGIN = 1000; // heightfield extends this far beyond the track bbox

export function makeGroundHeight(samples) {
  const src = [];
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    src.push({ x: s.pos.x, z: s.pos.z, y: s.pos.y - (s.lift ?? 0) });
  }
  return (x, z) => {
    let wSum = 0;
    let hSum = 0;
    let dMin2 = Infinity;
    for (const s of src) {
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < dMin2) dMin2 = d2;
      if (d2 > NEAR * NEAR) continue;
      const w = 1 / (d2 + 25);
      wSum += w;
      hSum += w * s.y;
    }
    if (wSum === 0) return 0;
    const d = Math.sqrt(dMin2);
    const t = Math.min(1, Math.max(0, (d - FADE_START) / (FADE_END - FADE_START)));
    const fade = 1 - t * t * (3 - 2 * t); // smoothstep down to flat
    return (hSum / wSum) * fade;
  };
}

export function createTerrain(trackData, theme) {
  const { samples } = trackData;
  const heightAt = makeGroundHeight(samples);
  const xs = samples.map((s) => s.pos.x);
  const zs = samples.map((s) => s.pos.z);
  const minX = Math.min(...xs) - MARGIN;
  const maxX = Math.max(...xs) + MARGIN;
  const minZ = Math.min(...zs) - MARGIN;
  const maxZ = Math.max(...zs) + MARGIN;
  const w = maxX - minX;
  const h = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const segs = Math.min(200, Math.round(Math.max(w, h) / CELL));

  const geo = new THREE.PlaneGeometry(w, h, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  // sit slightly below the road so the ribbon never z-fights the ground
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, heightAt(pos.getX(i) + cx, pos.getZ(i) + cz) - 0.08);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: theme.grass })
  );
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  return { mesh, heightAt };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/terrain.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Wire into game.js**

In `src/game.js`, add `import { createTerrain } from "./track/terrain.js";` and replace lines 29–39 (the `addScenery` call and the whole `const ground = ...` block) with:

```js
    this.terrain = createTerrain(this.track, layout.theme);
    this.scene.add(this.terrain.mesh);

    this.scenery = addScenery(layout, this.track, this.terrain);
    this.scene.add(this.scenery.group);
```

- [ ] **Step 6: Scenery placements take ground height**

In `src/track/scenery.js`:
- Signature: `export function addScenery(layout, trackData, terrain) {` and after the destructure add `const groundAt = terrain?.heightAt ?? (() => 0);`
- `scatterTrees`: `m.setPosition(x, 0, z)` → `m.setPosition(x, groundAt(x, z), z)`
- riviera buildings: `m.compose(new THREE.Vector3(x, 0, z), q, ...)` → `m.compose(new THREE.Vector3(x, groundAt(x, z), z), q, ...)`
- `grandstand`: `stand.position.set(x, 0, z)` → `stand.position.set(x, groundAt(x, z), z)`
- funfair wheel: `hub.position.set(spot.x, R + 6, spot.z)` → `hub.position.set(spot.x, R + 6 + groundAt(spot.x, spot.z), spot.z)`

- [ ] **Step 7: Verify nothing regressed**

```bash
npm test
node scripts/lap.mjs monza 150
node scripts/lap.mjs suzuka 150 scratch/t11-terrain-suzuka
node scripts/shot.mjs "http://localhost:5199/?track=monaco" scratch/t11-terrain-monaco.png 2500
```
Expected: all tests pass, both laps complete. Screenshots look the same as before this task (flat data ⇒ flat terrain); under the Suzuka bridge the ground stays at 0 (no mound).

- [ ] **Step 8: Commit**

```bash
git add src/track/terrain.js tests/terrain.test.js src/game.js src/track/scenery.js
git commit -m "feat: terrain heightfield ground that follows track elevation"
```

---

### Task 4: Bake real DEM elevation into the existing four circuits

**Files:**
- Modify: `scripts/generate-layouts.mjs` (project() inverse, fetch, profile cleaning, vertical scale)
- Regenerate: `src/track/layoutPoints.js`
- Create (cache, committed): `scratch/elev-monza.json`, `scratch/elev-monaco.json`, `scratch/elev-silverstone.json`, `scratch/elev-suzuka.json`

**Interfaces:**
- Consumes: `medianFilter3`, `smoothCircular` from `src/track/profile.js` (Task 1); `terrain`/`lifts` structure from Task 2.
- Produces: `POINTS` entries with real per-point elevation (y). `CIRCUITS` entries accept optional `verticalScale: number` (default 1).

- [ ] **Step 1: Give project() an inverse**

In `scripts/generate-layouts.mjs`, add the import at the top:

```js
import { medianFilter3, smoothCircular } from "../src/track/profile.js";
```

Change `project` to also return the inverse mapping (game-meters-before-scale → lat/lon):

```js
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
```

and update the call site: `let { pts, toLatLon } = project(coords);` (keep `let pts` semantics — destructure then reassign works: `let { pts, toLatLon } = project(coords);` followed by the existing `pts = pts.map(...)` lines).

- [ ] **Step 2: Add the cached elevation fetcher**

Add near the top of the script (after the constants):

```js
const ELEV_URL = "https://api.opentopodata.org/v1/mapzen";

// One-time bake with a committed cache: scratch/elev-<id>.json. Batches of
// <=100 locations, >=1s apart (public API limits). Fails loudly rather than
// baking a flat or partial profile.
async function fetchElevations(id, latlons) {
  const cachePath = `scratch/elev-${id}.json`;
  if (existsSync(cachePath)) {
    const cached = JSON.parse(readFileSync(cachePath, "utf8"));
    if (cached.length === latlons.length) return cached;
    console.log(`${id}: cache is stale (${cached.length} != ${latlons.length}), refetching`);
  }
  const out = [];
  for (let i = 0; i < latlons.length; i += 100) {
    const batch = latlons.slice(i, i + 100);
    const locs = batch
      .map(([lat, lon]) => `${lat.toFixed(6)},${lon.toFixed(6)}`)
      .join("|");
    const res = await fetch(`${ELEV_URL}?locations=${locs}`);
    if (!res.ok) throw new Error(`${id}: elevation API HTTP ${res.status}`);
    const data = await res.json();
    if (data.status !== "OK") throw new Error(`${id}: elevation API ${data.status}`);
    for (const r of data.results) {
      if (r.elevation == null || Number.isNaN(r.elevation))
        throw new Error(`${id}: null elevation at ${r.location.lat},${r.location.lng}`);
      out.push(r.elevation);
    }
    if (i + 100 < latlons.length) await new Promise((r) => setTimeout(r, 1100));
  }
  writeFileSync(cachePath, JSON.stringify(out));
  return out;
}
```

Update the fs import: `import { existsSync, readFileSync, writeFileSync } from "node:fs";`

- [ ] **Step 3: Use real terrain in the bake loop**

The `.mjs` top level supports `await` directly — the `for (const c of CIRCUITS)` loop can stay top-level. Replace the placeholder line from Task 2 (`const terrain = new Array(pts.length).fill(0);`) with:

```js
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
```

Note the ordering: `latlons` must be computed from the **resampled, scaled** `pts` (divide by `scale` to undo scaling before inverse projection) — place this block after the `pts = resample(pts, SPACING);` line.

- [ ] **Step 4: Regenerate and sanity-check the profiles**

Run: `node scripts/generate-layouts.mjs`
Expected: ~7 API batches with 1.1 s gaps (~15 s total); per-track elevation range logged. Then:

```bash
node -e 'import("./src/track/layoutPoints.js").then(({ POINTS }) => {
  for (const [id, pts] of Object.entries(POINTS)) {
    const ys = pts.map((p) => p[1]);
    console.log(id, "y:", Math.min(...ys).toFixed(1), "to", Math.max(...ys).toFixed(1));
  }
})'
```

Expected ranges (game scale, loose): monza 0–10, monaco 15–40, silverstone 5–20, suzuka 20–45 (terrain + bridge). Re-running the generator must not hit the API (cache hit, instant).

- [ ] **Step 5: Drive it**

```bash
npm test
for t in monza monaco silverstone suzuka; do node scripts/lap.mjs $t 180 scratch/t12-$t; done
```
Expected: `LAP COMPLETE` × 4 (times will differ from old bests — that's expected). Inspect `scratch/t12-monaco-*.png` for the climb to Casino and `scratch/t12-suzuka-*.png` for the bridge sitting above real terrain. Then take one manual look:

```bash
node scripts/shot.mjs "http://localhost:5199/?track=monaco" scratch/t12-monaco-spawn.png 2500 "ArrowUp:4000"
```
The road ahead should visibly climb/drop and the grass should hug the road (no floating ribbon, no grass poking through asphalt). If a grade looks absurd or the autopilot can't hold the track, set `verticalScale: 0.7` on that circuit in `CIRCUITS`, regenerate, retest.

- [ ] **Step 6: Commit**

```bash
git add scripts/generate-layouts.mjs src/track/layoutPoints.js scratch/elev-*.json
git commit -m "feat: bake real DEM elevation into all circuit layouts"
```

---

### Task 5: Four new circuits (data + metadata, drivable with default scenery)

**Files:**
- Create (downloaded): `scratch/be-1925.geojson`, `scratch/sg-2008.geojson`, `scratch/bh-2002.geojson`, `scratch/br-1940.geojson`
- Modify: `scripts/generate-layouts.mjs` (CIRCUITS)
- Regenerate: `src/track/layoutPoints.js`, plus new `scratch/elev-{spa,singapore,bahrain,interlagos}.json`
- Modify: `src/track/layouts.js` (4 new entries)
- Modify (only if menu clips): `src/style.css`

**Interfaces:**
- Consumes: elevation pipeline from Task 4.
- Produces: `POINTS.spa`, `POINTS.singapore`, `POINTS.bahrain`, `POINTS.interlagos`; four new `TRACKS` entries with ids `spa`, `singapore`, `bahrain`, `interlagos` and theme names `ardennes`, `nightcity`, `desert`, `hillside` (theme modules arrive in Tasks 7–9; until then they render with clouds-only scenery, which is fine). The `nightcity` theme carries a `light` object consumed in Task 8.

- [ ] **Step 1: Download the centerlines**

```bash
for f in be-1925 sg-2008 bh-2002 br-1940; do
  curl -sL "https://raw.githubusercontent.com/bacinger/f1-circuits/master/circuits/$f.geojson" -o "scratch/$f.geojson"
done
node -e 'const fs = require("fs");
for (const f of ["be-1925", "sg-2008", "bh-2002", "br-1940"]) {
  const d = JSON.parse(fs.readFileSync(`scratch/${f}.geojson`, "utf8"));
  const ft = d.features[0];
  console.log(f, "|", ft.properties.Name, "|", ft.properties.length, "m |", ft.geometry.coordinates.length, "pts");
}'
```
Expected: Spa (~7004 m), Marina Bay/Singapore (~4900–5063 m), Bahrain (~5412 m), Interlagos/José Carlos Pace (~4309 m). If any file is an HTML error page instead of JSON, the raw URL changed — fetch from the repo page instead.

- [ ] **Step 2: Add generator entries and regenerate**

In `scripts/generate-layouts.mjs`, extend `CIRCUITS`:

```js
  { id: "spa", file: "be-1925", targetLength: 3800, reverse: false },
  { id: "singapore", file: "sg-2008", targetLength: 2800, reverse: false },
  { id: "bahrain", file: "bh-2002", targetLength: 3200, reverse: false },
  { id: "interlagos", file: "br-1940", targetLength: 2900, reverse: false },
```

Run: `node scripts/generate-layouts.mjs` (hits the API ~8 more batches for the new tracks; existing tracks come from cache).

- [ ] **Step 3: Fix racing direction**

Real directions: spa **clockwise**, bahrain **clockwise**, singapore **anti-clockwise**, interlagos **anti-clockwise**. Check with the shoelace sign (in game coords x-east / z-south, a negative signed area = anti-clockwise viewed north-up):

```bash
node -e 'import("./src/track/layoutPoints.js").then(({ POINTS }) => {
  for (const [id, pts] of Object.entries(POINTS)) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, , z1] = pts[i];
      const [x2, , z2] = pts[(i + 1) % pts.length];
      a += x1 * z2 - x2 * z1;
    }
    console.log(id, a < 0 ? "anti-clockwise" : "clockwise");
  }
})'
```
Sanity anchors: monza, monaco, silverstone must all print `clockwise` (suzuka is a figure-8 — ignore its result). For any new track whose direction is wrong, set `reverse: true` in its `CIRCUITS` entry, regenerate, and re-check.

- [ ] **Step 4: Eyeball the layouts**

Run: `node scripts/preview-layouts.mjs` and open `scratch/layout-{spa,singapore,bahrain,interlagos}.svg`. Each must read like the real circuit map (Spa's long Kemmel straight + Pouhon double-left; Singapore's boxy street grid; Bahrain's two long back straights; Interlagos' compact anti-clockwise loop with the Senna S). Check elevation ranges too:
`node -e 'import("./src/track/layoutPoints.js").then(({POINTS}) => { for (const id of ["spa","singapore","bahrain","interlagos"]) { const ys = POINTS[id].map(p=>p[1]); console.log(id, Math.min(...ys).toFixed(1), "to", Math.max(...ys).toFixed(1)); }})'`
Expected: spa the biggest range (roughly 40–60 m), singapore nearly flat (< 12 m), bahrain modest, interlagos ~15–30 m.

- [ ] **Step 5: Add the four TRACKS entries**

Append to the `TRACKS` array in `src/track/layouts.js` (before the closing `];`):

```js
  {
    id: "spa",
    name: "Spa-Francorchamps",
    country: "Belgium",
    flag: "🇧🇪",
    roadWidth: 12,
    boundary: 9,
    theme: {
      name: "ardennes",
      sky: 0x9fb4c4,
      grass: 0x3f7d3c,
      wall: 0xe8e6df,
      accent: 0xdd8c1c,
      fog: 0xb4c3cf,
    },
    points: POINTS.spa,
  },
  {
    id: "singapore",
    name: "Singapore",
    country: "Singapore",
    flag: "🇸🇬",
    roadWidth: 9,
    boundary: 3,
    theme: {
      name: "nightcity",
      sky: 0x0a1122,
      grass: 0x23262e, // night streets, not grass
      wall: 0xbfc6cf,
      accent: 0xe33f8f,
      fog: 0x121a2e,
      light: {
        hemiSky: 0x8fa3cc,
        hemiGround: 0x11141c,
        hemiIntensity: 0.42,
        sunColor: 0xbcd0ff,
        sunIntensity: 0.75,
      },
    },
    points: POINTS.singapore,
  },
  {
    id: "bahrain",
    name: "Bahrain",
    country: "Bahrain",
    flag: "🇧🇭",
    roadWidth: 13,
    boundary: 12,
    theme: {
      name: "desert",
      sky: 0xcfe0ea,
      grass: 0xd9c188, // sand, not grass
      wall: 0xf5f2e8,
      accent: 0xc02a2a,
      fog: 0xe6d3a8,
    },
    points: POINTS.bahrain,
  },
  {
    id: "interlagos",
    name: "Interlagos",
    country: "Brazil",
    flag: "🇧🇷",
    roadWidth: 11,
    boundary: 7,
    theme: {
      name: "hillside",
      sky: 0x8fd0f0,
      grass: 0x4fae4a,
      wall: 0xf0eee6,
      accent: 0xf0b91d,
      fog: 0xc6e4f2,
    },
    points: POINTS.interlagos,
  },
```

- [ ] **Step 6: Drive all four + check the menu**

```bash
npm test
for t in spa singapore bahrain interlagos; do node scripts/lap.mjs $t 200 scratch/t13-$t; done
node scripts/shot.mjs "http://localhost:5199/" scratch/t13-menu.png 2000
```
Expected: `LAP COMPLETE` × 4. **Contingency:** if spa exits `STUCK` at the Bus Stop chicane (near the end of the lap), raise its `targetLength` to 4000, regenerate (cache is per-point-count — the stale-cache check refetches automatically), and re-run. The menu screenshot must show 8 cards in 2 rows with minimaps and no clipped content; if cards overflow the viewport, change the `.menu` rule in `src/style.css` from `justify-content: center;` to `justify-content: flex-start; overflow-y: auto; padding: 40px 0;`.

- [ ] **Step 7: Commit**

```bash
git add scratch/*.geojson scratch/elev-*.json scripts/generate-layouts.mjs src/track/layoutPoints.js src/track/layouts.js src/style.css
git commit -m "feat: Spa, Singapore, Bahrain and Interlagos circuits with real elevation"
```

---

### Task 6: Split scenery into per-theme modules (pure refactor)

`src/track/scenery.js` (326 lines, 4 inline themes) becomes a directory. No visual/behavioral change intended — but the RNG call order may shift slightly, so scenery can legitimately land in different spots; compare screenshots for *kind and density* of scenery, not exact positions.

**Files:**
- Create: `src/track/scenery/index.js`, `src/track/scenery/helpers.js`, `src/track/scenery/parkland.js`, `src/track/scenery/countryside.js`, `src/track/scenery/riviera.js`, `src/track/scenery/funfair.js`
- Delete: `src/track/scenery.js`
- Modify: `src/game.js:9` (import path)

**Interfaces:**
- Consumes: `terrain.heightAt` (Task 3).
- Produces (used by Tasks 7–9):
  - `createSceneryContext(layout, trackData, terrain)` → `ctx = { group, updaters, layout, samples, n, rand, isClear(x, z, margin), bounds, groundAt(x, z) }`
  - `addClouds(ctx, { count = 14, opacity = 0.92 } = {})`
  - `scatterTrees(ctx, count, minDist, maxDist, palette)`
  - `grandstand(ctx, sampleIndex, side)`
  - `scatterBuildings(ctx, { count, palette = null, material = null, hMin = 8, hMax = 30, wMin = 9, wMax = 21, offExtra = 6, offSpread = 48 })`
  - `ferrisWheel(ctx, { rimColor = 0xe5534b, gondolaColor = 0xffca28, searchFrac = 0.15 } = {})`
  - Theme modules each export one function `(ctx) => void` named after the theme.

- [ ] **Step 1: Create helpers.js**

Create `src/track/scenery/helpers.js`. Move these pieces from `src/track/scenery.js` verbatim, converting closures to explicit `ctx`:

- Bottom utils (lines 286–326): `lerp`, `hashCode`, `mulberry32`, `mergeGeometries` — module-private except where noted.
- `createSceneryContext(layout, trackData, terrain)`: builds and returns `{ group: new THREE.Group(), updaters: [], layout, samples, n, rand: mulberry32(hashCode(layout.id)), isClear, bounds, groundAt }` — the `isClear` and `bounds` bodies are lines 12–30 of the old file, `groundAt` is `terrain?.heightAt ?? (() => 0)`.
- `addClouds(ctx, { count = 14, opacity = 0.92 } = {})`: the cloud block (lines 33–61), with `14` → `count` and `0.92` → `opacity`; push its updater onto `ctx.updaters`.
- `scatterTrees(ctx, count, minDist, maxDist, palette)`: lines 64–104, reading `samples/n/rand/isClear/group` from `ctx`, and placing at `m.setPosition(x, ctx.groundAt(x, z), z)`.
- `grandstand(ctx, sampleIndex, side)`: lines 106–146, same conversion, `stand.position.set(x, ctx.groundAt(x, z), z)`.
- `scatterBuildings(ctx, opts)`: generalized from the riviera block (lines 170–205). Exact body:

```js
export function scatterBuildings(
  ctx,
  { count, palette = null, material = null, hMin = 8, hMax = 30, wMin = 9, wMax = 21, offExtra = 6, offSpread = 48 }
) {
  const { group, samples, n, rand, isClear, groundAt } = ctx;
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const buildings = new THREE.InstancedMesh(
    boxGeo,
    material ?? new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count
  );
  buildings.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries++ < count * 25) {
    const s = samples[Math.floor(rand() * n)];
    const side = rand() < 0.5 ? -1 : 1;
    const w = wMin + rand() * (wMax - wMin);
    const off = s.bound + offExtra + w * 0.8 + rand() * offSpread;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    if (!isClear(x, z, Math.max(9, w * 0.75))) continue;
    const h = hMin + rand() * (hMax - hMin);
    q.setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.atan2(s.tangent.x, s.tangent.z) + (rand() - 0.5) * 0.3
    );
    m.compose(
      new THREE.Vector3(x, groundAt(x, z), z),
      q,
      new THREE.Vector3(w, h, 8 + rand() * 10)
    );
    buildings.setMatrixAt(placed, m);
    if (palette) {
      color.set(palette[Math.floor(rand() * palette.length)]);
      buildings.setColorAt(placed, color);
    }
    placed++;
  }
  buildings.count = placed;
  group.add(buildings);
}
```

- `ferrisWheel(ctx, { rimColor = 0xe5534b, gondolaColor = 0xffca28, searchFrac = 0.15 } = {})`: the wheel block (lines 215–273) with the two colors and the `n * 0.15` search window parameterized; hub y = `R + 6 + ctx.groundAt(spot.x, spot.z)`; updater pushed to `ctx.updaters`.

Export exactly six names: `createSceneryContext`, `addClouds`, `scatterTrees`, `grandstand`, `scatterBuildings`, `ferrisWheel`. Everything else (`lerp`, `hashCode`, `mulberry32`, `mergeGeometries`) stays module-private.

- [ ] **Step 2: Create the four existing theme modules**

Each file imports what it uses from `./helpers.js` and exports one function. Clouds move inside each theme (so night can skip them):

```js
// src/track/scenery/parkland.js — Monza: royal park
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function parkland(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 420, 6, 90, [0x3f8f3d, 0x4da24a, 0x2f7a34, 0x5cb054]);
  grandstand(ctx, 4, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.02), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.55), 1);
}
```

```js
// src/track/scenery/countryside.js — Silverstone: open green, big stands
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function countryside(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 150, 14, 160, [0x4a9448, 0x63a75b, 0x3d8340]);
  grandstand(ctx, 6, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.18), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.5), -1);
  grandstand(ctx, Math.floor(ctx.n * 0.75), 1);
}
```

```js
// src/track/scenery/riviera.js — Monaco: pastel blocks crowding the streets
import { addClouds, scatterTrees, scatterBuildings } from "./helpers.js";

export function riviera(ctx) {
  addClouds(ctx);
  scatterBuildings(ctx, {
    count: 420,
    palette: [0xf2e3c9, 0xe8c9b8, 0xf5d9a8, 0xd9c5e0, 0xf0e6d6, 0xe5b7a5, 0xcfd8e8],
    hMin: 8,
    hMax: 30,
  });
  scatterTrees(ctx, 60, 5, 40, [0x4e9c56, 0x5fae62]);
}
```

```js
// src/track/scenery/funfair.js — Suzuka: trees + the iconic Ferris wheel
import { addClouds, scatterTrees, grandstand, ferrisWheel } from "./helpers.js";

export function funfair(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 260, 8, 110, [0x468c49, 0x57a251, 0x3a7d40]);
  grandstand(ctx, 5, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.45), 1);
  ferrisWheel(ctx);
}
```

- [ ] **Step 3: Create index.js and delete the old file**

```js
// src/track/scenery/index.js
// Themed trackside scenery. Each theme module composes shared helpers;
// unknown theme names get an empty (but valid) scenery group.
import { createSceneryContext } from "./helpers.js";
import { parkland } from "./parkland.js";
import { countryside } from "./countryside.js";
import { riviera } from "./riviera.js";
import { funfair } from "./funfair.js";

const THEMES = { parkland, countryside, riviera, funfair };

export function addScenery(layout, trackData, terrain) {
  const ctx = createSceneryContext(layout, trackData, terrain);
  THEMES[layout.theme.name]?.(ctx);
  return {
    group: ctx.group,
    update(dt) {
      for (const u of ctx.updaters) u(dt);
    },
  };
}
```

Update `src/game.js:9` to `import { addScenery } from "./track/scenery/index.js";` and `git rm src/track/scenery.js`.

- [ ] **Step 4: Verify each theme still renders**

```bash
npm test
for t in monza monaco silverstone suzuka; do
  node scripts/shot.mjs "http://localhost:5199/?track=$t" scratch/t14-$t.png 2500
done
node scripts/lap.mjs suzuka 150
```
Expected: tests pass, lap completes. Each screenshot shows the same kind of scenery as before (Monza dense trees + stands, Monaco pastel buildings, Silverstone stands, Suzuka wheel + bridge). Positions may shift (RNG order) — that's acceptable; missing scenery categories are not.

- [ ] **Step 5: Commit**

```bash
git add -A src/track/scenery src/track/scenery.js src/game.js
git commit -m "refactor: split scenery into per-theme modules with shared helpers"
```

---

### Task 7: Ardennes (Spa) and desert (Bahrain) themes

**Files:**
- Create: `src/track/scenery/ardennes.js`, `src/track/scenery/desert.js`
- Modify: `src/track/scenery/helpers.js` (add `scatterPalms`), `src/track/scenery/index.js` (register themes)

**Interfaces:**
- Consumes: helpers from Task 6.
- Produces: `ardennes(ctx)`, `desert(ctx)` registered in `THEMES`; `scatterPalms(ctx, count, minDist, maxDist)` helper.

- [ ] **Step 1: Add scatterPalms to helpers.js**

```js
// Low-poly palms: slim trunk + a merged crown of drooping fronds, instanced
// like scatterTrees.
export function scatterPalms(ctx, count, minDist, maxDist) {
  const { group, samples, n, rand, isClear, groundAt } = ctx;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 7, 5);
  trunkGeo.translate(0, 3.5, 0);
  const frondGeos = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BoxGeometry(3.4, 0.16, 0.9);
    g.translate(1.7, 0, 0); // extend outward from the crown
    g.rotateZ(-0.35); // droop
    g.rotateY((i / 6) * Math.PI * 2);
    g.translate(0, 7, 0);
    frondGeos.push(g);
  }
  const crownGeo = mergeGeometries(frondGeos);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshLambertMaterial({ color: 0x8a6a44 }),
    count
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshLambertMaterial({ color: 0x3e8f45 }),
    count
  );
  crowns.castShadow = true;
  const m = new THREE.Matrix4();
  const rot = new THREE.Matrix4();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries++ < count * 30) {
    const s = samples[Math.floor(rand() * n)];
    const side = rand() < 0.5 ? -1 : 1;
    const off = s.bound + minDist + rand() * (maxDist - minDist);
    const x = s.pos.x + s.normal.x * off * side + (rand() - 0.5) * 24;
    const z = s.pos.z + s.normal.z * off * side + (rand() - 0.5) * 24;
    if (!isClear(x, z, 4)) continue;
    const sc = 0.8 + rand() * 0.6;
    m.makeScale(sc, sc * (0.9 + rand() * 0.3), sc);
    rot.makeRotationY(rand() * Math.PI * 2);
    m.premultiply(rot);
    m.setPosition(x, groundAt(x, z), z);
    trunks.setMatrixAt(placed, m);
    crowns.setMatrixAt(placed, m);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  group.add(trunks, crowns);
}
```

Note: `mergeGeometries` currently calls `toNonIndexed()` on its inputs — BoxGeometry is indexed, so that conversion is what makes this work; no change needed.

- [ ] **Step 2: Create ardennes.js**

```js
// src/track/scenery/ardennes.js — Spa: dark conifer forest pressing in on
// the track, overcast light baked into the layout's sky/fog colors.
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function ardennes(ctx) {
  addClouds(ctx, { count: 18, opacity: 0.96 });
  scatterTrees(ctx, 650, 4, 130, [0x2c5f33, 0x35703a, 0x28552e, 0x3f7d42]);
  grandstand(ctx, Math.floor(ctx.n * 0.02), 1); // La Source
  grandstand(ctx, Math.floor(ctx.n * 0.4), -1);
}
```

- [ ] **Step 3: Create desert.js**

```js
// src/track/scenery/desert.js — Bahrain: sand, palms near the track oasis-
// style, dune mounds on the horizon, big main grandstand.
import * as THREE from "three";
import { addClouds, scatterPalms, grandstand } from "./helpers.js";

export function desert(ctx) {
  addClouds(ctx, { count: 6, opacity: 0.5 });
  scatterPalms(ctx, 130, 10, 90);
  grandstand(ctx, 4, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.5), 1);

  // Dune mounds: big flattened spheres in the middle distance
  const duneMat = new THREE.MeshLambertMaterial({ color: 0xcdb376 });
  let placedDunes = 0;
  for (let attempt = 0; attempt < 400 && placedDunes < 12; attempt++) {
    const s = ctx.samples[Math.floor(ctx.rand() * ctx.n)];
    const side = ctx.rand() < 0.5 ? -1 : 1;
    const off = s.bound + 120 + ctx.rand() * 260;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    if (!ctx.isClear(x, z, 60)) continue;
    const r = 40 + ctx.rand() * 60;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), duneMat);
    dune.scale.y = 0.12 + ctx.rand() * 0.08;
    dune.position.set(x, ctx.groundAt(x, z), z);
    ctx.group.add(dune);
    placedDunes++;
  }
}
```

- [ ] **Step 4: Register both themes**

In `src/track/scenery/index.js` add the imports and extend the table:

```js
import { ardennes } from "./ardennes.js";
import { desert } from "./desert.js";

const THEMES = { parkland, countryside, riviera, funfair, ardennes, desert };
```

- [ ] **Step 5: Verify visually and drive**

```bash
npm test
node scripts/shot.mjs "http://localhost:5199/?track=spa" scratch/t15-spa.png 2500
node scripts/shot.mjs "http://localhost:5199/?track=bahrain" scratch/t15-bahrain.png 2500
node scripts/lap.mjs spa 200
node scripts/lap.mjs bahrain 180
```
Expected: Spa reads as a forest circuit with hills visible ahead; Bahrain reads as sand with palms and dunes, nothing on the road; both laps complete.

- [ ] **Step 6: Commit**

```bash
git add src/track/scenery
git commit -m "feat: ardennes forest and desert scenery themes"
```

---

### Task 8: Night lighting hook + nightcity (Singapore) theme

**Files:**
- Modify: `src/game.js:41-42` (lights)
- Create: `src/track/scenery/nightcity.js`
- Modify: `src/track/scenery/index.js` (register)

**Interfaces:**
- Consumes: `layout.theme.light` (already present on the singapore entry from Task 5), `ferrisWheel`/`scatterBuildings` helpers.
- Produces: optional `theme.light = { hemiSky, hemiGround, hemiIntensity, sunColor, sunIntensity }` honored by `Game`; `nightcity(ctx)` theme.

- [ ] **Step 1: Theme-driven lights in game.js**

Replace lines 41–42 (`this.scene.add(new THREE.HemisphereLight(...)); this.sun = new THREE.DirectionalLight(...);`) with:

```js
    const light = {
      hemiSky: 0xffffff,
      hemiGround: 0x667755,
      hemiIntensity: 0.9,
      sunColor: 0xfff4e0,
      sunIntensity: 1.6,
      ...(layout.theme.light ?? {}),
    };
    this.scene.add(
      new THREE.HemisphereLight(light.hemiSky, light.hemiGround, light.hemiIntensity)
    );
    this.sun = new THREE.DirectionalLight(light.sunColor, light.sunIntensity);
```

(The rest of the sun/shadow setup stays as is.)

- [ ] **Step 2: Verify daytime tracks unchanged**

Run: `node scripts/shot.mjs "http://localhost:5199/?track=monza" scratch/t16-monza-light.png 2500`
Expected: identical daytime look to `scratch/t14-monza.png` (defaults match the old hard-coded values exactly).

- [ ] **Step 3: Create nightcity.js**

```js
// src/track/scenery/nightcity.js — Singapore: a night race. Dark sky comes
// from the layout colors + theme.light; the city glows via emissive window
// textures. The Ferris wheel doubles as the Singapore Flyer. No clouds.
import * as THREE from "three";
import { scatterBuildings, ferrisWheel } from "./helpers.js";

function windowsMaterial(rand) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  g.fillStyle = "#10131c";
  g.fillRect(0, 0, 32, 64);
  for (let y = 2; y < 62; y += 4) {
    for (let x = 2; x < 30; x += 4) {
      if (rand() < 0.4) {
        g.fillStyle = rand() < 0.8 ? "#ffd98a" : "#9fb6ff";
        g.fillRect(x, y, 2, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  return new THREE.MeshLambertMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.75,
  });
}

export function nightcity(ctx) {
  scatterBuildings(ctx, {
    count: 320,
    material: windowsMaterial(ctx.rand),
    hMin: 18,
    hMax: 60,
    wMin: 10,
    wMax: 24,
    offExtra: 8,
    offSpread: 90,
  });
  ferrisWheel(ctx, { rimColor: 0xdfe6f0, gondolaColor: 0x6fe0e8 });

  // Moon, fixed high above the track
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(22, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xf5f0dc, fog: false })
  );
  const s = ctx.samples[0];
  moon.position.set(s.pos.x + 400, 330, s.pos.z - 500);
  ctx.group.add(moon);
}
```

The texture uses `ctx.rand` so the whole scene stays deterministically seeded per track, like every other scenery element.

- [ ] **Step 4: Register and verify**

Add `import { nightcity } from "./nightcity.js";` and `nightcity` to `THEMES` in `index.js`. Then:

```bash
npm test
node scripts/shot.mjs "http://localhost:5199/?track=singapore" scratch/t16-singapore.png 3000
node scripts/lap.mjs singapore 180 scratch/t16-sg
```
Expected: dark navy scene, road clearly visible under the cool light, towers with lit windows, glowing Flyer, moon; the HUD remains readable; lap completes. If the road is too dark to read, raise `sunIntensity` to 0.9 and `hemiIntensity` to 0.5 in the singapore `theme.light` and re-screenshot.

- [ ] **Step 5: Commit**

```bash
git add src/game.js src/track/scenery
git commit -m "feat: theme-driven lighting and Singapore night-city theme"
```

---

### Task 9: Hillside (Interlagos) theme

**Files:**
- Create: `src/track/scenery/hillside.js`
- Modify: `src/track/scenery/index.js` (register)

**Interfaces:**
- Consumes: helpers from Task 6.
- Produces: `hillside(ctx)` registered in `THEMES`.

- [ ] **Step 1: Create hillside.js**

```js
// src/track/scenery/hillside.js — Interlagos: vivid green, colorful stacked
// houses climbing the skyline, amphitheater grandstands.
import { addClouds, scatterTrees, scatterBuildings, grandstand } from "./helpers.js";

export function hillside(ctx) {
  addClouds(ctx);
  scatterBuildings(ctx, {
    count: 260,
    palette: [0xe84d3d, 0xf2b431, 0x3fa5d8, 0x53b56a, 0xe77fb3, 0xf0e6d6],
    hMin: 5,
    hMax: 12,
    wMin: 6,
    wMax: 12,
    offExtra: 10,
    offSpread: 120,
  });
  scatterTrees(ctx, 200, 8, 100, [0x3e8f45, 0x54a34c, 0x2f7d3b]);
  grandstand(ctx, 3, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.3), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.6), -1);
}
```

- [ ] **Step 2: Register and verify**

Add the import and `hillside` to `THEMES` in `index.js`. Then:

```bash
npm test
node scripts/shot.mjs "http://localhost:5199/?track=interlagos" scratch/t17-interlagos.png 2500
node scripts/lap.mjs interlagos 180
```
Expected: colorful small houses following the terrain height on the slopes, stands near the start, lap completes.

- [ ] **Step 3: Commit**

```bash
git add src/track/scenery
git commit -m "feat: Interlagos hillside scenery theme"
```

---

### Task 10: Docs + full verification sweep

**Files:**
- Modify: `README.md` (circuits table, features, dev track ids)

**Interfaces:**
- Consumes: everything above.
- Produces: shippable state.

- [ ] **Step 1: Update README.md**

In the Circuits table add:

```markdown
| 🇧🇪 Spa-Francorchamps | 3.8 km | Eau Rouge and forest sweeps — the classic |
| 🇸🇬 Singapore | 2.8 km | Night street circuit under the lights |
| 🇧🇭 Bahrain | 3.2 km | Desert stop-and-go, huge run-off |
| 🇧🇷 Interlagos | 2.9 km | Compact anti-clockwise rollercoaster |
```

Update the intro sentence ("four real Formula 1 circuits" → "eight real Formula 1 circuits, each with real elevation baked from public DEM data — Monaco really climbs to Casino Square and Spa really drops into Eau Rouge"). In Features add: `- Real elevation on every circuit (baked from Open Topo Data DEM at each centerline point)`. In the Development section extend the `?track=` id list with `spa`, `singapore`, `bahrain`, `interlagos`.

- [ ] **Step 2: Full sweep**

```bash
npm test
npm run build
for t in monza monaco silverstone suzuka spa singapore bahrain interlagos; do
  node scripts/lap.mjs $t 200 || echo "FAILED: $t"
done
node scripts/final-check.mjs
node scripts/shot.mjs "http://localhost:5199/" scratch/t18-menu.png 2000
```
Expected: tests green, build clean, 8/8 `LAP COMPLETE`, final-check passes (sector toast + persisted best on the menu), menu screenshot shows all 8 cards. Also regenerate previews (`node scripts/preview-layouts.mjs`) and confirm only suzuka shows an orange bridge segment.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: eight circuits with real elevation"
```
