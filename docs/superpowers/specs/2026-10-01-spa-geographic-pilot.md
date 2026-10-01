# Spa 2026 — geographic reconstruction pilot

Date: 2026-10-01. Status: implemented first milestone. User selected Spa, 2026.

## Result

Spa now runs at geographic scale. Its sampled Three.js centerline is
6,989.59m long, 0.21% shorter than the official 7,004m reference. No corrective
global scaling was applied: the trace and scenery share one real projected
coordinate system. The trace was visually overlaid on 2026 aerial imagery.

The new terrain uses 50,463 numeric samples from SPW's 2021–2022 bare-earth
terrain service, in a 189 × 267 grid at 10m spacing. The road uses 699 height
queries at approximately 10m spacing, with 102.2m of elevation range.
Off-track hills retain raster heights rather than fading to zero near the road.
A narrow road corridor is blended to the ribbon to prevent terrain intersections.

The ground uses the correctly georeferenced spring 2026 orthophoto for aerial
views and a derived ground palette with metre-scale procedural detail nearby.
Display geometry interpolates the 10m height grid into 5m cells. Two
Blender landmarks follow manually digitized roof outlines: the F1 pit building
and Raidillon grandstand. A conservative image-colour mask supports tree
scattering; it is not an individual-tree or land-use survey. The game uses
spatial instancing batches for mixed trees and undergrowth. The detailed
landmark GLB is 1.73MB, with garage doors, facade frames/canopies, grandstand
support columns, beams, stepped seating and individual seats. Folded Armco,
posts, catch fencing and braking boards follow the approximate gameplay boundary.

Road heights receive a gentle five-tap circular binomial filter, reducing
short-distance chatter while moving control points by at most 0.131m and
retaining the 102m elevation range. The locator interpolates height, slope and
progress between adjacent samples, including the closing segment. Car pitch
follows the interpolated longitudinal slope. The menu and HUD identify the
2026 pilot. Lap records use `spa-2026-geography-v1` rather than the old compressed
Spa record. All other tracks retain their original centerlines and dimensions.

## Files and workflows

- `scripts/bake-spa.py`: targeted bake, offline from fingerprinted caches by
  default; `uv run scripts/bake-spa.py --fetch` acquires missing samples and
  imagery. Requests use two workers, 200 points per batch, and bounded retries.
- `src/track/data/spa-2026.json`: generated road, raster, coordinates, image
  registration, vegetation candidates, hashes, and source metadata.
- `src/track/data/ATTRIBUTION.md`: source licences, modifications, coordinate
  conventions, and precision limitations.
- `src/track/heightfield.js`: bilinear raster queries and a spatially indexed
  road-corridor blend. Shared placement coordinates align terrain and scenery.
- `scripts/bake-spa-surfaces.py`: offline colour classification of the licensed
  image for clean close-up surfaces. It preserves the original aerial file.
- `src/track/spa-trackside.js`: folded steel rails, posts, catch fencing and
  approximate 150/100/50m braking boards.
- `src/track/scenery/spa-forest.js`: spatially batched, varied conifers and
  broadleaf trees, undergrowth, and soft elevated cloud layers.
- `scripts/blender-mcp.py`: official Blender MCP client fallback. The registered
  server is functional even though this session did not expose native tools.
- `scripts/build-spa-blender.py`: separate metric asset scene with packed imagery,
  road/terrain reference meshes, and editable landmarks. Refuses existing output
  paths; use new names for subsequent exports. Restores the user's active scene
  after the GLB exporter, which otherwise changes `window.scene`.
- `assets/spa-2026-detail-v2.blend`: editable detailed geographic scene. The game
  loads `src/track/data/spa-landmarks-detail-v2.glb` and builds its road/terrain
  from the bake. Original `spa-2026.blend` and `spa-landmarks.glb` are preserved.
- `scripts/check-spa.mjs`: complete fixed-step simulated lap, runtime errors,
  landmark load check, six driving views, and an overview. Outputs to ignored
  `scratch/`. Start Vite on port 5199 before running.

Blender's original `Scene` with Cube, Camera, and Light was preserved and restored
as the active scene. Failed export attempts left separate temporary pilot scenes;
no objects or data blocks were deleted. Native Codex tool discovery remains a
session limitation; the official MCP handshake and tool calls passed.

## Verification

- 59 unit tests pass, including continuous ramp/seam progress and gentle road
  smoothing, raster interpolation, crop coverage, scale,
  elevation bounds, and preservation of terrain outside the road corridor.
- Vite production build passes. The application chunk still exceeds Vite's
  500KB advisory threshold; the compressed JS bundle is approximately 367KB.
- Spa completes a fixed 1/60s simulation lap in 151.100s; all 200,941 display terrain
  vertices are present and both landmark models load. This is a dev autopilot
  check, not a claim about actual Formula 1 lap performance.
- All eight circuits complete fixed-step autopilot laps with no page errors,
  including Suzuka's bridge. Existing circuit dimensions are unchanged.
- Driving views at the pits, Eau Rouge, Raidillon, and Pouhon were inspected,
  along with a top-down alignment view. Glazing depth bias avoids coplanar flicker.

## Next milestone

Digitize and validate variable left/right road edges, kerb runs, runoff, gravel,
pit lane, barriers, and their collision surfaces together. Confirm start/finish
and sector locations against the 2026 FIA event map. Add banking/camber only
where supported by road-surface evidence. Add verified service roads and refine
forest coverage against newer vegetation evidence. Validate road heights
against evidence newer than the bare-earth terrain before calling the pilot
a race-accurate reconstruction.
