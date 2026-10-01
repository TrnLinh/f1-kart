# Monaco 2026 target — metric historical trace and estimated Riviera scene

This reconstruction improves the inherited arcade Monaco while keeping its main
climb. It uses the historical MIT trace at metre scale, a fingerprint-validated
coarse elevation cache and a bounded synthetic city/harbour raster. It explicitly
sets `layoutVerifiedForTargetSeason: false`: the official 2026 guide confirms the
3.337km reference and landmarks, but the inherited trace has not been independently
matched against the exact race-day layout. [Source terms and full notices](../../src/track/data/monaco-ATTRIBUTION.md)
are part of the deliverable.

## Coordinates, dates and precision

Input centreline: inherited WGS84 `scratch/mc-1929.geojson` from
[Tomislav Bacinger's f1-circuits](https://github.com/bacinger/f1-circuits), MIT.
Its acquisition date is unknown; SHA-256 identity is baked into the runtime JSON.
The offline script projects to EPSG:32632 (WGS 84 / UTM zone 32N), uses one metre
per game unit and 333 roughly ten-metre control points. Three.js coordinates are
`[E − 373192.2030688588, approximate H − 0.4, 4843883.502458569 − N]`.
The vertical datum of the inherited composite is unverified. These are relative
coarse display heights, not ellipsoidal heights or a surveyed local height system.

The 92 legacy Mapzen heights are preserved. The old request coordinates are
reconstructed including the legacy generator's equirectangular projection,
2,300m temporary scaling and resampling; their six-decimal SHA-256 prefix must
match `82b20ed9c4cfb0f2`. The new bake interpolates the unscaled filtered height
profile onto the metric trace. It does not reuse heights based only on array length.

[Open Topo Data](https://www.opentopodata.org/datasets/mapzen/) documents Mapzen
v1.1 downloaded May 2020 and one-arc-second nominal cells, with some lower-resolution
contributors. The actual inherited request date, source acquisition dates and
which providers contributed each point were not retained. This pass makes no new
height API requests. The full cache values/locations and original hashes are in
`monaco-2026.json`; the missing provenance is explicitly recorded.

No confirmed free local high-resolution DTM/imagery package was obtained. A
105 × 126 ten-metre synthetic grid interpolates the inherited road profile and
cuts an estimated Port Hercule basin below an estimated sea level. It is displayed
at 2.5m spacing to keep the mesh close to the smooth road; this adds no measurement
detail. The source geometries, sea level, 8m asphalt width, 1.4m boundary beyond
asphalt, kerb runs, start line, equal-third sectors and all city dimensions remain
estimates. The estimated start line rotates the inherited trace to Boulevard Albert I.

## Scene implementation

`src/track/scenery/monaco-detail.js` replaces the legacy `riviera` scatter with a
continuous ceiling following the tunnel's sampled road height (6.2m minimum
estimated clearance), inland wall, harbour-side columns, ceiling luminaires and
beams. Tunnel walls sit outside the physics boundary; its ceiling is the deliberate
exception to overhead road clearance. The estimated 171m tunnel endpoints follow
the historical trace, not surveyed building plans.

Port Hercule has an estimated basin outline, quay walls, 42 original yacht models
with tapered bows, cabins and decks. Three hundred deterministic pastel city
blocks have stone hillside plinths, roof caps, storey cornices, inset windows and
balconies. The estimated harbour rim has a 24m building setback to keep waterfront
views open. Raised pedestrian pavement, retaining panels at stacked Mirabeau roads
and palms complete the urban setting. Footprints are estimated procedural placements,
not actual cadastral building outlines. Exact rectangle-versus-road-capsule checks
cover every building footprint against every branch, including nearby hairpins.

Buildings, facade details, retaining walls, tunnel components and yachts use
instancing. One directly registered `THREE.Group` holds optional windows, balconies,
cornices, yacht railings and tunnel beams; live graphics switching hides it for low
quality while keeping the road, primary city silhouette, tunnel and harbour visible.
No Blender session was mutated and no external 3D assets were used.

## Integration

Import `circuit` from `src/track/circuits/monaco.js` and spread it into the existing
Monaco layout after the inherited fields. The patch overrides points, geography,
boundary, source label, timing ID, season, kerb colours, terrain options and detail
scenery. Preserve all remaining Monaco identity/theme fields. Other circuits and
Spa are untouched. Append the Monaco attribution notice to the coordinator-owned
`public/track-data-attribution.txt`; preserve its existing notices. The source link
is already configured to that distributed notice.

Shared interfaces require baseline `9c4113e`. The terrain material should respect
`terrainOptions.tint` for warm synthetic stone. The source has no imagery URL, so
it must take the imagery-free terrain branch. Timing uses
`monaco-metric-fallback-2026-v1`, preserving legacy saved records.

## Reproduction and validation

```sh
node scripts/bake-monaco.mjs
npx vitest run tests/monaco-geography.test.js
npm run dev -- --host 127.0.0.1 --port 5203
node scripts/check-monaco.mjs
```

The browser check intercepts only `layouts.js` to merge the isolated Monaco export;
it requires no edits to shared layout files. Set `CHECK_URL` to test another port.
Screenshots and JSON reports stay in ignored `scratch/monaco-2026-v1/`. Overhead
screenshots use a 5m near plane for depth precision; the driving near plane remains
unchanged.

Validated metric length: 3,321.237m (0.47% below the official 3,337m reference).
Retained rendered elevation range: 51.429m; maximum inherited slope approximately
13.49%. A complete fixed-step autopilot lap finishes in approximately 111.233s,
with the new saved timing namespace. These are development checks, not real F1
performance or surveyed gradients.

Across every road centre sample, queried terrain matches the road. The actual
rendered triangles stay 0.076–0.179m below the asphalt across both full-width
edges and the centre. The uniform width is estimated at 8m: the inherited 9m
arcade width caused the display grid to straddle the tight graded historical
hairpin edge, and this narrower estimate preserves the main climb and terrain
joins without altering centreline heights. High and low graphics views,
live tier switching, tunnel/harbour/city screenshots, acceleration, braking,
steering, pause, off-track boundary clamping and reset pass. Page/console/asset
errors are empty. High-quality whole-pipeline counters report 177 calls, 1,367,972
triangles, 93 geometries and 23 textures in the harbour view (including shadow
and composer passes; these counters are not a GPU/FPS benchmark). Four tests cover exact reproducibility/cache identity, metric
projection and retained climb, rectangle clearance edge cases, and every generated
city footprint plus tunnel/harbour/detail grouping. Steep synthetic walls between
stacked streets remain visibly approximate; their dimensions are not measurements.
