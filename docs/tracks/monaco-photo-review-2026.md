# Monaco photo, layout and surroundings review

Reviewed 2 October 2026, following the user's Casino Square, chicane and menu screenshots.

The complete [2026 FIA media kit](https://www.fia.com/sites/default/files/media_kit_2026_gb_03.06_1.pdf)
was downloaded and rendered locally; its photographer map, PDF page 13, identifies
Casino/Massenet, the tunnel and Nouvelle Chicane in the surrounding streets.
The earlier interrupted download remains in ignored scratch and was not used.
The user's aerial chicane reference and the [casino operator's photographs](https://www.montecarlosbm.com/en/casino-monaco/casino-monte-carlo)
guided original architecture and the compact paved junction. Reference pixels
and map artwork are not redistributed.

## Layout comparison

Pinned [OSM Circuit de Monaco relation 148194](https://www.openstreetmap.org/relation/148194)
v61 and associated road nodes were projected into the existing EPSG:32632 frame.
Seven named ways around Casino/Spélugues have source vertices within 0.129–1.735m
of the current roughly 3m samples. Nouvelle Chicane way 1081401613 has a maximum
2.504m distance. Sampling itself contributes up to roughly1.5m. These comparisons
support retaining the horizontal racing route, its 3321.237m rendered length,
coarse height profile and timing namespace. They do not verify surveyed road
edges, local widths or race-day kerbs.

## Casino and square

The old Casino anchor was 50.94m east of the mapped amenity/entrance point; that
point is not the building centroid. [Building way 161769674](https://www.openstreetmap.org/way/161769674)
includes the attached northeast wing. Its northwest frontage has outward normal
(-0.75297,-0.65805). The simplified main facade now follows that direction, with
a body centre offset behind the mapped frontage and an envelope reduced from
82×46m to 42×36m to fit the main entrance pavilion clear of every road branch.
This is an architectural interpretation, not an extracted complete building plan.

Original paired mosaic domes, carved clock pediment, columns, arched windows,
balustrades, side facades and entrance lettering replace the blank side wall.
Essential architecture persists at low graphics. Actual world vertices fit the
48×52m reserved envelope; their minimum road-boundary clearance is 7.97m. A ray
from the road beside the mapped square reaches the Casino before another building.
[Café de Paris](https://www.openstreetmap.org/way/157719654) moves to its mapped
outer-building centroid. The square's reservation and planting move with the
mapped forecourt, so generic apartments no longer fill that space.

## Nouvelle Chicane

The former elongated basin becomes a compact convex 87×42m paved apron with short
0.65m protection blocks, a tyre bundle, plain race-colour panel and guidance paint.
Its estimated wall opening spans 1984.334–2070.334m on the incoming road's north side.
Original road texture remains visible through the join. Paving and physics use
the same retained road-conforming height function.

The synthetic ground is lowered around the urban terrace. Twelve original
basement/frontage masses replace the bare raster hillside between the apron and
the preserved uphill street. Their placement and heights remain estimates;
complete reservations clear every racing branch and every escape polygon edge.
The upper street remains steep because its original coarse elevation is retained.
This is not a measured city terrain or exact FIA safety-area reconstruction.

Actual driving checks enter the apron from the road, stop inside its outer wall,
rejoin, prevent nose penetration, preserve invalidity after reset, reject an
invalid saved lap and start a valid next lap. Maximum floor/query mismatch is 0m.
The tunnel sweep/camera, ocean and 57-yacht fleet remain intact.

## Evidence and licences

Original procedural mesh code remains under the project's code licence.
The three new `monaco-reference-2026-osm-*.xml.gz` files pin the complete route,
Casino building and square objects. Their decompressed SHA256 values and the
comparison are in `monaco-reference-comparison-2026-v4.json`.
OSM data and derived coordinate data are © OpenStreetMap contributors, available
under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), with
[OSM attribution and copyright information](https://www.openstreetmap.org/copyright).
The v3 source artifact remains preserved; v4 contains the corrected anchors.

Current visual/driving reports: `scratch/monaco-casino-v4/`. Run
`node scripts/check-monaco-streets.mjs` and the combined track checks against
the integrated root. Dimensions not established by a source remain estimates.
