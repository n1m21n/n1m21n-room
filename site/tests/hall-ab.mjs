// The town hall off/on (research/open-world/objects/town-hall.md): the same shots with the plain facility box
// (?hall=0) and with the kit, day and night, plus the frame's price at the spawn view.
//   node tests/hall-ab.mjs [url] [--out dir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/fundamentals';
fs.mkdirSync(OUT, { recursive: true });
// [name, hero plan x, z, camera plan x, y, z, look x, y, z, hour]
const SHOTS = [
  ['spawn', 26, 6, 24, 1.7, 8, 0, 7, 50, 10],
  ['night', 26, 6, 14, 1.7, 12, 0, 6, 50, 20.5],
  ['front', 4, 30, -4, 1.7, 30, 0, 5, 50, 16],
  ['folds', 26, 40, 24, 1.7, 30, 10, 6, 62, 9],
  ['air', 26, 6, 70, 70, -20, 0, 0, 55, 11],
  // inside (the hero waits on the forecourt, so the hall's chunk is at full detail)
  ['house', 4, 32, -9.5, 4.4, 50.0, 0, 1.6, 69, 11],
  ['stage', 4, 32, 1.5, 2.9, 74, -1, 2.2, 50, 20.5],
  ['foyer', 4, 32, 0.3, 2.3, 45.2, 10, 1.3, 47.6, 11],
  ['school', 4, 32, -13.8, 2.5, 49.3, -20, 0.6, 52.6, 11],
];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1200, height: 800 });
const stats = {};
for (const [tag, q] of [['off', '&hall=0'], ['on', '']]) {
  await page.goto(base + '/world.html?town=spiral' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; });
  stats[tag] = {};
  for (const [name, hx, hz, px, py, pz, lx, ly, lz, hour] of SHOTS) {
    await page.evaluate((hx, hz, px, py, pz, lx, ly, lz, hour) => { const W = window.world, dz = W.town.dz;
      W.teleport(hx, hz + dz); W.setHour(hour); W.camera.far = 3000; W.camera.updateProjectionMatrix();
      W.preRender = () => { W.camera.position.set(px, py, pz + dz); W.camera.lookAt(lx, ly, lz + dz); W.camera.updateMatrixWorld(); }; }, hx, hz, px, py, pz, lx, ly, lz, hour);
    await page.waitForFunction(() => { const W = window.world; return ![...W.chunks.values()].some(c => c.building); }, { timeout: 20000, polling: 300 }).catch(() => {});
    await new Promise(r => setTimeout(r, 4000));
    await page.screenshot({ path: `${OUT}/hall-ab-${tag}-${name}.jpg`, type: 'jpeg', quality: 85 });
    if (name === 'spawn' || name === 'night') stats[tag][name] = await page.evaluate(() => new Promise(res => {   // 4 s of frames at this view
      const W = window.world, t = []; let last = performance.now(); const tick = now => { t.push(now - last); last = now; if (t.length < 240) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); const i = W.renderer.info.render;
        res({ ms: +(t.reduce((a, b) => a + b) / t.length).toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), calls: i.calls, tris: i.triangles, mats: W.R?.materialCount?.() }); } };
      requestAnimationFrame(tick); }));
  }
}
console.log(JSON.stringify(stats));
await browser.close();
