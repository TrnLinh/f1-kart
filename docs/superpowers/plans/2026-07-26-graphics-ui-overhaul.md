# Graphics & UI Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the game to a polished stylized look — ACES tone mapping, gradient sky domes, bloom on a high quality tier, textured road/grass, denser scenery with crowds, a rebuilt car with per-track liveries, a refreshed menu/HUD, and a menu car-viewer turntable.

**Architecture:** A new `src/render/pipeline.js` owns the render path (direct render on `low`, EffectComposer with bloom+SMAA on `high`); `src/settings.js` persists the tier. World upgrades are procedural canvas textures plus per-theme scenery density. The car rebuild keeps `createCarMesh`'s exact contract so physics code is untouched. UI stays DOM + one stylesheet.

**Tech Stack:** three ^0.166.0 (only runtime dep; addons via `three/addons/...`), Vite 5, Vitest 1.6 (node environment — no DOM in unit tests), playwright-core screenshot/lap scripts.

**Spec:** `docs/superpowers/specs/2026-07-26-graphics-ui-overhaul-design.md`

## Global Constraints

- All geometry and textures procedural (runtime canvas); no downloaded/committed binary assets. Web fonts allowed (Titillium Web already loaded in `index.html`).
- `src/track/layoutPoints.js` is GENERATED — never hand-edit.
- Terrain height logic (`makeGroundHeight`, inner-grid CELL=7) must not change; `tests/terrain.test.js` must stay green.
- Unit tests run in node: any module a test imports must guard `document` usage (`typeof document === "undefined"`). `tests/terrain.test.js` calls `createTerrain` directly.
- Verification: `npm test` before every commit; visual changes verified with `node scripts/shot.mjs "http://localhost:5199/?track=<id>" <out.png> [waitMs]` (dev server: `npm run dev -- --port 5199`, check `lsof -i :5199` for stale servers first) and autopilot laps `node scripts/lap.mjs <id>`.
- Track ids: monza, monaco, silverstone, suzuka, spa, singapore, bahrain, interlagos.
- Commit style: `feat:` / `fix:` / `docs:` / `refactor:` one-liners.
- Execution happens on a worktree branch (superpowers:using-git-worktrees), e.g. `graphics-ui-overhaul`. User reviews before merge.
- Screenshot output dir: every verification step uses `$SHOTS`. Set it once per shell to a session scratchpad/tmp dir and create it (`export SHOTS=<scratchpad>/shots && mkdir -p "$SHOTS"`) — never commit screenshots.

---

### Task 1: Quality settings module

**Files:**
- Create: `src/settings.js`
- Test: `tests/settings.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `loadQuality(store?) -> "high"|"low"` and `saveQuality(q, store?)` — used by main.js (Task 3) and the menu toggle (Task 10). `QUALITIES = ["high", "low"]` exported for validation and tests.

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/settings.test.js`
Expected: FAIL — cannot resolve `../src/settings.js`.

- [ ] **Step 3: Write the implementation**

```js
// src/settings.js
// Persisted graphics quality tier. Same injectable-store pattern as
// timing.js loadBest/saveBest so it unit-tests without a browser.
const KEY = "f1kart:quality";

export const QUALITIES = ["high", "low"];

export function loadQuality(store = globalThis.localStorage) {
  try {
    const raw = store.getItem(KEY);
    return QUALITIES.includes(raw) ? raw : "high";
  } catch {
    return "high";
  }
}

export function saveQuality(quality, store = globalThis.localStorage) {
  if (!QUALITIES.includes(quality)) return;
  try {
    store.setItem(KEY, quality);
  } catch {
    // storage unavailable (private mode etc.) — quality just won't persist
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/settings.test.js` then `npm test`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/settings.js tests/settings.test.js
git commit -m "feat: persisted graphics quality setting"
```

---

### Task 2: Sky color derivation + gradient sky dome

**Files:**
- Create: `src/render/sky.js`
- Test: `tests/sky.test.js`

**Interfaces:**
- Consumes: a `theme` object from `src/track/layouts.js` (`sky` required; `skyTop`, `skyHorizon` optional hex numbers).
- Produces: `deriveSkyColors(theme) -> { top: THREE.Color, horizon: THREE.Color }` (pure) and `createSkyDome(theme) -> THREE.Mesh` — used by game.js in Task 4. The dome must be re-centered on the camera each frame by the caller (`dome.position.copy(camera.position)`).

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/sky.test.js`
Expected: FAIL — cannot resolve `../src/render/sky.js`.

- [ ] **Step 3: Write the implementation**

```js
// src/render/sky.js
import * as THREE from "three";

// Derive a two-stop sky gradient from a theme. Explicit skyTop/skyHorizon
// win; otherwise deepen the base sky toward the zenith and lighten it at
// the horizon so all existing themes work with zero edits.
export function deriveSkyColors(theme) {
  const base = new THREE.Color(theme.sky);
  const hsl = {};
  base.getHSL(hsl);
  const top =
    theme.skyTop != null
      ? new THREE.Color(theme.skyTop)
      : new THREE.Color().setHSL(
          hsl.h,
          Math.min(1, hsl.s * 1.15),
          Math.max(0.02, hsl.l * 0.72)
        );
  const horizon =
    theme.skyHorizon != null
      ? new THREE.Color(theme.skyHorizon)
      : new THREE.Color().setHSL(
          hsl.h,
          hsl.s * 0.7,
          Math.min(0.97, hsl.l * 1.18 + 0.05)
        );
  return { top, horizon };
}

const DOME_RADIUS = 1800; // inside the camera far plane (3000)

// Back-side sphere with the gradient baked into vertex colors. Using a
// built-in material (not ShaderMaterial) keeps tone mapping consistent
// between the direct render path and the composer's OutputPass.
export function createSkyDome(theme) {
  const { top, horizon } = deriveSkyColors(theme);
  const geo = new THREE.SphereGeometry(DOME_RADIUS, 24, 15);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) / DOME_RADIUS) * 1.4, 0, 1);
    const s = t * t * (3 - 2 * t); // smoothstep horizon band
    c.copy(horizon).lerp(top, s);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1; // draw first, everything else paints over it
  return dome;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/sky.test.js` then `npm test`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/sky.js tests/sky.test.js
git commit -m "feat: sky gradient derivation and dome mesh"
```

---

### Task 3: Render pipeline with quality tiers, wired into main/game

**Files:**
- Create: `src/render/pipeline.js`
- Modify: `src/main.js` (renderer setup, resize, Game construction), `src/game.js` (render calls, shadow size, `setShadowQuality`)

**Interfaces:**
- Consumes: `loadQuality` from Task 1.
- Produces: `createPipeline(renderer, { quality }) -> { quality (getter), setQuality(q), render(scene, camera), setSize(w, h) }`. Game options gain `pipeline` and (plumbed now, used in Task 10) `quality`, `onQualityChange`. Game gains `setShadowQuality(q)`.

- [ ] **Step 1: Write the pipeline module**

```js
// src/render/pipeline.js
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Owns everything between "scene is ready" and "pixels on screen".
// Tone mapping is always on; the high tier renders through a composer
// (bloom + SMAA), the low tier renders directly (MSAA from the canvas).
export function createPipeline(renderer, { quality = "high" } = {}) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  let composer = null;
  let renderPass = null;
  let mode = "low";

  function buildComposer() {
    const size = renderer.getSize(new THREE.Vector2());
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    renderPass = new RenderPass(null, null); // scene/camera set per render()
    composer.addPass(renderPass);
    composer.addPass(new UnrealBloomPass(size.clone(), 0.35, 0.4, 0.85));
    composer.addPass(new OutputPass()); // tone map + sRGB
    composer.addPass(new SMAAPass(size.x, size.y)); // AA after tone mapping
  }

  function setQuality(q) {
    if (q === "high" && !composer) {
      try {
        buildComposer();
      } catch (err) {
        console.warn("post-processing unavailable, staying on low", err);
        composer = null;
      }
    }
    mode = q === "high" && composer ? "high" : "low";
  }

  setQuality(quality);

  return {
    get quality() {
      return mode;
    },
    setQuality,
    render(scene, camera) {
      if (mode === "high") {
        renderPass.scene = scene;
        renderPass.camera = camera;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    setSize(w, h) {
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    },
  };
}
```

- [ ] **Step 2: Wire it into main.js**

In `src/main.js`:

```js
import { createPipeline } from "./render/pipeline.js";
import { loadQuality, saveQuality } from "./settings.js";
```

After the renderer block (keep `antialias: true`, pixel ratio, shadow map lines as-is), add — note `?gfx=` is a non-persisted override for scripted screenshots:

```js
const params = new URLSearchParams(location.search); // (already exists — move above if needed)
const gfxParam = params.get("gfx");
const pipeline = createPipeline(renderer, {
  quality: gfxParam === "high" || gfxParam === "low" ? gfxParam : loadQuality(),
});

function setQuality(q) {
  saveQuality(q);
  pipeline.setQuality(q);
  game?.setShadowQuality(pipeline.quality);
}
```

Change `startGame` to pass the pipeline and quality plumbing:

```js
game = new Game(ui, renderer, layout, {
  onExit: showMenu,
  pipeline,
  quality: pipeline.quality,
  onQualityChange: setQuality,
});
```

Change the resize listener to go through the pipeline:

```js
window.addEventListener("resize", () => {
  pipeline.setSize(window.innerWidth, window.innerHeight);
  game?.resize();
});
```

- [ ] **Step 3: Wire it into game.js**

In the `Game` constructor signature and body:

```js
constructor(uiRoot, renderer, layout, { onExit, pipeline, quality = "high", onQualityChange } = {}) {
  this.renderer = renderer;
  this.pipeline = pipeline ?? { render: (s, c) => renderer.render(s, c), quality };
  this.onQualityChange = onQualityChange;
```

Shadow map size from the tier (replace the fixed `mapSize.set(2048, 2048)`):

```js
const shadowSize = this.pipeline.quality === "high" ? 2048 : 1024;
this.sun.shadow.mapSize.set(shadowSize, shadowSize);
```

Add the live-switch method (next to `resize()`):

```js
setShadowQuality(quality) {
  const size = quality === "high" ? 2048 : 1024;
  if (this.sun.shadow.mapSize.x === size) return;
  this.sun.shadow.mapSize.set(size, size);
  this.sun.shadow.map?.dispose();
  this.sun.shadow.map = null; // renderer re-allocates at the new size
}
```

Replace both render calls (`this.renderer.render(this.scene, this.camera)` in the paused early-out and at the end of `update`) with:

```js
this.pipeline.render(this.scene, this.camera);
```

- [ ] **Step 4: Verify — tests, screenshots at both tiers, a lap**

```bash
npm test                       # all green (no unit tests touch the pipeline)
lsof -i :5199                  # kill any stale server
npm run dev -- --port 5199 &   # background dev server
node scripts/shot.mjs "http://localhost:5199/?track=monza&gfx=low" $SHOTS/monza-low.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=monza&gfx=high" $SHOTS/monza-high.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=singapore&gfx=high" $SHOTS/singapore-high.png 4000
node scripts/lap.mjs monza
```

Expected: both tiers render (high shows subtle bloom on the gantry/night windows; low looks like today but tone-mapped — overall slightly darker/richer until Task 4 retunes lights). Lap completes. Look at the screenshots.

- [ ] **Step 5: Commit**

```bash
git add src/render/pipeline.js src/main.js src/game.js
git commit -m "feat: render pipeline with high/low quality tiers"
```

---

### Task 4: Sky dome, FogExp2, lighting retune for ACES

**Files:**
- Modify: `src/game.js` (scene atmosphere + light defaults + dome follow), `src/track/layouts.js` (singapore theme values)

**Interfaces:**
- Consumes: `createSkyDome`, `deriveSkyColors` from Task 2.
- Produces: theme schema now honors optional `skyTop`, `skyHorizon`, `fogDensity`. Nothing downstream consumes new APIs.

- [ ] **Step 1: Replace background/fog with dome + FogExp2 in game.js**

Add import:

```js
import { createSkyDome, deriveSkyColors } from "./render/sky.js";
```

Replace the two scene-atmosphere lines in the constructor:

```js
this.scene.background = deriveSkyColors(layout.theme).horizon;
this.scene.fog = new THREE.FogExp2(layout.theme.fog, layout.theme.fogDensity ?? 0.0012);
this.sky = createSkyDome(layout.theme);
this.scene.add(this.sky);
```

At the top of `update(dt)` (before the paused early-out so the dome tracks the camera in every rendered frame):

```js
this.sky.position.copy(this.camera.position);
```

- [ ] **Step 2: Retune light defaults for ACES**

In the constructor's `light` defaults, change intensities (ACES darkens the old values): `hemiIntensity: 0.9` → `1.15`, `sunIntensity: 1.6` → `2.1`. Leave colors as-is.

- [ ] **Step 3: Retune Singapore's night theme in layouts.js**

In the `singapore` entry's theme, add explicit night gradient + denser fog, and brighten the light override for ACES:

```js
sky: 0x0a1122,
skyTop: 0x05070e,
skyHorizon: 0x1b2540,
fogDensity: 0.0018,
// ...existing grass/wall/accent/fog unchanged...
light: {
  hemiSky: 0x8fa3cc,
  hemiGround: 0x11141c,
  hemiIntensity: 0.55,
  sunColor: 0xbcd0ff,
  sunIntensity: 0.95,
},
```

- [ ] **Step 4: Verify — screenshot sweep and eyeball tune**

```bash
npm test
for t in monza monaco silverstone suzuka spa singapore bahrain interlagos; do
  node scripts/shot.mjs "http://localhost:5199/?track=$t&gfx=high" $SHOTS/sky-$t.png 4000
done
```

Expected per shot: gradient sky (lighter at horizon), fog blending ground into the horizon band, no black gap between far plane and sky, daytime tracks roughly as bright as before (adjust `hemiIntensity`/`sunIntensity` defaults ±0.15 and per-theme `fogDensity` ±0.0004 if a track reads too dark/washy — Spa's overcast and Bahrain's haze are the ones to watch). Kerb red/cream stripes and white edge lines must still pop under ACES — if they read muddy, brighten their hex values in builder.js (`#e0362c`/`#f6f3ea` kerbs, `#f4f4f0` edge lines). Singapore: dark blue night, readable road, window bloom visible.

- [ ] **Step 5: Lap check + commit**

```bash
node scripts/lap.mjs singapore
git add src/game.js src/track/layouts.js
git commit -m "feat: gradient sky domes, exponential fog, ACES-tuned lighting"
```

---

### Task 5: Procedural noise textures + road UVs and asphalt detail

**Files:**
- Create: `src/track/textures.js`
- Modify: `src/track/builder.js` (stripGeometry UV support, road material, `roadTile` export)
- Test: `tests/builder.test.js`

**Interfaces:**
- Consumes: nothing new.
- Produces: `makeNoiseTexture({ seed, size, floor, blotches }) -> THREE.CanvasTexture` (RepeatWrapping, near-white multiplicative noise) — also used by terrain in Task 6. `roadTile(length, target?) -> number` exported from builder.js (pure; tile length that divides the lap into an integer tile count).

- [ ] **Step 1: Write the failing test for roadTile**

```js
// tests/builder.test.js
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
```

Note: `tests/builder.test.js` must import ONLY `roadTile` — `buildTrack` needs a DOM canvas and won't run under node.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/builder.test.js`
Expected: FAIL — `roadTile` is not exported.

- [ ] **Step 3: Create textures.js**

```js
// src/track/textures.js
import * as THREE from "three";

// Deterministic PRNG (same algorithm as scenery/helpers.js) so a given
// seed always produces the same speckle.
function mulberry32(seed) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable near-white noise: multiplied over a colored material it darkens
// each texel a touch without shifting the average brightness much.
// floor = darkest texel value (0..1). blotches adds soft low-frequency
// patches, stamped 3x3 so they wrap seamlessly.
export function makeNoiseTexture({ seed = 1, size = 128, floor = 0.82, blotches = 0 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const rand = mulberry32(seed);
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(255 * (floor + (1 - floor) * rand()));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let b = 0; b < blotches; b++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.08 + rand() * 0.16);
    const dark = rand() < 0.5;
    g.fillStyle = `rgba(${dark ? "0,0,0" : "255,255,255"},${(0.04 + rand() * 0.05).toFixed(3)})`;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
```

- [ ] **Step 4: Add roadTile + UV support + asphalt map in builder.js**

Add the import and the exported helper near the top of `src/track/builder.js`:

```js
import { makeNoiseTexture } from "./textures.js";

// Tile length that divides the lap into a whole number of tiles, so the
// road texture's v coordinate wraps seamlessly at the start line.
export function roadTile(length, target = 16) {
  return length / Math.max(1, Math.round(length / target));
}
```

Extend `stripGeometry`'s non-flat branch with an optional `vAt(i, k)` param (signature becomes `stripGeometry(indices, closed, vertA, vertB, colorAt, flat = false, vAt = null)`). In the non-flat branch, alongside positions/colors:

```js
const uvs = vAt ? new Float32Array(m * 2 * 2) : null;
```

inside the per-`k` loop (after `colors.set(...)`):

```js
if (uvs) {
  const v = vAt(i, k);
  uvs.set([0, v, 1, v], k * 4);
}
```

and after the color attribute is set:

```js
if (uvs) geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
```

Give the road its own material and UVs (replace the current road block; `flatMat` stays for edge lines/kerbs/caps). The base color brightens ~10% to compensate for the noise floor:

```js
// Road: asphalt noise over the vertex-color shade wobble
const tile = roadTile(length);
const roadMat = new THREE.MeshLambertMaterial({
  vertexColors: true,
  map: makeNoiseTexture({ seed: 7, floor: 0.78, blotches: 10 }),
});
const asphalt = new THREE.Color(0x474c56);
const roadGeo = stripGeometry(
  allIdx,
  true,
  (i) => lateral(i, -halfWidth),
  (i) => lateral(i, halfWidth),
  (i) => {
    const v = 1 + 0.04 * Math.sin(i * 0.13);
    return asphalt.clone().multiplyScalar(v);
  },
  false,
  (i, k) => (k * spacing) / tile
);
const road = new THREE.Mesh(roadGeo, roadMat);
road.receiveShadow = true;
group.add(road);
```

(`k * spacing` rather than `samples[i].dist` so the closing wrap vertex gets `length/tile` — an integer — instead of 0.)

- [ ] **Step 5: Run tests, then visual check**

```bash
npx vitest run tests/builder.test.js && npm test
node scripts/shot.mjs "http://localhost:5199/?track=monza&gfx=high" $SHOTS/road-monza.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=monaco&gfx=low" $SHOTS/road-monaco.png 4000
```

Expected: tests PASS. Road shows subtle grain (not gravel, no obvious tiling, no smearing through corners, no seam at the start line). Brightness roughly matches pre-change shots.

- [ ] **Step 6: Commit**

```bash
git add src/track/textures.js src/track/builder.js tests/builder.test.js
git commit -m "feat: procedural asphalt texture with seam-free road UVs"
```

---

### Task 6: Grass mottle on the terrain

**Files:**
- Modify: `src/track/terrain.js` (inner-mesh material only — height logic untouched)

**Interfaces:**
- Consumes: `makeNoiseTexture` from Task 5.
- Produces: nothing new. `createTerrain` signature unchanged.

- [ ] **Step 1: Texture the inner mesh, keep the far plane solid**

In `src/track/terrain.js`, add the import:

```js
import { makeNoiseTexture } from "./textures.js";
```

Replace the single shared material with two — GUARDED for node, because `tests/terrain.test.js` calls `createTerrain` without a DOM:

```js
// Mottled tint on the near field only; the far plane is past the fog and
// stays flat color (multiplied slightly darker to match the noise average).
const grassTex =
  typeof document === "undefined"
    ? null
    : makeNoiseTexture({ seed: 11, size: 128, floor: 0.86, blotches: 26 });
const GRASS_TILE = 45; // meters per texture repeat
if (grassTex) grassTex.repeat.set(w / GRASS_TILE, h / GRASS_TILE);
const mat = new THREE.MeshLambertMaterial({ color: theme.grass, map: grassTex });
const farMat = new THREE.MeshLambertMaterial({ color: theme.grass });
farMat.color.multiplyScalar(0.93);
```

Note: `w`/`h` are computed a few lines above the current material line — place this block after them. `inner` keeps `mat`; change `far` to use `farMat`.

- [ ] **Step 2: Run the terrain regression tests**

Run: `npx vitest run tests/terrain.test.js` then `npm test`
Expected: all PASS (height logic untouched; texture is null under node).

- [ ] **Step 3: Visual check**

```bash
node scripts/shot.mjs "http://localhost:5199/?track=silverstone&gfx=high" $SHOTS/grass-silverstone.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=interlagos&gfx=high" $SHOTS/grass-interlagos.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=bahrain&gfx=high" $SHOTS/grass-bahrain.png 4000
```

Expected: near grass/sand shows soft mottling; no visible ring where the inner plane meets the far plane (fog hides it); no grass poking through the road on Interlagos hills.

- [ ] **Step 4: Commit**

```bash
git add src/track/terrain.js
git commit -m "feat: mottled grass texture on the near terrain"
```

---

### Task 7: Car v2 with per-track livery

**Files:**
- Modify: `src/car.js` (rebuild `createCarMesh` only — `CarPhysics` untouched), `src/game.js` (one line: livery)
- Test: `tests/car.test.js`

**Interfaces:**
- Consumes: nothing new.
- Produces: `createCarMesh({ body, accent, number } = {}) -> { group, wheels, frontPivots }` — same contract as today: `wheels` is 4 groups whose `rotation.x` spins, `frontPivots` is 2 groups at the front axle whose `rotation.y` steers, front axle z=1.45, rear z=-1.75, wheel center y=0.46. Task 9's car viewer calls this too.

- [ ] **Step 1: Write the failing test**

```js
// tests/car.test.js
import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { createCarMesh } from "../src/car.js";

describe("createCarMesh", () => {
  const car = createCarMesh({ body: 0x2456c4, number: 5 });

  it("keeps the game.js contract", () => {
    expect(car.group).toBeInstanceOf(THREE.Group);
    expect(car.wheels).toHaveLength(4);
    expect(car.frontPivots).toHaveLength(2);
    for (const p of car.frontPivots) {
      expect(p.position.z).toBeCloseTo(1.45, 5);
      expect(p.position.y).toBeCloseTo(0.46, 5);
    }
  });

  it("stays inside the physics footprint", () => {
    const box = new THREE.Box3().setFromObject(car.group);
    expect(box.max.z - box.min.z).toBeLessThan(6.0);
    expect(box.max.x - box.min.x).toBeLessThan(2.4);
    expect(box.max.y).toBeLessThan(1.6);
  });

  it("works with default options", () => {
    const d = createCarMesh();
    expect(d.wheels).toHaveLength(4);
  });
});
```

- [ ] **Step 2: Run test to verify it fails / passes trivially, then note the guard**

Run: `npx vitest run tests/car.test.js`
Expected: mostly PASSES against the old mesh (the contract is the same by design) — that's fine; it's a regression harness for the rewrite. It will crash under node if the rewrite forgets the `document` guard for the number decal, which is the real risk.

- [ ] **Step 3: Rebuild the mesh**

Replace `createCarMesh` in `src/car.js` (keep the file's imports, `CarPhysics`, and all physics constants exactly as they are):

```js
// Stylized modern F1 car built from primitives. The group's +z is forward.
// Contract used by game.js and carViewer.js: { group, wheels, frontPivots },
// front axle z=1.45, rear axle z=-1.75, wheel center y=0.46.
export function createCarMesh({ body = 0xe5322e, accent = 0xf7f4ec, number = 1 } = {}) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: body });
  const accentMat = new THREE.MeshLambertMaterial({ color: accent });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1d22 });
  const carbonMat = new THREE.MeshLambertMaterial({ color: 0x2a2d34 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x141619 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0x3a3e46 });
  const ringMat = new THREE.MeshLambertMaterial({ color: 0xd8352a });

  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  // Floor plank + kicked-up diffuser
  add(box(1.7, 0.1, 4.7, carbonMat), 0, 0.3, -0.15);
  const diffuser = add(box(1.5, 0.28, 0.7, carbonMat), 0, 0.44, -2.4);
  diffuser.rotation.x = 0.35;

  // Monocoque: wide low rear half, narrow spine toward the cockpit
  add(box(1.05, 0.42, 2.4, bodyMat), 0, 0.56, -0.55);
  add(box(0.66, 0.34, 1.6, bodyMat), 0, 0.62, 1.0);

  // Raked nose: squashed cone drooping toward the front wing
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.28, 2.1, 10), bodyMat);
  nose.scale.set(1.3, 1, 0.75); // elliptical cross-section: wide, flat
  nose.rotation.x = Math.PI / 2 + 0.06;
  add(nose, 0, 0.52, 1.95);

  // Front wing: three swept elements + endplates
  for (let e = 0; e < 3; e++) {
    const el = box(2.0 - e * 0.12, 0.045, 0.5 - e * 0.1, e === 0 ? accentMat : carbonMat);
    el.rotation.x = -0.18 - e * 0.12;
    add(el, 0, 0.2 + e * 0.09, 2.72 - e * 0.1);
  }
  for (const side of [-1, 1]) add(box(0.05, 0.3, 0.62, accentMat), side * 1.0, 0.34, 2.62);

  // Suspension wishbones: two thin arms per wheel
  for (const [sx, z] of [[-1, 1.45], [1, 1.45], [-1, -1.75], [1, -1.75]]) {
    for (const arm of [{ y: 0.36, dz: 0.1 }, { y: 0.58, dz: -0.06 }]) {
      const a = box(0.75, 0.035, 0.14, carbonMat);
      a.rotation.y = sx * (z > 0 ? 0.18 : -0.18);
      add(a, sx * 0.55, arm.y, z + arm.dz);
    }
  }

  // Sidepods with undercut shadow line + dark inlets
  for (const side of [-1, 1]) {
    add(box(0.55, 0.4, 1.8, bodyMat), side * 0.78, 0.66, -0.45);
    add(box(0.56, 0.26, 0.18, darkMat), side * 0.78, 0.72, 0.48);
    add(box(0.4, 0.16, 1.2, carbonMat), side * 0.72, 0.4, -0.5);
  }

  // Cockpit, headrest, helmet + visor, halo with center pylon
  add(box(0.62, 0.3, 1.0, darkMat), 0, 0.86, 0.35);
  add(box(0.5, 0.16, 0.32, accentMat), 0, 0.9, -0.18);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), accentMat), 0, 1.06, 0.28);
  add(box(0.26, 0.09, 0.05, darkMat), 0, 1.08, 0.5);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 18, Math.PI), carbonMat);
  halo.rotation.z = Math.PI;
  halo.rotation.y = Math.PI / 2;
  add(halo, 0, 1.16, 0.35);
  const haloPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.34, 6), carbonMat);
  haloPost.rotation.x = 0.25;
  add(haloPost, 0, 1.0, 0.72);

  // Airbox, engine cover, shark fin, mirrors
  add(box(0.42, 0.4, 0.8, bodyMat), 0, 1.02, -0.55);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 1.7, 10), bodyMat);
  cover.scale.set(1.15, 1, 0.85);
  cover.rotation.x = -Math.PI / 2;
  add(cover, 0, 0.78, -1.55);
  add(box(0.045, 0.34, 1.1, accentMat), 0, 1.08, -1.7);
  for (const side of [-1, 1]) add(box(0.16, 0.09, 0.05, accentMat), side * 0.52, 0.95, 0.82);

  // Rear wing: main plane, steep flap, beam wing, endplates, pylon
  const wingMain = box(1.6, 0.05, 0.42, accentMat);
  wingMain.rotation.x = -0.12;
  add(wingMain, 0, 1.08, -2.3);
  const flap = box(1.6, 0.04, 0.3, carbonMat);
  flap.rotation.x = -0.45;
  add(flap, 0, 1.2, -2.42);
  add(box(1.4, 0.05, 0.3, carbonMat), 0, 0.72, -2.42);
  for (const side of [-1, 1]) add(box(0.05, 0.56, 0.66, bodyMat), side * 0.8, 1.0, -2.35);
  add(box(0.09, 0.4, 0.35, carbonMat), 0, 0.82, -2.15);

  // Race number decal on the nose (canvas — guarded so node tests pass)
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const g = canvas.getContext("2d");
    g.fillStyle = "#ffffff";
    g.font = "900 52px 'Titillium Web', system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(number), 32, 36);
    const tex = new THREE.CanvasTexture(canvas);
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      new THREE.MeshLambertMaterial({ map: tex, transparent: true })
    );
    decal.rotation.x = -Math.PI / 2 + 0.06;
    decal.position.set(0, 0.68, 1.55);
    group.add(decal);
  }

  // Wheels: tire + rim + soft-compound sidewall rings + hex nut.
  // Front pair on steering pivot groups, same transforms as before.
  const wheels = [];
  const frontPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.4, 18);
  const rimGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.41, 12);
  const ringGeo = new THREE.TorusGeometry(0.38, 0.035, 6, 24);
  const makeWheel = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 6), accentMat);
    nut.rotation.z = Math.PI / 2;
    w.add(tire, rim, nut);
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * 0.2;
      w.add(ring);
    }
    wheels.push(w);
    return w;
  };
  for (const [x, z, front] of [
    [-0.95, 1.45, true],
    [0.95, 1.45, true],
    [-0.95, -1.75, false],
    [0.95, -1.75, false],
  ]) {
    const wheel = makeWheel();
    if (front) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.46, z);
      pivot.add(wheel);
      frontPivots.push(pivot);
      group.add(pivot);
    } else {
      wheel.position.set(x, 0.46, z);
      group.add(wheel);
    }
  }

  return { group, wheels, frontPivots };
}
```

- [ ] **Step 4: Per-track livery in game.js**

Change the car construction line in the `Game` constructor:

```js
this.car = createCarMesh({ body: this.layout.theme.accent });
```

- [ ] **Step 5: Run tests, then visual check**

```bash
npx vitest run tests/car.test.js && npm test
node scripts/shot.mjs "http://localhost:5199/?track=silverstone&gfx=high" $SHOTS/car-silverstone.png 4000
node scripts/shot.mjs "http://localhost:5199/?track=singapore&gfx=high" $SHOTS/car-singapore.png 4000
node scripts/lap.mjs silverstone
```

Expected: tests PASS. Silverstone car is blue (theme accent), Singapore pink; wheels sit on the road (no floating/sinking), wings/halo read clearly from the chase camera, wheel spin and steering still animate, lap completes.

- [ ] **Step 6: Commit**

```bash
git add src/car.js src/game.js tests/car.test.js
git commit -m "feat: rebuilt F1 car mesh with per-track livery"
```

---

### Task 8: Scenery density, grandstand crowds, helper cleanups

**Files:**
- Modify: `src/track/scenery/helpers.js`, and all eight theme modules in `src/track/scenery/`

**Interfaces:**
- Consumes: existing scenery context (`ctx.rand`, `ctx.groundAt`, etc.).
- Produces: no API changes — `grandstand(ctx, sampleIndex, side)` renders tiered steps + an instanced crowd instead of the flat slab; `scatterBuildings(ctx, options = {})` gains a default param.

- [ ] **Step 1: Helper cleanups in helpers.js**

- `scatterBuildings(ctx, options)` → `scatterBuildings(ctx, options = {})` (keep the destructuring defaults).
- Normalize `groundAt` access: `scatterTrees` and `grandstand` currently call `ctx.groundAt(...)` while destructuring other fields — add `groundAt` to their destructuring statements and drop the `ctx.` prefix (matching `scatterBuildings`/`scatterPalms`). Same for `ferrisWheel` (`ctx.groundAt` at the hub position).

- [ ] **Step 2: Rebuild grandstand with tiers + instanced crowd**

Replace the body of `grandstand` between the `isClear` check and `stand.position.set(...)` (the seats/crowd/roof/pole construction) with:

```js
const { rand } = ctx;
const stand = new THREE.Group();
const stepMat = new THREE.MeshLambertMaterial({ color: 0x39404e });
// Four rising tiers instead of one slab
for (let row = 0; row < 4; row++) {
  const h = 1.4 + row * 1.4;
  const step = new THREE.Mesh(new THREE.BoxGeometry(34, h, 2.2), stepMat);
  step.position.set(0, h / 2, 3.3 - row * 2.2);
  step.castShadow = true;
  stand.add(step);
}
// Instanced spectators on the tiers — randomized colors and heights
const CROWD_COLORS = [0xe5322e, 0xf7f4ec, 0x2456c4, 0xffca28, 0x37d67a, 0xe77fb3, 0x9b59b6, 0x16181f];
const specGeo = new THREE.BoxGeometry(0.45, 0.75, 0.4);
specGeo.translate(0, 0.375, 0);
const crowd = new THREE.InstancedMesh(
  specGeo,
  new THREE.MeshLambertMaterial({ color: 0xffffff }),
  4 * 30
);
const m = new THREE.Matrix4();
const c = new THREE.Color();
let k = 0;
for (let row = 0; row < 4; row++) {
  for (let col = 0; col < 30; col++) {
    if (rand() < 0.15) continue; // empty seats
    m.makeScale(1, 0.75 + rand() * 0.5, 1);
    m.setPosition(
      -15.5 + col * 1.07 + (rand() - 0.5) * 0.3,
      1.4 + row * 1.4,
      3.3 - row * 2.2 + (rand() - 0.5) * 0.4
    );
    crowd.setMatrixAt(k, m);
    c.set(CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)]);
    crowd.setColorAt(k, c);
    k++;
  }
}
crowd.count = k;
stand.add(crowd);
// Roof on poles, accent colored (unchanged from before)
const roof = new THREE.Mesh(
  new THREE.BoxGeometry(36, 0.7, 11),
  new THREE.MeshLambertMaterial({ color: layout.theme.accent })
);
roof.position.y = 10;
roof.castShadow = true;
stand.add(roof);
for (const px of [-15, 15]) {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 10, 6),
    new THREE.MeshLambertMaterial({ color: 0xd8d8d2 })
  );
  pole.position.set(px, 5, 3.5);
  stand.add(pole);
}
```

(Also add `rand` — via `ctx` — and keep `layout`, `samples`, `isClear`, `groundAt` in the destructuring.)

- [ ] **Step 3: Density bumps in the theme modules (~+40% on the main scatters)**

- `parkland.js`: trees `420` → `600`
- `countryside.js`: trees `150` → `260`; `addClouds(ctx)` → `addClouds(ctx, { count: 18 })`
- `funfair.js`: trees `260` → `380`
- `ardennes.js`: trees `650` → `850`
- `desert.js`: palms `130` → `180`; dunes `placedDunes < 12` → `< 16` (and attempts `400` → `520`)
- `riviera.js`: buildings `count: 420` → `520`; trees `60` → `90`
- `nightcity.js`: buildings `count: 320` → `420`
- `hillside.js`: buildings `count: 260` → `340`; trees `200` → `280`

- [ ] **Step 4: Verify — full screenshot sweep + tests**

```bash
npm test
for t in monza monaco silverstone suzuka spa singapore bahrain interlagos; do
  node scripts/shot.mjs "http://localhost:5199/?track=$t&gfx=high" $SHOTS/scenery-$t.png 4000
done
node scripts/lap.mjs interlagos
```

Expected: denser treelines/skylines, grandstands read as tiered crowds with colorful specks, nothing placed on the road (the `isClear` checks are unchanged), lap completes, no obvious frame stutter on the dev machine at low tier (spot-check `?gfx=low`).

- [ ] **Step 5: Commit**

```bash
git add src/track/scenery/
git commit -m "feat: denser scenery with tiered grandstand crowds"
```

---

### Task 9: Car viewer turntable in the menu

**Files:**
- Create: `src/carViewer.js`
- Modify: `src/menu.js` (side panel + hover wiring), `src/style.css` (viewer panel styles)

**Interfaces:**
- Consumes: `createCarMesh` from Task 7 (same livery options).
- Produces: `createCarViewer(container) -> { setLivery({ body, accent }?), dispose() }`. Menu owns its lifecycle: created with the menu, disposed in `menu.dispose()`.

- [ ] **Step 1: Write the viewer module**

```js
// src/carViewer.js
import * as THREE from "three";
import { createCarMesh } from "./car.js";

// Menu turntable: the real car mesh on a podium, slowly rotating on its
// own small canvas. Disposed when the menu goes away so it costs nothing
// in-race.
export function createCarViewer(container) {
  if (!container) return { setLivery() {}, dispose() {} };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(6.2, 2.8, 6.2);
  camera.lookAt(0, 0.45, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
  key.position.set(4, 6, 3);
  key.castShadow = true;
  scene.add(key);

  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.6, 0.22, 40),
    new THREE.MeshLambertMaterial({ color: 0x262b36 })
  );
  podium.position.y = -0.11;
  podium.receiveShadow = true;
  scene.add(podium);

  const disposeObject = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((mt) => {
        mt?.map?.dispose?.();
        mt?.dispose?.();
      });
    });

  let car = null;
  function setLivery({ body, accent } = {}) {
    if (car) {
      scene.remove(car.group);
      disposeObject(car.group);
    }
    car = createCarMesh({ body, accent });
    scene.add(car.group);
  }
  setLivery();

  let raf = 0;
  let yaw = 0.6;
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 220;
    const c = renderer.domElement;
    if (c.clientWidth !== w || c.clientHeight !== h) {
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    yaw += dt * 0.5;
    if (car) car.group.rotation.y = yaw;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  let disposed = false;
  return {
    setLivery,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      if (car) disposeObject(car.group);
      disposeObject(podium);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
```

- [ ] **Step 2: Mount it in menu.js**

Import: `import { createCarViewer } from "./carViewer.js";`

Restructure the menu markup — the grid and a new side panel share a row:

```js
el.innerHTML = `
  <div class="menu-head">
    <div class="menu-kerb"></div>
    <h1>F1 KART</h1>
    <p class="menu-sub">TIME TRIAL · pick a circuit</p>
  </div>
  <div class="menu-body">
    <div class="menu-grid"></div>
    <aside class="menu-side">
      <div class="car-viewer"></div>
      <div class="car-viewer-label">SHOWCAR</div>
    </aside>
  </div>
  <p class="menu-hint">↑ accelerate&nbsp;&nbsp;↓ brake&nbsp;&nbsp;← → steer&nbsp;&nbsp;R reset&nbsp;&nbsp;Esc pause</p>
`;
```

After the card loop, create the viewer and wire hover (fall back to the first track's livery):

```js
const viewer = createCarViewer(el.querySelector(".car-viewer"));
viewer.setLivery({ body: TRACKS[0].theme.accent });
```

Inside the card loop, add:

```js
card.addEventListener("mouseenter", () =>
  viewer.setLivery({ body: track.theme.accent })
);
```

And dispose it with the menu:

```js
return {
  dispose() {
    viewer.dispose();
    el.remove();
  },
};
```

- [ ] **Step 3: Style the panel (style.css, menu section)**

The grid drops to 3 columns to make room (cards stay the same size; 8 cards → 3+3+2):

```css
.menu-body {
  display: flex;
  gap: 22px;
  align-items: stretch;
  padding: 0 30px;
}

.menu-grid {
  grid-template-columns: repeat(3, minmax(200px, 250px));
  padding: 0; /* moved to .menu-body */
}

.menu-side {
  width: 300px;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-top: 5px solid var(--red);
  border-radius: 16px;
  background: linear-gradient(180deg, #232733 0%, #1b1e27 100%);
  overflow: hidden;
}

.car-viewer {
  flex: 1;
  min-height: 300px;
}

.car-viewer canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.car-viewer-label {
  padding: 10px 16px 14px;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.24em;
  opacity: 0.7;
}
```

Update the existing `@media (max-width: 1100px)` block: keep 2 columns and hide the side panel (`.menu-side { display: none; }`).

- [ ] **Step 4: Verify in the browser**

```bash
npm test
node scripts/shot.mjs "http://localhost:5199/" $SHOTS/menu-viewer-1.png 2500
node scripts/shot.mjs "http://localhost:5199/" $SHOTS/menu-viewer-2.png 6000
```

Expected: menu shows the rotating car beside the (now 3-column) grid; the two shots differ in car rotation angle (proof it animates). Click through to a track and back (manually or via a lap script) — no console errors from the disposed viewer.

- [ ] **Step 5: Commit**

```bash
git add src/carViewer.js src/menu.js src/style.css
git commit -m "feat: rotating car showcase in the track-select menu"
```

---

### Task 10: Menu/HUD/pause refresh + quality toggle UI

**Files:**
- Modify: `src/menu.js` (footer + toggle), `src/main.js` (pass quality opts to menu), `src/game.js` (pause panel quality row), `src/hud.js` (gear pulse), `src/style.css` (glass panels, animations, toggle styles)

**Interfaces:**
- Consumes: `pipeline.quality` / `setQuality` from Task 3 (via main.js), `QUALITIES` from Task 1.
- Produces: `createMenu(root, onSelect, { quality, onQualityChange } = {})` — third param new, optional.

- [ ] **Step 1: Menu footer with the graphics toggle (menu.js)**

Signature: `export function createMenu(root, onSelect, { quality = "high", onQualityChange } = {})`.

Replace the trailing `<p class="menu-hint">…</p>` in the markup with:

```js
<div class="menu-footer">
  <div class="menu-quality">
    <span>GRAPHICS</span>
    <button data-q="high">HIGH</button>
    <button data-q="low">LOW</button>
  </div>
  <p class="menu-hint">↑ accelerate&nbsp;&nbsp;↓ brake&nbsp;&nbsp;← → steer&nbsp;&nbsp;R reset&nbsp;&nbsp;Esc pause</p>
</div>
```

Wire it after the card loop:

```js
const qButtons = [...el.querySelectorAll(".menu-quality button")];
const markQuality = (q) =>
  qButtons.forEach((b) => b.classList.toggle("active", b.dataset.q === q));
markQuality(quality);
for (const b of qButtons) {
  b.addEventListener("click", () => {
    markQuality(b.dataset.q);
    onQualityChange?.(b.dataset.q);
  });
}
```

Staggered card entrance — in the card loop, before `grid.appendChild(card)`:

```js
card.style.setProperty("--i", grid.children.length);
```

In `src/main.js`'s `showMenu`, pass the options:

```js
menu = createMenu(ui, (layout) => startGame(layout), {
  quality: pipeline.quality,
  onQualityChange: setQuality,
});
```

- [ ] **Step 2: Pause panel quality row (game.js)**

In `#buildPauseOverlay`, add a row between RESTART and BACK buttons:

```js
<div class="pause-quality">
  <span>GRAPHICS</span>
  <button data-act="q-high">HIGH</button>
  <button data-act="q-low">LOW</button>
</div>
```

Extend the click handler:

```js
if (act === "q-high" || act === "q-low") {
  const q = act === "q-high" ? "high" : "low";
  this.onQualityChange?.(q);
  this.#markQuality(this.pipeline.quality); // reflect actual tier (composer may fall back)
}
```

Add the marker method and call it once at the end of `#buildPauseOverlay` with `this.pipeline.quality`:

```js
#markQuality(q) {
  for (const b of this.overlay.querySelectorAll(".pause-quality button")) {
    b.classList.toggle("active", b.dataset.act === `q-${q}`);
  }
}
```

- [ ] **Step 3: Gear-shift pulse (hud.js)**

In `setSpeed`, animate on gear change:

```js
setSpeed(kmh, gearLabel) {
  this.kmh.textContent = String(Math.round(Math.abs(kmh)));
  if (gearLabel !== this.gear.textContent) {
    this.gear.textContent = gearLabel;
    this.gear.classList.remove("shift");
    void this.gear.offsetWidth; // restart the animation
    this.gear.classList.add("shift");
  }
}
```

- [ ] **Step 4: Stylesheet upgrade (style.css)**

Glass panels — change the `background` of `.hud-track`, `.hud-speed`, `.hud-times`, `.hud-toast`, `.hud-banner` from `rgba(22, 24, 31, …)` to the shared treatment (add to each rule):

```css
background: rgba(14, 16, 24, 0.6);
backdrop-filter: blur(10px);
-webkit-backdrop-filter: blur(10px);
border: 1px solid rgba(255, 255, 255, 0.07);
```

(Keep each rule's existing accent borders — e.g. `.hud-track`'s `border-left: 5px solid var(--red)` — by placing the new `border` line BEFORE the accent border line.)

New animation/toggle rules (append to the stylesheet):

```css
/* ---------- Motion ---------- */

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

.track-card {
  animation: card-in 0.4s ease backwards;
  animation-delay: calc(var(--i, 0) * 55ms);
}

.track-card:hover {
  border-top-color: var(--card-accent, var(--red));
  box-shadow:
    0 14px 34px rgba(0, 0, 0, 0.45),
    0 0 24px -6px var(--card-accent, var(--red));
}

@keyframes banner-pop {
  0% {
    transform: scale(0.85);
    opacity: 0;
  }
}

.hud-banner.show {
  animation: banner-pop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1);
}

@keyframes gear-pop {
  40% {
    transform: scale(1.18);
  }
}

.hud-gear.shift {
  display: inline-block;
  animation: gear-pop 0.28s ease;
}

/* ---------- Quality toggle ---------- */

.menu-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.menu-quality,
.pause-quality {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  letter-spacing: 0.18em;
}

.menu-quality span,
.pause-quality span {
  opacity: 0.55;
}

.menu-quality button,
.pause-quality button {
  font-family: var(--font);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 6px 14px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 8px;
  background: transparent;
  color: var(--paper);
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.menu-quality button.active,
.pause-quality button.active {
  background: var(--red);
  border-color: var(--red);
}

/* Best-lap time as a gold pill badge on the track cards */
.track-card-best.has {
  background: rgba(255, 202, 40, 0.14);
  border: 1px solid rgba(255, 202, 40, 0.35);
  border-radius: 999px;
  padding: 1px 9px;
}
```

Start lights fade (replace the `display` toggling):

```css
.hud-lights {
  /* replace `display: none` with: */
  display: flex;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.hud-lights.show {
  opacity: 1;
}

.light {
  transition: background 0.12s ease, box-shadow 0.12s ease;
}
```

- [ ] **Step 5: Verify end-to-end in the browser**

```bash
npm test
node scripts/shot.mjs "http://localhost:5199/" $SHOTS/menu-final.png 3000
node scripts/shot.mjs "http://localhost:5199/?track=suzuka" $SHOTS/hud-final.png 5000
node scripts/final-check.mjs
```

Manual spot-checks (drive briefly with `npm run dev`): menu toggle switches tier live and persists across reload (localStorage `f1kart:quality`); Esc → pause panel shows the toggle with the right button active and switching mid-race visibly changes bloom; gear digit pulses on shifts; sector toast and lap banner animate; start lights fade in/out.

- [ ] **Step 6: Commit**

```bash
git add src/menu.js src/main.js src/game.js src/hud.js src/style.css
git commit -m "feat: refreshed menu/HUD with live graphics quality toggle"
```

---

### Task 11: Full verification pass

**Files:** none (verification only; fix-forward anything found and commit as `fix:`).

- [ ] **Step 1: Unit tests**

Run: `npm test`
Expected: all suites green (settings, sky, builder, car, terrain, timing, progress, profile).

- [ ] **Step 2: Screenshot matrix — 8 tracks × 2 tiers**

```bash
for t in monza monaco silverstone suzuka spa singapore bahrain interlagos; do
  for q in high low; do
    node scripts/shot.mjs "http://localhost:5199/?track=$t&gfx=$q" $SHOTS/final-$t-$q.png 4000
  done
done
```

Look at every image. Checklist per shot: gradient sky visible; fog blends ground to horizon; road grain subtle and unstretched; kerbs/lines crisp; car livery matches theme accent; scenery dense, nothing on the road; Singapore night readable with window/gantry bloom on high; Interlagos hills show no grass-through-road; low tier looks like a clean, bloom-free version of high (not darker/brighter).

- [ ] **Step 3: Autopilot laps + e2e**

```bash
node scripts/lap.mjs monza
node scripts/lap.mjs singapore
node scripts/lap.mjs interlagos
node scripts/final-check.mjs
```

Expected: three clean laps; final-check passes (lap + sector toast + persisted best).

- [ ] **Step 4: Perf sanity**

With `npm run dev` open in a real browser: low tier holds ~60fps in the busiest scene (Singapore, devtools FPS meter); high tier stays interactive on the dev machine. If low tier stutters, first suspects are crowd instancing counts (Task 8) and the composer accidentally active (check `pipeline.quality`).

- [ ] **Step 5: Wrap up**

Run `git log --oneline main..HEAD` and confirm one commit per task. Report done; the user reviews the branch before merge (repo convention — ask before merging).
