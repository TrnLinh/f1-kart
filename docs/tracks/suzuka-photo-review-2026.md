# Suzuka photo and map review, 2026-10-02

The primary [FIA 2026 circuit and pit-lane drawings](https://www.fia.com/system/files/decision-document/2026_japanese_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_battery_containment_area_and_red_zone.pdf)
and [operator course guide](https://www.suzukacircuit.jp/eng/course_s/) support
the retained figure-eight GP route, corner sequence and 5.807km reference.
No road coordinates, GSI field, bridge lift, validated crossover clearance,
width or timing namespace changed. The centreline remains an undated MIT trace
with target-season survey precision unverified; topology comparison alone does
not establish exact current road edges or race-day barriers.

| Primary reference | Observation compared with the old scene | Change |
| --- | --- | --- |
| [Operator paddock facilities, February 2024](https://www.suzukacircuit.jp/gp-office/pdf/suzuka_circuit_Facilities_Paddock.pdf), pp.5,15 | Aerial and pit photos show separate garage, glazed lounge and terrace levels under repeated cantilever roof sections. Scene used one plain 11m block/flat roof and only 32 high-detail garage bays. | Original procedural stepped hospitality floors, eight roof sections and track-facing garage apertures now remain visible in low quality. Grade-following building sections and supports use the retained ground field rather than suspending the downhill end of one long box. |
| [Current operator course guide](https://www.suzukacircuit.jp/eng/course_s/) | Publishes 48 permanent pits. The 2026 FIA pit-lane drawing assigns 55 race garage slots using a different subdivision. | Render 48 permanent-style bays over the retained estimated 260m frontage; no claim that these match 2026 team partitions. Physical spacing is estimated. |
| Operator facilities pp.5,6 | Control tower sits at the first-corner end of the pit building. Oval Center House and rows of single-storey permanent team offices occupy the paddock behind. Center House connects across the paddock to the pit building; section labels 4,500mm clearance below its walkway. | Added a glazed pit-exit control tower, oval Center House, six team-office blocks and a glazed elevated paddock connector. The model uses the documented 4.5m clearance as a floor, independently grounds every new support and reserves its site from trees. |

The facilities PDF is explicitly a **2024 reference**, not a 2026 building survey.
Its photographs support silhouettes, storey relationships and site ordering.
Building coordinates, roofs, dimensions, structural details and ground-floor
levels are authored approximations. The 2024 garage page gives 4.75m × 22m and
3m minimum ceiling height; the current operator guide lists 109m² permanent
pits, so the game does not label that historical section a current survey.
The same aerial supports a paved paddock behind the garages. Its estimated
extent follows the existing terrain in small cells, each checked against all
road branches; parking marks are optional detail. No terrain flattening occurs.

Complete pit and grandstand roof envelopes and all new building rectangles
are checked against every road-segment capsule, including both crossover
branches. New piers and existing grandstand/pit support columns sample ground
at their own world positions. The main grandstand, Circuit Wheel and the
existing GSI terrain/road/crossover reconstruction are retained. Optional
mullions register in the existing detail group; low→high→low remains reversible.

`suzukaPhotoSources` embeds the reference URLs. `suzukaPhotoReview` exposes new
footprints, grounded supports and connector underside; pit/stand group metadata
exposes their envelopes and supports. No reference map/photo, logo, font or
commercial model is redistributed. All new geometry is authored procedurally.

Six tests pass: the four prior geographical/crossover acceptance checks plus
new tests for source-specific landmarks, 48 road-facing low-tier bays, full
ground envelopes and grounded supports. Both browser tiers complete 130.450s
development laps, with unchanged 7.824m crossover underside clearance and
0.176m maximum terrain/road centreline join error. Manual controls, reset, pause
and quality toggling pass with zero page/asset errors. Driving and paddock-view
screenshots remain in ignored scratch; these checks are not a GPU benchmark.
