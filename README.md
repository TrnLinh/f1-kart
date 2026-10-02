# F1 Kart — Time Trial

A browser time-trial racing game with a Mario Kart-style chase camera and eleven
Formula 1 circuit layouts, built with Three.js. Every circuit now uses metre-scale
mapped geometry and detailed scenery. Spa retains its completed 2026 reconstruction;
seven original circuits have been upgraded, with Lusail, COTA and Jeddah added.

Terrain evidence varies by circuit: Spa, Silverstone, Suzuka and COTA use numeric
regional terrain grids; other settings use explicitly labelled coarse or synthetic
terrain. The 2026 target label does not establish surveyed race-day geometry.

The [photo/map review](docs/tracks/photo-review-2026.md) records the latest
source-supported surroundings pass across all eleven circuits: ten updated,
completed Spa preserved. Monaco's Casino Square placement, ornate Casino and
compact chicane apron are corrected. The menu preview now shows each circuit,
terrain and surroundings, selected by hover or keyboard focus.

## Circuits

Lengths below are the rendered spline lengths, rounded to 0.1 km.

| Circuit | Rendered length | Setting and terrain |
| --- | --- | --- |
| 🇮🇹 [Monza](docs/tracks/monza-2026.md) | 5.8 km | Park forest, pits, finish tower/podium and historic oval flyover; coarse road heights |
| 🇲🇨 [Monaco](docs/tracks/monaco-2026.md) | 3.3 km | 1,144 apartments, seven landmarks, curved tunnel and connected escape refuge; animated Mediterranean and 57 yachts |
| 🇬🇧 [Silverstone](docs/tracks/silverstone-2026.md) | 5.9 km | Wing, Hilton/bridge, Escapade residences and stands; 2019 Environment Agency terrain |
| 🇯🇵 [Suzuka](docs/tracks/suzuka-2026.md) | 5.8 km | Working overpass, stepped pits, Center House/control tower and Circuit Wheel; GSI terrain |
| 🇧🇪 Spa-Francorchamps | 7.0 km | Wallonia terrain, licensed 2026 imagery, mixed forest and detailed Blender landmarks |
| 🇸🇬 [Singapore](docs/tracks/singapore-2026.md) | 4.9 km | Current long-straight topology, ArtScience/Helix, skyline and Flyer; coarse heights |
| 🇧🇭 [Bahrain / Sakhir](docs/tracks/bahrain-2026.md) | 5.4 km | Sakhir Tower/sail roof, Oasis garages, palms and desert runoff; coarse heights |
| 🇧🇷 [Interlagos](docs/tracks/interlagos-2026.md) | 4.3 km | Hills, pits/hospitality centre, stands and urban surroundings; coarse heights |
| 🇶🇦 [Lusail / Qatar](docs/tracks/qatar-2026.md) | 5.4 km | Floodlit pit balconies, media centre and Turn 1 hill; synthetic flat ground |
| 🇺🇸 [Circuit of the Americas](docs/tracks/cota-2026.md) | 5.5 km | Turn 1 climb, observation tower and red amphitheatre fan; 2017 USGS terrain |
| 🇸🇦 [Jeddah Corniche](docs/tracks/jeddah-2026.md) | 6.2 km | Coastal night circuit, northern marina/50 yachts, skyline and fencing; synthetic flat ground |

Track notes record source dates, licences, coordinate frames, assumptions and
2026 event/layout verification. Scenery footprints, building details, road widths,
kerbs, barriers, decorative pit lanes and timing lines remain approximate.

The [width and runoff audit](docs/tracks/width-runoff-audit-2026.md) compares all
eleven layouts with primary sources. Silverstone uses its published 15m average;
Interlagos and Bahrain use the published 12m and 14m minimums. Local widths still
vary in reality. Several named escape/gravel areas remain visual or unmodeled;
Monaco's Nouvelle Chicane refuge is connected to the driving surface and invalidates
laps used as shortcuts. The stylized car's transverse envelope is now 1.9m.

## Running

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173), pick a circuit, and go
when the five red lights go out.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| R | Reset onto the track |
| Esc | Pause (resume / restart / menu) |

## Features

- Five-red-lights start, three sectors and live last/best-lap timing
- Saved best laps with separate namespaces for the metric reconstructions
- Off-road slowdown, soft wall clamping and an animated minimap
- Physical-scale asphalt/ground detail and setting-specific instanced scenery
- Live high/low graphics controls with reversible detail visibility
- Per-circuit season, precision and source labels in the menu and HUD

## Development

```bash
npm test
npm run build -- --emptyOutDir false
npm run dev -- --host 127.0.0.1 --port 5199
node scripts/check-tracks.mjs
node scripts/check-spa.mjs
node scripts/check-track-switching.mjs
node scripts/check-monaco-streets.mjs
```

The build flag preserves existing output files. Browser checks need Chrome.
`check-tracks.mjs` defaults to all eleven circuits; pass track IDs to check a
subset. It validates fixed-step full laps, saved timing, real keyboard controls,
terrain triangle heights at both asphalt edges, live high→low→high switching,
and browser/asset errors. Screenshots and reports stay in ignored
`scratch/tracks-2026-v1/`. These lap times are development checks, not real F1
performance or GPU benchmarks. `check-track-switching.mjs` tracks actual WebGL
buffer/texture allocations through repeated circuit selections and menu returns,
checking that completed sessions release their GPU resources.
`check-monaco-streets.mjs` checks actual escape driving, outer barrier clearance,
rejoining, reset, invalid-lap rejection and tunnel camera clearance. Reports and
feature screenshots remain in `scratch/monaco-streets-v3/`.

Useful helpers:

- `?track=<id>` opens a circuit directly; add `&auto=1` for centreline autopilot.
  IDs: `monza`, `monaco`, `silverstone`, `suzuka`, `spa`, `singapore`, `bahrain`,
  `interlagos`, `qatar`, `cota`, `jeddah`.
- Each track note links its offline bake and dedicated validation commands.
  Distributable numeric data is sufficient to run the game; some older bakes
  also need the tracked GeoJSON/elevation inputs in `scratch/`.
- `node scripts/sync-track-attribution.mjs` regenerates distributed source
  notices from the preserved Spa/base notice and each track's attribution.
- `uv run scripts/bake-spa.py` and `uv run scripts/bake-spa-surfaces.py` rebuild
  Spa from cached inputs; `--fetch` on the geographic bake requests missing data.
- `assets/spa-2026-detail-v2.blend` is the editable Spa landmark scene; the game
  loads `src/track/data/spa-landmarks-detail-v2.glb`.
- `uv run scripts/blender-mcp.py --inspect` inspects the open Blender scene.
- `scripts/generate-layouts.mjs` is the historical compressed-layout generator;
  active geographic circuits use their separate bakes.

## How it works

Each mapped centreline feeds a closed Catmull-Rom spline, sampled roughly every
3m. The samples drive road geometry, kerbs, boundaries, minimaps, spawn and
physics queries. A windowed segment locator interpolates height and progress
continuously and distinguishes Suzuka's two crossing branches. Bridge deck lift
stays separate from bare-earth terrain.

Each circuit owns its configuration, geographic data, scenery, source notice,
bake, tests and notes. Shared terrain options handle imagery and imagery-free
surfaces; geographic data does not automatically select Spa's barriers or credits.
Metre-scale terrain display interpolation improves mesh joins without adding
survey detail. Car physics remains arcade, with scalar speed, speed-dependent
steering and a direction that eases toward the heading for a light drift feel.

Sources and modifications are distributed in
[track-data-attribution.txt](public/track-data-attribution.txt). The original
[Spa attribution](src/track/data/ATTRIBUTION.md) and
[pilot specification](docs/superpowers/specs/2026-10-01-spa-geographic-pilot.md)
remain preserved. [HANDOFF.md](HANDOFF.md) records Git, retained worktrees,
validation and continuation rules.
