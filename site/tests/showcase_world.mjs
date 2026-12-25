// 24-shot headless Open-World Social Showcase & Visual QA Bot for n1m21n-room
// Captures crisp 1280x800 PNGs across streets, golden hour, night, vehicles, shops,
// interiors, NPCs, beach, ocean, jungle, countryside, and rooftops -> build-cache/review/showcase/
//   node tests/showcase_world.mjs
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { ROOT, CHROME, GL_ARGS, sleep } from './lib/harness.mjs';

const OUT = path.resolve(ROOT, '../build-cache/review/showcase');
fs.mkdirSync(OUT, { recursive: true });

async function settle(page, maxSteps = 120) {
  await page.evaluate(async (maxSteps) => {
    const w = window.world;
    for (let i = 0; i < maxSteps && w.pending() > 0; i++) {
      w.step(1, 1 / 30, false);
      if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
    }
    w.step(6, 1 / 30, true);
  }, maxSteps);
}

async function saveShot(page, name, label) {
  await page.evaluate(() => { window.world.step(2, 1 / 30, true); });
  const fp = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: fp, type: 'png' });
  console.log(`captured ${name}.png — ${label}`);
  return { name, label, file: fp };
}

const server = await createServer({
  root: ROOT,
  server: { port: 5192, strictPort: false, host: '127.0.0.1' },
  logLevel: 'error',
});
await server.listen();
const url = server.resolvedUrls.local[0].replace(/\/$/, '') + '/world?test=1';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  protocolTimeout: 400000,
  args: [...GL_ARGS, '--autoplay-policy=no-user-gesture-required', '--no-sandbox'],
});

const errors = [];
const shots = [];

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push('pageerror: ' + String(e.message || e).slice(0, 160)));
  page.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) {
      errors.push('console: ' + m.text().slice(0, 180));
    }
  });

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world && window.world.ready, { timeout: 120000 });
  await sleep(600);
  await page.evaluate(() => {
    const c = document.getElementById('curtain');
    if (c) c.style.display = 'none';
  });

  // Read world constants dynamically so coordinates are always accurate
  const K = await page.evaluate(() => window.world.K);
  const { PX, PZ, BEACH_Z0, SHORE_Z } = K;

  const plan = [
    { name: '01-morning-main-street',     label: 'Morning Main Street',           hour: 8.5,  fn: () => { const w = window.world; w.teleport(0, 2, 0.35); } },
    { name: '02-midday-crosswalk',        label: 'Midday Crosswalk & Buildings',  hour: 12.5, fn: () => { const w = window.world, { PX } = w.K; w.teleport(PX * 0.45, -2, Math.PI * 0.45); } },
    { name: '03-golden-hour-avenue',      label: 'Golden Hour Avenue',            hour: 17.6, fn: () => { const w = window.world, { PX } = w.K; w.teleport(-PX * 0.5, 4, -Math.PI * 0.45); } },
    { name: '04-sunset-boulevard',        label: 'Sunset Boulevard',              hour: 18.6, fn: () => { const w = window.world, { PX } = w.K; w.teleport(PX * 0.9, 0, Math.PI * 0.52); } },
    { name: '05-blue-hour-lamps',         label: 'Blue Hour Street Lamps',        hour: 19.6, fn: () => { const w = window.world; w.teleport(0, -3, -0.4); } },
    { name: '06-midnight-neon-street',    label: 'Midnight Street Glow',          hour: 22.8, fn: () => { const w = window.world, { PX } = w.K; w.teleport(PX * 0.2, 3, 2.2); } },
    { name: '07-east-market-lane',        label: 'East Market District',          hour: 15.0, fn: () => { const w = window.world, { PX } = w.K; w.teleport(PX * 1.4, -2, -1.3); } },
    { name: '08-west-residential',        label: 'West Residential Block',        hour: 10.5, fn: () => { const w = window.world, { PX } = w.K; w.teleport(-PX * 1.5, 3, 0.9); } },
    { name: '09-north-neighborhood',      label: 'North Town Street',             hour: 14.0, fn: () => { const w = window.world, { PZ } = w.K; w.teleport(0, -PZ * 1.2, 0.15); } },
    { name: '10-north-sunset-view',       label: 'North Block Sunset',            hour: 18.0, fn: () => { const w = window.world, { PX, PZ } = w.K; w.teleport(PX, -PZ * 1.0, 2.7); } },
    { name: '11-near-townsperson',        label: 'Passing a Local (Clean UI)',    hour: 13.0, fn: () => { const w = window.world; w.lookAtSomeone(); } },
    { name: '12-npc-bio-card-open',       label: 'NPC Info Card (I toggled)',     hour: 13.0, fn: () => { const w = window.world; w.lookAtSomeone(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i' })); } },
    { name: '13-shop-door-outside',       label: 'Outside Local Shopfront',       hour: 16.0, fn: () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i' })); window.world.trip('shop'); } },
    { name: '14-shop-interior',           label: 'Inside Neighborhood Shop',      hour: 16.0, fn: () => { const w = window.world; w.trip('shop'); w.enter(); } },
    { name: '15-building-door-outside',   label: 'Apartment Entrance',            hour: 11.5, fn: () => { const w = window.world; w.trip('home'); } },
    { name: '16-building-interior',       label: 'Inside Residential Building',   hour: 11.5, fn: () => { const w = window.world; w.trip('home'); w.enter(); } },
    { name: '17-mount-vehicle-ride',      label: 'Riding Nearby Vehicle',         hour: 17.2, fn: () => { const w = window.world; w.teleport(0, 2, 0.2); w.mount(); } },
    { name: '18-dawn-beach-approach',     label: 'Dawn Approaching Beach',        hour: 6.4,  fn: () => { const w = window.world, { BEACH_Z0 } = w.K; w.teleport(0, BEACH_Z0 + 8, 0.0); } },
    { name: '19-sunny-beach-shoreline',   label: 'Sunny Beach Shoreline',         hour: 13.5, fn: () => { const w = window.world, { SHORE_Z } = w.K; w.teleport(14, SHORE_Z - 4, 0.25); } },
    { name: '20-golden-ocean-view',       label: 'Golden Hour Ocean',             hour: 17.9, fn: () => { const w = window.world, { SHORE_Z } = w.K; w.teleport(-12, SHORE_Z - 2, -0.2); } },
    { name: '21-into-the-ocean',          label: 'Wading / Swimming in Ocean',    hour: 14.5, fn: () => { const w = window.world, { SHORE_Z } = w.K; w.teleport(4, SHORE_Z + 12, 0.1); } },
    { name: '22-jungle-edge-morning',     label: 'Morning Jungle Edge',           hour: 9.0,  fn: () => { const w = window.world, { PX } = w.K; w.teleport(-PX * 4.2, -10, 1.5); } },
    { name: '23-countryside-dusk',        label: 'Countryside Dusk Horizon',      hour: 18.4, fn: () => { const w = window.world, { PX, PZ } = w.K; w.teleport(PX * 3.8, -PZ * 1.6, -2.2); } },
    { name: '24-twilight-hero-front',     label: 'Hero Front Portrait (Twilight)',hour: 19.0, fn: () => { const w = window.world; w.teleport(2, 0, Math.PI); } },
  ];

  for (const s of plan) {
    await page.evaluate((sHour) => {
      window.world.setHour(sHour);
    }, s.hour);
    await page.evaluate(s.fn);
    await settle(page, 140);
    shots.push(await saveShot(page, s.name, s.label));
  }

  // Save manifest
  fs.writeFileSync(
    path.join(OUT, 'manifest.json'),
    JSON.stringify({ count: shots.length, errors, shots }, null, 2),
  );
  console.log(`\nDONE: ${shots.length} screenshots saved to ${OUT}`);
  console.log(`Console errors: ${errors.length}`);
  if (errors.length) console.log([...new Set(errors)].slice(0, 10));
} finally {
  await browser.close();
  await server.close();
}
