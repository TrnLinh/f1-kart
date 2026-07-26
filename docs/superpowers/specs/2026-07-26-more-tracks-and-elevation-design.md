# More Tracks + Real Elevation — Design

Date: 2026-07-26
Status: Approved by user

## Overview

Two additions to F1 Kart Time Trial:

1. **Four new circuits** — Spa-Francorchamps, Singapore, Bahrain, Interlagos —
   each with its own full scenery theme, doubling the roster to 8.
2. **Real elevation on all 8 circuits**, baked from DEM (digital elevation
   model) data along each real centerline. Monaco climbs to Casino Square, Spa
   gets Eau Rouge, and the existing flat tracks gain their real profiles.

Both follow the existing bake pipeline: real GeoJSON centerlines
(`bacinger/f1-circuits`) → `scripts/generate-layouts.mjs` →
`src/track/layoutPoints.js` → per-track metadata in `src/track/layouts.js`.
The menu, timing, autopilot, and persistence all iterate `TRACKS` and need no
per-track changes.

## New circuits

| id | source file | target length | roadWidth / boundary | theme |
| --- | --- | --- | --- | --- |
| spa | be-1925.geojson | 3800 m | 12 / 9 | ardennes |
| singapore | sg-2008.geojson | 2800 m | 9 / 3 | nightcity |
| bahrain | bh-2002.geojson | 3200 m | 13 / 12 | desert |
| interlagos | br-1940.geojson | 2900 m | 11 / 7 | hillside |

- GeoJSON files are downloaded once into `scratch/` from
  github.com/bacinger/f1-circuits (verified present upstream; `br-1940` is
  Interlagos, not Rio's `br-1977`).
- Racing direction must match reality (Singapore and Interlagos are
  anti-clockwise). Verify each preview SVG against the real layout and set the
  generator's `reverse` flag where the source point order runs the wrong way.
- None of the four crosses over itself: no bridge flags.
- Target lengths follow the existing compression (~0.54–0.7×) so laps stay
  ~60–90 s; Spa is deliberately the longest, as in real life.

Watch item: uniform scaling tightens corner radii. Spa's Bus Stop chicane at
0.54× is the most at-risk complex; the autopilot lap check catches it, and the
fix is nudging `targetLength` up.

## Elevation

### Data source

Open Topo Data public API (`api.opentopodata.org`, no key), `mapzen` dataset
(30 m, global; `srtm30m` as fallback), queried at each track's resampled
control points. Validated against
Monaco's real centerline: 54 m range, sea level at the harbour, ~55 m at the
top — matches the real circuit. Rejected alternatives: 3D circuit models
(licensing, formats, against the all-procedural philosophy) and raw SRTM tile
parsing (needless work for a one-time bake of ~1,200 points).

### Bake pipeline (in generate-layouts.mjs)

1. Inverse-project each resampled control point back to lat/lon and query
   elevations in batches of ≤100 points, ≥1 s apart (public API limits). The
   whole 8-track roster is ~16 requests.
2. Cache raw API responses as `scratch/elev-<id>.json`; re-runs bake offline
   from cache. Fail loudly if the API is unreachable and no cache exists, or
   if any elevation comes back null/NaN.
3. Clean each profile treating it as circular: median filter (window 3) to
   kill single-point spikes, then moving-average smoothing over a ~100 m
   window for DEM noise. Known artifact this handles: Monaco's tunnel, where
   the DEM reports the hotel roof above the road — it becomes a gentle rise
   (no tunnel is rendered).
4. Subtract each track's minimum, then scale vertically by the same factor as
   horizontal so real gradients are preserved. A per-track `verticalScale`
   multiplier (default 1) exists as a softener if a grade proves undrivable.
5. Suzuka: the synthetic figure-8 bridge lift is added on top of real terrain,
   with ≥6 m clearance enforced at the crossing.
6. The generator additionally emits a per-point bridge-lift mask (in meters
   above local terrain, only nonzero for Suzuka) exported from
   `layoutPoints.js` alongside `POINTS`.

### Engine changes

The car, chase camera, and track ribbon already follow per-point elevation
(Suzuka's bridge exercises this today). Three things assume flat ground and
change:

- **Bridge rails** (`track/builder.js`): currently inferred from `y > 0`
  (`lift = clamp(y/4, 0, 1)`), which would tighten rails on every hill.
  Replace with the explicit per-point bridge-lift mask from the generator.
- **Ground** (`game.js` flat plane at y=-0.08): becomes a coarse terrain
  heightfield in a new `track/terrain.js` — a grid over the track's bounding
  box (plus margin) whose height blends nearby centerline-sample elevations
  with inverse-distance falloff, easing to 0 far from the track. It exposes
  `heightAt(x, z)` for scenery placement.
- **Scenery bases**: trees, buildings, grandstands, and landmarks sit on
  `terrain.heightAt` instead of y=0.

## Scenery: module split + four new themes

`track/scenery.js` (326 lines, 4 inline themes) becomes `track/scenery/`:
shared helpers (clouds, scatterTrees, grandstand, buildings, Ferris wheel,
seeded RNG, geometry merge) in one module, one small module per theme, and an
index that dispatches on `theme.name`. Existing four themes move as-is.

New themes:

- **ardennes (Spa)** — dense dark conifer forest close to the track, overcast
  pale sky, grey-blue fog.
- **nightcity (Singapore)** — near-black navy sky and fog, skyscrapers with
  emissive lit windows, the Ferris wheel reused as the Singapore Flyer.
  Needs one engine hook: optional `theme.light` overrides (hemisphere/sun
  intensity and color) read by `game.js`, defaulting to today's values so
  existing tracks render identically.
- **desert (Bahrain)** — sand-colored ground (the Monaco concrete trick),
  scattered palms, warm hazy sky, huge run-off.
- **hillside (Interlagos)** — vivid green, colorful stacked houses on the
  skyline (riviera building generator, vivid palette), big grandstands.

## Testing / verification

- `npm test` passes; the profile-cleaning helpers (median filter, circular
  moving average) are pure functions in a small shared module with unit tests.
- Preview SVGs for all 8 tracks eyeballed against real layouts (shape and
  direction).
- `node scripts/lap.mjs <id>` completes an autopilot lap on all 8 circuits —
  this validates geometry, elevation drivability, and the bridge mask.
- Themed screenshot per new track via the screenshot helper; manual drive on
  Spa and Monaco to feel the grades (camera behavior on crests is the most
  likely tweak).
- `scripts/final-check.mjs` still passes.

## Out of scope

Tunnels (Monaco's becomes a gentle rise), physics changes, menu redesign
(at most a CSS tweak if 8 cards crowd the grid), AI opponents, sound,
night-race lighting beyond the `theme.light` parameters.
