// S5 in a browser: stills of the grey box and the town hall lab (occupancy.html), then the real town on the low tier:
// the hall on a show night with the crowd and without (?occ=0), the frame's price. One Chrome, closed at the end.
//   node tests/occupancy-browser.mjs [url]   -> build-cache/review/stills/occ-*.png, build-cache/review/occupancy/browser.json
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5196';
const OUT = '../build-cache/review/occupancy'; fs.mkdirSync(OUT, { recursive: true });
const R = {};
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
  page.on('pageerror', e => console.log('pageerror', e.message));
  const lab = async b => { await page.goto(`${base}/occupancy.html?b=${b}`); await page.waitForFunction(() => window.lab?.ready, { timeout: 120000, polling: 200 }); };
  // the grey box, a Tuesday (day 1)
  await lab('grey');
  const D = 1440;
  R.grey = [];
  R.grey.push(await page.evaluate(t => lab.start(t), D + 8 * 60));
  await page.evaluate(() => lab.shot('occ-grey-0800', [9, 9, -12], [0, 0, 1.5], 45));
  for (const [h, tag] of [[11, '1100'], [17.33, '1720']]) {
    R.grey.push(await page.evaluate(t => lab.run(t), D + h * 60));
    await page.evaluate(n => lab.shot(n, [9, 9, -12], [0, 0, 1.5], 45), 'occ-grey-' + tag);
  }
  // the hall, a Thursday (day 3): doors 18:15, show 19:00-21:30
  await lab('hall');
  R.hall = [];
  R.hall.push(await page.evaluate(t => lab.start(t), 3 * D + 18 * 60));
  for (const [h, tag] of [[18.6, '1836'], [19.5, '1930'], [21.75, '2145']]) {
    R.hall.push(await page.evaluate(t => lab.run(t), 3 * D + h * 60));
    await page.evaluate(n => lab.shot(n, [1.5, 4.2, 13.5], [-1, 1.2, -6], 55), 'occ-hall-' + tag);
    if (tag === '1930') await page.evaluate(() => lab.shot('occ-hall-1930-back', [-9.5, 4.4, -10], [0, 1.6, 9], 55));
  }
  // the real town, low tier, hero on the hall's forecourt, day 193 19:30, a show night in S4 (after the game's start day: the live crowd's clock only runs forwards); with and without the crowd
  R.world = {};
  for (const [tag, q] of [['on', ''], ['off', '&occ=0']]) {
    await page.goto(`${base}/world.html?town=spiral&tier=low${q}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.world?.ready, { timeout: 240000, polling: 300 });
    await page.evaluate(() => { const W = window.world, dz = W.town.dz; W.teleport(4, 32 + dz); W.setDay(193); W.setHour(19.5); W.camera.far = 3000; W.camera.updateProjectionMatrix();
      W.preRender = () => { W.camera.position.set(-9.5, 4.4, 50 + dz); W.camera.lookAt(0, 1.6, 69 + dz); W.camera.updateMatrixWorld(); }; });
    await page.waitForFunction(() => ![...window.world.chunks.values()].some(c => c.building), { timeout: 30000, polling: 300 }).catch(() => {});
    await new Promise(r => setTimeout(r, 8000));
    await page.evaluate(() => window.world.occupancy?.resetMs());
    R.world[tag] = await page.evaluate(() => new Promise(res => {
      const W = window.world, t = []; let last = performance.now();
      const tick = now => { t.push(now - last); last = now; if (t.length < 300) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); const i = W.renderer.info.render, O = W.occupancy;
        res({ ms: +(t.reduce((a, b) => a + b) / t.length).toFixed(2), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), calls: i.calls, tris: i.triangles, quality: W.quality,
          occ: O ? { building: O.building, seated: O.live?.house.filled, drawn: O.crowd?.drawn, agents: O.live?.agents.filter(a => a.state !== 'out').length, bodies: O.walkers?.pool.size, ms: O.ms, msMax: O.msMax, town: O.counts() } : null }); } };
      requestAnimationFrame(tick); }));
    await page.screenshot({ path: `${OUT}/occ-world-low-${tag}.jpg`, type: 'jpeg', quality: 85 });
  }
} finally { await browser.close(); }
fs.writeFileSync(OUT + '/browser.json', JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
