# Monza metric trace and coarse elevation attribution

Target season: 2026. Generated `monza-2026.json` is based on the unsurveyed
Monza centerline in Tomislav Bacinger's [f1-circuits](https://github.com/bacinger/f1-circuits),
licensed MIT. The inherited WGS84 coordinates were projected to EPSG:32632,
shifted to a local metre origin and resampled at approximately 8m. Dates of
the original trace acquisition and survey are unknown.

Elevations are interpolated from the existing OpenTopoData Mapzen cache after
its exact query-location fingerprint is verified, using median and circular
smoothing and removal of the old arcade vertical scaling. Source acquisition
date, component DEM resolution and vertical datum were not retained in that
cache. This is a coarse composite global DEM profile, not measured local road
or surrounding terrain. Nearby ground, vegetation, pit buildings, grandstands
and the historic banking remnant are authored procedural estimates.

Elevation source: [OpenTopoData Mapzen](https://www.opentopodata.org/datasets/mapzen/),
using open terrain tiles distributed by Mapzen/Tilezen. Relevant European/global
provider credits: Europe terrain data produced using Copernicus data and
information funded by the European Union — EU-DEM layers; global GMTED2010 and
SRTM terrain data courtesy of the U.S. Geological Survey. The inherited cache
does not identify which component provided each elevation; these credits retain
the relevant provider attribution rather than asserting a specific component.
Provider terms and attribution: [Tilezen source notices](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

The 2026-10-02 surrounding-landmark pass uses operator/ACI 2026 maps and
operator photos as reference facts only. Added control tower, suspended podium
and historic flyover meshes are original procedural estimates. Dimensions and
precise positions are not surveyed. Source links and comparisons are documented
in `docs/tracks/monza-photo-review-2026.md`.

No Lombardia terrain, official F1/Monza artwork, commercial imagery or OSM
geometry is redistributed. No source organisation endorses this reconstruction.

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
