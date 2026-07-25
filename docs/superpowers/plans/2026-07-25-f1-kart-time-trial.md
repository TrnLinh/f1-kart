# F1 Kart Time Trial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Browser time-trial racer: four real F1 circuits (Monza, Monaco, Silverstone, Suzuka), low-poly procedural art, Mario Kart-style chase camera, sector/lap timing with localStorage bests.

**Architecture:** Each circuit is control points → closed Catmull-Rom centerline → sampled every ~3 m; all geometry (road ribbon, kerbs, walls, start line) and all gameplay queries (surface, walls, height, lap/sector timing, minimap) derive from those samples. A windowed nearest-sample `TrackLocator` tracks car progress, which disambiguates Suzuka's figure-8 crossover. Arcade kinematic car physics, no physics engine.

**Tech Stack:** Vite, Three.js (latest), Vitest for pure-logic tests. No other runtime deps, no downloaded assets.

## Global Constraints

- Time trial only — no AI, no sound, no gamepad/touch (spec "Out of scope").
- All 3D geometry procedural (Three.js primitives/BufferGeometry).
- Best laps persist per track id in localStorage under key `f1kart:best:<trackId>`.
- Pure logic (timing, locator, formatting) must not import three.js scene code and must be unit-tested.
- Use `python3` never `python` if any Python is needed (user global rule; not expected here).

## Shared Interfaces (source of truth)

```js
// track/layouts.js
export const TRACKS = [/* monza, monaco, silverstone, suzuka */]
// layout = { id, name, country, flag, targetLength, roadWidth, boundary,
//            theme: {grass, sky, wall, accent, ...}, points: [[x,y,z],...] }

// track/builder.js
export function buildTrack(layout) // => trackData
// trackData = { group, samples, length, halfWidth, boundary, spawn:{position,heading} }
// samples[i] = { pos:Vector3, tangent:Vector3, normal:Vector3 (horizontal, left), dist, curvature }

// progress.js
export class TrackLocator {
  constructor(samples, length); reset(index)
  update(position) // => { index, dist, lateral, height, tangent, normal, center }
}

// timing.js
export function formatTime(ms) // "1:23.456" ; null/Infinity => "--:--.---"
export class LapTimer {
  constructor(lapLength)       // sectors at 1/3 and 2/3
  update(dist, dtMs)           // => events [{type:'sector',index,time}|{type:'lap',time}]
  currentMs, lastLapMs
}
export function loadBest(trackId), saveBest(trackId, ms) // localStorage-backed, injectable store

// car.js
export function createCarMesh(colors) // => { group, wheels:[...4], frontPivots:[2] }
export class CarPhysics { position, heading, speed, velocity; update(input, dt, surface) }

// input.js
export function createInput() // => { get() => {throttle,brake,steer,reset}, onPause(cb), dispose }

// chaseCamera.js
export class ChaseCamera { constructor(camera); snapTo(car); update(carGroup, speed, dt) }

// hud.js
export class Hud { setSpeed(kmh); setTimes({current,last,best}); sectorSplit(i,ms,bestMs);
                   lapFlash(ms,isBest); updateMinimap(x,z); showLights(n); hideLights() }

// game.js
export class Game { constructor(container, renderer, layout, callbacks:{onExit})
                    update(dt); resize(); dispose() }

// menu.js
export function createMenu(rootEl, onSelect) // cards w/ canvas minimaps + saved bests
```

---

### Task 1: Project scaffold

**Files:** Create `package.json`, `index.html`, `vite.config.js` (test config only), `src/style.css`, `src/main.js`.

- [ ] `npm create` equivalent by hand: package.json with `three`, dev deps `vite`, `vitest`; scripts `dev`, `build`, `test: vitest run`.
- [ ] `index.html`: `#app` root, `#ui` overlay root, module script `src/main.js`, viewport meta, Google-font link (racing-style display font, e.g. "Titillium Web").
- [ ] `src/main.js`: create WebGLRenderer + placeholder scene (sky color, spinning box) to prove the pipeline.
- [ ] Run: `npm install && npm run dev` — verify page renders. `npm test` runs 0 tests OK (`--passWithNoTests`).
- [ ] Commit `chore: scaffold vite + three project`.

### Task 2: timing.js (TDD)

**Files:** Create `src/timing.js`, `tests/timing.test.js`.
**Produces:** interfaces above. LapTimer detects sector boundaries at `lapLength/3`, `2*lapLength/3` and lap wrap (prev dist > 0.8·L and new dist < 0.2·L).

- [ ] Write failing tests: formatTime (0 → `0:00.000`, 83456 → `1:23.456`, null → `--:--.---`); LapTimer emitting sector events at crossings, lap event on wrap with accumulated time, currentMs reset after lap; saveBest only overwrites when faster; loadBest returns null when unset (in-memory store injected).
- [ ] `npx vitest run` → FAIL (module missing).
- [ ] Implement `src/timing.js`. Wrap detection must ignore backward movement (reverse over the line must not count a lap: only fire when `prev > 0.8L && cur < 0.2L`, and require all sectors seen this lap; reset sector flags on lap).
- [ ] `npx vitest run` → PASS. Commit `feat: lap/sector timing with persisted bests`.

### Task 3: progress.js TrackLocator (TDD)

**Files:** Create `src/progress.js`, `tests/progress.test.js`.

- [ ] Failing tests using a synthetic circle of N=100 samples (radius 100): update() finds nearest index; lateral sign matches `normal` side; windowed search: after reset(0), a position near index 50 in one jump stays within window growth (call update repeatedly, converges); figure-8 disambiguation: two overlapping samples at same XZ but different dist — locator near prev index picks the same branch; height interpolation returns sample y.
- [ ] Run → FAIL.
- [ ] Implement: window W=30 around previous index (wrapping); pick min squared XZ distance; `lateral = (pos - center)·normal`; `dist = samples[i].dist`; keep `this.prev`.
- [ ] Run → PASS. Commit `feat: windowed track locator`.

### Task 4: Track layouts + preview script

**Files:** Create `src/track/layouts.js`, `scripts/preview-layouts.mjs`.

- [ ] Hand-trace control points (~25–45 per track, `[x, y, z]`, y=0 except Suzuka bridge section ~7 m with ramp points) for: Monza (Rettifilo, Curva Grande, della Roggia, Lesmos, Ascari, Parabolica; targetLength 3400, boundary 10), Monaco (Ste Devote, Massenet/Casino, Mirabeau, hairpin, Portier, tunnel curve, chicane, Tabac, Swimming Pool, Rascasse; 2400, boundary 2.5 — armco-tight), Silverstone (Abbey…Village/Loop, Wellington, Brooklands/Luffield, Copse, Maggotts–Becketts, Hangar, Stowe, Vale/Club; 3500, boundary 9), Suzuka (T1/T2, S-curves, Dunlop, Degners, underpass, hairpin, Spoon, 130R, casio chicane; figure-8 crossover; 3400, boundary 8). roadWidth 11–13 (Monaco 9).
- [ ] `scripts/preview-layouts.mjs`: node script sampling each closed Catmull-Rom (import three in node) and writing `scratch/layout-<id>.svg` with start point + direction arrow. Run `node scripts/preview-layouts.mjs`, inspect SVGs (Read tool), iterate points until each silhouette resembles the real circuit and nothing self-intersects except Suzuka's intended crossover.
- [ ] Commit `feat: four circuit layouts with preview script`.

### Task 5: track/builder.js — geometry from spline

**Files:** Create `src/track/builder.js`; modify `src/main.js` to render Monza with a slow auto-orbit camera for verification.

- [ ] Sampling: `CatmullRomCurve3(points, closed=true)`; scale XZ so length ≈ targetLength; `getSpacedPoints(ceil(len/3))`; per-sample tangent (central difference), horizontal left normal `(-t.z, 0, t.x).normalize()`, curvature = signed heading delta / segment length (smoothed over ±4 samples).
- [ ] Road ribbon: indexed BufferGeometry strip, edges = `pos ± normal*halfWidth`, asphalt `MeshLambertMaterial` (vertexColors for subtle per-segment shade variation); white edge-line strips (halfWidth−0.25..halfWidth), y+0.02.
- [ ] Kerbs where |curvature| > threshold (~0.012): outer+inner strip halfWidth..halfWidth+1.2, alternating red/white vertex colors every 2 samples, y+0.03; extend runs by ~6 samples each side.
- [ ] Walls at `halfWidth + layout.boundary`: vertical ribbon 1 m tall both sides, theme wall color, top edge accent stripe. Suzuka: where sample y > 0.5, also bridge deck side-skirts and box-pillars every ~20 m down to y=0.
- [ ] Start/finish: checkered plane (CanvasTexture 8×2 checker) across road at sample 0 + gantry (two posts + beam).
- [ ] `spawn`: centerline point ~12 m before sample 0, heading = tangent angle.
- [ ] Verify in browser: Monza renders, kerbs on chicanes, closed loop, no gaps at seam (duplicate first sample at end with dist=length). Then switch main.js to each other layout once for a visual sanity pass (Suzuka bridge visible).
- [ ] Commit `feat: procedural track geometry builder`.

### Task 6: Car, input, chase camera — drivable

**Files:** Create `src/car.js`, `src/input.js`, `src/chaseCamera.js`; modify `src/main.js` to drive on Monza (no timing yet).

- [ ] `createCarMesh`: low-poly F1 from primitives — floor plank, tapered nose (CylinderGeometry 4-sided or scaled Box), cockpit + halo (TorusGeometry arc), sidepods, front wing + endplates, rear wing on pylons, 4 cylinder wheels (dark tire, light hub disc), helmet sphere. Front wheels under 2 steer pivots. Bright red/white default, castShadow.
- [ ] `CarPhysics.update(input, dt, surface)`:
  ```js
  const surf = {road:{grip:1,acc:1,top:1}, kerb:{grip:.92,acc:.95,top:1}, grass:{grip:.7,acc:.35,top:.4}}[surface]
  accel = input.throttle*22*surf.acc − input.brake*45 − drag(speed)   // drag tuned so top ≈ 78 m/s
  speed = clamp(speed + accel*dt, −8, 78*surf.top)                    // grass caps top speed
  heading += input.steer * steerRate(speed) * dt * (speed<0?−1:1)     // steerRate falls off with speed
  velocity dir eases toward heading: k = 1 − pow(1−surf.grip*0.9, dt*60) style exp smoothing
  position += velocity*dt
  ```
- [ ] `input.js`: WASD+arrows via keydown/keyup set; steer is −1/0/1 smoothed in physics; `R` reset flag; Escape → onPause callback.
- [ ] `ChaseCamera`: target pos = car − heading*10 + up*4.5, lerp with `1−exp(−6dt)`; lookAt car + heading*6 + up*1.2; FOV 62→74 with speed/78, updateProjectionMatrix; `snapTo` for spawn/reset.
- [ ] Wire in main.js: locator.update each frame → surface from |lateral| (≤halfWidth road, ≤halfWidth+1.2 kerb, else grass), wall clamp at boundary (reposition to boundary, remove outward velocity component), car.y = height (lerp fast), body roll = −steer*speedFactor*0.06, wheels spin, front pivots steer. `R` → place at locator center, heading=tangent, speed 0.
- [ ] Verify by driving: accelerate, corner, grass slowdown, wall stop, reset. Tune until it feels kart-fun. Commit `feat: drivable low-poly F1 car with chase camera`.

### Task 7: Game session — timing, HUD, lights, pause

**Files:** Create `src/game.js`, `src/hud.js`; modify `src/main.js`, `src/style.css`.

- [ ] `Hud` DOM: bottom-left speed (km/h, fake gear = 1+floor(speed/10) capped 8), bottom-right current/last/best times, top-center track name, sector split toast (green faster / purple session best / yellow slower), lap flash banner, top-right canvas minimap (path from samples, dot for car), five-lights strip.
- [ ] `Game`: builds track + car + lights(hemi + shadow-casting directional that follows car each frame) + fog + sky color; state `countdown → running → paused`; lights sequence: 5 red at 700 ms intervals, random 300–800 ms hold, lights out → `timer` starts, controls locked until lights out; LapTimer wired to locator dist; lap event → lastLap, saveBest+flash; pause overlay (Resume/Restart/Menu buttons) stops the clock (don't advance timer while paused).
- [ ] Verify: full lap on Monza gives sane time (~60–90 s), sectors fire in order, reversing across line doesn't count, best persists across reload, pause freezes timer. Commit `feat: game session with timing HUD and start lights`.

### Task 8: Menu + app state machine

**Files:** Create `src/menu.js`; modify `src/main.js`, `src/style.css`.

- [ ] Menu screen: title, 4 track cards (canvas minimap silhouette, name+flag, length, saved best or `--:--.---`), hover grow, click → start Game. Styled to match low-poly bright aesthetic (design-forward: big display font, kerb-stripe accents).
- [ ] `main.js` state machine: menu ⇄ game (Game.callbacks.onExit → dispose game, rebuild menu with fresh bests); single renderer reused; window resize handler.
- [ ] Verify: all four tracks playable end-to-end from menu, bests update on cards. Commit `feat: track select menu and app flow`.

### Task 9: Scenery + atmosphere polish

**Files:** Create `src/track/scenery.js`; modify `src/game.js`.

- [ ] Shared helpers: `isClear(x,z,margin)` via coarse sample grid; ground disc (theme grass); low-poly clouds (merged flattened spheres, slow drift); tree (cone+trunk) and grandstand (box + striped canopy) factories using InstancedMesh/merged geometry.
- [ ] Themes: Monza — dense trees + two grandstands + white/green banners; Monaco — clustered pastel buildings (varied box heights, window quads), blue harbor plane with white yacht boxes on one side; Silverstone — rolling green (few flattened hills clear of track), big grandstands, red/white/blue banners; Suzuka — Ferris wheel (ring + spokes + gondolas, slow rotation in Game.update) + red/white theme, trees.
- [ ] Fog matched to sky per theme; verify each track: nothing intersects road, frame rate smooth. Commit `feat: themed trackside scenery`.

### Task 10: Final verification + README

- [ ] `npm test` green; `npm run build` succeeds; drive ≥1 clean lap on each circuit checking: sectors, lap flash, best persistence, Suzuka bridge over/under, Monaco tight walls, reset key, pause.
- [ ] `README.md`: what it is, controls, `npm install && npm run dev`, track list, screenshot placeholder-free description.
- [ ] Commit `docs: readme` and final `git log` sanity.
