// node scripts/check-cota.mjs --isolated; worktree Vite on port5208.
// Fixed-step laps, actual keyboard input, tier switching, and scene screenshots.
// Vite must be running: node scripts/check-tracks.mjs [track ...]
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const isolated = process.argv.includes("--isolated");
const ids = ["cota"];
if (!ids.length) ids.push("monza", "monaco", "silverstone", "suzuka", "spa", "singapore", "bahrain", "interlagos");
const output = process.env.COTA_CHECK_OUTPUT ?? "scratch/cota-2026-v1";
const base = process.env.COTA_CHECK_URL ?? "http://127.0.0.1:5208";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const reports = [];
function assert(ok, message) { if (!ok) throw new Error(message); }
try {
  for (const id of ids) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    if (isolated) await page.route('**/src/track/layouts.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + "\nimport { circuit as cotaCircuit } from '/src/track/circuits/cota.js'; TRACKS.push(cotaCircuit);" });
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text()); });
    page.on("response", r => { if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(`HTTP ${r.status()} ${r.url()}`); });
    await page.goto(`${base}/?track=${id}&auto=1&gfx=high`, { waitUntil: "networkidle" });
    await page.evaluate(async () => { await window.__game().scenery.ready; });
    const edgeJoins = await page.evaluate(() => {
      const g=window.__game(),mesh=g.terrain.mesh.children[0],pos=mesh.geometry.attributes.position;
      const widthSegments=mesh.geometry.parameters.widthSegments,depthSegments=mesh.geometry.parameters.heightSegments;
      const cols=widthSegments+1,cell=mesh.geometry.parameters.width/widthSegments;
      const minX=pos.getX(0)+mesh.position.x,minZ=pos.getZ(0)+mesh.position.z;
      const meshAt=(x,z)=>{
        const u0=(x-minX)/cell,v0=(z-minZ)/cell,c=Math.floor(u0),r=Math.floor(v0),u=u0-c,v=v0-r;
        if(c<0||r<0||c>=widthSegments||r>=depthSegments)throw new Error('Edge outside terrain');
        const a=pos.getY(r*cols+c),b=pos.getY((r+1)*cols+c),d=pos.getY(r*cols+c+1),e=pos.getY((r+1)*cols+c+1);
        return u+v<=1?(1-u-v)*a+u*d+v*b:(1-u)*b+(1-v)*d+(u+v-1)*e;
      };
      const sides=[];
      for(const side of[-1,1]){
        const gaps=g.track.samples.map(s=>s.pos.y-meshAt(s.pos.x+s.normal.x*g.track.halfWidth*side,s.pos.z+s.normal.z*g.track.halfWidth*side));
        sides.push({side,minGap:Math.min(...gaps),maxGap:Math.max(...gaps),samples:gaps.length});
      }
      return sides;
    });
    assert(edgeJoins.every(s=>s.minGap>-.05&&s.maxGap<.75),`COTA asphalt edge mesh joins failed ${JSON.stringify(edgeJoins)}`);
    const lap = await page.evaluate(() => {
      const g = window.__game();
      g.renderer.setAnimationLoop(null);
      g.overlay.querySelector('[data-act="restart"]').click();
      const render = g.pipeline.render;
      g.pipeline.render = () => {};
      try {
        for (let step = 0; step < 36000 && g.timer.lastLapMs == null; step++) g.update(1 / 60);
        g.state = "paused";
        return { length: g.track.length, lapMs: g.timer.lastLapMs, samples: g.track.samples.length,
          season: g.layout.targetSeason ?? g.layout.geography?.targetSeason,
          precision: g.layout.reconstruction?.label ?? (g.layout.geography ? "Spa geographic pilot" : "Legacy procedural circuit"),
          timingId: g.layout.timingId ?? g.layout.id,
          bestSaved: localStorage.getItem(`f1kart:best:${g.layout.timingId ?? g.layout.id}`) != null,
          terrainVertices: g.terrain.mesh.children[0].geometry.attributes.position.count };
      } finally { g.pipeline.render = render; }
    });
    assert(lap.lapMs != null && lap.bestSaved, `${id}: lap/timing failed ${JSON.stringify(lap)}`);
    for (const [name, fraction] of [["start", 0.008], ["climb", 0.04], ["turn1", 0.061], ["esses", 0.25], ["stadium", 0.80], ["tower", 0.89]]) {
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
    await page.evaluate(() => {
      const g=window.__game(),l=g.scenery.group.userData.cota.landmarks.find(l=>l.name.includes('Observation tower')),p=l.pose;
      g.camera.position.set(p.x-125,p.y+38,p.z+105);g.camera.lookAt(p.x+10,p.y+40,p.z);
      g.pipeline.render(g.scene,g.camera);
    });
    await page.screenshot({ path: `${output}/${id}-tower-detail-high.png` });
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
    await page.screenshot({ path: `${output}/${id}-corner-low.png` });
    const lowVisible=await page.evaluate(()=>window.__game().scenery.group.children.find(o=>o.name==='COTA high detail')?.visible);
    assert(lowVisible===false,'COTA high detail failed to hide live');
    await page.evaluate(()=>window.__game().overlay.classList.add('show'));
    await page.locator('[data-act="q-high"]').click();
    const highVisible=await page.evaluate(()=>{const g=window.__game();g.overlay.classList.remove('show');return g.scenery.group.children.find(o=>o.name==='COTA high detail')?.visible;});
    assert(highVisible===true,'COTA high detail failed to return live');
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
    await page.goto(`${base}/?track=${id}&auto=1&gfx=low`, { waitUntil: 'networkidle' });
    await page.evaluate(async()=>{await window.__game().scenery.ready;});
    const lowLap=await page.evaluate(()=>{
      const g=window.__game();g.renderer.setAnimationLoop(null);g.overlay.querySelector('[data-act="restart"]').click();
      const render=g.pipeline.render;g.pipeline.render=()=>{};
      try{for(let i=0;i<36000&&g.timer.lastLapMs==null;i++)g.update(1/60);return g.timer.lastLapMs;}
      finally{g.pipeline.render=render;}
    });
    assert(lowLap!=null,'COTA low quality full lap failed');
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
    const report = { id, isolated, ...lap, edgeJoins, lowVisible, highVisible, lowLap, rendering, controls: { speed, braking, steering, paused, offtrack, reset }, errors };
    reports.push(report); console.log(JSON.stringify(report));
    await writeFile(`${output}/report.json`, JSON.stringify(reports, null, 2));
    await context.close();
  }
} finally { await browser.close(); }
