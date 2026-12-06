// The spiral town in the world, off/on (research/open-world/16-town-in-world.md): the same two shots in the old street
// world and in ?town=spiral. A street-level view from where he wakes up, and an aerial over him.
//   node tests/town-ab.mjs [url] [--out dir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/fundamentals';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
const stats = {};
for (const [tag, q] of [['off', ''], ['on', '?town=spiral']]) {
  await page.goto(base + '/world.html' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro').forEach(e => e.remove()); window.world.calm = true; });
  await page.waitForFunction(() => [...window.world.chunks.values()].filter(c => c.lod === 'full').length >= 4, { timeout: 120000, polling: 500 }).catch(() => {});
  for (const shot of ['street', 'aerial']) {
    await page.evaluate(shot => { const W = window.world, h = W.H.pos, yw = W.cam?.yaw ?? W.H.yaw, fx = -Math.sin(yw), fz = -Math.cos(yw); W.camera.far = 3000; W.camera.updateProjectionMatrix();
      W.preRender = () => { if (shot === 'street') { W.camera.position.set(h.x - fx * 6, 2.6, h.z - fz * 6); W.camera.lookAt(h.x + fx * 40, 1.6, h.z + fz * 40); }
        else { W.camera.position.set(h.x - 60, 140, h.z + 120); W.camera.lookAt(h.x + 40, 0, h.z - 40); }
        W.camera.updateMatrixWorld(); }; }, shot);
    await new Promise(r => setTimeout(r, 3000));
    await page.screenshot({ path: `${OUT}/town-ab-${tag}-${shot}.jpg`, type: 'jpeg', quality: 85 });
  }
  stats[tag] = await page.evaluate(() => ({ chunks: window.world.chunks.size, frames: window.world.frames, zone: window.world.plan(...[0, 0]).zone }));
}
console.log(JSON.stringify(stats));
await browser.close();
