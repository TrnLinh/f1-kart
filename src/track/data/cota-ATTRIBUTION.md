## Circuit of the Americas / United States GP (2026 target)

**Centreline.** Copyright (c) 2019–2025 Tomislav Bacinger. MIT licence,
complete notice distributed in `cota-centerline-LICENSE.txt`. Source:
https://github.com/bacinger/f1-circuits/blob/394d8fbe70ef2c0b0c8d23ff7bee61fa09606055/circuits/us-2012.geojson
The commit-pinned raw input is `cota-centerline-source.geojson`; geometry is
undated, and 2012 refers to the circuit's opening year. It is projected from
WGS84 longitude/latitude to EPSG:32614, uniformly resampled at ≤12m, retains
original winding/approximate start, and uses measured terrain heights with a
short five-tap filter. No length compression is applied.

**Terrain.** Map services and data available from U.S. Geological Survey,
National Geospatial Program. US Government public domain; primary terms:
https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map
Numeric service:
https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer
Locked source raster 114911: USGS one meter x63y334 TX Central B1 2017;
service index reports acquisition **2017-01-28 to 2017-03-22**, publication
2020-03-30, NAVD88 orthometric metres. `/114911/info` confirms native EPSG:26914
(NAD83 / UTM14N), 1m cells. The service, acquired 2026-10-02, exported a bounded
2420×1660m numeric F32 crop to EPSG:32614 at 10m, bilinearly resampling the 1m source.
`cota-usgs-dtm-10m.tif` is the complete small raw crop; catalogue response is
losslessly distributed in `cota-usgs-source-metadata.json.gz` and native raster
metadata in `cota-usgs-raster-info.json`. Export parameters, bounds and SHA256
fingerprints are recorded in `cota-2026.json`. The mesh interpolates to 5m,
adding no survey detail. Heights are relative to H0=150m NAVD88. Historic terrain
does not establish the 2026 road surface or earthworks.

**Reference only.** Formula 1's official 2026 event page lists 5513m and the
October 25 race: https://www.formula1.com/en/racing/2026/united-states
The reviewed 2025 FIA map supports the recognizable twenty-turn routing;
no FIA map artwork is redistributed. Exact 2026 road edges, kerbs, barriers,
pit lane and sector positions remain unverified.

**Original scenery.** The observation tower, red tube veil/stage canopy,
helical stairs, pit facade/garage bays, supported stands, seats, Texas oak
clusters and coloured runoff are original parametric geometry. They are
estimated representations, with no copied architect models, imagery or textures.
Architect's reference: https://www.mirorivera.com/observation-tower
The published 251ft overall height and 230ft viewing deck guide proportions;
landmark anchors, dimensions and detail are approximate. Coloured runoff and
14m uniform asphalt width are estimates. No aerial imagery is distributed.
