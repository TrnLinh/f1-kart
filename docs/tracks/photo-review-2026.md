# All-circuit photo → layout → surroundings review

Reviewed 2 October 2026. Agents worked in retained per-circuit branches/worktrees.
Primary operator/architect/FIA photographs and maps were inspected, compared to
the existing circuit and then used to create original site-specific geometry.
Reference photos/artwork stay in ignored scratch; no downloaded proprietary
building models are distributed. Source dates and uncertainty accompany each pass.

| Circuit | Result | Evidence and limits |
| --- | --- | --- |
| Monza | Rounded finish tower, suspended podium and historic oval flyover before Ascari. | [Photo/map review](monza-photo-review-2026.md) |
| Monaco | Mapped Casino/frontage and Café/square corrections, ornate Casino, compact chicane apron and terraced streetscape. | [Photo/map review](monaco-photo-review-2026.md) |
| Silverstone | Club-end Hilton and glazed pedestrian bridge, Escapade residences and The Gallery. | [Photo/map review](silverstone-photo-review-2026.md) |
| Suzuka | Stepped pit terraces, 48 persistent garage bays, control tower, Center House/connector, team offices and paved paddock. | [Photo/map review](suzuka-photo-review-2026.md) |
| Spa | Completed imagery, measured terrain, forest, barriers and detailed landmark assets preserved. | [Preservation review](spa-photo-review-2026.md) |
| Singapore | Ten-frond ArtScience Museum and opposing-helix pedestrian bridge with four viewing platforms. | [Track/source note](singapore-2026.md) |
| Bahrain | Oasis support garages, radial tower roof and terrain-contact foundations. | [Photo/map review](bahrain-photo-review-2026.md) |
| Interlagos | Three-floor hospitality centre, yellow/green kerbs and grounded structures. | [Photo/map review](interlagos-photo-review-2026.md) |
| Qatar/Lusail | Pit balcony/glazing levels, media centre and planted Turn 1 viewing hill. | [Photo/map review](qatar-photo-review-2026.md) |
| COTA | Red amphitheatre seating fan/terraces, radial aisles and stage-facing relationship below the tower. | [Track/source note](cota-2026.md) |
| Jeddah | Northern marina, five floating fingers and 50 original tapered-hull yachts. | [Track/source note](jeddah-2026.md) |

The retained horizontal layouts and height artifacts were not replaced to make
the scenery fit. In Monaco, independent mapped-road comparisons specifically
support retaining Casino/Spélugues and Nouvelle Chicane. Singapore's current
straight and Suzuka's crossover were preserved. Older operator/FIA maps are
explicitly dated; they do not establish 2026 race-day geometry when no current
verification is available. Width changes from the earlier audit remain intact.

The menu's former tiny showcar panel becomes a circuit overview with terrain and
surroundings. Hover or keyboard focus changes the selected preview. Camera-space
fitting keeps each complete circuit inside a 340px panel; it does not scale down
with the height of the 11-card list. The same renderer is reused between selections,
terrain/landmark completion rerenders safely, and race entry releases it.

Architectural heights, dimensions, parcel placement and most decorative runoff
remain simplified estimates. This pass does not claim photogrammetry, measured
road edges or completion of every missing functional runoff. The separate
[width/runoff inventory](width-runoff-audit-2026.md) records the remaining named
escape-area gaps. Monaco's functional chicane escape has dedicated drive/collision/
lap-validity checks; other decorative patches do not gain that behavior here.

Validation and current screenshots are linked from `HANDOFF.md`. Reproduce with
`npm test`, `node scripts/check-tracks.mjs`,
`node scripts/check-monaco-streets.mjs`,
`node scripts/check-circuit-previews.mjs` and
`node scripts/check-track-switching.mjs`, serving the integrated root on 5199.
