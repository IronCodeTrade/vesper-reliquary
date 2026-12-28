import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://127.0.0.1:4179/');
await page.waitForFunction(() => window.__vesper);
await page.click('#start-btn');
await page.waitForTimeout(1500);
const info = await page.evaluate(() => {
  const g = window.__vesper;
  const p = g.player;
  return {
    visible: p.visible,
    pos: p.position.toArray(),
    children: p.children.map(c => ({ type: c.type, vis: c.visible, pos: c.position.toArray(), scale: c.scale.toArray() })),
    cam: g.camera.position.toArray(),
    frames: g.renderer.info.render.frame,
    calls: g.renderer.info.render.calls,
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
