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
cuts an estimated Port Hercule basin below an estimated sea level. A separate
versioned marine asset extends this cutout into open sea without changing the
original road artifact. It is displayed
at 2.5m spacing to keep the mesh close to the smooth road; this adds no measurement
detail. The source geometries, sea level, 8m asphalt width, 1.4m boundary beyond
asphalt, kerb runs, start line, equal-third sectors and all city dimensions remain
estimates. The estimated start line rotates the inherited trace to Boulevard Albert I.

## Scene implementation

`monaco-detail.js` composes original city, marine and tunnel modules. The tunnel
now follows 338.718m of road immediately after Portier, with an estimated 240m
enclosed core and final seaward gallery. Its concrete ceiling is 4.8m above the
road; ribs leave 4.6m, and the estimated inner width is 12.2m. Swept walls,
haunches, portal frames, service ducts and warm illuminated fixtures replace the
earlier high open canopy. The chase camera is constrained inside the walls and
below the ribs, including when the car is angled. These dimensions are estimates,
not surveyed architectural plans; the [FIA 2026 map package](https://www.fia.com/system/files/decision-document/2026_monaco_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf)
and [official 2024 media map](https://www.fia.com/sites/default/files/f1_gp_mco_2024_official_media_kit_gb.pdf)
provide orientation and named refuge evidence only.

Port Hercule now connects to an estimated open Mediterranean coastline, with
quays, breakwaters and 57 original yachts with curved hulls, cabins and decks.
The city has 1,144 deterministic apartments: 112 street fronts, 231 hillside
terraces and 801 inland buildings. Seven distinct landmarks include the Casino,
Hôtel de Paris, Café de Paris, Fairmont, Sainte-Dévote Church, Hermitage and
Prince's Palace. Original window atlases, domes, arcades, rotundas, roof forms and
balcony bands make them identifiable. The Fairmont's overhead wings have separately
checked vertical clearance and ground supports outside every racing branch.
The estimated harbour rim retains a building setback to keep waterfront
views open. Raised pedestrian pavement, retaining panels at stacked Mirabeau roads
and palms complete the urban setting. Footprints are estimated procedural placements,
not actual cadastral building outlines. Exact rectangle-versus-road-capsule checks
cover every ground footprint against every branch, including nearby hairpins.
The entire Nouvelle Chicane refuge is also reserved from buildings, pavement
and palms. Its asphalt is tessellated to meet the retained road heights, synthetic
ground is cut beneath it, and wall openings agree with the physical footprint.
Outer concrete barriers use oriented car-envelope clearance. Driving off the
racing corridor into this refuge invalidates the lap; reset does not restore
eligibility. A forward start-line crossing begins a valid next lap. Sainte Dévote
and Mirabeau's named functional escape roads remain unmodeled; see the
[eleven-track audit](width-runoff-audit-2026.md).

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
node scripts/bake-monaco-ocean.mjs
npx vitest run tests/monaco-geography.test.js tests/monaco-ocean.test.js tests/monaco-city.test.js tests/monaco-tunnel.test.js
npm run dev -- --host 127.0.0.1 --port 5199
node scripts/check-monaco.mjs
node scripts/check-monaco-city.mjs
node scripts/check-monaco-streets.mjs
```

The browser check intercepts only `layouts.js` to merge the isolated Monaco export;
it requires no edits to shared layout files. Set `CHECK_URL` to test another port.
Current sea/yacht screenshots and JSON reports stay in ignored
`scratch/monaco-ocean-v2/`; the original scene screenshots remain in
`scratch/monaco-2026-v1/`. Optional `CHECK_TERRAIN_SOURCE=/path/to/terrain.js`
can supply the coordinator material to an isolated older worktree. The integrated
checker uses the served terrain module by default. Overhead
screenshots use a 5m near plane for depth precision; the driving near plane remains
unchanged.

Validated metric length: 3,321.237m (0.47% below the official 3,337m reference).
Retained rendered elevation range: 51.429m; maximum inherited slope approximately
13.49%. A complete fixed-step autopilot lap finishes in approximately 111.233s,
with the new saved timing namespace. These are development checks, not real F1
performance or surveyed gradients.

Across every road centre sample, queried terrain matches the road. The actual
rendered triangles stay 0.076–0.179m below the asphalt across both full-width
edges and the centre. The uniform 8m width remains an estimate. Its earlier
reduction from inherited 9m was a rendering workaround, not a measured edge
finding; the current ACM/FIA width range remains unverified in the audit. High and low graphics views,
live tier switching, tunnel/harbour/city screenshots, acceleration, braking,
steering, pause, off-track boundary clamping and reset pass. Page/console/asset
errors are empty. High-quality whole-pipeline counters report 177 calls, 1,367,972
triangles, 93 geometries and 23 textures in the harbour view (including shadow
and composer passes; these counters are not a GPU/FPS benchmark). Four tests cover exact reproducibility/cache identity, metric
projection and retained climb, rectangle clearance edge cases, and every generated
city footprint plus tunnel/harbour/detail grouping. Steep synthetic walls between
stacked streets remain visibly approximate; their dimensions are not measurements.


## Earlier sea and yacht pass

Follow-up owned commit: `da65632`, integrated locally after the original `35a9ddb`.
The original `monaco-2026.json` remains unchanged. The separate
`monaco-ocean-2026-v2.json` records its base SHA-256 and road revision, plus the
estimated coastline and synthetic sea floor. The bake depresses 5,535 seaward
cells to -8.4 game metres; it adds no bathymetric measurements. Runtime terrain
still has 208,917 vertices and the original 2.5m display interpolation.

The [official port description](https://www.ports-monaco.com/en/the-ports-of-monaco/port-hercule/)
was reviewed on 2026-10-02 for factual location/orientation and the 352m main and
145m lee breakwaters. Source imagery remains in ignored scratch. Google Maps
navigation was attempted and retained as a reference link; the interactive map
could not load visually. No Google or port photograph pixels, city data or external
3D models are distributed. Coastline, orientations, quay widths/heights, berth
rows, vessel designs and sea level remain original visual estimates.

`monaco-marine.js` adds one world-space procedural water shader with animated
ripples/glints and view-dependent colour. The basin connects to sea extending
10km east. The fleet contains 57 yachts: 29 motor, 16 super, three mega and nine
sailing vessels. Curved hulls have outward normals; cabins, wraparound glazing,
teak decks, flybridge roofs, masts and sails remain at low graphics. Optional rails,
radar arches and loungers restore on high graphics. Batched transforms provide
small bob/roll movements with reused per-frame calculation objects.

Three finger piers, continuous estimated quays, two breakwaters and beacons are
kept outside every road branch. All 280 actual-size structure footprints receive
complete road-capsule checks. A regression specifically rejects a long pier whose
centre is clear but whose extent crosses a returning road. A visually detected
pier intrusion was corrected before delivery. The tunnel's harbour-side opening
then faced seaward while retaining its earlier 6.2m estimated ceiling. The current
tunnel supersedes that geometry. The seven-test/300-building figures below record
that earlier marine-only validation, not the present city/tunnel pass.

Seven Monaco tests pass (four original geography tests and three marine tests).
The complete lap remains 111.233s over 3321.237m, with 51.429m relief, the original
`monaco-metric-fallback-2026-v1` namespace and 300 buildings. Rendered terrain
triangles remain 0.076–0.179m below both asphalt edges. Wave time and yacht matrices
advance; high→low→high visibility, manual controls and browser/asset checks pass.
Quay-facing, Rascasse sea, tunnel-seaward, high/low driving and overview screenshots
were inspected. The marine view's 129 calls / 1,465,073 triangles / 98 geometries /
23 textures count the complete render pipeline, including shadows/composer;
these are not an FPS or GPU benchmark. This scene is a stylized geographic
fallback, with approximate synthetic slopes between stacked streets.

## Photo/map correction follow-up — 2026-10-02

The [new source comparison](monaco-photo-review-2026.md) records the corrected
Casino frontage/square/Café, ornate Casino and compact chicane apron with
estimated terraced city basements. The v4 landmark/reference dataset pins OSM
objects under ODbL; the older v3 landmark artifact is preserved. Road coordinates,
coarse heights, width/timing, tunnel camera, ocean and 57 yachts remain intact.
Actual all-road/all-apron clearance, Casino visibility, escape/rejoin/collision
and invalid-lap checks pass on the integrated root. The wider all-circuit photo
pass and fitted menu preview are documented in the current HANDOFF. Earlier
scene counts and screenshots above are historical, not the latest v4 visuals.
