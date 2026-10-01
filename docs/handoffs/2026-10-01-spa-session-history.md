# F1 kart track accuracy handoff

## Trackside polish completed on 2026-10-01

The user liked the Spa track and asked for cleaner, less blurry ground and
more detailed surroundings, with fewer small height jolts.

- Close-up terrain now uses a clean, approximate surface-colour derivative of
  the intact SPW aerial crop plus four-metre procedural texture detail. Aerial
  views retain the original image. Display cells are 5m; source heights remain 10m.
- Mixed, varied trees and undergrowth use spatial instancing batches. Soft
  higher cloud layers replace the primitive low cloud meshes for Spa.
- Folded steel Armco, posts, catch fences and braking boards replace Spa's flat
  boundary walls. Locations remain approximate, using the gameplay boundary.
- New preserved asset revision: `assets/spa-2026-detail-v2.blend` and
  `src/track/data/spa-landmarks-detail-v2.glb`. Garage bays, frames/canopies and
  supported stepped grandstand seating now have detail. Original assets and
  Blender's active user scene were preserved; no deletions occurred.
- Road control heights change by at most 0.131m after filtering; the 102m range
  is retained. All tracks now interpolate height/progress continuously between
  nearby samples. Spa also interpolates pitch and follows the surface directly.
- Updated checks: 59 unit tests and production build pass. Spa simulated lap:
  151.100s; display terrain: 200,941 vertices. All eight circuits complete fixed-step
  laps without browser errors; both graphics tiers and facade/stand views were
  inspected. Preview still runs on port 5199.
- `uv run scripts/bake-spa-surfaces.py` regenerates the derived ground palette.
  Source modifications and estimated details are recorded in the attribution.

## Continuation completed on 2026-10-01

The user selected **Spa, 2026**. The first geographic pilot is implemented; see
`docs/superpowers/specs/2026-10-01-spa-geographic-pilot.md` for current details.
The earlier review and setup notes below remain historical context.

- Official Blender MCP handshake and read-only scene inspection passed via a
  Python MCP client. Native Blender tools are still absent from this session.
- Spa uses metre-scale projected coordinates, a numeric 10m terrain grid sampled
  from SPW's 0.5m MNT 2021–2022, and verified CC BY 4.0 spring 2026 aerial imagery.
- The first road/terrain/landmark milestone is in the game. The rendered curve is
  6,989.65m; the official reference is 7,004m. Road width, kerbs, barriers, banking,
  start/finish, and sector locations are still approximate or inherited.
- Editable model: `assets/spa-2026.blend`; game asset:
  `src/track/data/spa-landmarks.glb`. Original Blender scene remains active with
  its three original objects. Separate scenes from failed exports remain;
  none were deleted. The export script now explicitly restores `window.scene`.
- `npm test`: 56 passing tests. `npm run build -- --emptyOutDir false`: passed,
  with Vite's large-chunk advisory. `node scripts/check-spa.mjs`: Spa completes
  a simulated 150.983s lap, landmarks load, and browser runtime checks pass.
  All eight circuits also complete fixed-step autopilot laps without page errors.
- Preview now runs at `http://127.0.0.1:5199/?track=spa`. Inspection screenshots
  and the validation report live in ignored `scratch/spa-2026-*` files.
- Source licences and transformations: `src/track/data/ATTRIBUTION.md`.
- Next: verified road edges, runoff/pit lane, kerb and barrier segments, actual
  timing lines, and stronger evidence for road camber and race-day surroundings.

No deletion commands were run. No credentials were copied or printed.

Continue work on improving this game's graphics and recreating real Formula 1 circuits and their surroundings. The project review and data-source research are complete. Blender's official MCP add-on is running, but access through Codex's Blender tools has not yet been tested. No game code or track assets were changed during this conversation.

Prepared on 2026-10-01. Workspace: `/Users/lintran/Documents/Coding/f1-kart`.

## User request and current scope

The user asked to inspect the project first and explain how to make its tracks, graphics, and environments as accurate as possible to real F1 circuits. They then requested online map-data research and offered Blender access. We helped register the official Blender MCP server and install/start its add-on.

The user has not selected a circuit, race season, or implementation milestone. Spa is the recommended first pilot because of the public terrain and aerial imagery found; Monza was suggested earlier as an approachable modelling pilot. These are recommendations, not approved implementation decisions. Continue from the findings below rather than repeating the entire project review.

## Rules to preserve

- Ask for explicit permission before any deletion, naming the exact action and targets. This includes files, directories, branches, records, and Blender objects or data blocks. Do not clear Blender's scene as part of a setup script without permission.
- Credentials are configured in `/Users/lintran/.zshrc`, not `.zhrc`. If a required credential is missing, use `source ~/.zshrc` in the same shell as the command that needs it. Never print token values or copy them into files, messages, or commits.
- Do not spawn sub-agents unless the user or applicable instructions explicitly request delegation.
- Preserve existing work. The Git working tree was clean immediately before this handoff was created.

## Project findings

The game uses Three.js `^0.166.0`, Vite, and arcade car physics. It has eight circuits built entirely from procedural geometry. We visually inspected Monaco and Monza in a local preview; a complete visual review of all eight circuits remains outstanding.

| File | Findings and implications |
| --- | --- |
| `scripts/generate-layouts.mjs` | Reads GeoJSON centerlines from `scratch/` originally sourced from bacinger/f1-circuits. Projects longitude/latitude into metres, then deliberately shrinks each circuit to an arcade target length. Resamples control points every 25 game metres. Bakes centerline elevations from the Open Topo Data Mapzen endpoint, applies median filtering and a five-point smoothing window, and scales elevations too. |
| `src/track/layoutPoints.js` | Generated centerline coordinates and Suzuka bridge lifts. Change the generator/data workflow rather than editing generated coordinates by hand. North is negative Z; Y is elevation. |
| `src/track/layouts.js` | Circuit metadata, one constant asphalt width and boundary offset per circuit, and theme colours. |
| `src/track/builder.js` | Closed Catmull-Rom curve sampled every 3 metres. Creates the road ribbon, curvature-triggered kerbs on both sides, walls, bridge geometry, and start line. Lateral normals have zero Y, so there is no banking. Start/finish uses sample zero rather than a verified real location. |
| `src/track/terrain.js` | Invents surrounding terrain using inverse-distance interpolation of centerline heights. Distant samples beyond 240 metres do not influence nearby terrain. It does not load a two-dimensional terrain dataset. |
| `src/track/scenery/helpers.js` and theme modules | Seeded random trees, box buildings, grandstands, and other landmarks. Even the Ferris wheel is placed procedurally rather than at a surveyed geographic location. Monaco lacks its recognisable tunnel and harbour scene. |
| `src/track/textures.js` | Procedural texture assets; most scene materials are Lambert materials. |
| `src/render/pipeline.js` | Already provides tone mapping, bloom, antialiasing, and shadows. Better geometry, materials, lighting, and scene placement should build on this pipeline. |
| `src/game.js` | Surface detection relies on shared road/kerb widths and centerline distance. Car height follows the track, but road banking and pitch need attention when geometry becomes more realistic. |
| `src/timing.js` | Sector boundaries are equal thirds of lap distance rather than the actual circuit timing lines. |

Approximate current curve lengths measured during the review are below. The real lengths are reference values used in that discussion, not verification of a specific 2026 race configuration. Confirm the selected circuit version and season before treating any reference as authoritative.

| Circuit | Current game length in metres | Reference length in metres |
| --- | ---: | ---: |
| Monza | 3382 | 5793 |
| Monaco | 2262 | 3337 |
| Silverstone | 3480 | 5891 |
| Suzuka | 3379 | 5807 |
| Spa | 3773 | 7004 |
| Singapore | 2771 | About 4927 to 4928 |
| Bahrain | 3176 | 5412 |
| Interlagos | 2888 | 4309 |

Suzuka's crossover is supported by an artificial bridge lift with a minimum six-metre clearance target and procedural ramps. This is functional geometry, not verified bridge dimensions.

## Proposed improvement sequence

1. Select a circuit and race season. Define a local projected coordinate system, geographic origin, units, and vertical reference shared by all data and Blender exports. Use one game metre per real metre for an accurate reconstruction.
2. Validate centerlines against aerial imagery and circuit references. Add actual road edges or variable left/right widths, kerb segments, runoff, gravel, barriers, pit lane, bridges/tunnels, start/finish, and sector locations. A centerline alone cannot reproduce these features.
3. Replace centerline-derived terrain with a cropped real terrain raster or LiDAR mesh. Distinguish bare-earth terrain from surface models containing trees/buildings. Bridge decks, road banking, camber, and narrow kerbs require separate evidence; a terrain grid is not a survey of the road surface.
4. Place surrounding roads, buildings, water, vegetation, grandstands, and distinctive landmarks in the same coordinate system. Use mapped locations for recognisable features; reserve procedural scattering for supported vegetation areas and background detail.
5. Use Blender for distinctive models, terrain cleanup, UVs, material baking, and efficient GLB exports. Retain procedural generation where it is useful for geographically defined roads, barriers, repeated assets, and vegetation. Blender improves asset authoring; accurate source data establishes real-world geometry.
6. Improve asphalt, kerbs, barriers, vegetation, and buildings with physically based materials, correctly scaled textures, and lighting matched to the setting. Use instancing, LODs, and texture compression to preserve browser performance.
7. Validate map overlays, dimensions, slopes, landmark positions, driving surfaces, collision boundaries, minimaps, and timing together. Scaling geometry changes lap distances and driving behaviour; do not update visuals alone.

## Map and terrain sources researched

These are source candidates from the previous research. Catalogue descriptions were checked, but no high-resolution circuit tiles were downloaded, cropped, or imported. Confirm exact coverage, acquisition date, download terms, CRS, vertical datum, and usable licence for each selected file.

| Source | Use and limits | Reference |
| --- | --- | --- |
| bacinger/f1-circuits | Existing centerline source, MIT licensed. Useful starting geometry; not survey-grade road edges, elevations, or surroundings. | [Repository](https://github.com/bacinger/f1-circuits), [licence](https://github.com/bacinger/f1-circuits/blob/master/LICENSE.md) |
| OpenStreetMap and Overpass | Candidate roads, building footprints, water, land use, circuit features. Coverage and building heights vary. Retain attribution and assess ODbL obligations for derived databases. | [OSM licence](https://www.openstreetmap.org/copyright), [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) |
| OpenTopography and Copernicus DEM | Global coarse elevation fallback. The 30-metre Copernicus dataset is too coarse for kerbs, banking, and narrow road detail; surface-model effects also matter. API access needs a key. Bake data offline. | [Developer information](https://opentopography.org/developers) |
| Spa and Wallonia | Strongest pilot candidate found: one-metre terrain from 2021–2022 and 25-centimetre orthophotography from 2023, catalogued as CC BY 4.0. Older survey imagery cannot establish all current barriers or circuit changes. LiDAR is another candidate. | [Terrain catalogue](https://geoportail.wallonie.be/catalogue/fe13bc84-e371-46ca-9632-8ad4139f1ee5.html), [orthophotography](https://geoportail.wallonie.be/catalogue/ad55c2ce-62ad-4c3c-b3cf-8fbc270a6b6e.html), [LiDAR](https://geoportail.wallonie.be/catalogue/ab14b035-c9b0-4c79-a2b6-36811fca96a1.html) |
| Silverstone and England | Environment Agency one-metre composite DTM, GeoTIFF, Open Government Licence. Verify circuit tiles and their survey dates. | [Official dataset](https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-digital-terrain-model-dtm-1m) |
| Interlagos and GeoSampa | Public LAZ LiDAR download candidate from the 2017 survey. The city reports approximately ten-centimetre precision and ten points per square metre; this is not proof of current circuit surface accuracy. | [City announcement](https://prefeitura.sp.gov.br/noticia/geosampa-veja-a-cidade-de-sao-paulo-em-3d) |
| Suzuka and Japan GSI | Five-metre DEM and imagery candidates; one-metre coverage exists in some areas. Exact circuit coverage and applicable reuse terms were not established. | [Dataset list](https://maps.gsi.go.jp/development/ichiran.html), [usage terms](https://www.gsi.go.jp/ENGLISH/page_e30286.html) |
| Monza and Lombardia | Regional DBGT mapping was identified as CC BY 4.0. Other imagery may be viewing-only; do not assume every regional dataset has the same licence. No confirmed reusable circuit terrain package was acquired. | [DBGT catalogue](https://www.geoportale.regione.lombardia.it/en/metadati?_detailSheetMetadata_WAR_gptmetadataportlet_identifier=r_lombar%3A0092b7ba-c697-433b-b5f2-9f9d9b8694e3&_jsfBridgeRedirect=true&p_p_id=detailSheetMetadata_WAR_gptmetadataportlet&p_p_lifecycle=0&p_p_mode=view&p_p_state=normal), [distribution information](https://www.geoportale.regione.lombardia.it/consultazione-e-distribuzione) |
| Singapore and SLA | Building outlines, road kerbs, and road centerlines are available through licensed requests. Public OneMap access does not establish a free downloadable 3D city dataset. | [SLA information](https://www.sla.gov.sg/geospatial/digitised-land-information/) |
| Bahrain and SLRB | One-metre-spacing DTM and aerial imagery are offered through purchase/request services. They were not established as free open data. | [Official products](https://www.slrb.gov.bh/en/products-and-services) |
| Monaco | No free high-resolution official terrain/3D package was confirmed. OSM and global elevation are fallbacks while seeking better authorised sources. | Coverage remains unresolved. |

An attempted live Overpass coverage check failed, so OSM feature coverage has not been verified. Survey precision, raster resolution, and map accuracy are different quantities. Do not promise centimetre-level circuit accuracy from these source candidates.

## Blender connection state

Blender is installed at `/Applications/Blender.app/Contents/MacOS/Blender`. Previously checked version: **5.2.2 LTS**, satisfying the official add-on's Blender 5.1+ requirement.

Use [Blender's official MCP project](https://projects.blender.org/lab/blender_mcp), described on the [Blender Lab page](https://www.blender.org/lab/mcp-server/). Do not replace it with an unrelated community package that happens to share the `blender-mcp` name.

The user registered this Codex server:

```bash
codex mcp add blender \
  --env BLENDER_MCP_HOST=localhost \
  --env BLENDER_MCP_PORT=9876 \
  -- /opt/homebrew/bin/uvx \
  --from 'git+https://projects.blender.org/lab/blender_mcp.git#subdirectory=mcp' \
  blender-mcp
```

This command is recorded for reference; registration is already done. `codex mcp get blender --json` confirmed it is enabled with those exact arguments and connection settings.

The user installed the official **mcp-1.0.3.zip** add-on through Blender's Install from Disk option. Their screenshot shows **Server is running** and **Auto Start** checked. At handoff time, `lsof -nP -iTCP:9876 -sTCP:LISTEN` confirmed Blender listening on **127.0.0.1:9876**. Blender's Allow Online Access setting is required by this add-on.

The user was told to keep Blender open and restart Codex so the new MCP tools load. This conversation did not expose callable Blender tools. Registration and a listening socket do not establish that Codex has completed an MCP handshake. A server launch check started fetching the official Git repository but was interrupted before completion, so first-launch package installation is also unverified.

In the new session, discover the available Blender tools and perform a read-only scene inspection to confirm communication. If tools are missing or startup fails, inspect MCP startup diagnostics and the package download rather than repeatedly adding the same server. Do not modify or overwrite the user's open scene during a connection test. No `.blend` scene or GLB asset was created here.

## Local preview and validation

At handoff time, a Node development server was listening on **port 5199**. Useful URLs if it is still running:

- `http://localhost:5199/?track=monaco`
- `http://localhost:5199/?track=monza`
- `http://localhost:5199/?track=spa`
- Append `&auto=1` for the centerline autopilot.

To start a preview if necessary:

```bash
npm run dev -- --host 127.0.0.1 --port 5199
```

For future implementation changes, use `npm test` and `npm run build`, plus visual and gameplay checks appropriate to the changed circuit. Existing tests cover builder, terrain, elevation profiles, progress, timing, car physics, settings, and sky. No test or build pass is claimed for this handoff; it contains documentation only.

Existing design and implementation documents live under `docs/superpowers/specs/` and `docs/superpowers/plans/`. Check relevant repository instructions before implementation.

## First actions in the new session

1. Read this handoff, applicable instructions, and current Git status.
2. Verify the official Blender MCP connection with a read-only scene inspection.
3. Confirm the first circuit and target season as needed. Spa is the recommended data pilot, but the user has not selected it.
4. Validate actual data coverage and licences, then crop a small useful dataset and record its provenance and coordinate system. Avoid broad downloads before coverage is known.
5. Make the first reconstruction milestone concrete: a correctly scaled road and terrain with one or two recognisable landmarks, exported efficiently and checked in the game before expanding to all eight circuits.

Suggested opening message for the new session:

> Read HANDOFF.md in this project and continue the F1 track accuracy work. First test the official Blender MCP connection using a read-only scene inspection. Use the existing project review and source research to prepare the first reconstruction milestone. Spa was recommended because of the Wallonia terrain and imagery, but I have not selected the pilot circuit or race season yet. Follow the deletion and credential rules in the handoff.
