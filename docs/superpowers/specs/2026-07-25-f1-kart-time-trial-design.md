# F1 Kart Time Trial — Design

Date: 2026-07-25
Status: Approved by user

## Overview

A browser-based time-trial racing game built with Vite + Three.js. The player picks
one of four real F1 circuits — Monza, Monaco, Silverstone, Suzuka — and chases their
best lap in a low-poly F1 car with a Mario Kart-style third-person chase camera.

- Mode: time trial only (no AI opponents).
- Art: bright, colorful low-poly; all geometry procedural, no downloaded 3D assets.
- Persistence: best lap per track in localStorage.

## Track system

Each circuit is defined as a list of hand-traced control points approximating the
real layout, plus metadata (name, target length, road width, theme, boundary width).
A closed Catmull-Rom spline through the points is the centerline; everything is
generated from it:

- Asphalt ribbon (triangle strip from spaced samples ± lateral normal x half-width).
- White edge lines; red/white striped kerbs where curvature exceeds a threshold.
- Barrier ribbon at the physics boundary (Monaco: tight armco like a street
  circuit; others: farther out, low colored walls).
- Checkered start/finish line and overhead gantry.
- Menu minimap drawn from the same points on a 2D canvas.

Control points are `[x, y, z]`; y is elevation, used sparingly. Suzuka keeps its
figure-8: the crossing section ramps up over a bridge with support pillars. Other
tracks are flat. Layouts are uniformly scaled so each track hits a target length
(~2.2–3.5 km game-scale) giving ~60–90 s laps.

## Car and physics

Arcade kinematic model (no physics engine):

- Throttle/brake with drag; top speed ~280 km/h displayed.
- Steering rate falls off with speed; velocity direction eases toward heading for
  a gentle drift feel.
- Surface zones by lateral distance from centerline: asphalt → kerb (slight grip
  loss) → grass (heavy slowdown) → boundary (position clamped, lateral velocity
  killed — soft wall).
- Car y follows track elevation from the nearest centerline sample.

A `TrackLocator` tracks the car's progress index along the sampled centerline with
a windowed local search around the previous index — this disambiguates Suzuka's
crossover, gives lateral offset for surface checks, and drives lap/sector timing.

Car mesh: procedural low-poly F1 (nose, sidepods, front/rear wings, halo, helmet,
four fat wheels). Front wheels steer visually, all wheels spin, body rolls slightly
in corners. Controls: arrows/WASD; `R` resets to the centerline at current progress.

## Timing

- 3 sectors at fixed fractions of lap distance; sector splits shown vs. session best.
- Current, last, and best lap on the HUD; best lap per track in localStorage.
- Lap validity comes free from continuous progress tracking (no teleport shortcuts
  possible; reset keeps the lap alive at the same progress point).

## Screens and feel

- Menu: track cards with canvas minimaps, length, and saved best lap.
- Session start: F1-style five red lights, lights out = timer starts.
- HUD: speed + fake gear, lap times, sector lights, live minimap with car dot.
- Pause overlay (Esc): resume / restart / back to menu.
- Themed scenery per track, placed only where it doesn't collide with the ribbon:
  Monza trees/parkland, Monaco harbor + buildings, Silverstone grandstands and
  green fields, Suzuka Ferris wheel + red/white theme. Shared: clouds, fog,
  sun-following shadow camera.

## Structure

```
f1-kart/
  index.html
  package.json
  src/
    main.js          — app state machine (menu <-> game), renderer
    menu.js          — DOM menu + minimaps
    game.js          — one session: scene, loop, wiring
    input.js         — keyboard state
    car.js           — car mesh + physics
    chaseCamera.js   — third-person camera with speed FOV
    progress.js      — TrackLocator (windowed nearest-sample search)
    timing.js        — LapTimer + localStorage bests
    hud.js           — DOM HUD + minimap dot
    track/layouts.js — control points + metadata for 4 circuits
    track/builder.js — spline -> road/kerbs/walls/start line/samples
    track/scenery.js — per-theme decorations
    style.css
```

## Testing / verification

Timing and track math are pure and unit-testable; primary verification is playing
each track in the Vite dev server: complete laps on all four circuits, confirm
sector/lap timing, off-track slowdown, wall clamping, Suzuka bridge, and
localStorage bests surviving reload.

## Out of scope

AI opponents, ghost cars, gamepad input, sound, mobile/touch controls, elevation
beyond the Suzuka crossover.
