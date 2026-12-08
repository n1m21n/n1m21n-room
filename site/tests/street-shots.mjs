// Plan 10 check-in: one picture down each kind of street (main, market, alley) and how many people are in view.
//   node tests/street-shots.mjs [url] [--out dir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5197';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : 'build-cache/review/streets';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
const si = process.argv.indexOf('--seed'), SEED = si > 0 ? process.argv[si + 1] : '';
await page.goto(base + '/world.html?town=street&x=-30&z=4.2' + (SEED ? '&seed=' + SEED : ''), { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
// the nearest street of each kind to the start
const spots = await page.evaluate(() => {
  const out = {};
  for (let d = 0; d < 12; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
    const p = window.world.plan(i, j); if (p.zone !== 'city' || !p.st || p.oldAlley) continue; const k = p.edge ? 'edge' : p.st.kind; (out.seen ||= {})[k] = (out.seen[k] || 0) + 1; if (out[k]) continue;
    out[k] = { i, j, x: p.x - 22, z: p.z + p.st.road / 2 + (p.st.walk ?? 1) * 0.6, cx: p.x - 27, cz: p.z + p.st.road * 0.25, lx: p.x + 25, lz: p.z };
  }
  return out;
});
console.log('street kinds near the start:', JSON.stringify(spots.seen));
for (const kind of ['main', 'market', 'alley', 'edge']) {
  const s = spots[kind]; if (!s) { console.log(kind, 'none near'); continue; }
  await page.evaluate(s => { const W = window.world; W.teleport(s.x, s.z, -Math.PI / 2);
    // a free camera: eye height over the road's edge at the street's start, looking down its length
    W.preRender = () => { W.camera.position.set(s.cx, W.H.pos.y + 2.4, s.cz); W.camera.lookAt(s.lx, W.H.pos.y + 2.2, s.lz); W.camera.updateMatrixWorld(); }; }, s);
  // wait until the chunks round him are full and his street's people are all made
  await page.waitForFunction(s => { const W = window.world, c = [...W.chunks.values()]; return c.filter(x => x.lod === 'full').length >= 4 && c.some(x => x.lod === 'full' && x.p.i === s.i && x.p.j === s.j) && !c.some(x => x.people?.pending); }, { timeout: 120000, polling: 500 }, s).catch(() => console.log(kind, 'not fully built in time'));
  await new Promise(r => setTimeout(r, 2500));
  const seen = await page.evaluate(() => {
    const W = window.world, cam = W.camera; let n = 0;
    for (const c of W.chunks.values()) for (const q of c.people?.people || []) {
      const g = q.p.g; if (!g.visible) continue;
      const v = g.position.clone().setFromMatrixPosition(g.matrixWorld), d = v.distanceTo(cam.position); v.project(cam);
      if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 && d < 60) n++;
    }
    return n;
  });
  await page.screenshot({ path: `${OUT}/${kind}.png` });
  console.log(`${kind}: chunk ${s.i},${s.j}, people in view ${seen} -> ${OUT}/${kind}.png`);
}
await browser.close();
