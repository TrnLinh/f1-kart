# Suzuka source notices

Created by editing GSI Tiles (elevation tiles, Fundamental Geospatial Data
Digital Elevation Model). Source: [GSI elevation tile specification](https://maps.gsi.go.jp/development/demtile.html),
[GSI DEM source/accuracy definitions](https://maps.gsi.go.jp/development/hyokochi.html).
Retrieved 2026-10-02. Each requested URL and SHA-256 is embedded in `suzuka-2026.json`.
The 259 × 164 numeric grid resamples the published DEM5A z15 pixels to 10m;
493 no-data positions use the published DEM10B `dem` z14 tiles.
[GSI Website Terms of Use](https://www.gsi.go.jp/ENGLISH/page_e30286.html)
apply the [Public Data License 1.0](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0)
with source citation and modification notices. This derivative was made by the
F1 Kart project and is not an official GSI product. No aerial imagery is distributed.

The historical centreline `scratch/jp-1962.geojson` is from
[Tomislav Bacinger's f1-circuits](https://github.com/bacinger/f1-circuits).
It is projected into WGS84 / UTM zone 53N, resampled at approximately 20m without
horizontal compression, and assigned smoothed DEM heights plus an estimated
bridge. This is not a surveyed or verified 2026 road layout.

The 2026-10-02 surrounding-landmark pass references the operator's February
2024 paddock facilities photos/sections and current course guide, together with
FIA's 2026 circuit/pit-lane drawings. Reference facts establish broad site
relationships; landmark positions and dimensions remain estimates. All added
architecture is original procedural geometry. No reference image or drawing
is redistributed. Links and precision notes: `docs/tracks/suzuka-photo-review-2026.md`.

Copyright (c) 2019-2025 Tomislav Bacinger

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
