# Lusail / Qatar 2026 implementation

New circuit id: `qatar`; menu name: `Lusail`; timing namespace:
`qatar-2026-metric-v1`. This worker owns only Qatar-specific files and retains
branch `tracks/qatar-2026` and its isolated worktree. Shared interfaces from
`9c4113e` were cherry-picked before implementation.

## Evidence and bounds

The [official F1 2026 event page](https://www.formula1.com/en/racing/2026/qatar)
was checked on 2026-10-02: Lusail, 5.419 km. The [2025 FIA map](https://www.fia.com/system/files/decision-document/2025_lusail_event_-_circuit_map_-_qatar_2025.pdf)
is dated 2025-11-27 and is a previous-season topology comparison. No 2026
race-day map has been used: `layoutVerifiedForTargetSeason` remains false.

The bounded reusable source is Bacinger's MIT `qa-2004.geojson`, pinned to
`54d2ad3d1cbe7a122b7e55698da350988e569adf`, dated 2025-07-25 and acquired
2026-10-02. Raw trace, full MIT notice, all source hashes and transformations
are retained in `src/track/data/qatar-*`; see the dedicated attribution file.
No downloads or credentials are required to rebake.

Horizontal coordinates use **WGS84 / UTM zone 39N, EPSG:32639**, in metres.
The local origin is `(545196.200608, 2819180.661959)`; game axes are
`[easting-E0, synthetic zero, N0-northing]`. This projection covers Qatar
between 48°E and 54°E; [EPSG's definition mirrored by EPSG.io](https://epsg.io/32639)
documents its units and parameters. Independent PROJ/pyproj comparison at the
origin found a 0.0000099 m numerical projection difference, which is not a
claim about source trace accuracy. No vertical datum is known.

The projected source polyline is **5,412.999 m**. Its 542 uniformly resampled
controls produce a **5,409.079 m** closed Catmull-Rom runtime curve, **9.921 m
(0.18%)** shorter than F1's reference. There is no scale fitting or compressed
geometry. Three decimal digits in generated coordinates are arithmetic
rounding and do not indicate survey precision.

No bounded locally surveyed raster with confirmed download/reuse terms was
established in the terrain research. The ground and road are honestly flat
`y=0`, with no fabricated measured elevations and no reused aerial image.
Constant 12 m asphalt width comes from the [operator's nominal width](https://beta.lcsc.qa/circuit-and-venue-hire);
35 m runoff is a gameplay estimate. Kerbs, strip colours, continuous barriers,
start/finish and equal-third sectors are approximate.

## Visual implementation

Original Three.js geometry depicts the [operator-documented pit complex](https://beta.lcsc.qa/lusail-international-circuit-about-us)
with its 402.1 m length and 50 bays, upper hospitality windows, maroon bay
headers, white roof/end pavilion, shaded tiered grandstands, decorative pit
lane, floodlight rows, night sky and sand. Architectural cross sections,
heights, roof profiles and placements are estimated. The lane is decorative
and has no separate pit gameplay.

All building/lane footprint interiors are checked on a 6 m grid with a 2 m
clearance margin against the entire playable corridor; tests independently
check every sample against each rotated rectangle. Vegetation skips building
footprints. Floodlights near the pits stand behind the complex; no PointLights
or per-lamp shadow maps are used.

Facade frames, individual seats, vegetation, stars and illustrative light pools
are in a direct child `Group` registered in `ctx.qualityGroups`, so switching
graphics tiers while racing immediately hides/restores them. Spatial instances
use 120 m world tiles. Repeated garage fronts/columns/lamps are also spatially
instanced rather than 150 separate meshes. The ground retains physical-unit
detail from the shared surface-detail path.

## Integration

Coordinator change in `src/track/layouts.js`:

```js
import { circuit as qatar } from "./circuits/qatar.js";
// Add qatar once to TRACKS, retaining every existing circuit including Spa.
```

`circuit` exports the full layout: no additional scenery registry edit is needed.
Copy the notice from `src/track/data/qatar-source-LICENSE.txt` and the summary
from `qatar-ATTRIBUTION.md` into consolidated distributed credits, because the
HUD's attribution URL points to `./track-data-attribution.txt`. Raw source and
offline bake stay in the repository; the runtime imports generated JSON only.

## Reproduce and verify

```sh
python3 scripts/bake-qatar.py
npm test -- tests/qatar-geography.test.js
npm run dev -- --host 127.0.0.1 --port 5208 --strictPort
node scripts/check-qatar.mjs
```

The browser checker injects Qatar through a temporary request route when the
shared registry does not contain it, leaving every shared file intact. After
integration, set `QATAR_CHECK_URL=http://127.0.0.1:5199` to check the root app.
Ignored screenshots and JSON reports remain in `scratch/qatar-2026-v1`.
Overview camera uses a 5 m near plane and a 10 km far plane.

Validated 2026-10-02:

- Full fixed-step lap: **120.250 s**, 1,804 samples; best lap saved under the new
  namespace. This development lap is not an F1 performance claim.
- Centre/outer-edge rendered terrain intersections: **543 checks**, no misses,
  no terrain poking through asphalt; ground gap consistently **0.08 m**.
  Ground-query road joins differ by **0 m**.
- Real keyboard acceleration, braking, steering, pause/resume, boundary clamp
  and reset pass. Minimap and separate timing are present in the inspected views.
- Driving views at pits, Turn 1 and infield, high/low infield views and the aerial
  overview inspected. Live low tier correctly hides the detail group.
- No browser, shader, asset-load or HTTP errors.
- Full worktree suite: **64 tests pass**. Production build passes with
  `--emptyOutDir false`; the existing large-chunk advisory remains. The shared
  registry is unedited, so that app build is baseline coverage; the Qatar module
  is separately bundled and exercised in the browser.
- Code/document `git diff --check` passes excluding the exact upstream raw
  `qatar-source.geojson`: its original bbox line contains trailing spaces,
  intentionally preserved for the pinned source hash and offline reproducibility.
- Whole-pipeline scene counts at the infield high view: **538 calls**, **260,355
  triangles**, 96 geometries, 23 textures. These include shadow/composer passes
  and are not an FPS/GPU benchmark.

## Primary source/photo follow-up — 2026-10-02

The [photo review](qatar-photo-review-2026.md) adds two estimated hospitality
balconies/glazing levels above the retained 50 pit bays, the operator-mapped
media centre behind the paddock, and a planted Turn1 viewing hill. Complete
segment-capsule clearance, model-envelope tests, terrain-contact foundations
and floodlight/landmark separation are now checked. Road points, flat source
terrain, audited 12m width and timing namespace stay unchanged. Primary imagery
is reference-only and remains outside distributed assets.
