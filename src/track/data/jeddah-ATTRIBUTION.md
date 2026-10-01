# Jeddah Corniche metric coastal fallback — source notice

Target season: 2026. Source reviewed and acquired: 2026-10-02.

## Historical centerline (MIT)

Source: Tomislav Bacinger, f1-circuits, `circuits/sa-2021.geojson`.
Pinned repository commit: `394d8fbe70ef2c0b0c8d23ff7bee61fa09606055`.
- Source: https://github.com/bacinger/f1-circuits/blob/394d8fbe70ef2c0b0c8d23ff7bee61fa09606055/circuits/sa-2021.geojson
- Licence: https://github.com/bacinger/f1-circuits/blob/394d8fbe70ef2c0b0c8d23ff7bee61fa09606055/LICENSE.md
- Raw input SHA-256: `4500c0f47b9329cc9359d75a397b39c00e4646a318d5c54edbf30d28d59b5df5`
- Licence SHA-256: `f093960027c8ebcc3220000b8316ec29cc6f9149b7625ebad02524bf44ebf2f3`
- Raw input and complete licence are distributed as `jeddah-source-sa-2021.geojson` and `jeddah-source-LICENSE.txt`; the bake rejects changed input hashes.

Transformations: WGS84 geographic coordinates projected to EPSG:32637
(WGS84 / UTM zone 37N), translated to a local metre origin and resampled
every approximately 10m. One game unit is one metre. No correction to the
official length and no arcade compression. The projected closed source
polyline is 6,174.045m; Catmull-Rom road smoothing renders 6,168.751m.
The raw trace uses a historical 2021 venue identifier; its actual acquisition
and update date and agreement with 2026 race-day boundaries are unverified.

## Official factual references (no artwork copied)

- https://www.formula1.com/en/racing/2025/saudi-arabia — official 2025 circuit length 6.174km, 27 corners, Red Sea waterfront and floodlit race setting.
- https://www.formula1.com/en/latest/article/bahrain-and-saudi-arabian-grands-prix-will-not-take-place-in-april.1hnqllVG85RSt8pbFc5Ivx — announcement of 2026-03-14: Saudi Arabian GP did not take place in April 2026.
- https://www.formula1.com/en/racing/2026 — official calendar reviewed 2026-10-02 does not list Saudi Arabia. Jeddah remains the user's requested playable venue. No different venue is substituted and no actual 2026 race layout is claimed.

## Original estimates; no elevation/image/3D city dataset

The road is deliberately flat at arbitrary display height zero. The 20m
synthetic grid contains flat land and a lowered western water cutout; its 10m
rendered subdivision adds no survey detail. No measured vertical datum,
bathymetry, true shoreline, surveyed building outline or road banking is
claimed. The coastline is a visual western offset from the historical road
envelope. Water level is a display estimate.

Pit complex, 31 garage bays, roofed stands, skyline silhouettes, palms,
floodlight masts, catch-fence locations and architectural dimensions are
original procedural estimates for recognisability. They are not digitized
named-building models. No commercial map artwork, aerial imagery or external
3D city is embedded. Concrete/asphalt/paving/wire materials are generated.
Road width, collision corridor, start line, painted kerbs, continuous barriers,
pit route (decorative only), equal-third timing and all race-day fixtures are
approximations. All non-roadside architectural/palm/lamp footprints are
checked against every road branch; fencing is checked against asphalt edges.

## MIT licence retained verbatim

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
