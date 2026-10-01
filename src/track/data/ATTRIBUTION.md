# Spa geographic pilot — sources and changes

Target: Spa-Francorchamps, 2026. Source verification and acquisition: 2026-10-01.

| Data | Source | Licence | Changes |
| --- | --- | --- | --- |
| Centerline | [Tomislav Bacinger, f1-circuits](https://github.com/bacinger/f1-circuits), `scratch/be-1925.geojson` | MIT; notice below | Projected to EPSG:3812, resampled at approximately 10m, terrain heights added. No horizontal or vertical compression. |
| Terrain | [Service public de Wallonie (SPW), MNT 50cm 2021–2022](https://geoportail.wallonie.be/catalogue/a004e570-99d6-4fe5-b83d-49b774409278.html) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Numeric elevations queried from the official raster service on a 10m grid; cropped, shifted to a local origin, rounded to 0.01m. Road queries use approximately 10m spacing and a circular three-point median. The displayed ground blends into the road corridor. |
| Orthophotography | [SPW, Orthophotos 2026 Printemps](https://geoportail.wallonie.be/catalogue/0757bc5d-d918-47f4-8e70-8600c9286be5.html) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | March–April 2026 acquisition; cropped and reprojected by the official service to EPSG:3812, 1m/pixel JPEG export. Conservative colour masking supports procedural tree placement. |
| Landmark outlines | Same SPW imagery | CC BY 4.0 for derived outlines | Approximate roof outlines manually traced at 1m/pixel; simplified Blender models. Heights, terraces, glazing, and facade details are estimates. |
| Reference lap length | [Formula 1, Belgian GP 2026](https://www.formula1.com/en/racing/2026/belgium) | Reference facts only | The official 7.004km is used for comparison; no F1 artwork is redistributed. |

The runtime shows the SPW credit and links to the distributed
`public/track-data-attribution.txt` notice. Retain this file and the source metadata in
`spa-2026.json` when distributing the derived assets. The files are unofficial;
the source organisations do not endorse this game.

## Coordinates and acquisition

- Horizontal CRS: EPSG:3812, ETRS89 / Belgian Lambert 2008. Vertical reference:
  EPSG:5710, Belgian DNG/TAW height. One game unit is one metre.
- Easting origin: 763376.4336392051m. Northing origin: 627166.9724040936m.
  Height origin: 350m. Three.js axes are east, up, south: `[E-E0, H-350, N0-N]`.
- Blender axes are `[x, -z, y]`; its glTF exporter converts back to the game axes.
- Numeric terrain bounds: `[762720, 625030, 764600, 627690]` in EPSG:3812.
  189 columns × 267 rows, north to south, sampled every 10m.
- Image bounds: `[762725, 625036, 764598, 627684]`; 1873 × 2648 pixels.
  The complete Spa circuit is covered. The bake records SHA-256 hashes for
  the input centerline and cropped image.
- Elevation endpoint:
  `https://geoservices.wallonie.be/arcgis/rest/services/RELIEF/WALLONIE_MNT_2021_2022/MapServer/identify`.
  Multipoint requests retain numeric pixel values and returned coordinates;
  the bake rejects missing, reordered, partial, or non-finite results.
- Imagery endpoint:
  `https://geoservices.wallonie.be/arcgis/rest/services/IMAGERIE/ORTHO_2026_PRINTEMPS/MapServer/export`.
- Coordinate-fingerprinted request caches live in ignored `scratch/spa-2026/`.
  The distributable derived terrain and road are committed in `spa-2026.json`.

The upstream terrain's 0.5m cell size is distinct from this pilot's 10m grid
and does not establish survey accuracy of the road. The terrain excludes
bridges and buildings. It predates later resurfacing and earthworks. Aerial
imagery establishes the spring 2026 appearance, not every race-day installation.
Kerb runs, 12m road width, continuous barriers, start/finish, and equal-third
sector timing still use approximate or inherited geometry.

## Trackside detail pass

The source image and numeric bake remain intact. At driving height, the runtime
uses `spa-surface-2026.jpg`, an approximate, colour-classified derivative of the
same SPW image, with procedural ground grain tiled every four metres. At aerial
height it blends back to the original orthophoto. Colours indicate visual
surface types heuristically; they are not surveyed land-cover boundaries.
The display terrain interpolates the existing grid into five-metre cells.
The road applies a circular five-tap binomial height filter; the maximum change
to a baked control point is 0.131m, while the 102m overall range is retained.

`spa-landmarks-detail-v2.glb` adds estimated garage bays, window frames, canopies,
grandstand columns, beams, risers, and seats to the same derived roof outlines.
The editable scene is `assets/spa-2026-detail-v2.blend`; the original pilot assets
are preserved. Mixed trees and undergrowth are procedural. Folded Armco, catch
fences and braking boards use approximate placement around the existing
gameplay boundary, rather than verified 2026 race-day installation plans.

## Centerline licence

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
