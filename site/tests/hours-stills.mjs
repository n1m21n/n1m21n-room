// S4 stills (19 section 5): the town hall front at 03:00 (shut, watchman), 10:00 (open), 19:00 (music school),
// a show night 20:30 (bulbs, lit foyer) and a monsoon morning (wet), with the state the world read at each.
//   node tests/hours-stills.mjs [url] [--out dir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/hours';
fs.mkdirSync(OUT, { recursive: true });
// 2026 econ calendar: day 43 a dry Tuesday, 46 a Friday (show night), 190 a July Tuesday (monsoon)
// [name, day, hour, camera plan x, y, z, look x, y, z]
const FRONT = [-4, 1.7, 30, 0, 5, 50], NEAR = [1, 1.7, 36, 2, 2, 46];
const SHOTS = [
  ['0300', 43, 3, ...FRONT], ['0300-near', 43, 3, ...NEAR],
  ['1000', 43, 10, ...FRONT], ['1900', 43, 19, ...FRONT],
  ['show-2030', 46, 20.5, ...FRONT], ['show-2030-near', 46, 20.5, ...NEAR],
  ['monsoon-1000', 190, 10, ...NEAR],
];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1200, height: 800 });
const log = {};
try {
  await page.goto(base + '/world.html?town=spiral', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; });
  for (const [name, day, hour, px, py, pz, lx, ly, lz] of SHOTS) {
    await page.evaluate((day, hour, px, py, pz, lx, ly, lz) => { const W = window.world, dz = W.town.dz;
      W.teleport(4, 30 + dz); W.setDay(day); W.setHour(hour); W.camera.far = 3000; W.camera.updateProjectionMatrix();
      W.preRender = () => { W.camera.position.set(px, py, pz + dz); W.camera.lookAt(lx, ly, lz + dz); W.camera.updateMatrixWorld(); }; }, day, hour, px, py, pz, lx, ly, lz);
    await page.waitForFunction(() => { const W = window.world; return ![...W.chunks.values()].some(c => c.building); }, { timeout: 20000, polling: 300 }).catch(() => {});
    await new Promise(r => setTimeout(r, 3500));
    await page.screenshot({ path: `${OUT}/hall-${name}.jpg`, type: 'jpeg', quality: 85 });
    log[name] = await page.evaluate(() => { const h = globalThis.__hours, s = h?.state();
      const vis = {}; for (const o of h?.parts || []) { const p = o.userData.hours.part; vis[p] = (vis[p] || 0) + (o.visible ? 1 : 0); }
      return s && { open: s.open, lights: s.lights, parts: s.parts, event: s.event?.kind || null, wet: s.wet, why: s.why, shown: vis, gates: Object.fromEntries(h.gates) }; });
    console.log(name, JSON.stringify(log[name]));
  }
} finally { fs.writeFileSync(`${OUT}/states.json`, JSON.stringify(log, null, 1)); await browser.close(); }
