# Sakhir and Lusail: outside the race corridor

These real race and venue photographs inform the architecture, lighting and
terrain beyond the walls. See the [onboard comparison](onboard-environments.md)
for the race footage, driver-height views and sector-by-sector edge paint.
Only original procedural geometry, colours and small generated textures go into
the game. No reference image, logo, video frame or architectural mesh is shipped.

## Bahrain International Circuit

- [BIC's 13 April 2025 race gallery](https://www.bahraingp.com/blog/gallery/formula-1-race-13-april-2025/):
  [02](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132055/f1-race-20250413-gallery-02-640x480.jpg)
  and [17](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132145/f1-race-20250413-gallery-17-640x480.jpg)
  show a steep, broken ochre rock face very close behind the barriers, with
  patches of warm light at its foot. [13](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132130/f1-race-20250413-gallery-13-640x480.jpg)
  shows successive rows of compact, vertically stacked floodlight clusters;
  [14](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132134/f1-race-20250413-gallery-14-640x480.jpg)
  shows the lit roof over the crowd. [15](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132138/f1-race-20250413-gallery-15-640x480.jpg)
  and [16](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/04/15132141/f1-race-20250413-gallery-16-640x480.jpg)
  show the scale changes over the crest and much wider coloured escape areas
  than are available inside several game walls. Those playable surfaces are unchanged.
- [BIC stand detail](https://d3ie7ogstrup9y.cloudfront.net/wp-content/uploads/2025/03/26134727/f1soldout-20250326-2-640x480.jpg)
  shows exposed triangular framing and a densely occupied, shaded rake.
  [Dany Eid's overhead views](https://danyeidphotography.com/bahrain-international-circuit)
  (especially [DJI_0914](https://images.squarespace-cdn.com/content/v1/5a05744df9a61edf3ca242a2/1672678740969-IW58G5M0XO7CXJ9ZRWY0/DJI_0914-copy.jpg))
  show repeated white roof bays, dark paving and low terrain beyond. The
  [operator's stand descriptions](https://www.bahraingp.com/blog/events/f1-2027/)
  and [spectator guide](https://www.grandprixgrandtours.com/bahrain-circuit-guide/)
  inform the University group on the T2–3 exit, inner straight viewing and the
  companion Victory stand before the final turn. Roof shape, height and
  occupancy are interpretations, not claimed seat plans.
- [Darren Heath, *Desert lights*](https://www.darrenheath.com/blog/desert-lights)
  describes illuminated rock faces and a red-and-white flag field on the run
  to T4. Two rows of folded cloth and lit poles lead into the authored rock
  cuts. The photographs do **not** locate each rock face: T4, the T5–6
  descent, infield benches, T12–13 and the distant ridgelines are art
  direction based on the existing coarse elevations. The stepped rock,
  narrow maintenance strips and warmer patches of light are mesh and colour
  detail; there is no change to the terrain height function.

## Lusail International Circuit

- [Focus Design Partners' project account and gallery](https://fdpme.com/projects/lusail-international-circuit):
  the [aerial of T1](https://cdn.prod.website-files.com/697e040e00eff1ea73b85774/6a35635256503ded12b6e327_COVER.jpg)
  shows a large circular canopy, smaller shade trees and planting inside
  the bend, as well as maroon, blue, green and turquoise ground treatments.
  [The building at night](https://cdn.prod.website-files.com/697e040e00eff1ea73b85774/6a356316f6dadd93fcb89720_Lusail-International-Circuit4.jpg)
  and [plaza](https://cdn.prod.website-files.com/697e040e00eff1ea73b85774/6a356327c8be389a8099bbbe_Lusail-International-Circuit5.jpg)
  show warm lighting beneath branching openwork. The original game pavilion
  has staggered glazed levels and a radial lattice. The uninterrupted 41 m
  corridor, existing masts and palms push it **back along the approach**
  (352 m from the timing line, right), not directly onto the real apex.
- The operator's [North](https://www.lcsc.qa/ticket/north-grandstand-3-day),
  [T2](https://www.lcsc.qa/ticket/t2-grandstand-3-day) and
  [T16](https://www.lcsc.qa/ticket/t16-grandstand-3-day) pages include
  seating diagrams and race photographs:
  [North view](https://www.lcsc.qa/sites/default/files/2025-11/2S2A0905.JPG),
  [T2 bank](https://www.lcsc.qa/sites/default/files/2025-11/0E5A9613.JPG),
  [T16 against the night sky](https://www.lcsc.qa/sites/default/files/2025-11/0E5A2068_0.JPG).
  Their open, steep silhouettes and scattered lights inform the spectator
  banks. T2 is tucked onto the exit to fit the game wall. T3 is inferred
  from the [2025 F1 fan guide](https://www.formula1.com/en/latest/article/speed-desert-and-doha-the-ultimate-fan-guide-to-the-qatar-grand-prix.7pVRowHi0gVBHEROf7d9B0),
  which also shows stacked light heads and saturated paint in the
  [trackside montage](https://media.formula1.com/image/upload/ar_16:9,c_fill,g_south/c_lfill,w_3392/q_auto/v1740000001/fom-website/2025/Lifestyle/Fan%20Guide%20to%20X/Qatar/fanguide_photospots_4way_720.webp).
- The [operator's general-admission photograph](https://www.lcsc.qa/sites/default/files/2025-11/General%20Admission_main%20image.jpg)
  shows low planting with lit paths and steps. The [night aerial](https://cdn.prod.website-files.com/697e040e00eff1ea73b85774/6a356483c99c06ed165f9555_Lusail-International-Circuit16.jpg)
  shows a bright ribbon surrounded by darker open land, service roads and
  parking lights, not a wall of towers. The added forebank beside the
  existing hill, low perimeter strips and amber lamps interpret this contrast.
  The abstract colour bands on the T4–15 outer banks echo the race palette
  **outside** the playable gravel. Their inclination, colours and positions
  are invented, not a claim that painted spectator banks occupy those corners.

## Placement and cost

`addDesertEnvironments(ctx)` runs after the local detail builder. It reads
the existing frames, projects complete candidate rectangles against every
road segment (larger of both wall distances, nominal corridor and pit apron,
plus 3 m), and excludes existing landmark rectangles, palm crowns, light
arrays, Sakhir dunes and previously accepted sites. A blocked site is omitted.
No changes are made to samples, collisions, widths, lap timing or saved data.
No extra asset requests, animation callbacks or real-time lights are needed.

With the shipped layouts and width profile, the incremental scene counts are:

| Circuit | Low draws / triangles | High draws / triangles | Added track lamp banks |
| --- | ---: | ---: | ---: |
| Sakhir | 5 / 23,214 | 9 / 33,486 | 97 |
| Lusail | 5 / 28,152 | 9 / 50,376 | 176 |

These are geometry counts before culling, not frame-time measurements.
High adds fine framing, phone lights, fixture detail and additive light
scatter; silhouettes and base lighting remain on low. `npm test -- tests/desert-environments.test.js`
checks the actual transformed primitives against their complete reservations,
road and landmark separation, asymmetric-wall and long-segment regressions,
quality visibility, and budgets. Useful chase inspection stations on these
splines: Bahrain 720, 975, 1,300, 3,890 m; Qatar 225, 735, 3,470, 4,590 m.
