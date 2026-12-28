// Captures the Meshy-powered screenshots from the production build served on :4179.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors = []; const failed = []; const glb = [];
page.on('pageerror', e => errors.push('pageerror ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('error: ' + m.text()); });
page.on('requestfailed', r => failed.push(r.url() + ' ' + r.failure()?.errorText));
page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); if (r.url().includes('.glb')) glb.push(r.status() + ' ' + r.url().split('/').pop()); });

async function fresh() {
  await page.goto('http://127.0.0.1:4179/');
  await page.waitForFunction(() => window.__vesper && document.getElementById('loading').classList.contains('hidden'), null, {timeout: 120000});
  await page.evaluate(() => {
    const g = window.__vesper;
    window.__lockCam = (pos, look, fov) => {
      if (fov) { g.camera.fov = fov; g.camera.updateProjectionMatrix(); }
      g.updateCamera = () => { g.camera.position.set(...pos); g.camera.lookAt(...look); };
    };
  });
}

// ---------- COVER ----------
await fresh();
await page.evaluate(() => {
  const g = window.__vesper;
  for (const id of ['title', 'hud', 'end']) document.getElementById(id).classList.add('hidden');
  g.player.position.set(2.6, 0, 5.2);
  g.player.rotation.y = Math.PI * 0.92;
  window.__lockCam([9.5, 4.6, 13.5], [1.2, 1.2, -1.0], 46);
  const style = document.createElement('style');
  style.textContent = `
    #cover-overlay { position: fixed; inset: 0; z-index: 20; pointer-events: none;
      background: linear-gradient(90deg, rgba(5,6,16,0.78) 0%, rgba(5,6,16,0.45) 26%, rgba(5,6,16,0) 46%),
                  linear-gradient(0deg, rgba(5,6,16,0.7) 0%, rgba(5,6,16,0) 26%); }
    #cover-overlay .inner { position: absolute; left: 60px; top: 50%; transform: translateY(-54%); width: 420px; color: #f6efe2;
      font-family: "Iowan Old Style", Palatino, Georgia, serif; }
    #cover-overlay .eyebrow { letter-spacing: .28em; text-transform: uppercase; font-size: 14px; color: #ffc46b; font-family: "Segoe UI", system-ui, sans-serif; margin: 0 0 14px; }
    #cover-overlay h1 { font-size: 90px; line-height: .9; margin: 0 0 20px; font-weight: 500; letter-spacing: -.02em; text-shadow: 0 6px 30px rgba(0,0,0,.6); }
    #cover-overlay p.tag { font-size: 20px; color: #d9cdb8; margin: 0 0 22px; line-height: 1.4; }
    #cover-overlay .credit { font-size: 13px; color: #b9ad98; font-family: "Segoe UI", system-ui, sans-serif; letter-spacing: .04em; }
  `;
  document.head.appendChild(style);
  const div = document.createElement('div');
  div.id = 'cover-overlay';
  div.innerHTML = `<div class="inner"><p class="eyebrow">A lantern-warden's night</p><h1>Vesper<br>Reliquary</h1><p class="tag">Gather the fallen star-seeds and carry them home across the floating isles.</p><div class="credit">3D models created with Meshy 6 Lite – CC BY 4.0 License</div></div>`;
  document.body.appendChild(div);
});
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/cover-meshy.png' });

// ---------- PLAY 1: north isle with seeds, trees, crystal ----------
await fresh();
await page.click('#start-btn');
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__vesper;
  g.player.position.set(-0.6, 0.4, -25.2);
  g.facing = Math.PI; // face toward -z? facing PI faces -Z
  g.player.rotation.y = Math.PI;
  g.cameraDist = 7.5;
  // chase camera from the south, looking north
  window.__lockCam([1.2, 4.6, -18.6], [-0.8, 1.0, -29.5], 50);
});
await page.keyboard.down('w');
await page.waitForTimeout(900);
await page.keyboard.up('w');
await page.evaluate(() => {
  const g = window.__vesper;
  // keep player posed facing away from camera (north)
  g.player.rotation.y = Math.PI;
  window.__lockCam([1.4, 4.4, -19.0], [-0.6, 1.0, -29.5], 50);
});
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/play-meshy-1.png' });
console.log('play1', JSON.stringify(await page.evaluate(() => window.__vesper.snapshot())));

// ---------- PLAY 2: reliquary + wraith close-up ----------
await fresh();
await page.click('#start-btn');
await page.waitForTimeout(500);
await page.evaluate(() => {
  const g = window.__vesper;
  g.player.position.set(-2.6, 0, 3.6);
  g.player.rotation.y = Math.PI * 0.8;
  const w = g.wisps[4] || g.wisps[0];
  w.mesh.position.set(2.7, 0.8, 2.4);
  w.mesh.rotation.y = -Math.PI * 0.25;
  // move the other wisps far away so only one wraith is in the close-up
  for (const o of g.wisps) if (o !== w) o.mesh.position.set(o.mesh.position.x * 3, -50, o.mesh.position.z * 3);
  w.home = { x: -2.6, z: 2.6, r: 0.01 };
  // freeze wisps in place for the shot
  g.updateWisps = () => {};
  window.__lockCam([-1.2, 2.6, 8.2], [0.5, 1.25, 0.3], 40);
});
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots/play-meshy-2.png' });
console.log('play2', JSON.stringify(await page.evaluate(() => window.__vesper.snapshot())));

// model presence check
const presence = await page.evaluate(() => {
  const g = window.__vesper;
  const out = {};
  const count = (root) => { let n = 0, vc = 0, tris = 0; root.traverse(o => { if (o.isMesh) { n++; if (o.geometry.attributes.color) vc++; const p = o.geometry.attributes.position; tris += (o.geometry.index ? o.geometry.index.count : p.count) / 3; } }); return { meshes: n, vertexColored: vc, tris }; };
  out.player = count(g.player);
  out.reliquary = count(g.reliquary);
  out.wisps = g.wisps.map(w => count(w.mesh));
  out.seeds = g.seeds.map(s => count(s.mesh));
  const decor = { tree: [], crystal: [] };
  // decor models lose slot tag? count colored meshes in decor
  let coloredDecor = 0;
  g.world.decor.traverse(o => { if (o.isMesh && o.geometry.attributes.color) coloredDecor++; });
  out.coloredDecorMeshes = coloredDecor;
  out.decorChildren = g.world.decor.children.length;
  out.models = g.snapshot().models;
  return out;
});
console.log('presence', JSON.stringify(presence));
console.log('glb responses', glb);
console.log('errors', errors, 'failed', failed);
await browser.close();
