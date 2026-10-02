# Silverstone: metric centreline and older measured terrain

Target season is 2026. This is **not a confirmed 2026 road-edge reconstruction**.
The undated MIT centreline is projected at one unit per metre, with an approximate
Hamilton Straight start. The official 2026 F1 event page lists 5.891km. The
projected polyline is 5,886.35m and the runtime CatmullRom curve is 5,890.49m.
Matching total length does not validate local bends, widths or the start line.

## Sources verified 1 October 2026

- [Official 2026 F1 British event](https://www.formula1.com/en/racing/2026/great-britain): season and 5.891km reference; no imagery copied.
- [EA 2022 1m composite DTM catalog](https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-digital-terrain-model-dtm-1m): EPSG:27700, metres, Newlyn vertical datum, OGL. Source surveys generally span 2000–2022; source metadata revised December 2023. Catalog updated August 2025 is not the flight date.
- [EA numerical WCS](https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m-2022/wcs?service=WCS&request=GetCapabilities): bounded easting466700–468300/northing240750–243000 crop, source nominal1m requested at10m. This is numeric elevation, not hillshade. No resampling interpolation was specified; use service default and avoid claiming a1m runtime raster. WCS DescribeCoverage incorrectly advertises radiation units; the authoritative catalog describes metres and the returned elevations are plausible metre values.
- [EA survey-index WFS](https://environment.data.gov.uk/spatialdata/survey-index-files/wfs?request=GetCapabilities&service=WFS): bbox query of `LIDAR_Composite_1m_DTM_2022_extents` returned one survey `F_DTM_P_10720`, resolution1, year2019, flown **2019-01-18 through2019-03-29**. Returned index properties are preserved in the generated JSON. Exact pointwise collection dates within that flight campaign are not supplied.
- [Historical centreline](https://github.com/bacinger/f1-circuits/blob/master/circuits/gb-1948.geojson): existing repository cache, MIT, undated. Preserve the consolidated MIT source notice. Input SHA256 is in the output JSON.
- [Wing cladding contractor](https://www.ashandlacy.com/case-studies/the-silverstone-wing-building/): describes390m length,41 garages and race-control tower. Geometry is our own simplified interpretation; widths/heights/roof folds are estimates.
- [Silverstone solar retrofit](https://www.silverstone.co.uk/news/silverstone-wing-shining-light-renewable-energy):2022 installation,2,764 panels. Rendered array count/layout is estimated, not a literal recreation.
- [Silverstone venue guide](https://www.silverstone.co.uk/sites/default/files/pdf/Handy%20Guide%20Casuals%20Web.pdf): confirms block, entrance and upper-hall organization. No graphic extracted or redistributed.

Terrain reuse is under [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
Required notice: **© Environment Agency copyright and/or database right2022. All rights reserved.**
Modified by bounded WCS extraction,10m service resampling, vertical-origin subtraction,
rounding to millimetres, and local road interpolation. Contains public sector
information licensed under the Open Government Licence v3.0.

## Coordinate frame and reproducibility

Horizontal EPSG:27700; vertical EPSG:5701 (ODN/Newlyn). Origin is easting467500,
northing242000,height170m. Game points are `[E-E0,H-H0,N0-N]`. PROJ's selected
WGS84→BNG operation reports2m transformation accuracy. The local OSTN15 grid was
unavailable; no centimetre or OSTN15 trace-accuracy claim is made. The source
terrain itself uses the catalog's OSTN15 reference.

`uv run --with pyproj --with rasterio python scripts/bake-silverstone.py --fetch`
fetches one small numeric crop if missing. Without `--fetch` the bake is offline.
Cache: ignored `scratch/silverstone-2026/ea-dtm-10m.tif`. The immutable hash and
exact request are in JSON because the service endpoint may later change.
Raw1m and OSTN15 requests were attempted, timed out and left incomplete cache
files intentionally; they are **not used** and are not distributed.

Generated terrain is160×225 samples at10m with no missing pixels and at least180m
margin around all road controls. Display refinement2 interpolates to5m; it adds
no measured information. Road height range11.269m; a circular five-tap filter
changes heights by at most0.186m before the shared builder's gentle filter.

## What the scenery does

Original Three.js geometry supplies the Wing's41 garage bays, shutter slats,
upper glazing/mullions, canopies, race-control tower, angular roof and solar
arrays. Five supported grandstands have stepped decks and individual blue seats.
Copse/Becketts/Stowe/Club runoff patches are estimated and visual only. Sparse
deciduous tree batches suit the former airfield rather than a dense forest.
The Brooklands candidate is omitted because its full footprint fails clearance.

All landmarks search outwards from approximate geographic road anchors. Full
5m footprint grids with a6.6m extra margin check every track branch, rather than
only landmark centres. Runoff/apron cells are individually checked and conform
to ground queries. Placement is deterministic. Parts use256m spatial instance
batches, shared rough materials; seats, shutter detail, panels and secondary
crowns live in a registered high-detail group that can toggle at runtime.
Surfaces currently have no independently sourced aerial texture.

Buildings are illustrative and may be shifted outward by the clearance search;
pit lane is scenery behind the continuous collision boundary. Grandstand roof
and seating dimensions, barrier/kerb runs, width, equal-thirds sectors and runoff
are not measured. 2019 terrain cannot establish 2026 earthworks.

## Integration and validation

Import `circuit` from `src/track/circuits/silverstone.js` and spread it onto the
existing Silverstone layout. Its `detailScenery` replaces the countryside theme;
no Spa barrierStyle is selected. Set the shared terrain fallback to no imagery,
physical ground detail and refinement2. Timing namespace is
`silverstone-metric-ea2022-v1`; old compressed-track records remain intact.
Copy the EA/MIT notices into distributed credits through coordinator-owned files.

`npx vitest run tests/silverstone-geography.test.js`:3 tests pass, numeric source,
length, bounds, road joins, all landmark clearance, tier toggling and a competing
road branch inside a footprint. Scene test budget730 structural instances and
12,382 detailed instances (deterministic test seed; production seed varies).
Standalone local Three.js preview rendered Wing high/low and aerial without
browser errors. Screenshots are retained in ignored
`scratch/silverstone-2026/wing-high.png`, `wing-low.png`, `aerial.png`.
The standalone preview was diagnostic and did not exercise the game physics.

After coordinator integration, run `node scripts/check-silverstone.mjs` with
`BASE_URL` if needed. It checks an entire fixed-step lap, metric length, Wing
presence, browser/HTTP errors and produces integrated high/low and aerial views.
Coordinator integration on port 5199 passes a 129.950s fixed-step lap, keyboard
acceleration/braking/steering, off-track clamping, reset, pause, tier switching,
minimap and timing checks without page/asset errors. The rendered terrain stays
below the road at its centre and both edges. Integrated ground tint is muted
olive; this does not change the measured numeric terrain.

## Width audit follow-up — 2026-10-02

Asphalt now uses 15m, replacing the inherited 13m estimate. The operator's
[2021 GP-circuit article](https://www.silverstone.co.uk/news/cycle-silverstone-and-set-your-lap-time-beatthetrack)
publishes a 15m average; this does not establish each segment's local width.
Timing is `silverstone-metric-ea2022-v1-width-v2`, retaining earlier records under
their old key. Integrated actual terrain-edge, keyboard and full-lap checks pass.
T1 and T18 connected runoff/gravel remain listed in the
[eleven-track audit](width-runoff-audit-2026.md).

## Photo and map review — 2026-10-02

The [source comparison](silverstone-photo-review-2026.md) adds the missing
Hilton Garden Inn, its documented 80m glazed bridge to the Wing, and Escapade's
60 numbered residence units plus The Gallery beside Copse–Maggotts–Becketts.
Operator photos and 2026 venue/resort maps support names, silhouettes and
relative ordering; building dimensions, absolute positions and bridge height
remain estimates. Main silhouettes remain in both quality tiers. Full new
parcels clear every road branch and retained buildings; piers are grounded
individually and the bridge retains at least 7.2m road headroom. Five owned
geometry tests pass and isolated high/low views were inspected after an
error-free 129.833s lap. Road, terrain, width and timing data are preserved.
