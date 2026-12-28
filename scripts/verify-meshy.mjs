// Verifies the production build on :4179: all 6 Meshy GLBs load, render, no console errors, no failed requests.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], warnings = [], failed = [], glb = {};
page.on('pageerror', e => errors.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); if (r.url().endsWith('.glb')) glb[r.url().split('/').pop()] = r.status(); });
const t0 = Date.now();
await page.goto('http://127.0.0.1:4179/');
await page.waitForFunction(() => window.__vesper && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 120000 });
const loadMs = Date.now() - t0;
await page.click('#start-btn');
await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w');
await page.keyboard.down('Shift'); await page.waitForTimeout(200); await page.keyboard.up('Shift');
await page.keyboard.down('a'); await page.waitForTimeout(800); await page.keyboard.up('a');
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const g = window.__vesper;
  const stat = (root) => { let meshy = 0, tris = 0, visible = true; root.traverse(o => { if (o.isMesh && o.geometry.attributes.color) { meshy++; const p = o.geometry.attributes.position; tris += p.count / 3; } }); return { meshyMeshes: meshy, tris }; };
  const decor = {};
  for (const c of g.world.decor.children) { let m = 0; c.traverse(o => { if (o.isMesh && o.geometry.attributes.color) m++; }); decor[m] = (decor[m] || 0) + 1; }
  let sceneTris = 0;
  g.scene.traverse(o => { if (o.isMesh && o.visible) { const p = o.geometry.attributes.position; sceneTris += p.count / 3; } });
  return {
    models: g.snapshot().models,
    state: g.snapshot().state,
    player: stat(g.player),
    reliquary: stat(g.reliquary),
    wisps: g.wisps.map(w => stat(w.mesh).meshyMeshes),
    seeds: g.seeds.map(s => stat(s.mesh).meshyMeshes),
    decorChildrenWithMeshyMesh: decor,
    sceneTriangles: sceneTris,
    webgl: (() => { const gl = g.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })(),
  };
});
console.log(JSON.stringify({ loadMs, glb, info, consoleErrors: errors, consoleWarnings: warnings, failedRequests: failed }, null, 2));
await browser.close();
process.exit(errors.length || failed.length ? 1 : 0);
