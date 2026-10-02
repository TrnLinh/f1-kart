# Jeddah Corniche — metre-scale coastal night reconstruction

Jeddah is an additional requested playable venue. The source trace is rendered
at **6,168.751m**, compared with the official **6,174m** 2025 reference. The
projected closed source polyline is **6,174.045m**. No length correction or
arcade scale is applied; resampling and Catmull-Rom interpolation account for
the small difference. The road is deliberately flat because no reusable local
measured elevation package was acquired for this bounded implementation.

## 2026 event status and source evidence

The target season is 2026, with `layoutVerifiedForTargetSeason: false`.
[F1's announcement of 14 March 2026](https://www.formula1.com/en/latest/article/bahrain-and-saudi-arabian-grands-prix-will-not-take-place-in-april.1hnqllVG85RSt8pbFc5Ivx)
states that the Saudi Arabian Grand Prix did not take place in April 2026.
The [official 2026 calendar](https://www.formula1.com/en/racing/2026), reviewed
on 2026-10-02, does not list Saudi Arabia. This implementation keeps the
requested Jeddah venue; it does not substitute another circuit or represent a
verified 2026 race-day layout. Event status and the review date are retained
in runtime reconstruction metadata and the baked data.

[F1's official 2025 Jeddah page](https://www.formula1.com/en/racing/2025/saudi-arabia)
provides the 6.174km reference and describes the waterfront, floodlit circuit.
It was used for factual context; no copyrighted circuit artwork, photograph
or source 3D model is included.

The historical centerline is from
[bacinger/f1-circuits](https://github.com/bacinger/f1-circuits/blob/394d8fbe70ef2c0b0c8d23ff7bee61fa09606055/circuits/sa-2021.geojson),
pinned at `394d8fbe70ef2c0b0c8d23ff7bee61fa09606055`, under MIT. It uses the
historical `sa-2021` venue identifier; its precise survey/acquisition/update
date is unestablished. The raw 4,417-byte GeoJSON, complete upstream licence,
SHA-256 hashes and processing details are retained in the track's data
directory and attribution notice. This trace is not a survey of road edges
or evidence of the 2026 painted kerbs, runoff and safety installations.

## Coordinates, terrain and authored scenery

- Horizontal CRS: **EPSG:32637 — WGS 84 / UTM zone 37N**. One unit is one metre.
- Game axes: `[easting-E0, synthetic display height, N0-northing]`; the exact
  origin is stored in `jeddah-2026.json`.
- Vertical datum: **none**. Road height zero is an arbitrary visual plane.
- Synthetic coastal ground: 106 × 171 values at 20m spacing; displayed with
  10m interpolation, 71,951 vertices. This subdivision adds no measured detail.
- Original coastline: estimated western offset from the historical road
  envelope; water at -0.6m and synthetic cutout at -2.5m. No real shoreline,
  bathymetry or tidal level is claimed.
- Night scene: layered 31-bay pit/hospitality complex, two supported roofed
  grandstands with separate risers/individual seats, 28 original skyline
  silhouettes, 145 palms, 209 emissive floodlight fixtures and 1,030 grid
  catch-fence panels. These are original architectural/position estimates;
  the towers are not named landmark reconstructions.
- Asphalt detail uses physical 4m tiles; ground uses separate generated
  grain/bump detail. No stretched source aerial imagery or city texture is used.
- Floodlight fixtures use emissive materials and bounded scene lighting;
  **zero dynamic trackside lights**. Repeated scenery is instanced in 300m
  spatial buckets. Five actual groups hold extra facade, seating, fence and
  water detail, and restore correctly when switching from low to high.

Complete non-roadside building, palm and floodlight footprints are checked
against every closed road segment, including returning branches. Catch-fence
panels sit at the visual barrier boundary and are checked against the complete
asphalt corridor. This clearance is for scenery placement; road width,
collision bounds, continuous wall positions, race-day safety details,
start/finish, kerbs, decorative pit route and equal-third sectors remain
approximations. No commercial map artwork, proprietary 3D city or live Blender
scene was used or modified.

## Reproduce and validate

```sh
node scripts/bake-jeddah.mjs
npx vitest run tests/jeddah-geography.test.js
npm run dev -- --host 127.0.0.1 --port 5217
node scripts/check-jeddah.mjs --isolated
```

The bake is offline and rejects altered raw input/licence hashes. Browser
isolation appends the complete Jeddah layout through a Playwright route,
leaving shared integration files untouched. `JEDDAH_URL` can override the
server URL. Screenshots and the report are retained in ignored
`scratch/jeddah-2026/`.

Validated on 2026-10-02:

- Four dedicated geography/source/clearance tests pass; baseline build with
  `--emptyOutDir false` passes (existing large-chunk advisory remains).
- High and low complete fixed-step autopilot laps in **138.633s**, saving
  under independent namespace `jeddah-metric-coastal-fallback-2026-v1`.
- Rendered terrain mesh probes at **both outer asphalt edges of every sample**
  stay 0.150m below the road. Road elevation range is explicitly zero.
- Live high → low → high toggling hides/restores all five detail groups.
- Real W/S/A keyboard acceleration/braking/steering, Escape pause, wall clamp,
  R reset, minimap and best-lap storage pass. Browser/asset errors are empty.
- Inspected high/low pit, first-corner, coastal/return driving views and aerial
  overviews. Driving retains the normal camera near plane; only aerial QA
  temporarily sets `camera.near = 5` for depth precision.
- At the return driving view, complete-pipeline statistics are 267 calls /
  229,839 triangles in high and 207 calls / 202,468 triangles in low. These
  include pipeline passes and are scene statistics, not a GPU/FPS benchmark.

## Coordinator integration

Import `circuit` from `src/track/circuits/jeddah.js` and add that **complete
layout** as a new element in `TRACKS`. It already exports identity, theme,
lighting, points, geography, timing, terrain options, credits and scenery.
There is no legacy Jeddah object to merge into. Existing generalized
`detailScenery`, `surfaceDetail`, terrain and live quality interfaces work
unchanged; this track does not select Spa's barrier style.

Add the entire `src/track/data/jeddah-ATTRIBUTION.md` notice to the consolidated
distributed attribution using the coordinator-owned sync script/list. Keep
the pinned raw source and licence for offline reproducibility. Shared files,
Spa, tracked caches, the active Blender scene, branches and worktrees have
been preserved. No push/publication occurred. The Jeddah branch/worktree is
retained after integration.

## Grandstand orientation follow-up — 2026-10-02

Terrace rows and seat facing now point toward the racing road. Acceptance tests
inspect the actual instance matrices, front/back row offsets and supports; high
and low views were inspected. This corrects the backwards grandstand report.
The 12m uniform asphalt estimate remains; primary width evidence and T1–T2's
missing functional escape are recorded in the [eleven-track audit](width-runoff-audit-2026.md).

## Photo/map surroundings follow-up — 2 October 2026

The [marina operator's berthing map and photographs](https://jycmarina.sa/the-marina/)
show a northern circuit loop beside a marina, finger pontoons and a mixture of
small yachts and superyacht berths. The operator states 94 berths and capacity for
yachts up to 120m; this scene adds a compact original interpretation with five
floating fingers and 50 tapered boat hulls, teak decks, tiered white cabins,
dark window ribbons and mooring detail. Hulls cross the waterline and the entire
boat/dock footprints remain on the existing synthetic sea and off every road
branch. Essential hulls, cabins, pontoons and marker lights persist at low
quality; small railings/radars/bollards join the existing live quality controls.
No new dynamic lights are added.

The [operator contact point](https://jycmarina.sa/contact-us/) projects to
`[-364.508,-1019.752]` in this circuit's frame. Its linked Google place point and
FAQ entrance coordinate disagree substantially. The exact basin outline and
clubhouse position therefore remain unverified; this compact marina sits by the
northern loop within the existing estimated western coastline. No real shoreline
or clubhouse footprint was inferred from the inconsistent points.

The [circuit operator map/gallery](https://www.jeddahcircuit.com/motorsport)
still identifies the April 2025 F1 event; the last raced
[FIA F1 map](https://www.fia.com/system/files/decision-document/2025_saudi_arabian_grand_prix_-_event_notes_-_circuit_map_pit_lane_and_quarantine_zone.pdf)
is a 27-turn course. This follow-up preserves that F1 route and does not substitute
the shorter February 2026 Formula E course. Source URLs, coordinates and limits
are retained in `jeddah-surroundings-reference-2026.json`; reference images/maps
are kept only in ignored `scratch/jeddah-photo-audit-2026/`. No copyrighted pixels,
map artwork or downloaded 3D boat is shipped. The original roads, terrain,
12m width and previously corrected stand facing are unchanged.
