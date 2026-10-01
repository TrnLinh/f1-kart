# Singapore metric night reconstruction — attribution

Target season 2026. References verified 2026-10-02. Source input capture dates,
per-sample source IDs and the inherited height datum are unknown. These are a
metric historical trace and estimated coarse heights, not a 2026 road survey.

Centerline: Tomislav Bacinger, f1-circuits, MIT.
https://github.com/bacinger/f1-circuits
Input `scratch/sg-2008.geojson`; reversed to real driving direction, projected to
SVY21 / Singapore TM (EPSG:3414), densified to approximately 10m control spacing,
shifted to a local origin. No horizontal compression or horizontal corrections.
Input SHA-256, geographic origin and all transformations are in singapore-2026.json.

Coarse elevation estimates: existing Open Topo Data / Mapzen v1.1 cache.
https://www.opentopodata.org/datasets/mapzen/
Mapzen attribution and source notices:
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
SRTM / GMTED2010 global terrain data courtesy of the U.S. Geological Survey.
Global ETOPO1 terrain data: DOC/NOAA/NESDIS/NCEI, National Centers for Environmental
Information, NESDIS, NOAA, U.S. Department of Commerce. U.S. Government material
is not subject to copyright protection in the United States. No endorsement.
The inherited mixed-source cache does not identify individual source tiles;
these notices are preserved for the global source families, not a claim that
all three contributed to each sample. Open Topo Data states Mapzen v1.1 was
downloaded from AWS in May 2020; that is not an observation/acquisition date.
Only the exact original 112 query locations are reused (key 514be771eb42e7f6).
A circular three-point median and five-point mean are preserved; the profile is
interpolated to dense road controls and height-shifted by 3.4m. The runtime adds
its gentle five-tap road filter. Off-road terrain, heights, shoreline and water
levels are synthetic/estimated. Heights are NOT Singapore Height Datum/PLD.

Original code-native skyline, pit/stand detail, window patterns, vegetation,
reflective water appearance and light fixtures were authored for this game.
Building positions, footprints, silhouettes and most heights are estimates.
The Singapore Flyer operator's public facts informed a simplified original
165m-high, 150m-diameter wheel with 28 capsules:
https://www.singaporeflyer.com/en/fun-facts

Singapore GP's official September 2026 circuit map and 2022 layout announcement
were viewed for current-layout facts only. F1's 2026 schedule supplied the 4927m
reference distance. No organiser/F1 artwork, OneMap/SLA imagery or 3D city model
is embedded or redistributed. Primary evidence URLs and dates are in the JSON
and docs/tracks/singapore-2026.md. Race-day road widths, kerbs, barriers, corner
refinements, timing lines and all off-track scenery remain approximate.

## MIT centerline notice (retain when distributing)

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
