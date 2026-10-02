# Monza photo and map review, 2026-10-02

This pass compared the retained metric centreline and park scenery against the
operator's 2026 hospitality photographs/map and ACI's 2026 spectator map. The
maps support the existing GP route: Rettifilo, Roggia, both Lesmos, the approach
to Ascari and Alboreto. No measured road, width, height or timing data changed.
These diagram/photo comparisons do not turn the inherited trace into a current
survey; `layoutVerifiedForTargetSeason` remains false.

| Primary reference | Observed evidence | Result and precision |
| --- | --- | --- |
| [Operator 2026 hospitality brochure](https://www.monzanet.it/wp-content/uploads/2026/01/Brochure_Hospitality_GP_2026F1.pdf), pp.12,16 | Photo shows a rounded glazed control tower raised on columns, with horizontal bands; map puts the tower opposite the pit building. | Added the rounded, track-facing tower near the finish, with an elevated base, glazed floors and mullions. Position, 17m height and footprint are authored estimates. |
| [ACI 2026 spectator map](https://milano.aci.it/fileadmin/Media/ac_milano/Notizie_e_informazioni/Notizie_appuntamenti/primopiano/2026/GP26_Prezzi_biglietti.pdf), p.1 | Start/grid and finish/podium are distinct positions on the pit straight; stand and chicane relationships agree with the retained layout. | Retained the road and stands. Added an elevated podium on the pit-building side at the finish end. Its detailed shape and dimensions are estimates. |
| [Operator circuit-experience description](https://www.monzanet.it/evento/monza-circuit-experience-6/2026-06-29/) | Explicitly describes a podium suspended above the pit lane. | Added a cantilever deck, rear access link, support columns and glazed balustrades over the decorative pit apron. The pit lane remains visual scenery. |
| [F1 2026 Italy guide](https://www.formula1.com/en/racing/2026/italy) and operator brochure p.16 | Historic oval flyover is passed beneath before Ascari; operator diagram shows the north oval crossing the diagonal GP approach. | Added a concrete flyover and paired piers on that approach. Exact crossing coordinates, 14m deck width and clearance are estimates, not a reconstructed drivable oval. |

`monzaPhotoSources` records the source URLs; `monzaPhotoReview` exposes complete
ground envelopes, grounded supports and overhead clearance. Every full ground
rectangle is checked against every road-segment capsule, including other
branches. Flyover underside is at least 6.6m above the nearby road; its four
piers remain outside the continuous playable corridor. Trees reserve the full
deck and tower/podium areas. All main silhouettes survive low quality; optional
mullions and railing joints register as a switchable high-detail group.

All new meshes are original procedural geometry. Reference PDFs/photos stay in
ignored scratch, with no redistributed image, map, logo, font or texture asset.

Validation: four Monza tests pass, covering deterministic forest, retained
geographic precision, complete footprint clearance, grounded supports, elevated
deck clearance, low quality silhouettes and a long footprint crossing a road
between its clear corners. The isolated browser checker completed both tiers
in 116.567s, with all manual control checks passing and no page/asset errors.
The scene has 184 meshes; one direct pits render records 212 calls / 1,037,048
triangles high and 172 calls / 646,820 triangles low. These are geometry budgets,
not performance timings. Screenshots are in ignored `scratch/monza-2026/`.
