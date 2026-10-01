# F1 Kart — Time Trial

A browser time-trial racing game with a Mario Kart-style third-person camera
and eight Formula 1 circuit layouts with elevation baked from public terrain
data, built with Three.js. Spa's 2026 geographic pilot uses metre-scale geometry,
Wallonia terrain and aerial imagery, detailed ground materials, mixed forests,
metal barriers and fencing, and two Blender landmarks with facade/seating detail.
The other seven circuits use compressed procedural geometry. Centerlines are
traced from mapped circuit data, so
Monza's Parabolica, Monaco's hairpin, Silverstone's Maggotts–Becketts and
Suzuka's figure-8 crossover (with a working bridge) are all really there.

## Circuits

| Circuit | Length (game scale) | Character |
| --- | --- | --- |
| 🇮🇹 Monza | 3.4 km | Temple of Speed — long straights, chicanes |
| 🇲🇨 Monaco | 2.3 km | Tight streets, armco right at the kerbs |
| 🇬🇧 Silverstone | 3.5 km | Fast, flowing countryside sweeps |
| 🇯🇵 Suzuka | 3.4 km | The figure-8 with over/under bridge |
| 🇧🇪 Spa-Francorchamps | 7.0 km | 2026 geographic pilot — measured terrain and mapped landmarks |
| 🇸🇬 Singapore | 2.8 km | Night street circuit under the lights |
| 🇧🇭 Bahrain | 3.2 km | Desert stop-and-go, huge run-off |
| 🇧🇷 Interlagos | 2.9 km | Compact anti-clockwise rollercoaster |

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

- F1-style five-red-lights start; the clock starts at lights-out
- Three timed sectors with live split deltas, last/best lap on the HUD
- Best lap per circuit saved in localStorage (shown on the menu cards)
- Off-track grass slows you hard; walls are soft-clamped so you scrub, not stop
- Baked terrain elevation on every circuit; Spa uses a two-dimensional SPW terrain grid
- Live minimap with your position; per-circuit themed scenery (Monza parkland,
  Monaco riviera buildings, Silverstone grandstands, Suzuka's Ferris wheel)

## Development

```bash
npm test          # unit tests for timing, track locator, elevation profile + terrain (Vitest)
npm run build -- --emptyOutDir false  # preserve existing output files
```

Dev helpers (need Chrome installed):

- `?track=<id>` boots straight into a circuit (`monza`, `monaco`,
  `silverstone`, `suzuka`, `spa`, `singapore`, `bahrain`, `interlagos`); add `&auto=1` for the centerline autopilot
- `node scripts/lap.mjs <track>` — autopilot a full lap headlessly and report
  the time
- `node scripts/generate-layouts.mjs` — regenerate `src/track/layoutPoints.js`
  from the GeoJSON centerlines in `scratch/` (legacy arcade pipeline)
- `uv run scripts/bake-spa.py` — regenerate Spa's geographic data from cached
  samples; add `--fetch` to acquire missing elevation and imagery
- `uv run scripts/blender-mcp.py --inspect` — inspect the open Blender scene
  through Blender's official MCP server
- `uv run scripts/bake-spa-surfaces.py` — regenerate the approximate ground
  palette from the intact licensed aerial crop; close-up detail is tiled in metres
- `assets/spa-2026-detail-v2.blend` — editable pit facade and grandstand detail;
  the game loads `src/track/data/spa-landmarks-detail-v2.glb`
- `node scripts/check-spa.mjs` — simulated Spa lap and screenshots, with Vite on 5199
- `node scripts/preview-layouts.mjs` — render layout SVGs for eyeballing

## How it works

Each circuit is a list of centerline points fed through a closed Catmull-Rom
spline and sampled every 3 m. Everything derives from those samples: the road
ribbon, kerbs (where curvature is tight), boundary walls, the Suzuka bridge
deck and pillars, the minimaps, and all gameplay queries. A windowed
locator projects onto adjacent road segments, interpolating height and progress
continuously. Its search window makes the figure-8 crossover unambiguous. It
drives surface detection, wall clamping, elevation,
and lap/sector timing. Spa terrain and image registration use EPSG:3812 with
one game metre per real metre; its dimensions, banking, kerbs, and timing lines
still need a detailed reconstruction pass. Sources and modifications are in
[the Spa attribution file](src/track/data/ATTRIBUTION.md); implementation details
are in [the pilot specification](docs/superpowers/specs/2026-10-01-spa-geographic-pilot.md).
Car physics is deliberately arcade: scalar longitudinal
speed, speed-scaled steering, and a velocity direction that eases toward the
heading for a light drift feel.
