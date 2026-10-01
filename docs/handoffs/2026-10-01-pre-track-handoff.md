# F1 Kart — continuation and multi-agent handoff

Updated: 2026-10-01. Workspace: `/Users/lintran/Documents/Coding/f1-kart`.

## Start here

The Spa 2026 geographic pilot and its trackside graphics pass are implemented.
The user liked the track and asked for smoother small height jolts, cleaner
close-up ground, and more detailed surroundings. That work is complete.

The next objective is to bring the **remaining seven circuits** toward the same
standard: Monza, Monaco, Silverstone, Suzuka, Singapore, Bahrain, and Interlagos.
The user explicitly said: **“We can spin up agents to work on all the other
tracks.”** Use a coordinator and separate track workers in the next session;
this handoff session did not launch workers or start those reconstructions.

Spa's target season is confirmed as 2026. A consistent 2026 target for the other
circuits is a proposed default; verify each event's actual layout and distinguish
that target from the dates of terrain, imagery, and building sources.

Read this file, `README.md`, and
[the current Spa specification](docs/superpowers/specs/2026-10-01-spa-geographic-pilot.md).
Earlier discussion is preserved in
[the historical session notes](docs/handoffs/2026-10-01-spa-session-history.md).
Those notes contain superseded statements about unselected Spa, untested Blender
access, compressed Spa length, and older test counts; use this file as current state.

## Git and GitHub: verified state

- Git is **already initialized**, with existing local history. Branch: `main`.
- Current committed HEAD: `44d833bcbae5c9b0f83524f870ddd914934194b4`,
  `fix: release car-viewer GL context and make menu scrollable on short viewports`.
- **Spa's changes, assets, and this handoff are still uncommitted.** Many files
  are modified or untracked; this is completed work to preserve, not disposable output.
- At the user's explicit request, `origin` was added as
  `https://github.com/TrnLinh/f1.git` for both fetch and push.
- GitHub repository: [TrnLinh/f1](https://github.com/TrnLinh/f1).
  It is **public**. `git ls-remote` returned no refs: the repository is empty.
- The active GitHub CLI account is **`TrnLin`**, profile display name **Rin**,
  authenticated through the keyring. This is a different login from owner `TrnLinh`.
- `gh repo view` reports **READ** permission for that active account.
  Remote attachment succeeded; authenticated write access is unresolved.
  No fetch, commit, push, account switch, or GitHub publication occurred in this turn.
- The user updated repository-local commit author configuration to **TrnLinh**,
  **`tranhoanglinh2005@gmail.com`**. Commit identity and GitHub authentication are separate.
  Keep the existing identity unless the user changes it.
- A subsequent `git push --dry-run origin main` was denied with HTTP 403:
  Git still authenticated as `TrnLin`. Updating `user.name`/`user.email` does not
  update GitHub credentials. Browser sign-in for the intended account was started.

Useful checks that do not expose credentials:

```bash
git status --short --branch
git remote -v
git config --get user.name
git config --get user.email
gh api user --jq '{login: .login, name: .name, html_url: .html_url}'
gh repo view https://github.com/TrnLinh/f1.git --json nameWithOwner,isPrivate,viewerPermission,defaultBranchRef
```

For a future push, the user can authenticate an account with write access, such
as `TrnLinh`, or grant `TrnLin` collaborator write access. Attaching `origin`
did not itself authorize publishing the current working tree. Do not publish
credentials, caches, or local-only artifacts.

## Rules carried forward

- **Ask before any deletion**, naming the exact action and targets. This applies
  to files, directories, branches, records, and Blender objects/data blocks.
  No `rm`, `git clean`, destructive scene clears, branch/worktree removal, or
  equivalent cleanup without explicit permission. Use new names for asset revisions.
- API credentials live in `/Users/lintran/.zshrc`, not `.zhrc`. If required,
  `source ~/.zshrc` in the same shell as the authenticated command. Use environment
  variables; never print token values or copy them into documents, files, or commits.
- Preserve all existing work, Spa assets, source notices, and the user's open Blender
  scene. Local reversible work and read-only research do not need repeated approval.
- Parallel agents are now explicitly authorized for the seven remaining tracks.
  Do not turn this into unrelated work or start publishing to external services.

## What is implemented

The game uses Vite, Three.js `^0.166.0`, Vitest, and `playwright-core`. Eight tracks
are playable. Spa is the only geographic reconstruction; the other seven still
use compressed procedural geometry and legacy terrain derived from centerlines.

Spa now has:

- A metre-scale centerline, **6,989.59m** rendered length versus the **7,004m**
  official reference, with roughly **102m** elevation range.
- Numeric SPW 2021–2022 bare-earth terrain: **189 × 267** samples at **10m**
  spacing, extracted from a **0.5m** source raster. Display cells interpolate to
  **5m**, producing **200,941** terrain vertices; this does not add survey detail.
- Licensed spring **2026** aerial imagery, exported at **1m/pixel**. A clean,
  heuristic surface-colour derivative and **4m** procedural detail tiles are used
  at driving height; high aerial views blend back to the intact original image.
- Varied conifers/broadleaf trees, undergrowth, spatial instancing batches,
  soft elevated cloud layers, and adjusted lighting/fog.
- Folded Armco, separate posts, catch fencing, and approximate braking boards.
- Pit garage bays, upper window frames, entrance canopies, and supported grandstand
  beams, risers, and individual seats. Roof outlines were traced from the imagery;
  heights and facade/seating details are estimates.
- Gentle five-tap road height filtering, changing control points by at most
  **0.131m** while retaining the main hills. The shared locator now interpolates
  height/progress continuously, including the lap seam; Spa interpolates road pitch.
- A separate best-lap namespace: `spa-2026-geography-v1`. Other track records remain.

Spa is a useful visual/geographic baseline, not a survey-accurate race-day model.
Widths, kerb runs, continuous barriers, banking, pit lane, start/finish, and equal-third
sector timing remain approximate. Do not copy those placements as verified facts.

## Key files and reproducibility

| File | Purpose |
| --- | --- |
| `src/track/data/spa-2026.json` | Road points, projected origin/CRS, numeric raster, imagery bounds/hash, vegetation candidates, source metadata |
| `src/track/data/spa-ortho-2026.jpg` | Intact licensed source crop |
| `src/track/data/spa-surface-2026.jpg` | Derived visual ground palette |
| `src/track/data/spa-landmarks.json` | Digitized roof outlines and estimated landmark heights |
| `src/track/data/spa-landmarks-detail-v2.glb` | Current 1.73MB runtime landmark asset |
| `assets/spa-2026-detail-v2.blend` | Current editable scene, with packed imagery and road/terrain reference |
| `assets/spa-2026.blend`, `src/track/data/spa-landmarks.glb` | Original pilot assets, intentionally preserved |
| `src/track/data/ATTRIBUTION.md`, `public/track-data-attribution.txt` | Source licences, transformations, assumptions, distributed credits |
| `scripts/bake-spa.py` | Coordinate-fingerprinted bake, offline by default; `--fetch` acquires missing source samples |
| `scripts/bake-spa-surfaces.py` | Offline derivation of clean ground colours; source image remains intact |
| `scripts/build-spa-blender.py` | Separate metric asset scene/export; refuses existing output names and restores active scene |
| `scripts/blender-mcp.py` | Official Blender MCP Python-client fallback |
| `src/track/heightfield.js` | Bilinear terrain queries and spatially indexed road-corridor blending |
| `src/track/profile.js`, `src/progress.js` | Road filtering and continuous windowed track location |
| `src/track/spa-trackside.js`, `src/track/scenery/spa-forest.js` | Current Spa barrier/forest/cloud detail |
| `scripts/check-spa.mjs` | Fixed-step Spa lap, asset/error checks, six driving screenshots, aerial view |

Spa coordinates use EPSG:3812 horizontally and EPSG:5710 vertically. One unit is
one metre. Three.js axes are `[easting-E0, height-H0, N0-northing]`; Blender uses
`[x, -z, y]`, and glTF converts back to game axes. Choose appropriate projected
CRSs per new circuit, record each origin/datum, and keep its assets in that same frame.

The source terrain and image metadata/licences were verified in the Spa session.
Exact URLs and modifications are recorded in the attribution and JSON; preserve them.
Most numeric query caches are in ignored `scratch/spa-2026/`. Other worktrees will
not inherit those ignored caches. The generated distributable data is sufficient
for running the game; copy needed caches explicitly for offline rebaking.

## Multi-agent execution plan

Keep one coordinator responsible for integration and up to three concurrent
track workers when four total slots are available. Use additional waves rather
than attempting seven simultaneous workers beyond the session's capacity.

Suggested waves, adjustable as source coverage is verified:

1. Silverstone, Monza, Interlagos: public regional terrain/mapping candidates.
2. Suzuka, Monaco, Singapore: bridge/urban landmarks and uneven data coverage.
3. Bahrain, plus follow-up work from earlier waves.

Every worker owns one circuit and must deliver source research, a reproducible
small-area bake or honestly labelled fallback, local assets/materials/scenery,
implementation notes, integration instructions, and visual/gameplay validation.
Do useful bounded fallback work when a high-resolution source is unavailable;
report the data gap rather than inventing accuracy or stalling the other tracks.

### Protect the current baseline before parallel edits

The committed HEAD predates all Spa work. **A worktree created from HEAD alone
will lose the current Spa baseline.** Before branching workers, the coordinator
should review the working tree and make a local checkpoint commit of the current
Spa code, distributable assets, notices, and handoff. A local checkpoint does not
publish to GitHub. Respect the configured author or the user's updated choice.

Exclude `node_modules`, `dist`, screenshots, temporary exports, and large raw caches.
`.gitignore` already ignores `dist` and most of `scratch`, but legacy GeoJSON and
`elev-*.json` files in `scratch` are tracked and must remain available. Review the
staged diff and asset sizes before committing; use explicit paths rather than
blindly including unrelated files.

Workers should then use separate branches/worktrees from that checkpoint, or
strictly non-overlapping ownership in a shared checkout if worktrees are unavailable.
Tell each worker its absolute working directory; agents otherwise share the parent
workspace. No worker may reset or clean another worker's files. Retain worktrees
and branches after integration until deletion is explicitly approved.

Suggested worker-owned paths:

- `src/track/data/<track>-2026.*`, `<track>-landmarks*.glb`, `<track>-ATTRIBUTION.md`
- `src/track/circuits/<track>.js` for an isolated configuration export
- `src/track/scenery/<track>-detail.js`
- `scripts/bake-<track>.py`, `scripts/build-<track>-blender.py`, `scripts/check-<track>.mjs`
- `assets/<track>-2026-v1.blend`, `tests/<track>-geography.test.js`
- `docs/tracks/<track>-2026.md` for source evidence, assumptions, and integration notes

These new paths are a proposed ownership convention, not existing APIs. Agree on
interfaces with the coordinator before wiring them into the game.

### Shared integration files: coordinator ownership

Reserve `src/track/layouts.js`, `layoutPoints.js`, `builder.js`, `terrain.js`,
`heightfield.js`, `profile.js`, `textures.js`, `src/game.js`, `src/progress.js`,
`src/hud.js`, `src/menu.js`, `src/track/scenery/index.js`, `helpers.js`, root README,
and the consolidated distributed attribution for the coordinator. Workers send
small proposed integration patches rather than simultaneously editing these files.

**Important migration traps to resolve before enabling more geographic tracks:**

- `terrain.js` has a geographic-data branch but hardcodes Spa's image URLs,
  surface palette, shader names, and imagery assumptions. Parameterize asset URLs
  and terrain/material options per circuit, with an explicit no-imagery fallback.
- `builder.js` calls **`addSpaBarriers` for every layout with `geography`**.
  Geographic data should not automatically select Spa's barrier style or placement.
- HUD credits currently label any geographic track **SPW / CC BY 4.0** and HUD/menu
  season text is hardcoded to **2026**. Drive credits, attribution URL, season,
  and precision labels from per-track metadata before integrating other sources.
- `roadGroundHeight` blends to the road's height and needs a deliberate treatment
  of crossings/bridges. Preserve Suzuka's branch disambiguation and terrain below
  its deck; do not let a bare-earth DEM flatten the bridge or lift the whole ground.
- The legacy `scripts/generate-layouts.mjs` rewrites **all** compressed layouts and
  can fetch/overwrite caches. Workers should make separate geographic bakes rather
  than concurrently running that script or manually editing generated coordinates.
- Full-scale conversions change driving distances and lap records. Keep geometry,
  collision bounds, terrain, minimaps, spawn, and timing consistent. Introduce a new
  timing namespace when a track's scale/layout changes; preserve old saved data.

The coordinator can generalize these interfaces while workers research and bake
their isolated circuit data. Preserve Spa's existing visual result during refactoring.

### Worker acceptance criteria

- Verify exact coverage, acquisition date, licence/reuse terms, units, CRS and vertical
  datum from primary sources. Keep URLs/hashes and transformations with each artifact.
- Start with a small useful crop; avoid province-wide or national archives where
  bounded tiles/services are available. Data resolution does not establish road accuracy.
- Compare the projected trace to imagery and the actual target-season circuit layout.
  Use metre scale for a geographic reconstruction; explicitly label coarse or synthetic data.
- Add recognisable mapped landmarks and setting-specific surfaces/vegetation. Keep
  close-up textures sharp in physical units; avoid stretching aerial shadows over the road.
- Preserve the main measured climbs/dips while suppressing short sampling chatter.
  Validate terrain/road joins, crossover clearance, source bounds, and unsupported heights.
- Use spatial instancing and sensible mesh/texture budgets. Include high/low graphics
  views, runtime/asset-load errors, and an entire simulated lap. Check manual acceleration,
  braking, steering, off-track behaviour, reset, pause, minimap and timing where affected.
- Report what is measured, traced, estimated, and missing. Finish with concrete files,
  validation results, and a small integration patch/commit for the coordinator to review.

## Source starting points for the other tracks

These are **research candidates**, not newly verified usable datasets. Recheck
coverage, access and terms before downloading or redistributing. Links and prior
research are preserved in the historical session notes.

| Track | Existing source input and scene | Research starting point / distinctive work |
| --- | --- | --- |
| Monza | `scratch/it-1922.geojson`; `parkland.js` | Lombardia DBGT regional mapping (previously identified as CC BY 4.0); verify reusable imagery/terrain separately. Park forest, pit complex, grandstands, old banking if supported. |
| Silverstone | `scratch/gb-1948.geojson`; `countryside.js` | England Environment Agency 1m composite DTM/OGL candidate; verify tile dates and circuit coverage. Wing, pit lane, grandstands and broad runoff. |
| Interlagos | `scratch/br-1940.geojson`; `hillside.js` | GeoSampa 2017 LAZ LiDAR candidate; verify download/reuse conditions and later earthworks. Strong terrain, pit complex, urban surroundings. |
| Suzuka | `scratch/jp-1962.geojson`; `funfair.js` | Japan GSI DEM/imagery candidates; exact 1m/5m circuit coverage and terms unresolved. Essential working overpass, pits/grandstands and correctly placed Ferris wheel. |
| Monaco | `scratch/mc-1929.geojson`; `riviera.js` | No confirmed free high-resolution official terrain/3D package. Investigate licensed map/building footprints and an honest coarse fallback. Tunnel, harbour, street boundaries and terraced buildings. |
| Singapore | `scratch/sg-2008.geojson`; `nightcity.js` | SLA data is available via licensed requests; OneMap viewing is not permission to redistribute a 3D city. Validate the target-season layout, night lighting and mapped skyline. |
| Bahrain | `scratch/bh-2002.geojson`; `desert.js` | SLRB terrain/imagery products were purchase/request candidates, not confirmed free open data. Investigate licensed/coarse alternatives. Desert, tower/pit complex, runoff and track lighting. |

The tracked GeoJSON centerlines come from `bacinger/f1-circuits` (MIT). They are
starting traces, not surveyed road edges or a guarantee of current 2026 layouts.
OSM/Overpass is a possible additional source with attribution/ODbL obligations;
prior Overpass attempts failed, so coverage is unverified. OpenTopography/global
DEM is a coarse fallback; obtain credentials via the environment if required.

## Blender: working connection and safe authoring

Blender is installed at `/Applications/Blender.app/Contents/MacOS/Blender`,
last checked version **5.2.2 LTS**. The official add-on is running on
**127.0.0.1:9876** and the official MCP handshake and code execution succeeded.
Native Blender tools were unavailable in this session; the fallback is working.

Registered server command:

```text
/opt/homebrew/bin/uvx --from 'git+https://projects.blender.org/lab/blender_mcp.git#subdirectory=mcp' blender-mcp
```

Environment settings: `BLENDER_MCP_HOST=localhost`, `BLENDER_MCP_PORT=9876`.
Read-only check: `uv run scripts/blender-mcp.py --inspect`.
Run a project-owned asset script: `uv run scripts/blender-mcp.py --code scripts/build-<track>-blender.py`.

**Only one worker may mutate the live Blender process at a time.** The coordinator
must serialize these calls; research and offline baking can run concurrently.
Use separate metric asset scenes and unique collection/material/output names.
The user's original active scene is `Scene` with Cube, Camera and Light. Save
`bpy.context.scene` and restore `bpy.context.window.scene` in `finally`, including
after GLB export (the exporter changes the active scene despite context overrides).
Do not clear scenes or delete objects. Existing pilot and partial export scenes
remain intentionally. Existing output names are protected; use new versioned names.

Blender 5.2 polygon tessellation may return integer indices; the Spa script handles
indices and vector results. Export only relevant asset collections, retain editable
`.blend` files and source metadata, and verify glTF axes/scale in the game.

## Preview and validation baseline

The Vite server was still listening on **127.0.0.1:5199** during this handoff.
`http://127.0.0.1:5199/?track=spa` opens Spa; append `&auto=1` for autopilot.
If needed, start it with:

```bash
npm run dev -- --host 127.0.0.1 --port 5199
```

Last implementation checks, completed in the Spa polish session:

- `npm test`: **59 tests pass**.
- `npm run build -- --emptyOutDir false`: passes; the existing large-chunk advisory
  remains (approximately 367KB gzipped application JS). Keep the flag to avoid deletion.
- `node scripts/check-spa.mjs`: Spa completes a **151.100s** fixed-step lap; both
  landmarks load, terrain vertex count matches, and browser/asset errors are empty.
- All eight circuits completed fixed-step autopilot laps without page errors,
  including Suzuka's bridge. Both Spa graphics tiers and facade/grandstand views
  were inspected. These lap times are development checks, not real F1 performance.
- `git diff --check` passed. This handoff turn changed documentation and remote
  configuration only; it did not rerun gameplay tests or change game code.

For new work, run appropriate checks after each integration, preserve Spa's driving
and aerial views, and recheck all eight circuits after shared engine changes.
`node scripts/lap.mjs <track> 240` is a slower wall-clock helper; adapt the fixed-step
approach in `check-spa.mjs` for efficient whole-lap validation.

Screenshots/reports remain in ignored `scratch/`: `spa-2026-*.png`,
`spa-2026-validation.json`, and `spa-trackside-validation.json`. The latter's
high-tier draw-call count is the composer's final pass, not a whole-scene count;
its CPU timings are not a GPU/FPS benchmark. Use actual scene render statistics
and frame measurements for future performance claims.

## Suggested opening message for the new session

> Read HANDOFF.md and continue improving the remaining seven tracks. Use agents,
> one per track in waves, with a coordinator owning shared integration. Preserve
> the completed Spa 2026 work and follow the documented Git, deletion, credential,
> and Blender rules. First protect the current uncommitted baseline, then
> generalize the Spa-specific asset/credit hooks while workers verify sources and
> build their isolated circuit assets. Use 2026 as the target season unless I
> specify otherwise, and label older/coarse/estimated data honestly. Origin is
> already connected to TrnLinh/f1; the currently authenticated TrnLin account has
> read-only access, so do not assume a push will succeed.
