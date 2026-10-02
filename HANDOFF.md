# F1 Kart — integrated circuit handoff

Updated: 2026-10-02. Workspace: `/Users/lintran/Documents/Coding/f1-kart`.

## Current objective and state

The user's requested seven original upgrades and three added tracks are integrated
locally: Monza, Monaco, Silverstone, Suzuka, Singapore, Bahrain, Interlagos, Qatar
(Lusail), COTA and Jeddah. Spa's completed reconstruction is preserved. Eleven
circuits are available. Monaco's follow-up animated sea/yacht pass is integrated,
with 57 vessels, open water, piers, quays and breakwaters. The initial circuit work is complete; the follow-up fixes and audit below are also integrated locally.

## Latest fix — Singapore grandstand turn clearance

The 95m stand formerly anchored at 3490m covered another road branch at
1877.728m (sample 626). Its centre-only check missed the rotated canopy ends.
Singapore now fits complete stand envelopes against every road segment and
boundary. All five original lengths/sides remain; the fourth moves to 3551.486m
and its columns follow local terrain. Palms/secondary skyline reserve its footprint.
All 7,736 actual stand instances clear the road boundary by at least 4.938m.
See [Singapore's correction](docs/tracks/singapore-2026.md#grandstand-turn-clearance-correction).

Integrated validation: 126 tests in 30 files pass; production build passes with
existing output preserved. Singapore's full lap, timing, keyboard controls,
terrain edges and high→low→high restoration pass with zero page/asset errors.
Independent browser canopy/support checks and fixed-turn screenshots are in
`scratch/singapore-stands/after/`; prior obstruction is retained in
`scratch/singapore-stands/before/`. Reproduce with
`node scripts/check-singapore-stand-clearance.mjs` against root port 5199.
Track coordinates, widths, heights and timing are unchanged. Worker commit
`da0994c` is integrated as `4d3445a`; retained Singapore branch/worktree remains.

## All-circuit follow-up — internet photos, maps and surroundings

The user requested the same photo → layout → surroundings workflow for every
track. Agents inspected primary operator/architect/FIA photographs and maps in
retained per-track branches/worktrees. Ten track updates are integrated locally;
Spa's completed road, assets, forest and barriers remain unchanged. See the
[all-circuit review](docs/tracks/photo-review-2026.md) for changes, primary
sources, publication dates and remaining accuracy limits.

- Monza: rounded finish tower, suspended podium and historic oval flyover.
- Silverstone: Hilton/80m bridge, all 60 Escapade units and The Gallery.
- Suzuka: stepped, grounded pit terraces/48 garage bays, control tower,
  Center House/connector, team offices and terrain-following paddock paving.
- Bahrain/Interlagos/Qatar: Oasis garages/tower roof; hospitality centre and
  grounded structures; pit balconies, media centre and Turn 1 viewing hill.
- COTA/Jeddah/Singapore: amphitheatre seating/stage alignment; five marina
  fingers/50 yachts; ArtScience Museum and Helix Bridge.
- Monaco: v4 Casino/main frontage follows mapped northwest orientation, with
  original domes, clock, arches, columns, decorated sides and lettering.
  Café/square positions use mapped references. Complete OSM route/building/square
  XML and coordinate comparisons are pinned with ODbL notices. The retained
  Casino/Spélugues/Nouvelle road trace agrees with mapped source nodes within
  approximately 0.13–2.5m of the 3m samples; no road/profile/timing rewrite.
  The chicane is now a compact estimated 87×42m apron, short low blocks/tyres and
  plain guidance paint. Twelve original terraced basement/frontage masses cover
  the artificial bare hillside beside the preserved uphill street. All road and
  escape envelopes clear the new masses. Architecture and terrain remain estimates.
- Menu: the tiny showcar panel is replaced with a 340px circuit/terrain/scenery
  overview; hover/focus selects it, camera-space bounds fit all 11 layouts, and
  terrain images trigger guarded rerender after loading. Delayed Spa images do
  not repaint another selected track. Renderer/context lifecycle is bounded.

Final integration validation: 124 tests in 29 files pass, production build passes
with preserved output (JS 2549.93KB / 869.68KB gzip; existing Vite chunk advisory).
All 11 full fixed-step laps, saved timing, actual keyboard controls, rendered
asphalt edges and high→low→high restoration pass with zero page/asset errors.
Monaco remains 111.233s / 3321.237m; revised-apron driving reaches its outer wall,
rejoins, prevents nose penetration and preserves correct invalid-lap/reset/best
behavior with 0m floor-query mismatch. Actual Casino vertices have at least 7.97m
road-boundary clearance. Menu returns still reach 2 buffers/21 textures on the
main renderer. Spa protected files show no diff against 022618a.

Reports: `scratch/photo-review-integrated-2026/combined-report.json`,
`scratch/photo-review-integrated-2026/silverstone/*-grounded-*.png`,
`scratch/photo-review-switching-2026/`, `scratch/circuit-preview-2026/final/`,
`scratch/monaco-casino-v4/`, and each worker's retained photo-review scratch.
The complete 2026 Monaco media kit is in
`scratch/monaco-photo-references-2026/`; an older interrupted download remains
preserved and was not used. No file/worktree/branch/Blender deletion or remote
push occurred. Shared preview work is `b5f1b46`; shared height/loading hooks are
`02ae81d`; final Monaco wiring is `5548447` (retained Monaco equivalent `bb8fe6b`).
Source SHA history per track is recorded in the retained branch table below.

Architectural dimensions, local widths and many functional runoff polygons remain
unverified. This pass is not photogrammetry or a claim of exact 2026 race-day edges.
The earlier width/runoff inventory still records the named remaining escape gaps.

## Earlier follow-up — widths, runoff, Monaco and grandstands

The user's two audit questions are resolved in
[width-runoff-audit-2026.md](docs/tracks/width-runoff-audit-2026.md), with primary
sources, publication years, all eleven effective widths and named runoff gaps.
This is a checked inventory, not a claim that every real runoff has been rebuilt.

- Silverstone asphalt 13→15m (published average), Interlagos 11→12m (published
  minimum) and Bahrain 13→14m (historical GP minimum). All use separate `-width-v2`
  timing IDs; earlier records remain. Other uniform widths remain estimates.
  COTA 14m already lies within the operator's 42–52ft range. Current exact Monaco
  and Singapore width ranges remain unknown in this audit.
- The stylized car's visible transverse envelope is 1.9m, previously 2.361m.
  Length/height/wheelbase remain. Generic physical wall clearance is 0.95m.
- Jeddah and Singapore stand rows/seat facing are corrected toward the road.
  Actual instance transforms are acceptance-tested. COTA stands now use local
  hillside terrace bays, continuous canopy and foundations/supports checked
  against actual displayed terrain: 521 post contacts and 78 canopy beams.
- Monaco has 1,144 apartments and seven identifiable original landmarks: Casino,
  Hôtel de Paris, Café de Paris, Fairmont, Sainte-Dévote, Hermitage and Palace.
  Its animated sea and 57 yachts remain. Complete building/support footprints
  clear every road branch and the reserved refuge.
- Monaco's estimated tunnel is 338.718m including 240m enclosed core and a final
  seaward gallery, with 12.2m inner width, 4.8m ceiling and 4.6m rib clearance.
  Camera clamping follows the road beneath the camera and constrains both height
  and lateral position. Architectural dimensions remain unmeasured estimates.
- Nouvelle Chicane has a connected, bounded drivable refuge. `runoff.js` provides
  polygon queries, road-conforming surface tessellation, terrain carving and
  oriented vehicle-envelope collision at its outer barriers. Builder wall gaps
  agree with the footprint on both sides. Building/pavement/palm placement reserves
  the entire refuge. Escape use invalidates the lap; R reset preserves invalidity;
  a forward start-line crossing starts a valid next lap. Invalid laps never save best.
- Other named functional runoff remains unmodeled or decorative behind walls,
  including Monaco's Sainte Dévote/Mirabeau. The audit documents exact locations
  and evidence gaps. Spa visuals are not declared missing and remain unchanged.

Final follow-up validation (2026-10-02): 107 tests in 25 files pass; production build
passes with existing output preserved (JS 2484KB / 839KB gzip, existing Vite chunk
advisory). All 11 fixed-step laps, saved timing, real keyboard controls, both
rendered asphalt edges, pause/reset and high→low→high checks pass with zero errors.
Monaco's final lap remains 111.233s / 3321.237m / 51.429m relief. Dedicated real
physics checks drive from the road into the refuge, stop inside its outer wall,
rejoin, prevent nose penetration, reset, reject an invalid saved lap and begin
an eligible next lap; floor-query mismatch is zero in that drive. Angled tunnel
camera tests stay within ±5.35m lateral and below the ribs. Repeated circuit/menu
returns still reach identical actual GPU allocation baselines (2 buffers / 21 textures).
Spa protected source paths show no diff against 022618a; no files, worktrees,
branches or Blender objects were deleted, and no remote push occurred.

Current reports and inspected screenshots:
`scratch/tracks-followup-2026/`, `scratch/monaco-final-2026/`,
`scratch/monaco-streets-v3/`, `scratch/monaco-city-v3/`, and
`scratch/track-switching-followup-2026/`. COTA before/after and Jeddah/Singapore
orientation images are in their retained worktrees. Run
`node scripts/check-monaco-streets.mjs` against root port 5199 for integrated
refuge/camera/timing QA. The older sea-pass validation further below is historical.

Read `README.md`, per-circuit `docs/tracks/<id>-2026.md`, and source notices.
The original pre-track handoff is preserved at
[2026-10-01-pre-track-handoff.md](docs/handoffs/2026-10-01-pre-track-handoff.md).
Earlier Spa discussion remains in
[the historical session notes](docs/handoffs/2026-10-01-spa-session-history.md).
These historical files contain superseded auth, scale and validation statements.

## Git and GitHub

- `main` contains all integrated local work. Use `git log -8 --oneline` for current HEAD.
- Completed Spa was first checkpointed at
  `022618acc98e1cfdd32cc3e293bd9d131313c0f1`.
- Origin: `https://github.com/TrnLinh/f1.git`.
- GitHub CLI now authenticates as **TrnLinh**, with **ADMIN** repository access.
  `git push --dry-run origin main` succeeds. The old TrnLin/READ/403 problem is resolved.
- Commit identity remains repository-local `TrnLinh <tranhoanglinh2005@gmail.com>`.
- No remote publication occurred. Prior origin attachment/authentication did not
  authorize publication; obtain explicit user instruction before pushing.
- Every circuit has a separate retained branch/worktree. Do not remove them.

Safe auth checks (never print credentials):

```bash
git status --short --branch
git remote -v
gh api user --jq .login
gh repo view TrnLinh/f1 --json viewerPermission
git push --dry-run origin main
```

## Rules carried forward

- Ask explicit permission before **any deletion**, naming exact action and targets:
  files, directories, branches, worktrees, records and Blender objects/data blocks.
  No rm, git clean, destructive reset/scene clear or equivalent cleanup.
- Credentials are in `/Users/lintran/.zshrc`. If needed, source it in the same shell
  as the command. Never print values or copy them into files, messages or commits.
- Preserve Spa data/assets/source notices and the user's open Blender scene.
- User explicitly authorized agents and a branch/worktree per circuit. A coordinator
  owns shared files; workers own one track. Use waves within available agent slots.
- Local fixes, read-only research and reversible work are authorized. Do not publish
  or message external people without user instruction.
- Build with `npm run build -- --emptyOutDir false` to preserve existing output.

## Retained branches and worktrees

All paths below are under `/Users/lintran/Documents/Coding/f1-kart-worktrees/`.
The coordinator integrates owned commits by cherry-picking; no branch was removed.

| Directory | Branch | Owned deliverable |
| --- | --- | --- |
| spa | tracks/spa-complete-2026 | 022618a — protected baseline |
| silverstone | tracks/silverstone-2026 | 41f7933 + c14b1a3 + 653e701 — width/hotel/bridge/Escapade |
| monza | tracks/monza-2026 | 8f9fc52 + ae7383b — tower/podium/flyover |
| interlagos | tracks/interlagos-2026 | c67343b + 70fba08 + 461d6dc — width/hospitality/grounding |
| monaco | tracks/monaco-2026 | 35a9ddb + da65632 + ae8c072 + 90fbaeb + c3dff7f + bb8fe6b — city/tunnel/refuge/Casino/apron |
| monaco-city | tracks/monaco-city-detail-2026 | cdc26e7 + 253d3ea — city/ornate Casino module |
| suzuka | tracks/suzuka-2026 | 728a3ec + 54326bd + 4203a8c + 39d72cf — stepped pit/paddock |
| qatar | tracks/qatar-2026 | c5a8c9a + 3338e15 — pit/media/Turn 1 hill |
| singapore | tracks/singapore-2026 | 2926a31 + e501c81 + a8b0ad8 + da0994c — stand facing/clearance/ArtScience/Helix |
| cota | tracks/cota-2026 | 2f307c9 + 35ee533 + 1348a8e — grounded stands/amphitheatre |
| bahrain | tracks/bahrain-2026 | 5903081 + 97ea3aa + 15e105d — width/Oasis/tower/grounding |
| jeddah | tracks/jeddah-2026 | 234c9d3 + d30ba1e + 909e6b7 + 2d750a0 — stands/marina |

Worker branches may include shared prerequisite cherry-picks. Cherry-pick only
new owned commits when continuing, not their whole prerequisite history.
Monaco now also contains the shared car/runoff prerequisite and the city deliverable;
its owned runtime follow-up is 90fbaeb (main equivalent 8de0707). Width fixes were
backported individually to Silverstone, Interlagos and Bahrain.
Ignored caches/screenshots do not automatically appear in another worktree.

## Geometry, sources and limits

One game unit is one metre for every active circuit. The 2026 target is independent
of data acquisition date and verified race-day geometry. Landmarks, widths, kerbs,
continuous barriers, decorative pit lanes, spawn/finish and equal-third sectors
are estimates unless a track note explicitly establishes measured evidence.

| Circuit | Rendered metres | Terrain evidence and setting |
| --- | ---: | --- |
| Spa | 6989.587 | SPW 2021–2022 bare earth, 10m export; licensed spring 2026 aerials. Original forest, barriers and detailed GLB landmarks preserved. |
| Silverstone | 5890.482 | EA 2019 campaign, nominal 1m source exported at 10m, EPSG:27700/Newlyn. Wing, solar arrays and supported stands. |
| Monza | 5786.829 | Fingerprint-validated inherited coarse heights; synthetic surroundings. Forest, pits, stands and estimated banking remnant. |
| Interlagos | 4289.948 | Fingerprint-validated inherited coarse heights; synthetic 20m raster with 5m display cells. Urban hills, pits and stands. |
| Monaco | 3321.237 | Coarse inherited profile, 51.429m main climb; synthetic 10m terrain with 2.5m display cells. 1,144 apartments, seven landmarks, animated sea/57 yachts, concrete tunnel and connected refuge. |
| Suzuka | 5805.557 | Bounded GSI 10m grid, 98.84% DEM5A/rest DEM10B; source epochs unresolved. Estimated bridge underside clearance 7.824m. |
| Singapore | 4928.287 | Current post-2023 long-straight topology checked against organiser's 2026 map; coarse heights, synthetic 4m display ground. Night skyline/Flyer. |
| Bahrain | 5406.039 | Historical requested Sakhir trace, coarse heights; synthetic desert. Tower, garages, stands and palms. |
| Qatar/Lusail | 5409.079 | Pinned MIT historical trace; flat synthetic ground, no measured vertical datum. Night pits/stands/runoff. |
| COTA | 5517.807 | 2017 USGS 3DEP bare earth, 10m crop, EPSG:32614/NAVD88; 26.7m approximate T1 rise. Tower, pits and stadium. |
| Jeddah | 6168.751 | Pinned MIT historical trace, EPSG:32637; flat synthetic coastal ground. Night skyline, pits, fencing and palms. |

Source hashes, exact origins, licences and transformations accompany each artifact.
Do not infer local source dates/datum from nominal Mapzen resolution or array length.
Inherited caches are accepted only after reconstructing original request coordinates
and checking fingerprints. No hillshade or aerial colours were decoded as elevation.
Subdividing a terrain mesh adds interpolation, not new survey evidence.

Monaco's city/harbour/sea and yacht geometry are original estimates. Google Maps
and official Port Hercule information are reference material; no Google imagery or
proprietary 3D city is redistributed. Road height, hill profile, tunnel and timing
namespace remain intact after the sea pass.

2026 event metadata is explicit in track notes: official current sources do not
establish a 2026 Sakhir or Jeddah race-day layout. The requested historical circuits
remain playable; no venue was silently substituted. Other historical traces also
retain honest target-season verification flags.

## Shared implementation and ownership

Worker-owned: `src/track/circuits/<id>.js`, `<id>-detail.js`, track data/notices,
`bake-<id>.*`, `check-<id>.mjs`, geography tests, and `docs/tracks/<id>-2026.md`.
Coordinator-owned: layouts, builder, terrain/heightfield, scenery interface, game,
metadata, HUD/menu, consolidated attribution, README and this handoff.

- `layouts.js` merges seven upgraded configurations, keeps Spa explicit, and appends
  complete Qatar/COTA/Jeddah configurations.
- `terrainOptions` handles imagery URLs, no-imagery detail, tint, mesh refinement and
  optional display cell size. Spa imagery/surface paths and shader behaviour remain.
- Synthetic ground uses spatially indexed road-corridor blending. Both rendered outer
  asphalt edges are checked, because query continuity alone cannot detect triangle intrusion.
- Ground queries use bare-ground height under Suzuka's lifted deck. The bridge lift
  mask's control-index interpolation is a near-uniform arc-length approximation;
  validated clearance bounds it here. Do not flatten the deck or raise its ground.
- Spa barriers require `barrierStyle: 'spa'`; geographic data alone is insufficient.
- `detailScenery(ctx)` replaces legacy theme scatter. Register optional detail as
  direct Groups in `ctx.qualityGroups`; `setQuality` must restore original visibility.
- Physical 4m asphalt detail is opt-in. Per-track source/precision/season metadata
  drives HUD/menu labels, instead of hardcoded Spa credits.
- Session disposal releases InstancedMesh attributes and light shadow targets in
  addition to geometry/material textures. Actual WebGL allocation checks verify
  repeated menu returns do not accumulate these resources.
- Every scale-changing reconstruction has a separate timing namespace. Old best-lap
  keys remain; Monaco's sea-only follow-up does not need a new road timing key.
- `sync-track-attribution.mjs` preserves the original Spa/base notice and adds ten
  track notices. Upstream raw MIT GeoJSON may contain intentional trailing whitespace;
  preserve pinned bytes/hashes. Authored-file whitespace checks still must pass.

## Spa baseline to preserve

Spa is 6989.587m versus the 7004m reference, with roughly 102m relief. Numeric
terrain is 189×267 at 10m, displayed at 5m/200941 vertices. The intact aerial crop,
heuristic close-up colour derivative and original detailed Blender assets remain.

Key paths: `src/track/data/spa-*`, `assets/spa-*`, `src/track/spa-trackside.js`,
`src/track/scenery/spa-forest.js`, and `src/track/data/ATTRIBUTION.md`.
Use `git diff 022618a -- <these paths>` to verify preservation after shared edits.
Baseline screenshots are retained in ignored `scratch/track-baseline-2026/`.

Spa horizontal/vertical CRS: EPSG:3812/EPSG:5710. Three.js axes are
`[easting-E0, height-H0, N0-northing]`; Blender uses `[x,-z,y]`, with glTF converting
back. New circuits record their own projection/datum and keep all assets in that frame.
The active runtime landmark is `spa-landmarks-detail-v2.glb`; both original pilot
assets and `assets/spa-2026-detail-v2.blend` remain.

## Blender safety

Blender was previously verified at `/Applications/Blender.app/Contents/MacOS/Blender`
(version 5.2.2 LTS), with official MCP on 127.0.0.1:9876. Check read-only connection
again before relying on it: `uv run scripts/blender-mcp.py --inspect`.
The track workers used code geometry and did not mutate the user's live scene.

Serialize all live Blender mutations. Use separate metric scenes, unique names and
new output versions; no scene/object deletion. Save the active scene and restore
`bpy.context.window.scene` in finally, including after glTF export. Existing user
Scene/Cube/Camera/Light and pilot scenes remain. The official fallback command is
`uvx --from 'git+https://projects.blender.org/lab/blender_mcp.git#subdirectory=mcp' blender-mcp`,
with BLENDER_MCP_HOST=localhost and BLENDER_MCP_PORT=9876.

## Preview and validation

Root Vite is on **http://127.0.0.1:5199**. Use `?track=monaco`, `?track=spa`, or another
ID; append `&auto=1` for autopilot. Restart only if needed:

```bash
npm run dev -- --host 127.0.0.1 --port 5199
npm test
npm run build -- --emptyOutDir false
node scripts/check-tracks.mjs
node scripts/check-spa.mjs
node scripts/check-track-switching.mjs
```

`check-tracks.mjs` stops animation and restarts timing before a fixed-step lap;
it verifies saved best lap, actual triangle heights across both road edges,
keyboard acceleration/braking/steering, pause, off-track clamp/reset and live
high→low→high detail restoration. It collects page/console/HTTP errors and
high/low driving plus aerial screenshots. Aerial QA alone uses a larger near plane.
Complete-pipeline draw/triangle statistics include shadows/composer and are not FPS.
Reports/screenshots stay in ignored `scratch/tracks-2026-v1/`.

Initial integrated validation, before the above 2026-10-02 follow-ups:

- `npm test`: **96 tests across 21 files pass**, including Monaco's seven geography/marine tests.
- Production build passes with existing output preserved. Main JS is 2456KB / 829KB
  gzipped; Vite's large-chunk advisory remains. No FPS claim is made.
- All eleven integrated circuits complete deterministic full laps, save new best-lap
  records, pass manual controls/terrain edge checks and restore high detail after low.
  Reports show zero page, console or asset errors.
- Spa remains 151.100s / 6989.587m; its GLB landmarks load. Protected data/assets/scenery
  show no changes against `022618a`. A read-only engine comparison, with textures
  stubbed, hashes all sample data, 41 road meshes and both terrain meshes identically.
- Monaco remains 111.233s / 3321.237m / 51.429m relief / 300 buildings. Dedicated
  marine checks confirm 57 yachts, advancing wave time/boat matrices, clear outer
  road edges, all 280 marine structure footprints and high/low graphics. Quay-facing,
  tunnel-seaward and aerial images are in `scratch/monaco-ocean-v2/`.
- Actual WebGL allocation tests across repeated circuit/menu transitions return to
  the same baseline after each session, including Monaco's marine scene. Before
  the disposal fix, buffers and shadow textures accumulated with each return.
- Eleven-card menu is reachable/selectable at 1280×480 and 900×500. Screenshots and
  reports remain in `scratch/menu-2026-v1/`.
- Authored diffs pass whitespace checks. The original Spa/base and ten additional
  notices are synchronized into public/production attribution. No files, branches,
  worktrees or Blender objects were deleted, and no push occurred.

Development lap seconds (not real F1 performance): Monza 116.567; Monaco 111.233;
Silverstone 129.950; Suzuka 130.450; Spa 151.100; Singapore 143.933; Bahrain 135.783;
Interlagos 104.500; Qatar 120.250; COTA 152.467; Jeddah 138.633.

Dedicated worker reports remain in their retained worktrees. Source-reproduction
commands and remaining evidence gaps are in the corresponding track notes.

Do not run the historical all-track compressed generator to update active metric
circuits. Continue with owned bakes and narrow integration changes. Retain every
worktree, branch, source input and existing output until deletion is explicitly approved.
