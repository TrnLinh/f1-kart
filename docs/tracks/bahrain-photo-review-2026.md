# Bahrain photographic and map review — 2026-10-02

This pass compares the retained historical Sakhir Grand Prix circuit with primary
operator imagery and FIA maps. It does not establish a 2026 race-day survey.
No reference photograph or map artwork is distributed in the application.

| Reference | Comparison and implemented response |
| --- | --- |
| [FIA Bahrain 2025 circuit map, issued 10 April 2025](https://www.fia.com/system/files/decision-document/2025_sakhir_event_-_circuit_map_-_bahrain_2025.pdf), page 2 | The 15-turn GP topology matches the retained trace. Keep the 5,406.04m rendered centreline, coarse height profile, audited 14m road and existing width-v2 timing namespace. The source lists 5.412km; it does not provide surveyed local road edges. |
| [Promoter's 2018 media kit hosted by FIA](https://www.fia.com/sites/default/files/2018_fia_f1_bahrain_grand_prix_media_kit.pdf), facilities map and circuit description | The Oasis complex includes a separate support-race pit building. Our scene had only the main pit complex. Add a second, estimated 16-bay support building behind the infield grandstand, with glazing, shutters, shade awnings and supporting posts. Its exact footprint, dimensions and present-day condition are unmeasured. |
| [BIC tower illumination article and operator photograph, March 2021](https://www.bahraingp.com/blog/news/f1-fans-first-to-witness-bahrains-iconic-bic-tower-in-a-whole-new-light/) | The eight-storey circular tower and balcony bands were already present. Replace the simple conical cap with an original radial tensile sail canopy with scalloped perimeter. Dimensions and membrane shape are visual estimates; facade videos and commercial artwork are not copied. |

All major landmark platforms now have closed foundations with bottoms following
the synthetic ground at ≤5m intervals. This fixes floating pit slabs and stand
legs without changing the inherited road heights or surrounding heightfield.
Every landmark rectangle is checked against every road-segment capsule, and
actual model vertices must remain within its declared rectangle. That check
also caught and corrected an existing grandstand roof overhang caused by the
order of nonuniform scaling and rotation.

Validation: four Bahrain tests pass, including uneven-ground checks of actual
foundation vertices, complete model envelopes and a crossing-segment clearance
regression. Browser QA covers a complete fixed-step lap, terrain triangles at
both asphalt edges, keyboard controls and live high/low/high switching. Driving,
tower, Oasis and aerial views were inspected in both tiers. Screenshots and
research downloads stay under ignored `scratch/bahrain-photo-review-2026/`.
The scene has 279 meshes, 16,469 instances and four optional local lights.
The road retains its 21.069m coarse height range; no surveyed terrain, image
texture, target-season layout certification or accurate support-building scale
is claimed.
