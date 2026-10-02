# Bahrain historical Sakhir GP — sources and assumptions

Model target/revision season: 2026. This is the historical 5.412km Sakhir
Grand Prix circuit, not a verified 2026 Sakhir race-day reconstruction.
[F1's current 2026 Bahrain event](https://www.formula1.com/en/racing/2026/bahrain)
is at Sepang, Malaysia. The requested Bahrain International Circuit model stays
at Sakhir. The target-season layout verification flag is false.

The inherited `scratch/bh-2002.geojson` centerline is from
[Tomislav Bacinger's f1-circuits](https://github.com/bacinger/f1-circuits/blob/master/circuits/bh-2002.geojson),
licensed MIT. Acquisition/survey date is unknown. WGS84 longitude/latitude is
projected to EPSG:32639 (UTM 39N), shifted to a local origin and resampled at
approximately 8m without imposing a uniform length correction.

The inherited `scratch/elev-bahrain.json` contains 128 OpenTopoData Mapzen
query elevations. The original query locations are reproduced exactly and
validated against the cache fingerprint `483528e48c08c4a9` before use.
Heights receive median-3 and circular-5 filtering, periodic lap-fraction
interpolation, and a relative origin subtraction; no arcade vertical scaling.
The cache does not retain the component DEM, source acquisition date or
vertical datum. Nominal Mapzen spacing is 1 arc-second (~30m), potentially
interpolated from coarser sources. This is a coarse historical profile, not
surveyed road or surrounding ground. Surrounding terrain is synthetic and
derived from the road heights; no local numeric DTM or imagery is included.

Elevation service: [OpenTopoData Mapzen](https://www.opentopodata.org/datasets/mapzen/).
Tiles distributed by Mapzen/Tilezen. Relevant global provider credits retained:
SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey;
global ETOPO1 terrain data, DOC/NOAA/NESDIS/NCEI, National Centers for
Environmental Information, NESDIS, NOAA, U.S. Department of Commerce.
Exact local component provenance is unknown; these credits do not assert
that every named component was used. Terms/provider attribution:
[Tilezen source notices](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

[Bahrain SLRB's 1m DTM service](https://www.slrb.gov.bh/en/digital-terrain-model)
requires a signed licence and fees. No SLRB data was acquired or redistributed.

All building dimensions/placements, desert ridges, palms, runoff, catch fences,
lighting and seating are original procedural estimates. BIC's
[description of its eight-storey circular tower](https://www.bahraingp.com/blog/news/f1-fans-first-to-witness-bahrains-iconic-bic-tower-in-a-whole-new-light/)
informed its recognisable form; official images, facade video, logos and
architectural assets are not embedded. Neither F1, BIC nor a source agency
endorses this model. Road width, banking, boundaries, start/finish, pit route
and equal-third sector timing remain approximate.

## MIT notice for the inherited centerline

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

2026-10-02 width audit: original uniform 13m estimate corrected to the historical
GP-circuit 14m minimum in the promoter's official 2020 media kit, p10, hosted byFIA:
https://www.fia.com/sites/default/files/02.12.2020_media_kit_sakhirgp_final_media_kit.pdf
The source explicitly lists 14–22m for the 5.412km GP layout; Inner/Outer layout
figures are not substituted. No map/photograph artwork is distributed. Local
2026 widths remain unverified; timing uses a separate width-v2 namespace.

## Primary photo/map comparison — 2026-10-02

[FIA's 10 April 2025 GP map](https://www.fia.com/system/files/decision-document/2025_sakhir_event_-_circuit_map_-_bahrain_2025.pdf)
informed the unchanged GP topology comparison. The
[promoter's 2018 media kit, hosted by FIA](https://www.fia.com/sites/default/files/2018_fia_f1_bahrain_grand_prix_media_kit.pdf)
informed the missing Oasis support-race pit complex. BIC's March 2021 tower
article/photo above informed the original radial sail-canopy replacement.
Reference publication dates differ from the 2026 target; acquisition/survey
scale, architectural dimensions and current support-building footprint remain
unknown. New building dimensions and placement, the roof membrane and concrete
foundations are original code-native visual estimates. Foundations follow the
existing synthetic ground, not newly measured terrain. Photographs/maps are
reference-only; their artwork, branding, videos and textures are not embedded
or redistributed. See `docs/tracks/bahrain-photo-review-2026.md` for comparison.
