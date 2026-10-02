# Monaco metric fallback — sources and changes

Target season: 2026. Research reviewed 2026-10-01. This is a historical trace
with inherited coarse heights and original estimated city geometry. The
historical trace has not been independently matched to 2026 race-day geometry.
No measured local DTM, imagery, building footprint package or licensed 3D city
was obtained. No Formula 1, hotel or casino photographs/artwork are bundled.

Centerline: Tomislav Bacinger, f1-circuits, `circuits/mc-1929.geojson`,
https://github.com/bacinger/f1-circuits/blob/master/circuits/mc-1929.geojson
(MIT, full notice below). The inherited input acquisition date is unknown.
Changes: WGS84 longitude/latitude projected to EPSG:32632, approximately 10m
resampling, origin subtraction, inherited elevation interpolation, and estimated
start-line rotation to Boulevard Albert I. No horizontal or vertical arcade
scale remains. SHA-256 source identity is recorded in monaco-2026.json.

Elevation: 92 existing Mapzen values in the repository's `scratch/elev-monaco.json`.
The bake reconstructs the precise old generator request coordinates and rejects
any mismatch with key `82b20ed9c4cfb0f2`; an equal point count alone is insufficient.
No service request was made in this pass. Actual acquisition date and individual
source contributor/datum for these cached points were not captured by the old
bake and remain unverified. Heights are only a coarse inherited display profile.
A circular median and five-sample moving average retain its climb; the builder
adds its gentle five-tap road filter. The raw request locations and cached values
are retained in the distributable JSON for auditability.

Open Topo Data documents a global one-arc-second Mapzen composite (roughly 30m
nominal at the equator, sometimes interpolated from coarser sources), using
Mapzen v1.1 downloaded May 2020:
https://www.opentopodata.org/datasets/mapzen/
https://www.opentopodata.org/api/
Tilezen documents the composite's v1.1 release as 2017Q4, mixed open source
terrain and coastline/building resampling issues:
https://github.com/tilezen/joerd/blob/master/docs/data-sources.md
Licences/reuse conditions remain those of its contributing terrain providers;
the MIT centreline licence does not apply to elevation data. See the primary
source terms and credits:
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
https://www.mapzen.com/rights/

Terrain-provider notices retained for this regional/global composite:
- Mapzen terrain data, served by Open Topo Data.
- Europe terrain data produced using Copernicus data and information funded
  by the European Union — EU-DEM layers.
- SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey.
- Global ETOPO1 terrain data: DOC/NOAA/NESDIS/NCEI — National Centers for
  Environmental Information, NESDIS, NOAA, U.S. Department of Commerce.

The 105 × 126 synthetic 10m raster is estimated from the inherited road profile;
it is not an acquired terrain product. The estimated harbour polygon cuts the
synthetic ground below an estimated water level. Display cells are 2.5m through
interpolation, which does not add survey detail. The terrain/road corridor blend
is a gameplay adaptation, not surveyed road edges or seawalls. Water outlines,
quays, yachts, street pavements, retaining walls, balconies, windows, building
heights/footprints, tunnel endpoints and cross-section are original
estimates. All scenery is created in project code; no third-party city asset
licence is implied.

The official 2026 Formula 1 circuit guide confirms the 3.337km reference length
and distinctive street-circuit landmarks. It is used for reference facts only:
https://www.formula1.com/en/latest/article/circuit-guide-everything-you-need-to-know-about-the-circuit-de-monaco.vFsmfGHr6RWyLFtxi58wi
The source guide does not establish centimetre-scale edge positions, the
historical trace's exact 2026 validity, or this model's landmark dimensions.

## MIT centreline notice

Copyright (c) 2019-2025 Tomislav Bacinger

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Open Mediterranean and yacht harbour follow-up

Reviewed 2026-10-02. The official
[Port Hercule description](https://www.ports-monaco.com/en/the-ports-of-monaco/port-hercule/)
provided reference position/orientation and 352m main/145m lee breakwater lengths.
An official reference photograph stays in ignored scratch; no photograph or map
pixels are distributed. A Google Maps navigation link is retained in the ocean
JSON, but its interactive map could not be visually loaded during this session.
No Google imagery, elevation, building or proprietary 3D data is bundled.

`monaco-ocean-2026-v2.json` preserves the original road artifact and adds an
estimated open coastline plus synthetic sea-floor depression: 5,535 cells at
-8.4 game metres. This is a visual cutout, not bathymetry. The original shader
renders animated world-space ripples, glints and view-dependent colour without
image textures, connecting Port Hercule to open sea extending 10km east.

The 57 original motor, super, mega and sailing yachts have curved hulls, decks,
cabins, glazing and gentle bob/roll. Rails, radar arches and loungers are graphics
options. Three wooden finger piers, quay walls, breakwaters and entrance beacons
use original estimated placements. All shoreline, berth, fleet, architecture,
width, height, orientation and tidal/sea-level choices remain estimates. Source
facts do not establish a surveyed or race-day harbour model. All 280 marine
structure footprints are checked against every road branch. The road coordinates,
8m width, main climb and original timing namespace remain preserved. That marine
pass retained 300 buildings and the previous ceiling; the following city/tunnel
pass supersedes those scenery components.

## City, tunnel and functional refuge follow-up

Reviewed 2026-10-02. `monaco-landmarks-2026-v3.json` records the primary reference
URLs and original approximate anchors for Casino de Monte-Carlo, Hôtel de Paris,
Café de Paris, Fairmont, Sainte-Dévote Church, Hermitage and Prince's Palace.
Official hotel/casino/church/palace photographs and press kits are reference only;
no photo pixels, building plans or proprietary models are bundled. All landmark
meshes and the facade DataTexture atlas are original project code. The current
city has 1,144 apartments; its cadastral positions, facades and heights are estimates.

`monaco-streets-2026-v3.json` records original estimated tunnel/refuge dimensions.
Reference orientation and named refuge evidence:
- FIA 2026 Monaco Doc7, circuit/emergency maps, pp2/4:
  https://www.fia.com/system/files/decision-document/2026_monaco_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf
- Official 2024 Monaco media kit, map p16:
  https://www.fia.com/sites/default/files/f1_gp_mco_2024_official_media_kit_gb.pdf
- Fairmont official architecture photographs:
  https://www.fairmont.com/en/hotels/monte-carlo/fairmont-monte-carlo.html
No FIA/F1 map artwork or hotel photograph pixels are distributed. The tunnel is
an estimated 338.718m sweep with 240m enclosed core, 12.2m inner width, 4.8m
ceiling and 4.6m rib clearance. These are unmeasured visual estimates. The bounded
Nouvelle Chicane refuge follows original estimated footprints, joins the retained
road heights and supplies matching graphics/physics surfaces. It invalidates
shortcut laps. This is not an exact FIA race-day safety or rejoin reconstruction.

## Photo/map correction and new OSM reference data

Reviewed 2026-10-02. The complete 2026 FIA media kit was rendered locally:
https://www.fia.com/sites/default/files/media_kit_2026_gb_03.06_1.pdf
Operator Casino photographs and the user's aerial chicane photograph are
reference only. No copyrighted photograph or map artwork is redistributed.
The corrected ornate Casino/frontage code, chicane apron, terraced city basements,
paint and original window atlas remain original estimated project geometry.
See `docs/tracks/monaco-photo-review-2026.md` for evidence, geometry and limits.

The three `monaco-reference-2026-osm-*.xml.gz` artifacts are OpenStreetMap data,
© OpenStreetMap contributors, available under the Open Database License 1.0:
https://opendatacommons.org/licenses/odbl/1-0/
https://www.openstreetmap.org/copyright
Their decompressed source hashes are retained in the comparison JSON. The
derived coordinate/frontage data in `monaco-reference-comparison-2026-v4.json`
and `monaco-landmarks-2026-v4.json` carries the same ODbL notice. This data licence
is separate from original procedural mesh code and the original MIT road trace.
The existing v3 artifact remains preserved. The horizontal racing route and its
coarse heights were compared to the mapped streets and remain unchanged.
