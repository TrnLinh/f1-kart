# Graphics & UI Overhaul — Design

Date: 2026-07-26
Status: approved pending user review
Scope: rendering pipeline, world materials, trackside scenery, car model,
menu/HUD, plus a car-viewer feature.

## Goals

- Move the game from "flat prototype" to a polished stylized look
  (Mario Kart / Art of Rally direction): tone mapping, gradient skies,
  subtle bloom, textured road/grass, denser scenery, a far better car.
- Refresh the DOM menu/HUD in the existing F1-broadcast design language.
- Add an adaptive quality toggle (high/low) persisted in localStorage.
- Add a car showcase: rotating turntable view of the car in the menu.

## Non-goals

- Photorealism / PBR materials. The Lambert-family flat look stays; we
  upgrade everything around it.
- New gameplay, physics, or track-layout changes.
- Monaco retaining walls and Singapore `verticalScale` flattening (known
  leftovers, separate work).

## Constraints

- Geometry and textures stay fully procedural (canvas-generated at
  runtime); no downloaded or committed binary assets. Web fonts are the
  one allowed exception (Titillium Web is already loaded).
- Low quality tier must stay smooth (~60 fps) on an ordinary laptop iGPU.
- `src/track/layoutPoints.js` is generated — never hand-edited.
- Terrain height logic (`makeGroundHeight`, inner-grid resolution) is
  regression-tested and must not change.
- Existing Vitest suite stays green; visual changes verified with
  screenshots + autopilot laps before each commit.

## Architecture

New modules:

- `src/render/pipeline.js` — owns renderer configuration and the render
  path. API: `createPipeline(renderer, { quality })` returning
  `{ render(scene, camera), setSize(w, h), setQuality(q) }`.
- `src/settings.js` — quality persistence. `loadQuality(store?)` /
  `saveQuality(q, store?)`, injectable store like `timing.js`.
- `src/carViewer.js` — menu turntable. `createCarViewer(container)`
  returning `{ setLivery(colors), dispose() }`; own small renderer +
  canvas, rAF loop only while mounted.

Changed modules: `src/main.js` (renderer setup delegates to pipeline),
`src/game.js` (renders via pipeline; sky dome + FogExp2; re-tuned light
rig), `src/track/layouts.js` (optional theme fields), `src/track/builder.js`
(road UVs + asphalt texture), `src/track/terrain.js` (grass texture on the
inner grid only), `src/track/scenery/*` (density + crowds),
`src/car.js` (mesh v2 + livery), `src/menu.js`, `src/hud.js`,
`src/style.css` (UI refresh + viewer panel + quality toggle).

## 1. Rendering pipeline & quality tiers

- `ACESFilmicToneMapping`, exposure ~1.1. Lighting intensities and the
  Singapore night `theme.light` override get re-tuned by screenshot
  comparison, since ACES darkens the current values.
- Sky: procedural gradient dome — back-side sphere centered on the
  camera each frame, vertex/shader gradient from `skyHorizon` (bottom)
  to `skyTop` (zenith), `fog: false`, `depthWrite: false`. Replaces
  `scene.background`.
- Fog: `FogExp2(theme.fog, density)`; density optional per theme with a
  tuned default. Horizon color chosen so fog blends into the dome.
- Quality tiers:
  - `high`: `EffectComposer` → `RenderPass` → `UnrealBloomPass`
    (subtle: threshold ~0.85, strength ~0.35) → `SMAAPass` →
    `OutputPass`. Shadow map 2048.
  - `low`: direct `renderer.render` (MSAA via `antialias: true`), tone
    mapping still applied. Shadow map 1024.
  - Live-switchable; composer construction wrapped in try/catch with
    fallback to `low`.
- `Game.update`'s render calls (running and paused paths) go through
  `pipeline.render(scene, camera)`; window resize flows through
  `pipeline.setSize`.

## 2. World materials & scenery

Materials (procedural canvas textures only):

- Road: small tileable grayscale asphalt-noise texture as `map`,
  multiplied over the existing per-vertex colors. `builder.js` road
  ribbon gains UVs — `u` across width, `v` = accumulated centerline
  distance / tile length — so tiling doesn't stretch in corners. Subtle
  amplitude; reads as asphalt at speed.
- Terrain: mottled grass-noise texture tinted by `theme.grass` on the
  inner heightfield mesh (world-space UV scale). Far plane stays a solid
  color. Height logic untouched.
- Kerbs, edge lines, walls: keep vertex-color approach; contrast-tune
  under ACES.

Scenery (`src/track/scenery/`):

- Raise instance counts per theme where sparse (trees, buildings,
  palms, clouds) — all `InstancedMesh`, tuned by screenshots.
- Grandstand crowds: instanced spectator dots (small boxes,
  seeded-random colors) on grandstand tiers.
- Drive-by cleanups from past reviews: consistent `ctx.groundAt` access
  in `helpers.js`; `scatterBuildings` options param gets `= {}`.

## 3. Car v2

- Rebuild the mesh inside `car.js` keeping the exported contract:
  `createCarMesh(opts) -> { group, wheels, frontPivots }`, same overall
  dimensions and wheelbase (3.2 m) so `game.js` physics/roll/steer/spin
  code is untouched.
- Silhouette: raked shaped nose, multi-element front wing with
  endplates, sculpted sidepods with undercut, cockpit + halo, engine
  cover flowing into a shark fin, barge boards, rear wing with beam-wing
  hint, diffuser. Primitives/extrusions only, ≤ a few thousand tris.
- Wheels: more radial segments, 5-spoke hub detail, colored sidewall
  ring.
- Livery per track: body = `theme.accent`, cream/white accents; race
  number decal via small canvas texture on nose/engine cover.
- Remove the dead `hHelper` construct.

## 4. Menu, HUD, overlays & car viewer

Design language stays: ink/paper/red palette, Titillium Web, kerb
stripes, uppercase condensed labels.

- Menu: staggered card entrance animation, hover lift + accent glow,
  best-lap badge treatment, footer bar with a **Graphics: High/Low**
  segmented toggle and controls hint.
- Car viewer: turntable panel on the track-select screen rendering the
  real `createCarMesh` output on its own small canvas; slow continuous
  yaw; livery updates to the hovered/selected track's colors; disposed
  when a session starts (frees GPU), recreated on return to menu.
- HUD: dark glass panels (`backdrop-filter`), animated sector toast
  (slide + color pulse), purple-flash lap banner, smoother start-light
  sequence, small gear-change emphasis animation on the speed block.
- Pause overlay: restyled to match; includes the same quality toggle,
  applied live via `pipeline.setQuality`.
- All DOM + the single `style.css`; CSS keyframes/transitions; no UI
  framework.

## Theme schema additions (all optional, `src/track/layouts.js`)

- `skyTop`, `skyHorizon` — derived from existing `sky` when absent
  (lighten toward horizon, deepen toward zenith), so all 8 tracks work
  with zero edits.
- `fogDensity` — default supplied by the pipeline.
- Existing `light` override keeps working (values re-tuned for ACES
  where already present, i.e. Singapore).

## Error handling

- Composer/pass construction wrapped; any failure logs once and falls
  back to the low tier.
- `settings.js` tolerates missing/corrupt localStorage (falls back to
  `high`).
- Car viewer guards `dispose()` double-calls and creates nothing if its
  container is absent.

## Testing & verification

- Vitest (pure logic): settings load/save round-trip and corrupt-store
  fallback; sky-color derivation helpers; road UV accumulation math;
  car contract (`wheels.length === 4`, `frontPivots.length === 2`,
  group present); existing terrain tests stay green.
- Visual: `node scripts/shot.mjs` screenshots across all 8 tracks at
  both quality tiers (Singapore night and Interlagos hills are the
  stress cases); autopilot laps (`scripts/lap.mjs`) on monza, singapore,
  interlagos; `scripts/final-check.mjs`; `npm test` before every commit.
- Perf sanity: confirm low tier stays smooth with devtools FPS meter on
  the dev machine; high tier is allowed to cost frames.

## Phasing (for the implementation plan)

1. Settings + pipeline (tone mapping, sky dome, FogExp2, composer,
   quality toggle plumbing) — re-tune lighting/themes.
2. World materials (road UVs + asphalt, grass mottle).
3. Car v2 + per-track livery.
4. Scenery density + crowds + helper cleanups.
5. UI refresh (menu, HUD, pause) + car viewer + quality toggle UI.
6. Full verification pass (all tracks, both tiers, laps, e2e).

Work happens on a worktree branch; user reviews before merge.
