// BASE_URL=http://127.0.0.1:5199 OUTPUT=scratch/singapore-stands/after node scripts/check-singapore-stand-clearance.mjs
// Use --record-before to retain evidence of the reported obstruction.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5199';
const output = process.env.OUTPUT ?? 'scratch/singapore-stands/after';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(`${base}/?track=singapore&gfx=high`, { waitUntil: 'networkidle' });
  const { stands, groundedSupports } = await page.evaluate(async () => {
    const g = window.__game();
    await g.scenery.ready;
    g.renderer.setAnimationLoop(null);
    g.state = 'paused';
    g.scene.updateMatrixWorld(true);
    const distance = (p, a, b) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)) : 0;
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
    };
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const inside = (p, polygon) => {
      const sides = polygon.map((a, i) => cross(a, polygon[(i + 1) % polygon.length], p));
      return sides.every(v => v >= -1e-7) || sides.every(v => v <= 1e-7);
    };
    const edgeDistance = (a, b, c, d) => {
      const abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b);
      if (abC * abD <= 0 && cdA * cdB <= 0 &&
          Math.max(a[0], b[0]) >= Math.min(c[0], d[0]) && Math.max(c[0], d[0]) >= Math.min(a[0], b[0]) &&
          Math.max(a[1], b[1]) >= Math.min(c[1], d[1]) && Math.max(c[1], d[1]) >= Math.min(a[1], b[1])) return 0;
      return Math.min(distance(a, c, d), distance(b, c, d), distance(c, a, b), distance(d, a, b));
    };
    const matrix = g.scene.matrixWorld.clone(), position = g.camera.position.clone();
    const roofs = [], groundedSupports = [];
    g.scenery.group.traverse(mesh => {
      if (!mesh.isInstancedMesh) return;
      for (const { index, stand, part } of mesh.userData.singaporeStandInstances ?? []) {
        if (part !== 'rear-column' || !g.scenery.group.userData.singaporeStands[stand].shifted) continue;
        mesh.getMatrixAt(index, matrix);
        position.set(0, -.5, 0).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
        const ground = g.terrain.heightAt(position.x, position.z);
        groundedSupports.push({ stand, bottom: position.toArray(), ground,
          contactError: Math.abs(position.y - (ground - .15)) });
      }
      if (mesh.material.name !== 'charcoal') return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const e = matrix.elements;
        const height = Math.hypot(e[4], e[5], e[6]), depth = Math.hypot(e[8], e[9], e[10]);
        if (Math.abs(height - .8) > .001 || Math.abs(depth - 14) > .001) continue;
        const polygon = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, z]) => {
          position.set(x, 0, z).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld);
          return [position.x, position.z];
        });
        const center = polygon.reduce((p, q) => [p[0] + q[0] / 4, p[1] + q[1] / 4], [0, 0]);
        const stand = g.scenery.group.userData.singaporeStands.reduce((a, b) =>
          Math.hypot(center[0] - a.center[0], center[1] - a.center[2]) <
          Math.hypot(center[0] - b.center[0], center[1] - b.center[2]) ? a : b);
        let clearance = Infinity, worstIndex = -1;
        for (let j = 0; j < g.track.samples.length; j++) {
          const s = g.track.samples[j], t = g.track.samples[(j + 1) % g.track.samples.length];
          const a = [s.pos.x, s.pos.z], b = [t.pos.x, t.pos.z];
          const d = inside(a, polygon) || inside(b, polygon) ? 0 :
            Math.min(...polygon.map((c, k) => edgeDistance(a, b, c, polygon[(k + 1) % polygon.length])));
          const value = d - Math.max(s.bound, t.bound);
          if (value < clearance) { clearance = value; worstIndex = j; }
        }
        roofs.push({ ...stand, polygon, boundaryClearance: clearance,
          asphaltClearance: clearance + g.track.samples[worstIndex].bound - g.track.halfWidth,
          worstIndex, worstRoadDistance: g.track.samples[worstIndex].dist });
      }
    });
    return { stands: roofs, groundedSupports };
  });
  const views = [...stands.map((stand, i) => [`stand-${i + 1}`, stand.worstIndex]), ['reported-turn', 626]];
  for (const [name, index] of views) {
    for (const tier of ['high', 'low']) {
      await page.evaluate(({ index, tier }) => {
        const g = window.__game(), s = g.track.samples[index];
        g.pipeline.setQuality(tier); g.setShadowQuality(tier); g.scenery.setQuality(tier);
        g.scene.fog = null; g.hud.el.style.display = 'none';
        g.camera.near = .1; g.camera.far = 10000; g.camera.up.set(0, 1, 0); g.camera.updateProjectionMatrix();
        g.camera.position.set(s.pos.x - s.tangent.x * 35, s.pos.y + 3, s.pos.z - s.tangent.z * 35);
        g.camera.lookAt(s.pos.x, s.pos.y + 2, s.pos.z); g.pipeline.render(g.scene, g.camera);
      }, { index, tier });
      await page.screenshot({ path: `${output}/${name}-${tier}.png` });
    }
  }
  await writeFile(`${output}/report.json`, JSON.stringify({ stands, groundedSupports, errors }, null, 2));
  console.log(JSON.stringify({ stands: stands.map(({ polygon, ...stand }) => stand), groundedSupports, errors }));
  if (errors.length) throw Error(errors.join('\n'));
  if (!process.argv.includes('--record-before') && (stands.length !== 5 || stands.some(s => s.boundaryClearance < .5)))
    throw Error('Singapore canopy envelope obstructs a road boundary');
  if (!process.argv.includes('--record-before') && (groundedSupports.length < 4 || groundedSupports.some(s => s.contactError > .001)))
    throw Error('Singapore moved stand supports do not meet the terrain');
} finally {
  await browser.close();
}
