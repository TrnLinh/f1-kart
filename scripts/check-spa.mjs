// Runtime checks plus reproducible driving/overview screenshots.
// Start Vite on 5199, then: node scripts/check-spa.mjs
import { chromium } from "playwright-core";
import { writeFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text()); });
  page.on("response", response => {
    if (response.status() >= 400 && !response.url().endsWith("/favicon.ico"))
      errors.push(`HTTP ${response.status()} ${response.url()}`);
  });
  await page.goto("http://127.0.0.1:5199/?track=spa&auto=1", { waitUntil: "networkidle" });
  await page.evaluate(async () => { await window.__game().scenery.ready; });
  const lap = await page.evaluate(() => {
    const g = window.__game();
    const render = g.pipeline.render;
    g.pipeline.render = () => {};
    try {
      for (let step = 0; step < 36000; step++) {
        g.update(1 / 60);
        if (g.timer.lastLapMs != null) break;
      }
      return { length: g.track.length, lapMs: g.timer.lastLapMs,
        terrainVertices: g.terrain.mesh.children[0].geometry.attributes.position.count,
        landmarkLoaded: g.scenery.group.children.some(obj => obj.userData.spaLandmarks && obj.children.length >= 10),
        position: g.physics.position.toArray() };
    } finally { g.pipeline.render = render; }
  });
  if (lap.lapMs == null || !lap.landmarkLoaded) throw new Error(`Spa runtime check failed: ${JSON.stringify(lap)}`);
  console.log("Spa simulated lap:", JSON.stringify(lap));
  for (const [name, distance] of [["pits", 40], ["pit-facade", -110], ["eau-rouge", 780],
    ["raidillon", 980], ["kemmel", 1800], ["pouhon", 3500]]) {
    await page.evaluate(distance => {
      const g = window.__game();
      if (distance < 0) distance += g.track.length;
      const sample = g.track.samples.reduce((best, s) => Math.abs(s.dist-distance) < Math.abs(best.dist-distance) ? s : best);
      const heading = Math.atan2(sample.tangent.x, sample.tangent.z);
      g.physics.place(sample.pos, heading);
      g.locator.reset(g.track.samples.indexOf(sample));
      g.chase.snapTo(g.physics.position, heading);
      g.input.get = () => ({ throttle: 0, brake: 0, steer: 0, reset: false });
      g.state = "running";
      g.update(1 / 60);
      g.state = "paused";
      g.hud.hideLights();
      for (const el of g.hud.el.querySelectorAll(".hud-toast, .hud-banner, .hud-lights"))
        el.style.display = "none";
    }, distance);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `scratch/spa-2026-${name}.png` });
  }
  await page.evaluate(() => {
    const g = window.__game();
    g.scene.fog = null;
    g.camera.position.set(300, 2200, 750);
    g.camera.up.set(0, 0, -1);
    g.camera.lookAt(300, 0, 750);
    g.pipeline.render(g.scene, g.camera);
    g.hud.el.style.display = "none";
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "scratch/spa-2026-overview.png" });
  if (errors.length) throw new Error(errors.join("\n"));
  await writeFile("scratch/spa-2026-validation.json", JSON.stringify({ ...lap, errors }, null, 2));
} finally { await browser.close(); }
