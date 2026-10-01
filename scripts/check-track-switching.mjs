// Actual WebGL allocation checks across repeated menu/track transitions.
// Start Vite on 5199. No GPU timings or frame-rate claims are made here.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.TRACK_CHECK_URL ?? 'http://127.0.0.1:5199';
const output = process.env.TRACK_SWITCH_OUTPUT ?? 'scratch/track-switching-2026-v1';
const ids = process.argv.slice(2);
if (!ids.length) ids.push('monza', 'monza', 'cota', 'jeddah', 'monaco', 'spa', 'monza');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  await page.addInitScript(() => {
    const states = new Map();
    const state = gl => {
      if (!states.has(gl)) states.set(gl, { buffers: new Set(), textures: new Set() });
      return states.get(gl);
    };
    for (const Class of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!Class) continue;
      for (const [kind, suffix] of [['buffers', 'Buffer'], ['textures', 'Texture']]) {
        const create = Class.prototype[`create${suffix}`], release = Class.prototype[`delete${suffix}`];
        Class.prototype[`create${suffix}`] = function (...args) {
          const resource = create.apply(this, args);
          if (resource) state(this)[kind].add(resource);
          return resource;
        };
        Class.prototype[`delete${suffix}`] = function (resource) {
          state(this)[kind].delete(resource);
          return release.call(this, resource);
        };
      }
    }
    window.__resourceCounts = gl => {
      const s = state(gl);
      return { buffers: s.buffers.size, textures: s.textures.size };
    };
  });
  await page.goto(base, { waitUntil: 'networkidle' });
  const reports = [];
  for (const id of ids) {
    const index = await page.evaluate(async id => {
      const { TRACKS } = await import('/src/track/layouts.js');
      return TRACKS.findIndex(t => t.id === id);
    }, id);
    assert(index >= 0, `Unknown circuit: ${id}`);
    await page.locator('.track-card').nth(index).click();
    await page.waitForFunction(id => window.__game()?.layout.id === id, id);
    const active = await page.evaluate(async () => {
      const g = window.__game();
      await g.scenery.ready;
      g.state = 'paused';
      g.pipeline.render(g.scene, g.camera);
      window.__resourceRenderer = g.renderer;
      return window.__resourceCounts(g.renderer.getContext());
    });
    await page.evaluate(() => window.__game().overlay.classList.add('show'));
    await page.locator('[data-act="exit"]').click();
    await page.waitForFunction(() => window.__game() === null);
    const returned = await page.evaluate(() => window.__resourceCounts(window.__resourceRenderer.getContext()));
    reports.push({ id, active, returned });
  }
  await writeFile(`${output}/report.json`, JSON.stringify({ reports, errors }, null, 2));
  console.log(JSON.stringify({ reports, errors }));
  const baseline = reports[0].returned;
  for (const r of reports.slice(1)) assert.deepEqual(r.returned, baseline, `${r.id}: GPU allocations accumulated after menu return`);
  assert.equal(errors.length, 0, errors.join('\n'));
} finally {
  await browser.close();
}
