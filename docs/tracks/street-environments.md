# Street environments: Monaco, Singapore and Jeddah

The photographs below inform the architecture and planting. The separate
[onboard comparison](onboard-environments.md) covers the driver-height views,
barriers, kerbs and edge markings. No reference image, logo, video, map
artwork or third-party model from this study is packaged with the game.
The meshes and window textures are procedural; the broad-canopy trees reuse
the project's own foliage render.

## Monaco

- [Official race-hub harbour photograph](https://media.formula1.com/image/upload/c_lfill,w_1440/q_auto/v1740000001/content/dam/fom-website/2018-redesign-assets/Racehub%20header%20images%2016x9/Monaco.webp):
  a compressed view down the waterfront, spectators above the road, broad,
  high crowns on slender tree trunks and a dense strip of white fabric and
  yacht decks. [Race-day view across the quay](https://monacograndprix.com/wp-content/uploads/2025/11/1714379293beaurivage10.jpg)
  shows how close those decks and sunshades appear behind the barriers.
- The [Beau Rivage gallery](https://monacograndprix.com/views-beau-rivage-vip-terrace/)
  includes [this view across the port](https://monacograndprix.com/wp-content/uploads/2025/11/1714379294beaurivage16.jpg).
  Dark recessed glazing alternates with pale continuous projecting floor
  edges. Groups of yellow, cream and blue shades cover different fractions
  of the balconies. A row of small white peaks runs along the waterfront.
  [The climb](https://monacograndprix.com/wp-content/uploads/2025/11/1714379292beaurivage4.jpg)
  and [wider waterfront](https://monacograndprix.com/wp-content/uploads/2025/11/1714379291beaurivage.jpg)
  also show the repeated canopy profile and gaps between tree groups.

The new loggias are fitted to the existing anonymous street and terrace
buildings, not to the Casino or hotel landmarks. Their storeys follow the
game's existing 3.45 m rhythm. Door divisions, shade colours, reveal depths
and the number of stalls and spectators are estimates. The narrow chicane
frontages receive inset glazing only. The tents and umbrella-like treetops
are an interpretation of the landward edge, not a measured berth plan.

## Singapore

The [organiser's gallery](https://singaporegp.sg/en/fanzone/media/photos/),
5 October 2025:

- [Spectator sightline along the track](https://storage.singaporegp.sg/web/gallery/2025-10-05/SGP2025_Day3highlights_DWY_5466.jpg)
  and [pit straight after track closure](https://storage.singaporegp.sg/web/gallery/2025-10-05/SGP2025_Day3highlights_DB1_0113.jpg):
  white lights repeat much more closely than the uprights. A thin lattice
  connects them along the road. The towers behind are mostly dark, with
  patches of lit windows and thin, sometimes blue, roof and edge lighting.
- [Padang crowd and skyline](https://storage.singaporegp.sg/web/gallery/2025-10-05/SGP2025_Day3highlights_AH2_2976.jpg)
  and [promenade at dusk](https://storage.singaporegp.sg/web/gallery/2025-10-05/SGP2025_Day3highlights_AH2_9841.jpg):
  several different roof heights overlap beyond a strip of trees, warm
  openings, small coloured canopies and lights at the bases of trees.

Truss links follow the existing mast locations, omitting unsafe chords.
The extra towers fill the previously open southwest backdrop and selected
street approaches. Their footprints, crown profiles, illuminated rooms,
the kiosk rows and tree spacing are invented, not matched to named tenants,
2026 installations or a survey. The existing bayfront models are retained.

## Jeddah

- John Thomson's [2025 trackside photographs](https://john-gwen.com/john-thomson-photography/jeddah-formula-1-2025/):
  [on the pit straight](https://john-gwen.com/wp-content/gallery/jeddah-f1-2025/JST33-scaled.jpg)
  closely spaced white uprights and floodlights contrast with violet edges
  and a tall silhouette down the street. [Behind the fan area](https://john-gwen.com/wp-content/gallery/jeddah-f1-2025/JST35-scaled.jpg)
  pale residential frames enclose dark bays with occasional warm and blue
  windows. These are event scenes with pedestrians, not driver-eye onboards.
- [Official race-hub aerial](https://media.formula1.com/image/upload/c_lfill,w_1440/q_auto/v1740000001/content/dam/fom-website/2018-redesign-assets/Racehub%20header%20images%2016x9/Saudi_Arabia.webp):
  the bright built-up inland edge contrasts with the low, open coastline.
  The waterside landscaping has clusters of palms. The fireworks and
  temporary show effects are not modelled.
- The [destination guide](https://www.formula1.com/en/latest/article/destination-guide-where-f1-fans-can-eat-visit-and-stay-when-they-visit-for.5FGcY1FDSMSe5qO2k5tQHz)
  and its [Al Rahmah waterfront photograph](https://media.formula1.com/image/upload/c_lfill,w_3392/q_auto/v1740000001/Mosque.webp)
  show repeated white arches, a raised platform, shallow blue-green dome and
  stepped minaret. This is a shore photograph, not a race view. The
  [Wikidata location](https://www.wikidata.org/wiki/Q12242734) places the
  building near the northern loop. The model's centre (−184, −1068) and
  dimensions are approximate, fitted to the game's synthetic shore between
  the road and the existing marina. No measured shoreline is implied.

The forecourt lighting is a separate row outside the pit reservation.
The hospitality galleries, inland apartment rhythm and palm lighting are
visual estimates, not a recreation of a specific race year's architecture.

## Checks

`npx vitest run tests/street-environments.test.js` builds each track and its
original scenery before adding the new layer. It projects each actual instance
bounding box using its uploaded matrix, then checks it against **all** closed
road segments with the larger adjacent left/right wall distances, including
the opening corners' active paved runoff. It reserves the Monaco tunnel and
entire escape box, checks protected footprints and verifies that the main
features remain in Low. Nothing is attached to the physics or road meshes.

In the focused build the additional high-tier scene contains:

| Circuit | Instanced batches | Triangles before culling | Examples |
| --- | ---: | ---: | --- |
| Monaco | 7 | 70,238 | 530 shades, 44 peaked roofs |
| Singapore | 8 | 81,814 | 308 lighting links, 60 towers, 78 kiosks |
| Jeddah | 11 | 81,706 | 30 apartment towers, 219 palms, 44 arches |

These are layer counts, not full-frame timings. No extra dynamic lights,
shadow casters or per-frame update work are required. Isolated WebGL views
at 2.1 m above the sampled road were inspected on both tiers, including
Monaco's climb, Singapore's Padang approach and Jeddah's grid. These were
geometry checks without the car, HUD or final postprocessing.
