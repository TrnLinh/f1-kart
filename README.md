# F1 Kart — Time Trial

A browser time-trial racing game with a Mario Kart-style third-person camera
and eight real Formula 1 circuits, each with real elevation baked from public
DEM data — Monaco really climbs to Casino Square and Spa really drops into Eau
Rouge — built with Three.js. All geometry is procedural low-poly — no
downloaded assets. Track centerlines are traced from real circuit GPS data, so
Monza's Parabolica, Monaco's hairpin, Silverstone's Maggotts–Becketts and
Suzuka's figure-8 crossover (with a working bridge) are all really there.

## Circuits

| Circuit | Length (game scale) | Character |
| --- | --- | --- |
| 🇮🇹 Monza | 3.4 km | Temple of Speed — long straights, chicanes |
| 🇲🇨 Monaco | 2.3 km | Tight streets, armco right at the kerbs |
| 🇬🇧 Silverstone | 3.5 km | Fast, flowing countryside sweeps |
| 🇯🇵 Suzuka | 3.4 km | The figure-8 with over/under bridge |
| 🇧🇪 Spa-Francorchamps | 3.8 km | Eau Rouge and forest sweeps — the classic |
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
- Real elevation on every circuit (baked from Open Topo Data DEM at each centerline point)
- Live minimap with your position; per-circuit themed scenery (Monza parkland,
  Monaco riviera buildings, Silverstone grandstands, Suzuka's Ferris wheel)

## Development

```bash
npm test          # unit tests for timing, track locator, elevation profile + terrain (Vitest)
npm run build     # production build
```

Dev helpers (need Chrome installed):

- `?track=<id>` boots straight into a circuit (`monza`, `monaco`,
  `silverstone`, `suzuka`, `spa`, `singapore`, `bahrain`, `interlagos`); add `&auto=1` for the centerline autopilot
- `node scripts/lap.mjs <track>` — autopilot a full lap headlessly and report
  the time
- `node scripts/generate-layouts.mjs` — regenerate `src/track/layoutPoints.js`
  from the GeoJSON centerlines in `scratch/`
- `node scripts/preview-layouts.mjs` — render layout SVGs for eyeballing

## How it works

Each circuit is a list of centerline points fed through a closed Catmull-Rom
spline and sampled every 3 m. Everything derives from those samples: the road
ribbon, kerbs (where curvature is tight), boundary walls, the Suzuka bridge
deck and pillars, the minimaps, and all gameplay queries. A windowed
nearest-sample locator tracks car progress — which is what makes the figure-8
crossover unambiguous — and drives surface detection, wall clamping, elevation,
and lap/sector timing. Car physics is deliberately arcade: scalar longitudinal
speed, speed-scaled steering, and a velocity direction that eases toward the
heading for a light drift feel.
