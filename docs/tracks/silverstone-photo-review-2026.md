# Silverstone photo and map review, 2026-10-02

The operator's [2026 venue map](https://www.silverstone.co.uk/sites/default/files/pdf/British%20GT%20Entertainment%20Guide%202026.pdf),
p.2, supports the retained modern GP route and relative locations of the Wing,
hotel, stands and Escapade. It is a British GT visitor map, not a surveyed F1
race-day road-edge drawing. The [official 2026 F1 event](https://www.formula1.com/en/racing/2026/great-britain)
still lists 5.891km; runtime remains 5,890.48m. No road coordinates, EA numeric
terrain, 15m average width, sectors or width-v2 timing namespace changed.

| Primary reference | Observation compared with the old scene | Change |
| --- | --- | --- |
| [Hilton opening and exterior photographs, July 2023](https://stories.hilton.com/releases/hilton-garden-inn-silverstone-debuts-on-the-famous-racetrack) | The trackside hotel outside the Club end of Hamilton Straight was missing. Its facade has repeated room balconies, pale cladding, dark glazing and a rooftop lounge; the operator publishes 197 rooms. | Original procedural hotel with three repeated balcony/window bands, vertical glazed cores and a roof lounge. These identifying shapes remain visible at low quality. The model is not a literal room count or measured building survey. |
| [Silverstone hotel bridge announcement, April 2022](https://www.silverstone.co.uk/news/silverstone-bridges-gap-connect-trackside-hotel-international-conference-and-exhibition-centre) | An 80m steel and glass walkway links the hotel to the Wing over Hamilton Straight. The old scene had no bridge. The operator photo shows a glazed deck and V-shaped supports. | An 80m covered glazed bridge connects to the retained Wing frontage. Individually grounded V piers sit outside every road branch; the underside is at least 7.2m above the nearby retained road samples. Width, elevation, pier details and portal coordinates are estimates. |
| [Escapade British GP resort map, February 2026](https://escapade.silverstone.co.uk/sites/default/files/2026-02/Escapade%20Resort%20Map%20British%20Grand%20Prix%202026.pdf) | The outside of Copse–Maggotts–Becketts was open lawn in the scene. The numbered map shows residence 1 followed by paired track-facing plots 2/3 through 28/29, countryside residences 30–60 behind, and The Gallery toward Becketts. | Added all 60 numbered units as 46 single/paired buildings in these relative rows, plus The Gallery and a terrain-following service road behind the front row. |
| [Escapade residence photographs](https://escapade.silverstone.co.uk/stay) | Residences have pale recessed ground floors, cantilevered timber upper volumes, large track-facing glazing and private terraces. | These source-specific silhouettes and materials replace generic hypothetical towers. Facade timber strips are optional high detail; lower tiers retain both storeys, glazing and terraces. |

The 2026 maps support current names and broad site ordering. They do not supply
georeferenced building corners. New buildings use the existing metric road frame
and deterministic arc-distance anchors; footprints, dimensions, height and most
facade subdivision are authored estimates. The hotel is reserved as an estimated
105m × 30m envelope in the gap between the retained Club and Hamilton stands.
The Gallery sits beside the last front-row plots toward Becketts. The model
preserves those existing stands and the Wing instead of moving established work.
The documented bridge length is separate from these estimated parameters.
The older EA ground cannot establish post-2019 hotel/resort grading; foundations
sample that retained field individually, and no terrain flattening occurs.

Every complete new ground rectangle is checked against the continuous capsule
of every road branch. Buildings also avoid the retained pit/stand envelopes and
each other. Trees and gravel cells reserve the new parcels. Bridge piers have
complete V-arm envelopes outside the road; its deck crosses overhead. Core
geometry uses 180m spatial instance batches; optional mullions, balcony rails
and timber strips register in the existing reversible quality group.

`silverstonePhotoSources` embeds the primary URLs. `silverstonePhotoReview`
exposes full footprints, individually grounded foundations, bridge underside
and residence identifiers. All models are original Three.js geometry. No
operator photo, map artwork, commercial model, branding font or logo is bundled.
Ignored reference caches are used only for comparison.

Five tests pass: three retained geographic acceptance checks plus new tests for
both-tier named landmarks, all 60 units, full road clearance, building separation,
grounded supports and 80m bridge/7m minimum headroom. The isolated browser
checker completes a 129.833s fixed-step lap with no page or asset errors. Hotel,
bridge and resort screenshots were inspected at high and low quality in ignored
`scratch/silverstone-2026`. Its response-only compatibility routes adapt this
retained branch's older Spa-oriented engine; no shared source file changed.
Coordinator integration should run the same checker without `--isolated` and
the combined terrain-edge/manual-driving checks. These are development checks,
not a GPU benchmark or a claim of surveyed architectural accuracy.
