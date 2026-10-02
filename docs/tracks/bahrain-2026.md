# Bahrain historical Sakhir Grand Prix reconstruction

Branch `tracks/bahrain-2026`; worktree `f1-kart-worktrees/bahrain`. Baseline
fast-forwarded to coordinator `656ab1c`. Spa and shared engine files are unchanged.

## Season and source verification

Research checked 2026-10-02. The requested venue remains Bahrain International
Circuit in Sakhir, using its historical Grand Prix layout. The current
[F1 2026 Bahrain event page](https://www.formula1.com/en/racing/2026/bahrain)
lists Sepang, Malaysia, for October 2–4; the
[July relocation announcement](https://www.formula1.com/en/latest/article/formula-1-and-fia-confirm-malaysia-will-join-2026-calendar-as-host-venue-for-bahrain-grand-prix.6lL7vjFEM2VVynRHvg1TCf.6lL7vjFEM2VVynRHvg1TCf)
supports that event status. The
[March 14 announcement](https://www.formula1.com/en/latest/article/bahrain-and-saudi-arabian-grands-prix-will-not-take-place-in-april.1hnqllVG85RSt8pbFc5Ivx.1hnqllVG85RSt8pbFc5Ivx)
says the Sakhir April race did not take place. `targetSeason: 2026` therefore
names this model revision; `layoutVerifiedForTargetSeason: false` avoids claiming
a 2026 Sakhir race-day survey. The historical venue reference is
[F1's Sakhir circuit guide](https://www.formula1.com/en/information/bahrain-international-circuit.2CaIdaOTCgQ3Yfnb37NmSS),
which lists 5.412km. No silent substitution with Sepang occurs.

| Input | Licence, date and precision |
| --- | --- |
| Inherited `scratch/bh-2002.geojson` | [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits/blob/master/circuits/bh-2002.geojson), MIT; unsurveyed trace, acquisition/survey dates unknown; input WGS84 geographic coordinates |
| Inherited `scratch/elev-bahrain.json` | [OpenTopoData Mapzen](https://www.opentopodata.org/datasets/mapzen/); mixed open global DEM terrain tiles with [provider notices](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Nominal 1 arc-second (~30m), sometimes interpolated from coarser data; exact local component/date/vertical datum not retained |
| Local high-resolution data candidate | [SLRB 1m DTM](https://www.slrb.gov.bh/en/digital-terrain-model): a signed digital licence and BD50/km² fee are required. The page describes mean-sea-level heights but does not establish circuit tile dates or a specific CRS/datum. No free redistribution rights were confirmed; no purchase/application/data acquisition occurred |
| Tower visual description | [BIC tower article](https://www.bahraingp.com/blog/news/f1-fans-first-to-witness-bahrains-iconic-bic-tower-in-a-whole-new-light/): eight-storey circular building with facade lighting. Used as form reference only; no imagery or facade video is included |

The bounded fallback retains the existing useful height profile and its major
climb/dip rather than flattening the road. Original trace SHA-256:
`6bac0f8f1f870faedb0cda06f04f6de3e98445d5b27f32c351bdddae105c3864`.
Inherited cache SHA-256:
`0baa7c859a6528d1752fab9bd081666c46d542b4c39ffbce0a589eb1d728cd55`.

## Coordinate system and bake

`node scripts/bake-bahrain.mjs` is offline and writes only
`src/track/data/bahrain-2026.json`. It reproduces the legacy compressed 3200m
query positions, verifies fingerprint `483528e48c08c4a9`, count 128, and finite
values, then projects the original centerline to WGS84 / UTM zone 39N,
EPSG:32639. It applies median-3 plus circular-5 height filtering and periodic
interpolation by lap fraction, without the original arcade vertical scale.

Origin: E=451028.697477m, N=2879293.531590m, H=6.4m (relative datum subtraction).
Axes: `[easting-E0, height-H0, N0-northing]`; one unit equals one metre. The
vertical datum is explicitly unknown. There are 676 controls at ~8m spacing.
Projected source polyline: 5408.721m; rendered spline: 5406.039m. The rendered
height range is 21.069m. The 2026-10-02 width audit corrects asphalt from 13m
to the historical GP minimum of 14m, with approximate runoff boundaries and
timing ID `bahrain-2026-metric-v1-width-v2`. The promoter's [2020 media kit, p10](https://www.fia.com/sites/default/files/02.12.2020_media_kit_sakhirgp_final_media_kit.pdf)
publishes 14–22m for the 5.412km GP circuit. This uniform minimum is a bounded
approximation; local widths and T4's connected gravel remain unmodeled.

Surrounding ground is the shared road-derived synthetic terrain with continuous
road-corridor blending. Its approximately 7m display grid and metre-based sand
detail are rendering choices, not source resolution. No official DTM, aerial
imagery, race-day survey, OSM building data or commercial model is redistributed.

## Scenery and graphics

`bahrain-detail.js` replaces the old desert scenery with original geometry:

- Eight-level glazed circular Sakhir Tower, separate stepped sunshade rings,
  radial mullions, colonnade, balcony balusters and a tent-like sail roof.
- 32 pit garages with shutters/slats, entrance shades, hospitality glazing,
  individual mullions, rooftop housings and estimated race control.
- Four supported grandstands with distinct terrace slabs, individual colored
  seats, open structure, handrail posts and repeated tent canopy modules.
- 230 varied date palms with curved fronds, spatially batched desert gravel,
  conservative low horizon ridges and estimated sandy/paved runoff swaths.
- Repeated instanced floodlight poles with emissive heads; four unshadowed
  actual point lights in the pit zone at high quality. Catch fences use a
  physically tiled original wire texture, posts and upper cables.

Landmark footprints use a 6m interior-and-edge lattice with a 4m clearance
margin against every road branch; oriented-rectangle reservations avoid overlap.
Palm crowns, stones and dunes also receive appropriate clearance. Detailed
facades, gravel, fences and actual point lights belong to one directly
registered `THREE.Group`, restoring correctly after high → low → high.
The dusk theme supplies every required color and light field. All placement,
dimensions, canopy design, planted vegetation and lighting are estimates.

## Validation and integration

Start Vite on 5214. `node scripts/check-bahrain.mjs --isolated` injects the
configuration into the browser's module response, leaving shared files untouched.
It checks a full fixed-step lap, saved timing namespace, terrain triangle height
at centerline and both asphalt edges along the complete lap, live quality
restoration, actual keyboard acceleration/braking/steering/pause/reset and wall
clamp. It saves driving, tower-facade, low-tier and overhead views under ignored
`scratch/bahrain-2026-v1/`. Only overhead views use `camera.near=5`.

Coordinator integration: import `circuit` from `./circuits/bahrain.js` in
`src/track/layouts.js` and add it to `CIRCUITS`. Existing generic detailScenery,
terrain, metadata and quality hooks from `656ab1c` suffice. Run
`node scripts/sync-track-attribution.mjs` after integration to include
`bahrain-ATTRIBUTION.md` in the distributed notice. No shared edits are part of
the worker commit. Retain this branch/worktree and dependencies symlink.

Final browser pass: 135.783s fixed-step lap, 1803 road samples; 49,896 synthetic
terrain vertices; maximum rendered ground intrusion −0.02152m (ground stays
below both asphalt edges); keyboard/control assertions pass; no browser, HTTP
or console errors. High → low → high hides and restores the direct detail
group. Whole high-tier pipeline at the final-sector view: 389 calls, 383,515
triangles, 155 geometries and 30 textures, including shadow/postprocessing
passes. These are render counts rather than a frame-rate benchmark. The scene
contains 264 meshes and 16,294 instances, many outside the current frustum.
`npm test`: 76 tests pass across 15 files. `npm run build -- --emptyOutDir false`
passes for the inherited integrated baseline (Bahrain's registration is injected
in the isolated browser checks); the existing large-chunk advisory remains.
Unit validation covers metric length, retained hills,
source/season uncertainty, deterministic palm placements, whole-footprint road
clearance, landmark presence and direct high-tier registration. Scene statistics
are render counts, not an FPS/GPU benchmark.
