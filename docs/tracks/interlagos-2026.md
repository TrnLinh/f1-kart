# Interlagos metric fallback and setting

Target season: 2026. Research/implementation: 2026-10-01. This is an older
metre-scale trace with a coarse inherited elevation profile and estimated
surroundings. The road has **not** been confirmed against a 2026 race-day plan.

The former 2,900m compressed circuit becomes a 4,289.95m rendered circuit,
compared with the municipal 4,309m reference. It retains the broad climb/dip
pattern (41.57m control-point height span) rather than claiming surveyed road
heights. A new timing namespace preserves saved results from the shorter track.

| Evidence | Verification and use |
| --- | --- |
| [Municipal circuit description](https://autodromodeinterlagos.prefeitura.sp.gov.br/circuito) | Current page specifies 4,309m, 23 boxes, and fixed grandstands. These are reference facts only; no official artwork was copied. |
| [Tomislav Bacinger f1-circuits](https://github.com/bacinger/f1-circuits) | MIT licence verified; inherited `scratch/br-1940.geojson` trace hashed. Trace capture date is unknown and target-season edges/changes are unverified. |
| [Official GeoSampa technical repository](https://github.com/geoinfo-smdu/usando-MDT) | Identifies citywide 2017 airborne LiDAR and downloadable MDT LAZ quadrículas. Repository code licence does not establish a LAZ data licence. |
| [GeoSampa portal](https://geosampa.prefeitura.sp.gov.br/PaginasPublicas/_SBC.aspx) | Returned a human challenge on access. No point-cloud tiles were acquired, and circuit crop identity, data licence, vertical datum, horizontal CRS and later earthworks remain unresolved. No attempt was made to bypass the challenge. |
| [Open Topo Data Mapzen documentation](https://www.opentopodata.org/datasets/mapzen/) | Documents nominal 1 arc-second (~30m) service data, some lower-resolution interpolation, and v1.1 downloaded May 2020. The inherited road cache lacks an acquisition date, component identifiers and local vertical datum. |
| [Mapzen terrain attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) | Mixed open-data components and requested USGS/NOAA attribution verified. Exact local component remains unresolved; do not call the profile a new 2017/2026 survey. |

No licensed imagery or mapped building footprints were acquired. An image-based
comparison was completed in the [2026-10-02 primary-source review](interlagos-photo-review-2026.md). Local architecture remains estimated. The official length is a comparison, not
an automatic scale correction or proof of layout accuracy.

## Reproduce and integrate

Run `uv run scripts/bake-interlagos.py` from the repository. Its pyproj dependency
is declared in the script. The bake is offline and reads the committed trace
and inherited elevation cache. It recreates the original cache locations and
requires fingerprint `63c4c9c831976db6`; stale coordinates or incomplete heights
raise an error. Input SHA-256 hashes are recorded in the output JSON.

Coordinates use EPSG:32723 (WGS 84 / UTM zone 23S), metres. Local origin is
`[326877.4106810653, 7377851.901946045, 745]`; game axes are
`[E-E0, H-745, N0-N]`. The trace is resampled to 357 points, approximately 12m
apart, with no horizontal compression. Heights use the inherited cache's
three-point median and five-point circular mean, interpolated by lap fraction.
Their datum is explicitly unresolved, rather than assigned to a Brazilian
survey reference.

The off-road raster is **synthetic**: IDW extension of the coarse road profile,
with low-amplitude broad procedural hills. It is 67×86 at 20m spacing, extending
at least 320m beyond the track. Display refinement 4 gives 5m cells and 90,365
vertices; the refinement adds no measured detail. Shared corridor blending
keeps its triangles beneath the asphalt. There is no imagery entry.

Merge the exported `circuit` in `src/track/circuits/interlagos.js` over the
existing Interlagos layout. Shared terrain must accept missing imagery and
`terrainOptions.refinement: 4`. Use the default wall style; geographic metadata
must not imply Spa barriers. Call `detailScenery(ctx)` instead of legacy
`hillside(ctx)`, retain the directly registered `qualityGroups`, and use
`timingId: interlagos-metric-coarse-v1`. Add the track's attribution notice to
the distributed notice through the coordinator-owned file. Per-track credits
must not display SPW for this circuit.

The native Three.js model includes 23 garage modules with ribbed doors, upper
glazing, support columns/canopies, a control block, 20 stepped stand modules
with support legs, terraces, coloured seats and supported roofs, 300 muted
masonry houses in outside street clusters, and 460 broadleaf trees. Buildings
and stand footprints use a ≤4m clearance grid against all road branches;
vegetation excludes landmark reserves. Shapes, positions, dimensions, facades
and vegetation are procedural estimates. There are no fake GLB assets or
Blender scene modifications. High-detail glazing, seats and ribs share one
visibility group, allowing live quality switches without regeneration.

## Validation

`npx vitest run tests/interlagos-geography.test.js`: 3 tests pass, checking metric
length, finite/smooth profile, full crop bounds, ground queries, deterministic
scene budgets, 23 retained garages, and live quality group registration.

`node scripts/check-interlagos.mjs http://127.0.0.1:5203 --isolated` previews the
owned modules against the preserved Spa checkpoint using in-memory HTTP module
adaptations. It edits no shared source. Omit `--isolated` after integration.
The script completes a 104.500s fixed-step lap, captures four driving views and
high/low overview images, and reports zero browser/HTTP errors. Actual displayed
terrain triangle heights are probed at every road sample and ±90% half-width:
maximum excess is **−0.1314m**, so the terrain stays beneath the road. Overhead
screenshots use camera near=5m for depth precision; normal driving uses the
ordinary near plane. Screenshots/reports remain ignored under
`scratch/interlagos-2026/`.

Manual acceleration, braking, steering, off-road/reset and pause are exercised
by fixed input probes in the same check. Their numeric results are recorded in
the report: 33.68m/s after acceleration; −3.91m/s after holding brake (the
existing physics enters reverse); 0.965rad steering response; 9.5m off-road
lateral offset; 0m after reset; 0m movement while paused. `npm test` passes all
62 tests. A second offline bake is byte-identical (SHA-256
`8d06ccceb6b24e8967f927ee2d6ecbdf4df42fda531fb32719f0ef68d1ab35cb`).
The integrated coordinator run remains required to validate the
final credits, ground detail shader and live quality hooks alongside other
circuits. These lap times are development checks, not real F1 performance.

The baseline build passes with `npm run build -- --emptyOutDir false`; it does
not include the new circuit until integration. The existing chunk-size advisory
remains. The isolated browser check is the owned-module rendering validation.

## Width audit follow-up — 2026-10-02

Asphalt now uses 12m, replacing the inherited 11m estimate. The municipal
[operator's specifications](https://autodromodeinterlagos.prefeitura.sp.gov.br/pistaoficial)
give a 12–15m range. A uniform minimum corrects the undersized estimate; local
width variation remains unmeasured. Timing is `interlagos-metric-coarse-v1-width-v2`.
Integrated actual terrain-edge, keyboard and full-lap checks pass. T1 and T3's
named connected runoff remain in the [eleven-track audit](width-runoff-audit-2026.md).
