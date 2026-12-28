import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4179/');
await page.waitForFunction(() => window.__vesper && document.getElementById('loading').classList.contains('hidden'));
await page.click('#start-btn');
await page.waitForTimeout(1200);
const info = await page.evaluate(() => {
  const g = window.__vesper;
  const names = [];
  g.player.traverse(o => { if (o.name) names.push(o.name); });
  return { models: g.snapshot().models, names, visible: g.player.visible };
});
await page.screenshot({ path: 'shots/04-model-dropin.png' });
console.log(JSON.stringify({ info, errors }, null, 2));
await browser.close();
