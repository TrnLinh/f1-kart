# Track width and runoff audit — 2026 target

Audited 2026-10-02 against the integrated layout exports, scenery and track notes.
This is an evidence and remaining-work record, not a surveyed reconstruction.
Primary publication dates matter: a 2025 or older reference does not verify every
2026 racing edge, runoff footprint or race-day configuration.

The evidence supports targeted corrections, not widening all eleven circuits.
Interlagos and Bahrain were below published minimums; Silverstone was below its
published average. Those uniform approximations have now changed to 12m, 14m
and 15m respectively, with new `-width-v2` timing IDs. Other widths are unchanged.
Many real escape areas remain absent as functional surfaces, even where decorative
runoff already exists. Completed Spa assets and geometry are preserved.

## Width evidence and current implementation

`roadWidth` is the full racing-asphalt width. `boundary` adds an estimated distance
on each side, from the asphalt edge to the generic collision wall. Neither that
distance nor the approximately 1.4m generic kerb is a measured runoff width.
The following values are effective circuit exports, including overrides of the
older numbers still visible in `layouts.js`. Every racing width remains uniform;
published min/max figures do not locate individual wide or narrow sections.

| Circuit | Asphalt before → now | Additional boundary per side | Primary published evidence and bounded conclusion |
| --- | --- | --- | --- |
| Monza | 12 → 12m | 10m | Operator [2023 brochure, p6](https://www.monzanet.it/media/2023/05/2023_Brochure_Experience_Monza_compressed.pdf): 10–12m. Already at that maximum; no blanket widening justified. |
| Monaco | 8 → 8m | 1.4m | Exact current ACM/FIA range **UNKNOWN**. The earlier reduction from inherited 9m was a terrain-edge workaround, not an edge measurement. Fix ground/tunnel geometry; any restored width remains an estimate. |
| Silverstone | 13 → 15m | 9m | Operator [2021 GP-circuit article](https://www.silverstone.co.uk/news/cycle-silverstone-and-set-your-lap-time-beatthetrack): average 15m. Range **UNKNOWN**. The new value is a documented uniform approximation, not a local-width survey. |
| Suzuka | 11 → 11m | 8m | [Operator course guide](https://www.suzukacircuit.jp/course_s/), inspected in 2026: 10–16m. Current value lies within the range; local widths remain unverified. |
| Spa | 12 → 12m | 9m | Exact operator/FIA range **UNKNOWN** in this audit. Current primary local event provider [Porsche/Manthey](https://experience.porsche.com/en/track/track-experience/track-event-dates/porsche-track-experience-master-spa-francorchamps) publishes 10–14m. 12m fits that figure; preserve completed geometry. |
| Singapore | 9 → 9m | 3m | Promoter [2008 original-circuit facts](https://singaporegp.sg/en/news/2008/live-demonstration-of-the-2008-formula-1a-singtel-singapore-grand-prix-lighting-system/): 10–15m. Current range **UNKNOWN** after later layout changes. Investigate local edges and bridges before widening. |
| Bahrain | 13 → 14m | 12m | Official promoter [2020 media kit hosted by FIA, p10](https://www.fia.com/sites/default/files/02.12.2020_media_kit_sakhirgp_final_media_kit.pdf): 5.412km GP circuit, 14–22m. The new minimum is conservative; 22m everywhere would be unsupported. |
| Interlagos | 11 → 12m | 7m | [Municipal operator specifications](https://autodromodeinterlagos.prefeitura.sp.gov.br/pistaoficial), inspected in 2026: 12–15m. The new minimum corrects the verified shortfall without inventing local widths. |
| Qatar | 12 → 12m | 35m | [Operator venue-hire page](https://beta.lcsc.qa/circuit-and-venue-hire), inspected in 2026: nominal 12m; range **UNKNOWN**. Keep asphalt width; the 35m boundary is a gameplay estimate. |
| COTA | 14 → 14m | 10m | [Operator facts](https://circuitoftheamericas.com/about/), inspected in 2026: 42–52ft, or 12.802–15.850m. 14m lies within that range. |
| Jeddah | 12 → 12m | 3.5m | [Operator hire brochure, p3](https://jeddahcircuit.com/pdfs/track-hire-brochure.pdf), inspected in 2026: minimum 11m; maximum **UNKNOWN**. Keep 12m as an estimate. |

Bahrain's current [operator hire page](https://www.bahraingp.com/corporate-sales/track-hire/)
lists 14–15m for the **Inner** circuit and 14–17m for the **Outer** circuit.
Those figures must not be attributed to the GP configuration. Published widths
also do not establish white-line, kerb or paved-apron dimensions for this game.

## Confirmed runoff locations and remaining work

These primary references establish named real features. Exact footprint dimensions,
barrier positions and 2026 surfaces remain unknown unless stated below. A bounded
fix means a local connected surface, its actual outer collision perimeter and a
controlled rejoin, rather than globally increasing `boundary`. Asphalt, gravel,
grass and painted gravel need distinct visual and driving properties.

| Circuit | Confirmed reference location/surface | Audited gap and priority |
| --- | --- | --- |
| Monza | T1–T2 escape and T4–T5 escape/rejoin: [FIA 2025 notes §27](https://www.fia.com/system/files/decision-document/2025_monza_event_-_f3_monza_event_notes_2025_v2.pdf). [Pirelli's 2026 preview](https://www.pirelli.com/tyres/es-ar/news/2026/09/01/pirelli-protagoniza-el-fin-de-semana-del-gran-premio-de-italia-en-monza) confirms a T5 gravel area became asphalt runoff. | **Priority 1:** add the two connected escape routes and local barrier openings. Use 2026 T5 asphalt information rather than copying older gravel. Current detail has no named functional escapes. |
| Monaco | Sainte Dévote escape: [Formula E, 2024](https://www.fiaformulae.com/en/news/496811). Mirabeau escape: [Formula 1 corner guide](https://www.formula1.com/en/latest/article/explained-how-every-monaco-corner-got-its-name.5ClYqWmfpeUpsRJA6mDNaX.5ClYqWmfpeUpsRJA6mDNaX). | Nouvelle Chicane's bounded functional refuge passes actual drive-in, barrier, rejoin, reset and invalid-lap checks. **Remaining:** Sainte Dévote and Mirabeau named functional areas. Their exact dimensions remain unknown; do not expand the entire city corridor. |
| Silverstone | T18 exit gravel and T1 left runoff: [FIA 2025 notes §12](https://www.fia.com/system/files/decision-document/2025_silverstone_event_-_f2_silverstone_event_notes_2025_v2.pdf). | **Priority 2:** connect named edge areas with the correct surfaces. Existing estimated Copse/Becketts/Stowe/Club patches are visual only, around 57m offset, behind the generic wall. Do not describe them as absent visuals. |
| Suzuka | Gravel behind double kerbs at T2, T8 and T9: [FIA 2025 notes §25](https://www.fia.com/system/files/decision-document/2025_japanese_grand_prix_-_race_directors_event_notes_v3.pdf). | **Priority 1:** add these three bounded gravel areas. Current scenery has no corresponding mapped gravel footprints; no broad uniform asphalt apron is justified. |
| Spa | Operator [2022 works notice](https://www.spa-francorchamps.be/nl/news/248_workingprogress) names La Source, Combes/Malmedy, Bruxelles, Pouhon, Blanchimont and Chicane gravel/runoff works and Eau Rouge/Raidillon enlargement. Operator [completion notice, 2022](https://www.spa-francorchamps.be/en/news/275_the-spa-francorchamps-track-is-decked-out-in-new-colours) confirms painted enlarged Raidillon/Chicane runoff. | **Preserve.** Completed terrain/imagery can depict runoff already; this audit does **not** claim those visuals are missing. The uniform 9m boundary is an approximation, not those functional footprints. Compare locally before proposing any separately authorized change. |
| Singapore | T1–T3 connected runoff, rejoining outside T3: [FIA 2025 notes §21.2](https://www.fia.com/system/files/decision-document/2025_singapore_grand_prix_-_race_directors_event_notes_v2.pdf). | **Priority 1:** add this connected escape and its block/line guidance. Existing decorative pit apron does not supply the route. |
| Bahrain | Extended T4 exit gravel: [FIA 2025 notes §25](https://www.fia.com/system/files/decision-document/2025_bahrain_grand_prix_-_race_directors_event_notes_v2.pdf). | **Priority 1:** connect T4 gravel and relocate its local wall. Existing curvature-derived sand/paving begins 3m beyond the collision boundary and is scenic, not usable escape. |
| Interlagos | T1 runoff: [FIA 2024 notes §26](https://www.fia.com/sites/default/files/decision-document/2024%20S%C3%A3o%20Paulo%20Grand%20Prix%20-%20Race%20Director%27s%20Event%20Notes%20V2.pdf). T3/Curva do Sol runoff: [FIA 2025 Sprint report](https://www.fia.com/news/f1-norris-wins-sao-paulo-sprint-ahead-antonelli-and-russell-piastri-crashes). | **Priority 1:** connected T1/T3 zones, then verify surfaces against the [official 2025 map package](https://www.fia.com/system/files/decision-document/2025_sao_paulo_grand_prix_-_event_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_quarantine_zone_and_red_zones_map.pdf). Current detail has no named functional surfaces. |
| Qatar | Gravel at T6 exit, T10 RHS, T14 exit starting earlier and T16 exit; painted gravel beds: [FIA 2025 notes §28](https://www.fia.com/system/files/decision-document/2025_qatar_grand_prix_-_race_directors_event_notes_v2.pdf). | **Priority 1:** reproduce these gravel strips. Existing 4–13m teal/maroon paving strips and broad gameplay boundary do not reproduce them. Paint must not imply asphalt grip. |
| COTA | T1 outside gravel: [FIA 2025 post-race transcript](https://www.fia.com/news/f1-2025-united-states-grand-prix-post-race-press-conference-transcript). | **Priority 1:** connected T1 gravel. Existing striped rectangles at seven anchors are around 52m offset, behind the generic wall. Reconcile aprons against the [official 2025 map](https://www.fia.com/system/files/decision-document/2025_united_states_grand_prix_-_event_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_quarantine_zone_map_red_zones_map.pdf); other exact corner surfaces require further verification. |
| Jeddah | T1–T2 corner-cutting/escape space evidenced by [FIA's 2025 race report](https://www.fia.com/news/f1-piastri-wins-jeddah-take-title-lead-verstappen-penalised). | **Priority 1:** local connected chicane apron with a bounded outer wall; current detail has no functional escape polygon. Retain narrow wall-lined character elsewhere. |

These are priority starting locations, not a complete inventory of every real
escape area. The width corrections do not repair the listed runoff gaps. Reference
maps are linked for review; no proprietary map artwork is redistributed.

## Vehicle scale and camera

Before correction, a zero-steering `THREE.Box3` measurement of `createCarMesh()`
was 2.361m wide × 5.787m long × 1.293m high, with approximately 3.2m wheelbase.
The [FIA 2026 announcement, June 2024](https://api.fia.com/news/new-era-competition-fia-showcases-future-focused-formula-1-regulations-2026-and-beyond)
gives nominal car width 1.9m and maximum wheelbase 3.4m. The old visible envelope
was approximately 24% wider than that nominal width. This is a visual proportion
comparison, not a technical legality or scrutineering assessment.

The integrated mesh now has a 1.9m transverse envelope, preserving height, length
and wheelbase. Physics wall clearance uses 0.95m half-width. This corrects the old
approximately 1.18m visible half-width versus 0.9m clearance mismatch. It does not
validate exact 2026 car bodywork or tyre dimensions.

Chase camera vertical field of view remains 62° at low speed, increasing to 74°
with speed, approximately 10m behind and 4.6m above the car. That changes apparent
road width near the horizon; appearance alone does not prove a racing-width error.
Future edge reconstruction should keep asphalt, kerbs, runoff and barriers separate
and retain explicit uncertainty about unsurveyed dimensions.
