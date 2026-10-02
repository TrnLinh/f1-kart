# Monza 2026 metric trace and park detail

Implemented 2026-10-01. Target season is 2026; source acquisition dates are
separate. This is an unsurveyed metre-scale reconstruction with a coarse
inherited elevation profile and authored scenery. It does not include a local
bare-earth raster, orthophoto, digitized building footprints or race-day barriers.

## Evidence and coverage

| Source | Verified facts and use | Date, licence, gaps |
| --- | --- | --- |
| [F1 Italian GP 2026](https://www.formula1.com/en/racing/2026/italy) | Current target reference is 5.793km. Official description supports parkland and surviving banking south of the current lap. Facts only; no artwork copied. | Verified 2026-10-01. It verifies the target and broad layout identity, not the accuracy/vintage of our trace. |
| [Autodromo official website](https://www.monzanet.it/homepage/) | 5,793m length and 10–12m road width; game retains constant 12m width. | Reference facts only. |
| [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits/blob/master/circuits/it-1922.geojson) | Existing `scratch/it-1922.geojson`, 124 distinct WGS84 longitude/latitude vertices, covers 9.280697–9.296856E and 45.611858–45.631364N. | MIT, copyright Tomislav Bacinger. Trace survey/acquisition date unknown. Hash in JSON; layout not verified against licensed current imagery. |
| [OpenTopoData Mapzen documentation](https://www.opentopodata.org/datasets/mapzen/) | Existing 136-value `scratch/elev-monza.json`; exact original query locations reproduced and SHA-256 fingerprint verified. Documentation describes a composite global DEM provided at 1 arc-second, sometimes interpolated from coarser sources. | API documentation identifies its service dataset as Mapzen v1.1 downloaded May 2020. Our inherited cache acquisition date and component DEM provenance remain unknown. Vertical datum unverified. This does not establish 2026 bare-earth or road accuracy. |
| [Official Monza park description](https://www.monzanet.it/parco-di-monza/) | Supports the circuit's mature park setting. Used for authored broadleaf forest rather than mapped individual trees. | Reference facts only; tree positions/species proportions are estimates. |
| [Official historic banking description](https://www.monzanet.it/sopraelevata-monza/) | Surviving 1955 structure: approximately 320m-radius semicircles, 875m straights and 80% maximum grade. We author a partial southern remnant using a 320m radius and curved rise to that maximum grade. | Position, 14m width and represented extent are estimates. No assertion of mapped 2026 geometry or modern drivable oval. The 2026-10-02 photo review adds an estimated visual flyover before Ascari. |
| [Lombardia DTM5 metadata](https://www.geoportale.regione.lombardia.it/en/metadati?_detailSheetMetadata_WAR_gptmetadataportlet_identifier=r_lombar%3Adfc98d60-5f02-4a2b-8113-5ad24cc53a9c&_jsfBridgeRedirect=true&p_p_id=detailSheetMetadata_WAR_gptmetadataportlet&p_p_lifecycle=0&p_p_mode=view&p_p_state=normal) and [service metadata](https://www.cartografia.servizirl.it/arcgis/rest/services/wms/DTM5_RL_wms/MapServer) | Promising regional CC BY 4.0 bare-earth terrain, 5m grid, 2015 edition, EPSG:32632 metre coordinates; regional extent covers Monza. Source composed mainly from DBT mapping with some river LiDAR/older CTR. | Not acquired or redistributed. Local requests repeatedly timed out. REST raster layer 2 is explicitly hillshade (`DTM5x5 - Ombre`), not a numeric DEM export. Metadata gives no verified vertical datum for this use. Do not decode hillshade as elevation or claim 5m terrain in the game. |

An attempted bounded Overpass raceway query did not yield a usable result.
No OSM geometry or imagery was incorporated. No province/nation-wide download
or live Blender action was performed.

## Coordinate frame and offline bake

`node scripts/bake-monza.mjs` uses only the two inherited tracked inputs and
writes `src/track/data/monza-2026.json`. It rejects a missing, non-finite or
location-mismatched elevation cache. No shared generator or cache is modified.

- EPSG:32632, WGS84 / UTM zone 32N, metre units; standard transverse Mercator
  forward expansion on the WGS84 ellipsoid.
- Origin E=521924.73068024364m, N=5051752.875182712m at the inherited first point.
  Game axes `[E-E0, H-179.6, N0-N]`. The 179.6m vertical origin is merely the
  minimum smoothed cache value, with an unknown source vertical datum.
- Original projected closed trace length 5,787.984m; 723 roughly 8m-spaced
  controls. No horizontal compression or uniform correction to the F1 reference.
  Rendered spline length is 5,786.829m, 6.171m (0.107%) below the reference.
- The old 3,400m trace is independently reproduced solely to verify cache
  location key `18738b090bb0bcc9`. Median-3 and circular-5 smoothing preserve its
  broad profile. Periodic interpolation by lap fraction transfers the heights
  to metre-scale controls; arcade vertical scaling is removed. The runtime
  retains about 16.0m range. These are coarse relative visual heights.
- Source SHA-256 hashes, CRS, origin, transformations and uncertainties travel
  with the JSON. `geography.terrain` and `geography.imagery` are intentionally
  absent. Shared engine supplies synthetic road-derived surrounding ground.
- New timing namespace `monza-2026-metric-v1` preserves old compressed records.

## Scenery and integration

`src/track/circuits/monza.js` exports `circuit`; merge it onto the existing Monza
layout in the coordinator-owned `layouts.js`. `detailScenery` replaces legacy
`parkland`, while shared ground uses `surfaceDetail: true`. Default wall style
applies; geographic metadata alone must not select Spa barriers.

`monzaDetail(ctx)` builds 1,700 low-tier trees plus 1,600 additional high-tier
trees, multi-lobe broadleaf crowns, trunks and undergrowth in 400m spatial batches.
Crowns retain those spatial batches; inexpensive trunks and shrubs share one
batch per tier to keep the final scenery at 173 meshes rather than 809.
The high-tier forest group is registered directly in `ctx.qualityGroups`, and
the coordinator toggles its visibility. Tree seeds and placements are stable
across tiers. Crowns use vertex shading and rough physical materials; no bitmap
asset is required. Clearance excludes the track boundary and landmark sites.

Authored landmarks include 30 pit shutter bays, upper glazing/mullions, entrance
canopies, a roof/foundation and supported red-seated stands with separate terraces,
aisles and roof beams. Pit length 264m, stand placements/heights, foundations,
tree locations and southern banking origin are visual estimates. The pit lane
is not a separate drivable route. Wider event runoff, accurate Armco gaps, crowds,
track furniture, pit traffic and mapped forest boundaries remain outside this
bounded reconstruction. The [2026 photo review](monza-photo-review-2026.md) adds
the rounded control tower, suspended podium and historic oval flyover using
operator references, full footprint checks and independently grounded supports.

## Validation

- `npx vitest run tests/monza-geography.test.js`: four tests pass, verifying metre
  scale/metadata, retained coarse heights, deterministic placements, clearance,
  landmarks, instancing budget and registered high-tier visibility.
- `node scripts/check-monza.mjs --isolated` against this worktree's Vite server
  at port 5201 performs integration through browser request routes without
  altering shared source files. Both tiers complete a fixed-step lap in 116.567s,
  with no page/asset errors. This is a development lap, not real F1 performance.
- The script checks acceleration, braking, steering, off-track wall clamping,
  reset and paused immobility; captures pits, chicane, Lesmo, Ascari, Alboreto and
  overview screenshots in ignored `scratch/monza-2026/` plus JSON report.
- The first baseline aerial suffered road/ground depth precision at 2,700m.
  The check now uses a 5m camera near plane only overhead; driving retains 0.3m.
  The integrated per-axis <=7m grid and nearest-segment road corridor pass
  full-width triangle probes: ground stays at least 0.051m below the asphalt.
  Runtime credits now identify Monza's own sources.
- One direct main-scene pits render (not composer's final pass) records 209 calls
  / 1,036,740 triangles high and 170 calls / 646,580 triangles low on the baseline.
  Visible tree counts are 3,300 and 1,700 respectively. These are geometry/draw
  budgets, not GPU timings or an FPS benchmark.
- Run `MONZA_URL=http://127.0.0.1:5199 node scripts/check-monza.mjs` after merging
  hooks to validate actual integration. Inspect both tiers and full road ribbon,
  recheck Spa, and retain this branch/worktree pending explicit deletion approval.

Full notices and proposed distributed attribution are in
`src/track/data/monza-ATTRIBUTION.md`; the coordinator should append that content
to the consolidated distributed notice while retaining Spa's notice.
