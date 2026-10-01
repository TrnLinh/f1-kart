# Silverstone terrain and trace attribution

Contains public sector information licensed under the Open Government Licence v3.0.
© Environment Agency copyright and/or database right 2022. All rights reserved.

- Dataset: EA LIDAR Composite Digital Terrain Model, 1m, 2022 edition.
  https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-digital-terrain-model-dtm-1m
- Licence: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
- Local survey index: F_DTM_P_10720, 18 January–29 March 2019.
- Extracted a bounded numeric WCS crop at 10m spacing, rounded relative heights,
  interpolated road heights and display cells. EPSG:27700 horizontal; Newlyn/ODN
  vertical datum (EPSG:5701). Source hashes and exact queries accompany the JSON.
  Display refinement does not increase the measured resolution.
- Historical centreline: bacinger/f1-circuits, MIT, copyright Tomislav Bacinger.
  https://github.com/bacinger/f1-circuits/blob/master/circuits/gb-1948.geojson
  Projected to metres using a PROJ operation with reported 2m accuracy; acquisition
  date and target-season local road agreement remain unverified.

Wing, stands, solar arrays, runoff and trees are original estimated Three.js
geometry. No aerial imagery or source artwork is redistributed. The 2026 season
is a target, with older terrain and unverified road edges. The full MIT licence
is preserved in the Spa/base source notice above. Implementation and evidence:
docs/tracks/silverstone-2026.md.
