// Fixed-step Bahrain lap, actual keyboard input, live tier switching and views.
// Vite on 5214; use --isolated before coordinator integrates circuit registration.
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const ids = ["bahrain"];
const isolated = process.argv.includes("--isolated");
const output = process.env.BAHRAIN_CHECK_OUTPUT ?? "scratch/bahrain-2026-v1";
const base = process.env.BAHRAIN_URL ?? "http://127.0.0.1:5214";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const reports = [];
function assert(ok, message) { if (!ok) throw new Error(message); }
try {
  for (const id of ids) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    if (isolated) {
      await page.route('**/src/track/layouts.js', async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: await response.text() + "\nimport { circuit as bahrainCircuit } from '/src/track/circuits/bahrain.js'; Object.assign(TRACKS.find(t=>t.id==='bahrain'),bahrainCircuit);" });
      });
    }
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text()); });
    page.on("response", r => { if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(`HTTP ${r.status()} ${r.url()}`); });
    await page.goto(`${base}/?track=${id}&auto=1&gfx=high`, { waitUntil: "networkidle" });
    await page.evaluate(async () => { await window.__game().scenery.ready; });
    const lap = await page.evaluate(() => {
      const g = window.__game();
      g.renderer.setAnimationLoop(null);
      g.overlay.querySelector('[data-act="restart"]').click();
      const terrain = g.terrain.mesh.children[0], geo = terrain.geometry;
      const p = geo.parameters, vertices = geo.attributes.position;
      const meshHeight = (x, z) => {
        const col = (x - terrain.position.x + p.width / 2) / p.width * p.widthSegments;
        const row = (z - terrain.position.z + p.height / 2) / p.height * p.heightSegments;
        if (col < 0 || row < 0 || col >= p.widthSegments || row >= p.heightSegments) return null;
        const c = Math.floor(col), r = Math.floor(row), u = col - c, v = row - r;
        const a = r * (p.widthSegments + 1) + c;
        const b = a + p.widthSegments + 1, d = a + 1, cc = b + 1;
        const y = u + v <= 1 ? vertices.getY(a) * (1-u-v) + vertices.getY(b)*v + vertices.getY(d)*u :
          vertices.getY(b)*(1-u) + vertices.getY(cc)*(u+v-1) + vertices.getY(d)*(1-v);
        return terrain.position.y + y;
      };
      let groundIntrusion = -Infinity, missingTerrainQueries=0;
      for (const s of g.track.samples) {
        if (s.lift > 0.1) continue; // the deck's ground is deliberately lower
        for (const side of [-1, 0, 1]) {
          const h = meshHeight(s.pos.x + s.normal.x*g.track.halfWidth*side, s.pos.z + s.normal.z*g.track.halfWidth*side);
          if (h != null) groundIntrusion = Math.max(groundIntrusion, h - s.pos.y);
          else missingTerrainQueries++;
        }
      }
      const render = g.pipeline.render;
      g.pipeline.render = () => {};
      try {
        for (let step = 0; step < 36000 && g.timer.lastLapMs == null; step++) g.update(1 / 60);
        g.state = "paused";
        let meshes=0,instances=0,lights=0;
        g.scenery.group.traverse(o=>{if(o.isMesh)meshes++;if(o.isInstancedMesh)instances+=o.count;if(o.isLight)lights++;});
        return { length: g.track.length, meshes,instances,lights,
          detailScenery:g.scenery.group.userData.bahrainDetail,
          heightRange:Math.max(...g.track.samples.map(s=>s.pos.y))-Math.min(...g.track.samples.map(s=>s.pos.y)),
          landmarks:g.scenery.group.children.filter(o=>o.userData.footprint).map(o=>({name:o.name,footprint:o.userData.footprint})), lapMs: g.timer.lastLapMs, samples: g.track.samples.length,
          season: g.layout.targetSeason ?? g.layout.geography?.targetSeason,
          precision: g.layout.reconstruction?.label ?? (g.layout.geography ? "Spa geographic pilot" : "Legacy procedural circuit"),
          timingId: g.layout.timingId ?? g.layout.id,
          bestSaved: localStorage.getItem(`f1kart:best:${g.layout.timingId ?? g.layout.id}`) != null,
          terrainVertices: g.terrain.mesh.children[0].geometry.attributes.position.count, groundIntrusion,missingTerrainQueries };
      } finally { g.pipeline.render = render; }
    });
    assert(lap.lapMs != null && lap.bestSaved, `${id}: lap/timing failed ${JSON.stringify(lap)}`);
    assert(lap.detailScenery, `${id}: detailed configuration was not loaded`);
    assert(lap.missingTerrainQueries===0 && Number.isFinite(lap.groundIntrusion), `${id}: terrain did not cover whole lap`);
    assert(lap.groundIntrusion < 0.05, `${id}: rendered ground intrudes ${lap.groundIntrusion.toFixed(3)}m into asphalt`);
    for (const [name, fraction] of [["pits", 0.018], ["tower", 0.075], ["turn-1", 0.115], ["infield", 0.44], ["final", 0.91]]) {
      await page.evaluate(f => {
        const g = window.__game(), i = Math.floor(g.track.samples.length * f), s = g.track.samples[i];
        g.physics.place(s.pos, Math.atan2(s.tangent.x, s.tangent.z));
        g.locator.reset(i); g.chase.snapTo(g.physics.position, g.physics.heading);
        g.input.get = () => ({ throttle: 0, brake: 0, steer: 0, reset: false });
        g.state = "running"; g.update(1 / 60); g.state = "paused"; g.hud.hideLights();
        for (const el of g.hud.el.querySelectorAll(".hud-toast, .hud-banner, .hud-lights")) el.style.display = "none";
        g.pipeline.render(g.scene, g.camera);
      }, fraction);
      await page.screenshot({ path: `${output}/${id}-${name}-high.png` });
    }
    const rendering = await page.evaluate(() => {
      const g = window.__game();
      // Count the whole pipeline (including shadow/composer passes), not only
      // the last postprocessing pass. These are scene stats, not an FPS claim.
      const previous = g.renderer.info.autoReset;
      g.renderer.info.autoReset = false; g.renderer.info.reset();
      g.pipeline.render(g.scene, g.camera);
      const stats = { calls: g.renderer.info.render.calls, triangles: g.renderer.info.render.triangles,
        geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures };
      g.renderer.info.autoReset = previous;
      g.overlay.classList.add("show");
      return stats;
    });
    await page.locator('[data-act="q-low"]').click();
    const low = await page.evaluate(() => {
      const g = window.__game(); g.overlay.classList.remove("show"); g.pipeline.render(g.scene, g.camera);
      return g.pipeline.quality;
    });
    assert(low === "low", `${id}: live low quality failed`);
    const lowDetail = await page.evaluate(()=>{
      const g=window.__game();return g.scenery.group.children.find(o=>o.name.includes('switchable')).visible;
    });
    assert(lowDetail===false, 'High-tier group stayed visible on low');
    await page.screenshot({ path: `${output}/${id}-corner-low.png` });
    await page.evaluate(()=>window.__game().overlay.classList.add('show'));
    await page.locator('[data-act="q-high"]').click();
    const restored = await page.evaluate(()=>{
      const g=window.__game();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);
      return g.pipeline.quality==='high' && g.scenery.group.children.find(o=>o.name.includes('switchable')).visible;
    });
    assert(restored,'High-tier group did not restore after high→low→high');
    await page.evaluate(()=>{
      const g=window.__game(),tower=g.scenery.group.children.find(o=>o.userData.levels===8);
      const target=tower.position.clone();target.y+=20;
      g.camera.position.copy(tower.position).add({x:-75,y:30,z:60});
      g.camera.lookAt(target);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);
    });
    await page.screenshot({path:`${output}/${id}-tower-facade-high.png`});
    await page.evaluate(() => {
      const g = window.__game(), ss = g.track.samples;
      const xs = ss.map(s => s.pos.x), zs = ss.map(s => s.pos.z);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
      g.scene.fog = null; g.camera.near = 5; g.camera.far = 10000; g.camera.updateProjectionMatrix();
      g.camera.position.set(cx, Math.max(...ss.map(s => s.pos.y)) + span * 0.9, cz);
      g.camera.up.set(0, 0, -1); g.camera.lookAt(cx, 0, cz);
      g.hud.el.style.display = "none"; g.pipeline.render(g.scene, g.camera);
    });
    await page.screenshot({ path: `${output}/${id}-overview.png` });
    // Fresh session uses the real keyboard handler, with no autopilot override.
    await page.goto(`${base}/?track=${id}&gfx=high`, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const g = window.__game(); await g.scenery.ready;
      g.renderer.setAnimationLoop(null); g.state = "running"; g.hud.hideLights();
      g.pipeline.render = () => {};
    });
    await page.keyboard.down("w");
    const speed = await page.evaluate(() => { const g = window.__game(); for (let i=0;i<90;i++) g.update(1/60); return g.physics.fwd; });
    await page.keyboard.up("w"); await page.keyboard.down("s");
    const braking = await page.evaluate(() => { const g = window.__game(); for (let i=0;i<20;i++) g.update(1/60); return g.physics.fwd; });
    await page.keyboard.up("s");
    assert(speed > 5 && braking < speed, `${id}: acceleration/braking failed`);
    await page.keyboard.down("a");
    const steering = await page.evaluate(() => { const g = window.__game(), before=g.physics.heading; for(let i=0;i<12;i++)g.update(1/60); return Math.abs(g.physics.heading-before); });
    await page.keyboard.up("a"); assert(steering > 0.001, `${id}: steering failed`);
    await page.keyboard.press("Escape");
    const paused = await page.evaluate(() => { const g = window.__game(), t=g.timer.currentMs; g.update(1); return g.state === "paused" && g.timer.currentMs === t; });
    assert(paused, `${id}: pause failed`); await page.keyboard.press("Escape");
    const offtrack = await page.evaluate(() => {
      const g = window.__game(), s = g.track.samples[g.locator.prev];
      g.physics.position.copy(s.pos).addScaledVector(s.normal, s.bound + 20);
      g.update(1/60); const at=g.locator.update(g.physics.position);
      return { lateral: Math.abs(at.lateral), limit: g.track.samples[at.index].bound };
    });
    assert(offtrack.lateral <= offtrack.limit + 0.2, `${id}: wall clamp failed`);
    await page.keyboard.down("r");
    const reset = await page.evaluate(() => { const g=window.__game();g.update(1/60); return Math.abs(g.locator.update(g.physics.position).lateral); });
    await page.keyboard.up("r"); assert(reset < 0.2, `${id}: reset failed`);
    assert(errors.length === 0, `${id}: ${errors.join("\n")}`);
    const report = { id, ...lap, rendering, tiers:{lowHidden:!lowDetail,highRestored:restored}, controls: { speed, braking, steering, paused, offtrack, reset }, errors };
    reports.push(report); console.log(JSON.stringify(report));
    await writeFile(`${output}/report.json`, JSON.stringify(reports, null, 2));
    await context.close();
  }
} finally { await browser.close(); }
