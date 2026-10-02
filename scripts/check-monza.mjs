// Start this worktree's Vite server on 5201. --isolated injects integration
// hooks through browser routes; it never edits shared source files.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
const base = process.env.MONZA_URL ?? 'http://127.0.0.1:5201';
const isolated = process.argv.includes('--isolated');
await mkdir('scratch/monza-2026', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('favicon.ico')) errors.push(m.text()); });
  if (isolated) {
    await page.route('**/src/track/layouts.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + "\nimport { circuit as monzaCircuit } from '/src/track/circuits/monza.js'; Object.assign(TRACKS.find(t=>t.id==='monza'),monzaCircuit);" });
    });
    await page.route('**/src/track/scenery/index.js', async route => {
      const response = await route.fetch();
      const source = (await response.text()).replace('THEMES[layout.theme.name]?.(ctx);',
        "ctx.quality = new URLSearchParams(location.search).get('gfx') ?? 'high'; ctx.qualityGroups = []; (layout.detailScenery ?? THEMES[layout.theme.name])?.(ctx);");
      await route.fulfill({ response, body: source });
    });
    await page.route('**/src/track/builder.js', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('if (layout.geography) addSpaBarriers', "if (layout.barrierStyle === 'spa') addSpaBarriers") });
    });
  }
  const report = { isolated, tiers: {}, errors };
  for (const quality of ['high', 'low']) {
    await page.goto(`${base}/?track=monza&auto=1&gfx=${quality}`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await window.__game().scenery.ready; });
    const lap = await page.evaluate(() => {
      const g = window.__game(), render = g.pipeline.render;
      g.pipeline.render = () => {};
      try {
        for (let i = 0; i < 36000; i++) { g.update(1 / 60); if (g.timer.lastLapMs != null) break; }
        let meshes = 0, instances = 0;
        g.scenery.group.traverse(o => { if (o.isMesh) meshes++; if (o.isInstancedMesh) instances += o.count; });
        return { length: g.track.length, lapMs: g.timer.lastLapMs, meshes, instances,
          detailedScenery: g.scenery.group.userData.monzaDetail,
          roadElevationRange: Math.max(...g.track.samples.map(s => s.pos.y)) - Math.min(...g.track.samples.map(s => s.pos.y)) };
      } finally { g.pipeline.render = render; }
    });
    if (!lap.lapMs || !lap.detailedScenery) throw new Error(`Monza lap/scenery check failed: ${JSON.stringify(lap)}`);
    report.tiers[quality] = lap;
    report.tiers[quality].controls = await page.evaluate(() => {
      const g = window.__game(), render = g.pipeline.render;
      const at = g.track.samples[20], heading = Math.atan2(at.tangent.x, at.tangent.z);
      const command = value => { g.input.get = () => ({ throttle: 0, brake: 0, steer: 0, reset: false, ...value }); };
      const step = n => { for (let i = 0; i < n; i++) g.update(1 / 60); };
      g.pipeline.render = () => {};
      try {
        g.state = 'running'; g.physics.place(at.pos, heading); g.locator.reset(20);
        command({ throttle: 1 }); step(120); const accelerated = g.physics.fwd > 10;
        command({ brake: 1 });
        for (let i = 0; i < 120 && g.physics.fwd > 0.5; i++) step(1);
        command({}); step(30); const braked = Math.abs(g.physics.fwd) < 1;
        const beforeHeading = g.physics.heading;
        command({ throttle: 1, steer: 0.6 }); step(40);
        const steered = Math.abs(g.physics.heading - beforeHeading) > 0.02;
        const off = at.pos.clone().addScaledVector(at.normal, at.bound + 12);
        g.physics.place(off, heading); g.locator.reset(20); command({}); step(1);
        const clamped = Math.abs(g.locator.update(g.physics.position).lateral) < at.bound;
        command({ reset: true }); step(1);
        const reset = Math.abs(g.locator.update(g.physics.position).lateral) < 0.1;
        const p = g.physics.position.clone(); g.state = 'paused'; step(20);
        const paused = p.distanceTo(g.physics.position) === 0;
        return { accelerated, braked, steered, clamped, reset, paused };
      } finally { g.pipeline.render = render; }
    });
    if (!Object.values(report.tiers[quality].controls).every(Boolean)) throw new Error(`Manual control smoke failed: ${JSON.stringify(report.tiers[quality].controls)}`);
    for (const [name, distance] of [['finish-landmarks', 5760], ['pits', 80], ['first-chicane', 580], ['lesmo', 2200], ['historic-flyover', 3170], ['ascari', 3600], ['alboreto', 4900]]) {
      await page.evaluate(distance => {
        const g = window.__game(), sample = g.track.samples.reduce((a, b) => Math.abs(a.dist - distance) < Math.abs(b.dist - distance) ? a : b);
        const heading = Math.atan2(sample.tangent.x, sample.tangent.z);
        g.physics.place(sample.pos, heading); g.locator.reset(g.track.samples.indexOf(sample));
        g.chase.snapTo(g.physics.position, heading);
        g.input.get = () => ({ throttle: 0, brake: 0, steer: 0, reset: false });
        g.state = 'running'; g.update(1 / 60); g.state = 'paused';
        g.hud.hideLights();
        for (const el of g.hud.el.querySelectorAll('.hud-toast, .hud-banner, .hud-lights')) el.style.display = 'none';
      }, distance);
      await page.waitForTimeout(200);
      if (name === 'pits') report.tiers[quality].directSceneRender = await page.evaluate(() => {
        const g = window.__game();
        g.renderer.info.reset(); g.renderer.render(g.scene, g.camera);
        const visibleTrees = g.scenery.group.children.filter(o => o.userData.treeCount && o.visible)
          .reduce((sum, o) => sum + o.userData.treeCount, 0);
        return { calls: g.renderer.info.render.calls, triangles: g.renderer.info.render.triangles,
          visibleTrees, note: 'One direct scene render at pits; not composer final pass or FPS benchmark' };
      });
      await page.screenshot({ path: `scratch/monza-2026/${quality}-${name}.png` });
    }
    await page.evaluate(() => {
      const g = window.__game(); g.scene.fog = null; g.hud.el.style.display = 'none';
      // Overhead depth precision; retain the normal 0.3m near plane for driving.
      g.camera.near = 5; g.camera.updateProjectionMatrix();
      g.camera.position.set(500, 2700, -350); g.camera.up.set(0, 0, -1); g.camera.lookAt(500, 0, -350);
      g.pipeline.render(g.scene, g.camera);
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `scratch/monza-2026/${quality}-overview.png` });
  }
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile('scratch/monza-2026/validation.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { await browser.close(); }
