# Singapore 2026 metric night reconstruction

This is a metric historical centerline with a preserved coarse height estimate
and original night scenery. It is **not** a survey of the 2026 race course.
The rendered lap is 4,928.29m versus Formula 1's 4,927m 2026 reference. One game
unit is one metre; no horizontal/vertical game compression is applied.

## Current layout evidence

The [2026 organiser event guide](https://singaporegp.sg/en/event-info/eventguide/general/circuit-park-map/)
is dated 15 September 2026 and links to a
[current circuit map](https://storage.singaporegp.sg/web/2026/circuit-park-map/circuit-park-map-08.jpg)
whose own notice says 10 September 2026. It shows 19 numbered turns and the
straight along Raffles Avenue from T15 to T16, bypassing the former Float loop.
The [organiser's 19 October 2022 announcement](https://singaporegp.sg/en/news/22/2022-updates-to-the-marina-bay-street-circuit/)
explains this 2023 change during NS Square redevelopment. These pages were
verified on 2 October 2026. The local `scratch/sg-2008.geojson` trace **already
contains the current straight**, despite its historical filename. No horizontal
correction or copyrighted map digitisation was necessary or performed.

Formula 1's [2026 schedule](https://www.formula1.com/en/latest/article/formula-1-singapore-airlines-singapore-grand-prix-2026.1OXwlTH5jrpTiZX2Dvg7qE.1OXwlTH5jrpTiZX2Dvg7qE)
states the 4.927km reference length. Matching a broad route and a lap length does
not verify kerbs, widths, barrier runs, the 2025 T14 refinement, the 2026 racing
line, race-day installations or start/finish placement. The configuration keeps
`layoutVerifiedForTargetSeason: false` and presents **Metric trace · coarse
height estimate**. Start line, 9m road width, 3m boundary, kerb runs and equal-third
sectors remain inherited/approximate. There is no functional surveyed pit lane.

The reference JPEG is locally viewable in ignored scratch only. It is neither
committed nor loaded by the game; this work redistributes no Singapore GP / F1
artwork or OneMap imagery, logos or 3D city data.

## Sources, dates and coordinates

- Centerline: [Tomislav Bacinger / f1-circuits](https://github.com/bacinger/f1-circuits),
  `scratch/sg-2008.geojson`, MIT. Exact SHA-256 is in `singapore-2026.json`.
  The local input does not identify a surveyed acquisition date; that date remains
  unknown. GeoJSON coordinates are assumed WGS84 lon/lat, as in the existing bake.
- Horizontal output: EPSG:3414, SVY21 / Singapore TM. The offline script implements
  SLA's published WGS84 Transverse Mercator constants from its
  [Chief Surveyor directive](https://www.sla.gov.sg/qql/slot/u143/Newsroom/Circulars/Land-Survey/CS%20Directive%20V5_0.pdf).
  Its reference-origin and BASE7 positions are tested to 2cm. Local origin is
  E=30,741.992845591m, N=30,341.807218264m; axes are `[E-E0, H-H0, N0-N]`.
- Heights: existing `scratch/elev-singapore.json` from the original
  [Open Topo Data Mapzen service](https://www.opentopodata.org/datasets/mapzen/).
  The exact original 112 queries are recreated before applying any resampling;
  their six-decimal request key must be **514be771eb42e7f6**. Incorrect locations,
  count, stale cache keys or non-finite values abort the offline bake. Original
  raw samples are not overwritten or refetched. SHA-256 and requested coordinates
  are retained in distributed metadata. These samples are about 44m apart.
- Mapzen's nominal grid is about 30m at the equator and may use lower-resolution
  sources. Open Topo Data identifies v1.1 downloaded from AWS in May 2020; this
  is **not** the acquisition date of our inherited cache or underlying observations.
  Neither the original cache acquisition date nor per-sample source IDs/vertical
  datum are available. Local heights **must not be labelled SHD, PLD or surveyed
  road elevations**. They may include city/roof artifacts. The licence/source
  notices for the global Mapzen terrain sources are retained in the track notice.
- SLA's [reference-system page](https://www.sla.gov.sg/regulatory/property-boundaries/survey-reference-system/)
  and [SGEOID09 description](https://app.sla.gov.sg/sirent/About/SGEOID09) distinguish
  surveyed Singapore Height Datum from ellipsoid heights. No SLA height conversion
  has been applied to these unverified Mapzen estimates. No free reusable bounded
  SLA DTM/imagery covering this crop was established. OneMap viewing terms do not
  by themselves provide a reusable city dataset; no OneMap download was used.

## Reproducibility and interpretation

Run `node scripts/bake-singapore.mjs` in the repository root. This is an offline
track-owned bake. It never writes shared layouts or caches and makes no network
requests. It preserves real driving direction, projects the historical trace to
SVY21, and produces 493 controls roughly 10m apart. Those dense controls add curve
fidelity, **not** surveyed terrain detail. The original circular median plus
five-sample mean (~220m window) is preserved; heights are interpolated from those
112 coarse controls and shifted by H0=3.4m. The source filtered range is 24.40m;
the runtime adds its gentle road filter, giving about 24.05m range. These city
heights are estimates, not actual Singapore GP climbing statistics.

`geography` provides metric/source metadata without a terrain raster or imagery.
The shared synthetic field follows the road corridor and fades outward. This
keeps the surface joins coherent but invents no surveyed off-track topography.
The grey urban palette and 4m material grain stay sharp at driving height.

## Original scenery and budgets

The track-owned `singaporeDetail` replaces the compressed legacy `nightcity`
scene. It adds:

- Garage bays, facade frames/glazing, canopies/lit openings and a decorative
  apron inside the northbound pit straight, with supported tiered grandstands.
- Instanced poles, arms and emissive floodlight panels roughly every 27m on
  both sides. There are **zero added dynamic lights**, shadow maps or textures
  from imagery. Existing hemisphere/directional lighting supplies the road light.
- High-tier fence wires/posts, instanced seats/spectators and facade/riser detail.
  A direct Three.js group registered with `qualityGroups` follows live low/high
  switches. Essential landmarks and floodlights remain in both tiers.
- Singapore Flyer near the southeast loop: author-estimated geographic centre
  103.86385°E, 1.28922°N, transformed with the road. The original model uses the
  [operator's dimensions](https://www.singaporeflyer.com/en/fun-facts): 165m height,
  150m diameter and 28 upright capsules, with a slow original rotation animation.
  Its bearing, support/facade detail and exact footprint are estimates.
- Original simplified Marina Bay Sands three towers/SkyPark, two Esplanade domes,
  Fullerton facade, Swissotel cylindrical hotel and Suntec tower silhouettes.
  Positions and all dimensions other than the published Flyer facts are author
  estimates, not licensed or surveyed building footprints. They do not assert
  race-day appearance or reproduce a downloaded 3D city.
- A conservative synthetic bay surface south of the circuit, original window
  pattern, procedural reflections and small clipped promenade palms. The water
  mesh follows the synthetic ground because the inherited urban profile cannot
  establish a defensible flat tide datum. Its shoreline/tide are illustrative;
  no authoritative coastline or hydrological accuracy is claimed.

## Validation and integration

Run Vite for this worktree on port 5216, then `node scripts/check-singapore.mjs`.
The checker intercepts only the browser response for shared `layouts.js` and
injects the owned circuit, so parallel worktrees do not edit shared integration
files. After integration use `SINGAPORE_CHECK_INTEGRATED=1 TRACK_CHECK_URL=http://127.0.0.1:5199 node scripts/check-singapore.mjs`.
The aerial camera alone changes `near` to 5m, so driving settings stay unchanged.

Local validation on 2 October 2026:

- Four meaningful source/CRS/cache/current-straight tests pass.
- Fixed-step full lap 143.933s; 1,643 road samples; rendered length 4,928.29m.
  This arcade/autopilot time is not an F1 performance comparison.
- Actual keyboard acceleration, braking, steering, off-road wall clamp, reset,
  pause/timer freeze, minimap, separate timing namespace and live low/high tiers
  pass. No browser or asset errors.
- Driving screenshots at pits, T1, Raffles, Padang, Esplanade, current straight
  and Flyer, plus aerial/high/low screenshots inspected in ignored scratch.
- Scene has 25 scenery meshes and 6,710 scenery instances, including 28 Flyer capsules.
  Whole-pipeline representative high rendering: 159 calls, 240,243 triangles,
  108 total loaded geometries and 24 textures. This includes shadow/composer
  passes and is **not** a GPU timing, FPS claim or whole-lap worst case.
- Initial shared-engine road-edge height-query difference <=0.152m. Actual
  rendered triangle sampling gives +0.084m maximum intrusion under the old
  no-raster engine. Integration uses the updated synthetic corridor and 4m
  display cells (185,628 vertices). Both outer asphalt edges now stay below the
  road, with maximum ground difference -0.0222m. Full lap, real keyboard input,
  pause/reset, live graphics tiers, timing and asset checks pass on port 5199.

Coordinator integration: import `{ circuit as singaporeCircuit }` from
`./circuits/singapore.js` in `src/track/layouts.js` and spread the export into the
existing Singapore object, retaining its `id/name/country/flag/roadWidth/boundary`.
Add the track notice below to the consolidated runtime attribution text. No shared
file or Spa asset is changed by the Singapore implementation commit. Retain the
branch and worktree until the user explicitly approves their deletion.

## Grandstand orientation follow-up — 2026-10-02

Actual terraces rise away from the racing road and seats face toward it, verified
from instance matrices and high/low views. The 9m uniform width remains unverified
for the current layout: the promoter's 2008 facts give 10–15m for an older circuit.
T1–T3's connected functional escape remains unmodeled. See the source-linked
[eleven-track audit](width-runoff-audit-2026.md).

## Photo-led bayfront follow-up — 2 October 2026

The [2026 organiser map](https://singaporegp.sg/en/event-info/eventguide/general/circuit-park-map/)
was inspected again, including its 10 September notice and explicit statement
that it is not drawn to scale. The current 19-turn Raffles Avenue straight is
retained. The map locates the ArtScience Museum and Helix beside Gate 8/Bayfront;
it supports their broad relationship, not surveyed metric footprints or widths.

The missing **ArtScience Museum** now has an original asymmetric ten-frond white
shell, picture windows, central open oculus, lily-pond ring and ten supports.
The [architect's project and photograph](https://www.safdiearchitects.com/projects/marina-bay-sands-artscience-museum)
establish the ten gallery halls, steel diagrid/columns and waterfront relationship;
the [operator](https://www.marinabaysands.com/museum/about-us.html) confirms the
lotus form and rainwater collection through the atrium. Small panel seams and
support lattice live in the existing high group; the full silhouette remains low.

The missing **Helix Bridge** now has an original curved pedestrian deck, opposite
inner/outer steel spirals, four viewing platforms and grounded supports. Small
braces, glass canopies and emissive marker fittings interpret the
[project architect's photographs and description](https://a61.com.sg/projects/helix-bridge).
The [National Heritage Board](https://www.roots.gov.sg/places/places-landing/Places/landmarks/jubilee-walk/helix-bridge)
gives its 280m headline length. This original curved model is approximately 280m;
its anchor locations, bend, deck elevation and all other dimensions remain
estimates. It creates no road crossing or driveable shortcut. No dynamic light
is added and all essential bridge geometry persists at low graphics.

New author-estimated geographic points use the **same SVY21 origin** as the road.
Source/date/coordinate limits are in `singapore-surroundings-reference-2026.json`.
Architect photos and organiser map are viewed only from ignored
`scratch/singapore-photo-audit-2026/`; no photo pixels, artwork, mesh or city
mapping database is shipped. The inherited height cache, road, prior stand-facing
fix and root-owned width/terrain work remain intact.

Dedicated bayfront tests verify projected anchor consistency and **actual world
vertices** clear every road sample, rather than trusting a placement record.
`node scripts/check-singapore-bayfront.mjs` captures high/low bayfront views and
checks landmark retention/restoration. Set `SINGAPORE_BAYFRONT_INTEGRATED=1` and
`TRACK_CHECK_URL=http://127.0.0.1:5199` for the integrated root. The isolated worker
uses the earlier shared terrain engine, whose known +0.084m road triangle intrusion
is unrelated to this scenery-only change; the coordinator's current terrain and
complete edge checks remain required for integration.

## Grandstand turn-clearance correction

The former 95m stand at lap distance 3490m passed a centre-only clearance check,
but its rotated 98×14m canopy crossed an earlier road branch at 1877.728m
(sample 626). Its roof covered the centreline: the minimum boundary gap was
**−7.5m**. This explains the blocked turn despite the stand facing its intended
Raffles Avenue section correctly.

Grandstand placement now checks the complete canopy envelope against **every
road segment and its full boundary capsule**, with a 1.5m placement margin.
Nearby along-road/side offsets are tried before shortening; all five original
lengths and sides currently fit. The fourth stand moves to anchor 3551.486m,
centre **x −251.993m, z −32.767m**, yaw 2.43847rad, at 12m beyond the local
boundary. The other four retain their placements. The corrected minimum gap of
the actual meshes is **4.938m**, at sample 1170 beneath the fourth canopy edge.

The shifted stand also avoids the steep synthetic upper-street hillside: its
entire estimated footprint spans ground heights 8.624–12.692m, with the seating
floor 0.2m above the maximum. Rear columns individually run from 0.15m below the
local ground query to the canopy; its riser frames meet those columns. Palms and
secondary skyline boxes reserve the moved stand footprint. These remain authored
architectural/placement estimates, not race-day stand positions or surveyed terrain.

`tests/singapore-stand-clearance.test.js` checks **7,736 actual uploaded instance
matrices** for roofs, rows, seats, spectators and supports against all road
segments, checks moved support attachment and nearby scenery, and preserves five
core stands in low graphics. It exercises the retained worker field and the
integrated metric road-corridor height composition. The existing stand-facing,
geography and bayfront checks remain in place; all nine focused Singapore tests
pass. Road coordinates, widths, heights, timing and landmark source data are unchanged.
