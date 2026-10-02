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

2026-10-02 width audit: original uniform 13m estimate corrected to 15m, the
published GP-circuit average in the operator's 2021 article:
https://www.silverstone.co.uk/news/cycle-silverstone-and-set-your-lap-time-beatthetrack
No article artwork or local surveyed edge data is bundled. Local widths remain
unverified; timing uses a separate width-v2 namespace.

2026-10-02 photo review: original procedural Hilton Garden Inn, its glazed
hotel–Wing bridge, Escapade residences and The Gallery use these primary
references for visual comparison only:
- 2026 Silverstone venue map, p.2 (British GT visitor map, not surveyed F1 edges):
  https://www.silverstone.co.uk/sites/default/files/pdf/British%20GT%20Entertainment%20Guide%202026.pdf
- Hilton exterior/197-room opening article, July 2023:
  https://stories.hilton.com/releases/hilton-garden-inn-silverstone-debuts-on-the-famous-racetrack
- Silverstone bridge article, April 2022, documents 80m length:
  https://www.silverstone.co.uk/news/silverstone-bridges-gap-connect-trackside-hotel-international-conference-and-exhibition-centre
- Escapade British GP resort map, February 2026, numbered units 1–60:
  https://escapade.silverstone.co.uk/sites/default/files/2026-02/Escapade%20Resort%20Map%20British%20Grand%20Prix%202026.pdf
- Operator residence photographs:
  https://escapade.silverstone.co.uk/stay
No photographs, map artwork, logo, font or external model is redistributed.
Building dimensions, coordinate placement, most facade details and bridge
width/height are estimates; the 80m bridge length is explicitly sourced.
See docs/tracks/silverstone-photo-review-2026.md for comparison and validation.
