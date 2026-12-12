# F1 Kart — Time Trial

A browser time-trial racing game with eleven metre-scale Formula 1 circuit
layouts, built with Three.js. Choose a paint finish for the original Veloce 26,
inspect a circuit in 3D, and drive from chase or onboard cameras. Runtime models,
photography, road profiles and fonts are local; no API key or Blender install is
required to play.

Terrain evidence varies by circuit: Spa, Silverstone, Suzuka and COTA use numeric
regional terrain grids; other settings use explicitly labelled coarse or synthetic
terrain. The 2026 target label does not establish surveyed race-day geometry.

The [onboard comparison](docs/tracks/onboard-environments.md) links the real
qualifying laps for all eleven venues and explains the race-day scenery,
spectator banks, colour changes, lighting and sightlines. The earlier
[photo/map review](docs/tracks/photo-review-2026.md) records the original
landmark work. The road, runoff and rendering changes below supersede the old
uniform-width and graphics descriptions in individual track notes.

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

The [width and runoff audit](docs/tracks/width-runoff-audit-2026.md) establishes
the earlier reference ranges. Monza, Suzuka, Spa, Silverstone, COTA, Bahrain and
Interlagos now use **variable** road widths from the historical TUM racetrack
database. Monaco, Singapore, Jeddah and Lusail retain nominal widths. The
[40 active runoff profiles](docs/tracks/corner-verges.md) across nine circuits
are estimates based on real corner features. Leaving the kerb for one invalidates
the lap; painted gravel still has gravel grip. These strips are not surveyed
escape routes. Monaco retains its separate Nouvelle Chicane refuge.

## Running

```bash
npm install
npm run dev
```

Open the printed URL (default http://localhost:5173). Hover a circuit or use
↑/↓ to select it. Click its row or press Enter to drive. Touch users can select
a row, tap Start session and drive with the on-screen controls. Go when all
five pairs of red lights on the timing bridge go out.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| C | Switch chase / onboard view |
| R | Reset onto the track |
| Esc | Pause (resume / restart / menu) |

## Features

- In-world start lights, three sectors, rev strip and live last/best-lap timing
- Saved best laps with separate namespaces for the metric reconstructions
- Off-road slowdown, soft wall clamping and an animated minimap
- Photo-based skies, car reflections, scanned surfaces, rubbered-in racing
  lines, profiled kerbs and instanced foliage rendered from CC0 models
- Live high/low graphics controls with reversible detail visibility
- Per-circuit season, precision and source labels in the menu and HUD

## Development

```bash
npm test
npm run build -- --emptyOutDir false
npm run dev -- --host 127.0.0.1 --port 5199
node scripts/check-tracks.mjs
node scripts/check-circuit-previews.mjs
node scripts/check-spa.mjs
node scripts/check-track-switching.mjs
node scripts/check-monaco-streets.mjs
```

The build flag preserves existing output files. Browser checks need Chrome.
`check-tracks.mjs` defaults to all eleven circuits; pass track IDs to check a
subset. It validates fixed-step full laps, saved timing, real keyboard controls,
terrain triangle heights at both local asphalt edges, entry into each active
runoff strip, invalidation and outer walls, live high→low→high switching,
the onboard camera and browser/asset errors. Screenshots and reports stay in ignored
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

## Rebuilding the race assets

`assets/veloce-26.blend` is the editable car. In Blender 5.2 the script builds
a separate scene and exports the GLB with named axles and no scene clearing.
The first command regenerates both the `.blend` and `.glb`; the second writes
the studio image. Append `--azure`, `--ice`, `--jade` or `--sun` after `--studio`
for each other paint. Run the scripts in a separate Blender process.

```bash
blender -b --python-exit-code 1 -P scripts/build-veloce.py
blender -b --python-exit-code 1 -P scripts/build-veloce.py -- --studio
uv run scripts/bake-widths.py
uv run scripts/bake-race-photos.py --fetch
uv run scripts/bake-race-photos.py --tree --fetch
blender -b --disable-autoexec scratch/race-photos/broadleaf.blend --python-exit-code 1 -P scripts/render-foliage.py
blender -b --disable-autoexec scratch/race-photos/fir.blend --python-exit-code 1 -P scripts/render-foliage.py
```

The photo baker checks upstream MD5 values and caches sources under ignored
`scratch/race-photos/`. The game loads only the optimized WebPs. The panoramas
represent light conditions, not photographs of these venues. The foliage uses
crossed cutouts with real branch silhouettes to keep triangle counts low.
See [asset credits and licences](public/race/credits.txt).

## How it works

Each mapped centreline feeds a closed Catmull-Rom spline, sampled roughly every
3m. The samples drive road geometry, kerbs, boundaries, minimaps, spawn and
physics queries. A windowed segment locator interpolates height and progress
continuously and distinguishes Suzuka's two crossing branches. Bridge deck lift
stays separate from bare-earth terrain.

The width bake registers the historical TUM and game traces by cyclic
correlation of 8,192 equal-distance samples in the horizontal plane. Median
registration residuals range from 0.7 m at Monza to 6.0 m at Bahrain; these
are trace disagreements, **not** error bounds for the road edges. Only the
sum of left/right offsets is transferred. Many historical widths fall below
published limits, so the bake adjusts the 10th percentile toward the reference
minimum by up to 2 m, or centres Silverstone on its published 15 m mean. It
then bounds and smooths the full widths. The ~10 m station values in
`public/race/widths/profiles.json` are centimetres, not centimetre accuracy.
This file can be replaced independently of the game. Original inputs and
licences are alongside it. Missing profiles fall back to nominal widths.
New course revisions use separate lap keys, retaining old records.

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
