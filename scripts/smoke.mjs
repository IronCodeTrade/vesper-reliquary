// Smoke test: builds are served separately; this loads the page in headless Chrome,
// starts the game, moves the warden, and checks for console errors.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const port = 4179;
const url = 'http://127.0.0.1:' + port + '/';
mkdirSync('shots', { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('preview server did not start');
}

let failed = false;
try {
  await waitForServer();
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('console: ' + msg.text());
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__vesper && document.getElementById('loading').classList.contains('hidden'));
  await sleep(800);
  await page.screenshot({ path: 'shots/01-title.png' });

  await page.click('#start-btn');
  await sleep(500);
  const before = await page.evaluate(() => window.__vesper.snapshot());
  await page.keyboard.down('w');
  await sleep(1400);
  await page.keyboard.up('w');
  await page.keyboard.down('d');
  await sleep(700);
  await page.keyboard.up('d');
  await page.keyboard.press('Shift');
  await sleep(400);
  await page.screenshot({ path: 'shots/02-play.png' });
  const after = await page.evaluate(() => window.__vesper.snapshot());

  // Force a deposit path check: teleport next to a seed, then to the reliquary.
  await page.evaluate(() => {
    const g = window.__vesper;
    const seed = g.seeds.find((s) => !s.taken);
    g.player.position.set(seed.mesh.position.x, 0, seed.mesh.position.z);
  });
  await sleep(300);
  const picked = await page.evaluate(() => window.__vesper.snapshot());
  await page.evaluate(() => {
    const g = window.__vesper;
    g.player.position.set(0.4, 0, 0.4);
  });
  await sleep(300);
  const deposited = await page.evaluate(() => window.__vesper.snapshot());
  await page.screenshot({ path: 'shots/03-reliquary.png' });

  const moved = Math.hypot(after.player.x - before.player.x, after.player.z - before.player.z) > 0.5;
  const checks = {
    started: before.state === 'play',
    moved,
    pickedUp: picked.carrying >= 1,
    deposited: deposited.deposited >= 1,
    noErrors: errors.length === 0,
  };
  console.log(JSON.stringify({ before, after, picked, deposited, errors, checks }, null, 2));
  if (Object.values(checks).some((v) => !v)) failed = true;
  await browser.close();
} catch (err) {
  failed = true;
  console.error(err);
} finally {
  server.kill('SIGTERM');
}
process.exit(failed ? 1 : 0);
