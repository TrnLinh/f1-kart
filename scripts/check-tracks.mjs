// Fixed-step laps, actual keyboard input, tier switching, and scene screenshots.
// Vite must be running: node scripts/check-tracks.mjs [track ...]
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const ids = process.argv.slice(2);
if (!ids.length) ids.push("monza", "monaco", "silverstone", "suzuka", "spa", "singapore", "bahrain", "interlagos", "qatar", "cota", "jeddah");
const output = process.env.TRACK_CHECK_OUTPUT ?? "scratch/tracks-2026-v1";
const base = process.env.TRACK_CHECK_URL ?? "http://127.0.0.1:5199";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const reports = [];
function assert(ok, message) { if (!ok) throw new Error(message); }
try {
  for (const id of ids) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text()); });
    page.on("response", r => { if (r.status() >= 400 && !r.url().endsWith("/favicon.ico")) errors.push(`HTTP ${r.status()} ${r.url()}`); });
    await page.goto(`${base}/?track=${id}&auto=1&gfx=high`, { waitUntil: "networkidle" });
    await page.evaluate(async () => {
      const g = window.__game();
      await Promise.all([g.scenery.ready, g.car.ready, g.terrain.ready]);
    });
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
      let groundIntrusion = -Infinity;
      for (const s of g.track.samples) {
        if (s.lift > 0.1) continue; // the deck's ground is deliberately lower
        for (const side of [-1, 0, 1]) {
          const h = meshHeight(s.pos.x + s.normal.x*s.halfWidth*side, s.pos.z + s.normal.z*s.halfWidth*side);
          if (h != null) groundIntrusion = Math.max(groundIntrusion, h - s.pos.y);
        }
      }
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
          carLoaded: !!g.car.group.getObjectByName("Monocoque") && g.car.wheels.length === 4,
          profile: !!g.layout.widthCm, sky: !!g.sky.material.map,
          terrainVertices: g.terrain.mesh.children[0].geometry.attributes.position.count, groundIntrusion };
      } finally { g.pipeline.render = render; }
    });
    assert(lap.lapMs != null && lap.bestSaved, `${id}: lap/timing failed ${JSON.stringify(lap)}`);
    assert(lap.carLoaded && lap.sky, `${id}: model or sky did not load`);
    assert(lap.profile === ["monza","silverstone","suzuka","spa","bahrain","interlagos","cota"].includes(id),
      `${id}: incorrect width data selection`);
    assert(lap.groundIntrusion < 0.05, `${id}: rendered ground intrudes ${lap.groundIntrusion.toFixed(3)}m into asphalt`);
    // Geometry queries alone missed two view-dependent failures: a black
    // bloom pass at Roggia and sand occluding the final straight at Lusail.
    const station = { monza:1600, qatar:4530 }[id];
    if (station) {
      const [red, green, blue] = await page.evaluate(distance => {
        const g = window.__game(), i = Math.round(distance/g.track.samples[1].dist);
        const s = g.track.samples[i], canvas = g.renderer.domElement;
        const { width, height } = canvas;
        const input = g.input.get;
        try {
          g.pipeline.setSize(800,450);
          g.chase.onboard = true;
          g.physics.place(s.pos, Math.atan2(s.tangent.x,s.tangent.z));
          g.locator.reset(i);
          g.chase.snapTo(g.physics.position,g.physics.heading);
          g.car.group.rotation.x = -Math.atan(s.grade);
          g.input.get = () => ({ throttle:0, brake:0, steer:0, reset:false });
          g.state = "running";
          g.update(1/60);
          const probe = document.createElement("canvas").getContext("2d");
          probe.drawImage(canvas,380,212,40,26,0,0,1,1);
          return Array.from(probe.getImageData(0,0,1,1).data);
        } finally {
          g.state = "paused";
          g.chase.onboard = false;
          g.input.get = input;
          g.pipeline.setSize(width,height);
        }
      }, station);
      assert(Math.min(red,green,blue)>30 && red-blue<24,
        `${id}: onboard asphalt obscured at ${station}m: rgb(${red},${green},${blue})`);
    }
    for (const [name, fraction] of [["start", 0.01], ["corner", 0.25]]) {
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
    const highVisibility = await page.evaluate(() => {
      const objects = {}; window.__game().scenery.group.traverse(o => { objects[o.uuid] = o.visible; });
      return objects;
    });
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
    const hiddenOnLow = await page.evaluate(before => {
      let changed = 0;
      window.__game().scenery.group.traverse(o => { if (before[o.uuid] && !o.visible) changed++; });
      window.__game().overlay.classList.add("show");
      return changed;
    }, highVisibility);
    await page.locator('[data-act="q-high"]').click();
    const restored = await page.evaluate(before => {
      const g = window.__game(); let ok = g.pipeline.quality === "high";
      g.scenery.group.traverse(o => { if (before[o.uuid] !== o.visible) ok = false; });
      g.overlay.classList.remove("show"); g.pipeline.render(g.scene, g.camera);
      return ok;
    }, highVisibility);
    assert(restored, `${id}: high quality/detail restoration failed`);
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
    await page.keyboard.press("c");
    const onboard = await page.evaluate(() => {
      const g = window.__game(); g.update(1/60);
      return g.chase.onboard && g.camera.position.distanceTo(g.physics.position) < 2;
    });
    assert(onboard, `${id}: onboard camera failed`);
    await page.keyboard.press("c");
    await page.keyboard.press("Escape");
    const paused = await page.evaluate(() => { const g = window.__game(), t=g.timer.currentMs; g.update(1); return g.state === "paused" && g.timer.currentMs === t; });
    assert(paused, `${id}: pause failed`); await page.keyboard.press("Escape");
    const offtrack = await page.evaluate(() => {
      const g = window.__game(), s = g.track.samples[g.locator.prev];
      g.physics.position.copy(s.pos).addScaledVector(s.normal, s.bound + 20);
      g.update(1/60); const at=g.locator.update(g.physics.position);
      return { lateral: Math.abs(at.lateral), limit: at.bound };
    });
    assert(offtrack.lateral <= offtrack.limit + 0.2, `${id}: wall clamp failed`);
    await page.keyboard.down("r");
    const reset = await page.evaluate(() => { const g=window.__game();g.update(1/60); return Math.abs(g.locator.update(g.physics.position).lateral); });
    await page.keyboard.up("r"); assert(reset < 0.2, `${id}: reset failed`);
    // Drive laterally from asphalt across the painted edge at each tagged
    // bend. Never disable the collision, grip or invalid-lap logic.
    const verges = await page.evaluate(() => {
      const g = window.__game(), ss = g.track.samples, results = [];
      for (const side of [-1, 1]) {
        const prop = side < 0 ? "leftSurface" : "rightSurface";
        for (let i = 0; i < ss.length; i++) {
          if (!ss[i][prop]) continue;
          const first = i;
          while (ss[i+1]?.[prop] === ss[first][prop]) i++;
          const index = Math.round((first+i)/2), s = ss[index];
          g.physics.place(s.pos, Math.atan2(s.normal.x*side, s.normal.z*side));
          g.locator.reset(index);
          g.physics.fwd = 26;
          g.physics.velocity.copy(s.normal).multiplyScalar(side*26);
          g.lapInvalid = false;
          let crossed = false, outside = false;
          for (let j = 0; j < 100; j++) {
            g.update(1/60);
            const at = g.locator.update(g.physics.position);
            if (at.lateral*side > at.halfWidth+1.4 && at.verge === s[prop]) crossed = true;
            if (Math.abs(at.lateral) > at.bound-.85) outside = true;
          }
          results.push({ station: Math.round(s.dist), type: s[prop], crossed, invalid: g.lapInvalid, outside });
        }
      }
      return results;
    });
    for (const v of verges) assert(v.crossed && v.invalid && !v.outside,
      `${id}: runoff failure at ${JSON.stringify(v)}`);
    assert(errors.length === 0, `${id}: ${errors.join("\n")}`);
    const report = { id, ...lap, rendering, graphics: { hiddenOnLow, restored }, verges: verges.length, controls: { speed, braking, steering, paused, offtrack, reset }, errors };
    reports.push(report); console.log(JSON.stringify(report));
    await writeFile(`${output}/report.json`, JSON.stringify(reports, null, 2));
    await context.close();
  }
} finally { await browser.close(); }
