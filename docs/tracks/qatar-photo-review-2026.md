# Lusail primary photographic/map review — 2026-10-02

This pass uses operator photographs and the promoter's 2025 media kit. The
2026 target remains a metric community trace with estimated flat terrain;
publication dates do not verify target-season measured road edges or buildings.
The existing 5,409.079m rendered road, uniform 12m width, flat heights and
`qatar-2026-metric-v1` timing namespace are preserved.

| Primary evidence | Comparison and implementation |
| --- | --- |
| [2025 Qatar GP official media kit, hosted by FIA](https://www.fia.com/sites/default/files/media_kit_-_2025_qatar_grand_prix_2.pdf), pages 5 and 12 | The broad 16-turn GP topology matches the current trace. The documented 402.1m pit building and 50 boxes remain. The facilities map places a media centre behind the paddock and Lusail Hill around the outside of Turn 1; both were missing. Add original estimated versions in those broad relative areas, with complete road clearance. The map is diagrammatic, not a georeferenced building plan. |
| [Operator's current Main Grandstand page and photograph](https://www.lcsc.qa/ticket/main-grandstand-3-day), image published under its November 2025 path | The view faces the garages and shows stacked hospitality terraces, glazing and columns above them. The previous warehouse-like block had only one upper glazing strip. Add two distinct balcony/glazing levels above the garages, continuous railing and front columns. Cross-sectional heights and depths are visual estimates. Preserve the already correct road-facing seating tiers. |
| [Operator's 28 September 2023 renovation article and pit-lane photograph](https://qma.lcsc.qa/en/14095/NewsDtls/THE-FINAL-COUNTDOWN%3A-LUSAIL-INTERNATIONAL-CIRCUIT-REVEALS-FIRST-LOOK-AT-EXTENSIVELY-REMODELLED-VENUE) | Supports the updated pit architecture, media facilities and planted elevated viewing hill. The original hill is estimated at 112×78m with a 7.5m crown and paths following its actual mesh triangles. These dimensions and paths are not measurements or copied artwork. |

The estimated media building uses a 78×42m reservation, two glazing strips and
fine facade frames. Building/platform foundations follow the existing ground
at ≤5m intervals. Complete rectangles are now checked against every sampled
road-segment capsule. Actual geometry tests caught an inherited depth mismatch
at the pit pavilion: its end cap reached −22m, beyond the former 42m reservation.
The declared reservation now covers its complete 46m depth. Floodlight poles
avoid the full building and viewing-hill reservations, preventing poles from
passing through roofs or starting below the raised hill.

Four Qatar tests pass: source/scale preservation, all-road clearance, actual
model envelopes/terrain-contact vertices, road-facing tiers, initial low-tier
visibility and actual light-pole reservation clearance. Browser QA completes a
120.250s development lap with zero seam error, saves in the same timing
namespace, verifies keyboard controls, actual rendered terrain at both road
edges, and live high/low/high switching without page or asset errors.
Close pit, hill and media-centre views were inspected in both tiers. Research
images/maps and screenshots remain ignored under
`scratch/qatar-photo-review-2026/`; no reference image is shipped.

The area outside the feature hill stays flat synthetic ground. No new DEM,
survey datum, measured facade, capacity, building footprint or 2026 event
furniture is claimed. Existing painted runoff and pit lane remain visual
estimates; their general functional runoff work is tracked separately.
