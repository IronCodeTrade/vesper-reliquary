// Verifies a deployed URL: all 6 Meshy GLBs load (HTTP 200), game starts, no console errors, no failed requests.
// Usage: node scripts/verify-live.mjs https://example.vercel.app [screenshot.png]
import { chromium } from 'playwright';
const url = process.argv[2];
const shot = process.argv[3];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [], failed = [], glb = {};
page.on('pageerror', e => errors.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', r => failed.push(r.url()));
page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); if (r.url().endsWith('.glb')) glb[r.url().split('/').pop()] = r.status(); });
const resp = await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__vesper && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 120000 });
await page.click('#start-btn');
await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w');
await page.keyboard.down('Shift'); await page.waitForTimeout(200); await page.keyboard.up('Shift');
await page.waitForTimeout(1000);
const info = await page.evaluate(() => {
  const g = window.__vesper;
  const meshy = (root) => { let m = 0; root.traverse(o => { if (o.isMesh && o.geometry.attributes.color) m++; }); return m; };
  return { finalUrl: location.href, models: g.snapshot().models, state: g.snapshot().state, playerMeshy: meshy(g.player), reliquaryMeshy: meshy(g.reliquary), wispsMeshy: g.wisps.map(w => meshy(w.mesh)), seedsMeshy: g.seeds.map(s => meshy(s.mesh)) };
});
if (shot) await page.screenshot({ path: shot });
console.log(JSON.stringify({ pageStatus: resp.status(), glb, info, consoleErrors: errors, failedRequests: failed }, null, 2));
await browser.close();
const glbOk = ['player','wisp','seed','reliquary','tree','crystal'].every(n => glb[n + '.glb'] === 200);
process.exit(errors.length || failed.length || !glbOk || resp.status() !== 200 ? 1 : 0);
