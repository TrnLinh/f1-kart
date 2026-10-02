# Suzuka metric terrain and landmark reconstruction

Target season is **2026**, with **layoutVerifiedForTargetSeason: false**.
The historical MIT trace follows the four-wheel figure-eight, but no race-day
road-edge, pit-lane or barrier survey is available in this reconstruction.
The [operator course guide](https://www.suzukacircuit.jp/eng/course_s/)
reports 5.807 km, 18 corners, 10–16m width and 48 permanent pits.
The unscaled source polyline is 5,811.82m; the smoothed Three.js road is 5,805.56m.
The game retains its approximate 11m width and default continuous walls.

The useful bounded official terrain crop contains 42,476 samples at 10m in
EPSG:32653, 2,580 × 1,630m. Source GSI DEM5A tiles at z15 supply 41,983 samples
(98.84%); 493 cells without DEM5A use GSI DEM10B `dem` tiles at z14.
There are 13 requested tiles; exact URLs and SHA-256 hashes are in the JSON.
The runtime grid refines to 5m / 169,059 vertices, interpolating existing values.
Acquisition years are **unknown**. Published heights are orthometric metres
relative to Tokyo Bay mean sea level; the individual tile datum revision epoch
(JGD2011 vs JGD2024) is **unresolved**, not silently labelled as 2026 data.
[GSI describes DEM heights as bare earth, excluding bridges](https://maps.gsi.go.jp/development/hyokochi.html).
[GSI's 2025 datum change](https://www.gsi.go.jp/sokuchikijun/geoid-based_datum.html)
does not establish the epoch of these tile files. Trace longitude/latitude is
assumed WGS84 as historically supplied; no survey transformation is claimed.

Road heights smooth the raster proxy over about 100m, preserving about 40m of
main relief. At the crossover, smoothing independently along the two branches
would give different bare-earth heights at the same position. A local cosine
correction over ±200m aligns the later branch's ground profile with the lower
road; a separate estimated 9m deck lift ramps over ±160m. After engine smoothing,
rendered underside clearance is **7.824m**. Ground remains on the lower branch.
The builder's interpolated lift mask is a near-uniform arc-length approximation;
measured road length and deck/ground checks bound its error here. This is not a
survey of the bridge. The inherited coarse `elev-suzuka.json` cache is **not used**,
so none of its values are assigned to a new request or interpolation fingerprint.

`scenery/suzuka-detail.js` replaces the legacy random funfair. Original geometry
includes an inside pit building with garage bays, upper windows and canopies,
an outside main grandstand with instanced individual seats and roof supports,
a visual pit apron, and spatially batched mixed forest and undergrowth.
Landmark footprints/heights and vegetation locations are estimates.
The [2026 photo review](suzuka-photo-review-2026.md) adds the pit-exit control
tower, oval Center House, elevated paddock connector and permanent team-office
rows. It also adds 48 low-tier garage bays and grade-following hospitality
sections/roof terraces, using operator facility photos and FIA 2026 diagrams
for site relationships. Complete footprint checks include all road branches;
new piers and pit/grandstand columns are grounded individually.
The Circuit Wheel is fixed outside the main straight at approximately
136.541219°E, 34.843351°N; this position is visually estimated from GSI reference
imagery and the [operator park map](https://www.suzukacircuit.jp/park/attraction/images/att_map.jpg).
The [operator attraction page](https://www.suzukacircuit.jp/park/attraction/circuit-wheel/)
reports a highest point about 50m above ground and a 12-minute ride; the original
animated model follows those approximate dimensions/speed. Reference imagery
and the illustrated map remain in ignored scratch only, not distributed assets.
No branding, texture, GLB or Blender scene is imported. Detailed groups are built
in both tiers and registered as actual Groups for reversible live toggling.

Rebuild offline with `uv run --with pyproj scripts/bake-suzuka.py`; `--fetch`
requests only the same bounded tiles and preserves its local scratch caches.
Offline road reconstruction uses the distributable numeric raster. Refreshing
upstream tiles can change hashes; preserve the existing artifact for comparison.
No file deletion or external publishing is part of either command.

Integration: import `circuit` from `src/track/circuits/suzuka.js`, then spread it
into the existing Suzuka layout. Keep default barriers; do not select Spa's.
Append `src/track/data/suzuka-ATTRIBUTION.md` to the coordinator's distributed
source notice. The new timing key is `suzuka-metric-gsi-v1`.

Validation: six acceptance tests cover metre scale, crop/source integrity,
actual smoothed crossover/locator disambiguation, bare earth under the deck,
seam and grades, low-tier landmarks and complete-footprint/support checks.
Both graphics tiers complete a fixed-step **130.450s** lap;
source/console/browser errors are empty. Rendered terrain triangle heights at
the crossover asphalt edges/centre are 23.371, 23.331 and 23.376m against the
lower road's 23.524m. Maximum centreline ground-query difference outside the
bridge is 0.177m. Keyboard acceleration, braking, steering, off-road movement,
reset and pause pass, along with low→high→low visibility switching.
Run `node scripts/check-suzuka.mjs` against worker Vite on port 5204. The checker
injects the owned circuit through a Playwright response route without modifying
shared layout source. Screenshots and validation JSON stay in ignored scratch.
Driving pits, underpass, bridge, esses and overview images were inspected in
both tiers. These checks are development laps, not real Formula 1 performance.
