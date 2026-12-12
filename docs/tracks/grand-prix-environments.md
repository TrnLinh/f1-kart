# Race-weekend scenery: Silverstone, COTA and Interlagos

The references below are real venue and race photographs inspected directly,
supplemented by spectator maps and text. The separate [onboard comparison](onboard-environments.md)
covers the race footage and sightlines from the car. The pictures span different weekends,
years, lenses and viewpoints. They establish relative locations and visible
features, not a surveyed 2026 configuration. All object positions, dimensions,
counts, flag motion and crowd arrangements are authored estimates. The code
uses no downloaded photos, sponsor logos, commercial models or video.

## Silverstone

- [National Pit Straight gallery](https://oversteer48.com/silverstone-national-pit-straight/):
  the [view across the track](https://oversteer48.com/wp-content/uploads/2023/02/NPS-tv-screens-1024x477.jpg)
  shows two roof screens, a projecting white window box, a long open balcony
  and a red strip above the old garages. The [opposite stand](https://oversteer48.com/wp-content/uploads/2023/02/NPS-grandstand-1024x374.jpg)
  has green seating under a shallow sheet roof on an exposed steel frame.
  The old complex now flanks the run to Copse. Its screens use abstract
  colour bands and no broadcast imagery. The active pits remain at the Wing.
- [Brooklands clubhouse and members' stand](https://oversteer48.com/wp-content/uploads/2023/03/BRDC-clubhouse-and-grandstand.jpg)
  and [Woodcote A, looking left](https://www.thef1spectator.com/british-grand-prix-travel-guide/where-to-watch/):
  green glass, bright wraparound balcony edges, a roof crowd, scalloped white
  shades and a flag distinguish the clubhouse. A circular footprint and
  twelve shades approximate the curved frontage on the Brooklands island.
- The same spectator gallery's Village A/B, Luffield, Woodcote, Chapel,
  Stowe A/B/C and Vale photographs show a mixture of exposed and covered
  stands. Vale looks across a spectator lawn at a low, long white marquee;
  Stowe B shows its dark wine-coloured end against the distant Wing.
  The infield marquee is shortened and set back to keep the Wing in view.
  The open airfield between these sites is intentional.

## Circuit of the Americas

- [Daniel Cavazos, Austin GP 2024](https://austin.culturemap.com/news/entertainment/f1-grand-prix-photos-2024/)
  shows the Lone Star flag and the observation tower above a crest. The
  [circuit's Flag Day caption](https://www.instagram.com/cota_official/p/CtfIn96JCd5/)
  locates the two large flags at Turns 1 and 6; [the track guide](https://www.nytimes.com/athletic/5848043/2024/10/17/f1-united-states-gp-track-breakdown-austin-cota/)
  identifies the US flag at Turn 1. These are supporting text references,
  not measured pole locations. [Turn 1 photographs and seating diagrams](https://oversteer48.com/cota-turn-1/)
  show the climbing general-admission area, plus the relative positions of
  the T6, T9, T15 and T19 stands. The lawn crowds follow the rising terrain.
- [Gavin Baker, US GP 2021](https://gavinbakerphotography.com/blog/2021/12/1/2021-circuit-of-the-americas):
  the Turn 9 photograph shows a packed open stand, pointed marquees and a
  wheel blurred behind the cars. This does **not** locate the wheel at T9.
  [COTA's Grand Plaza photo](https://circuitoftheamericas.com/wp-content/uploads/grand-plaza-thumbnail-2.jpg)
  shows pale rims and spokes, darker A-frames and small gondolas beside
  peaked tents. The model puts a rotating 36 m wheel with 24 level gondolas
  in the plaza near T15, apart from the existing stage and amphitheatre.
- [Back-straight campsite gallery](https://oversteer48.com/cota-camping/):
  the [trackside photo](https://oversteer48.com/wp-content/uploads/2023/04/COTA-camping-premium-RV.jpg)
  shows white/cream coaches parked across the slope, side graphics, dark
  windows and rooftop vents. The gallery also shows the steel observation
  deck. Separate paved pads, 57 coaches, sight gaps and a raised deck
  interpret that row between T11 and T12, not the entire campground.

## Interlagos

- The [São Paulo GP promoter's sector photos and diagram](https://f1saopaulo.com.br/en/stands/)
  distinguish the covered Senna S and Curva do Sol sectors D, H and R from
  open G along the Reta Oposta. [Sector H](https://f1saopaulo.com.br/wp-content/uploads/2024/10/arq-H.jpg)
  shows a white ridge roof on slender uprights. [Sector G](https://f1saopaulo.com.br/wp-content/uploads/2024/10/arq-G.jpg)
  shows a dense crowd, twin high-rises and the flared tank across the bowl.
  The new stands are on the outer, driver's-right bank. Short modules leave
  gaps for the retained trees and structures.
- [Sector A](https://f1saopaulo.com.br/wp-content/uploads/2024/10/arq-A.jpg)
  looks back over the pit-entry bend at a long open crowd bank, blue
  funnel-shaped water tower, tall flags and pale residential towers. The
  model extends the bank, adds the tank and interprets the flag group with
  one large moving Brazilian flag. The pit lane is untouched.
- [Orange Tree view](https://f1saopaulo.com.br/wp-content/uploads/2024/10/orange.jpg)
  and [Darren Heath, 2014 cityscape](https://www.gettyimages.ae/detail/news-photo/formula-one-racing-cars-climb-the-steep-hill-towards-the-news-photo/1490203776)
  show groups of pale apartment shafts, dark window strips, repeated
  balconies and lower houses. A pair beyond the Junção climb and staggered
  streets behind the existing homes reproduce the layers, not individual
  addresses. The inherited terrain here is synthetic.

## Integration and verification

`addGrandPrixEnvironments(ctx)` runs after the existing circuit detail. New
plots must clear the continuous centreline segments by the larger endpoint
wall distance on **either** side, plus 6 m. The corridor also includes the pit
apron. The pass reserves existing structures, vegetation, houses and decorative
runoff, without moving any of them. Grounded posts support bleachers; other
structures use local plinths or buried poles. Spectator strips follow terrace
heights, including the independently sloped COTA tread meshes. Their original
cut-out texture and the animated flag patterns are generated in memory.

The low tier retains crowds, landmark silhouettes, moving flags and wheel;
the high tier adds railings, bracing, floor bands, vehicle details and similar
trim. These are incremental scene counts with all added meshes visible, not
renderer frame timings, full-scene totals or shadow passes:

| Venue | Low meshes / triangles | High meshes / triangles |
| --- | ---: | ---: |
| Silverstone | 13 / 10,368 | 20 / 14,808 |
| COTA | 10 / 15,320 | 13 / 20,684 |
| Interlagos | 13 / 15,572 | 23 / 26,912 |

Run `npm test -- tests/grand-prix-environments.test.js`. The tests use the
built splines, distributed width profiles and retained scenery. They check
placement, road/wall and pit clearance, actual transformed vertices, local
ground contacts, tier switching, budgets and selected chase/onboard camera
projections. Separate rays check the additions do not screen the existing
Wing from Stowe, the COTA deck from T1 exit, or Interlagos pit control from
the starting straight. Those probes do not establish visibility for every
camera pose or replace driving the game.
