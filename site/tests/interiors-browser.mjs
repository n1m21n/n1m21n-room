// The interiors runtime (S1) in the real game: the town hall's inside, on the low tier. Walks up to it from the spawn,
// waits while it is built (every frame's interiors time logged), stands in the house and measures the frame, takes the
// proof stills, then walks off past 60 m and checks it is freed.
//   node tests/interiors-browser.mjs [url] [--out dir]   (a dev server: npx vite --port N)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/interiors';
const tier = (process.argv.find(a => a.startsWith('--tier=')) || '--tier=low').split('=')[1];
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const res = { tier };
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1200, height: 800 });
  page.on('pageerror', e => (res.errors ||= []).push(String(e).slice(0, 300)));
  await page.goto(base + '/world.html?town=spiral&tier=' + tier, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready && window.world.interiors, { timeout: 180000, polling: 200 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; window.world.setHour(11); });
  const settle = () => page.waitForFunction(() => ![...window.world.chunks.values()].some(c => c.building), { timeout: 30000, polling: 300 }).catch(() => {});
  const state = () => page.evaluate(() => { const W = window.world, rt = W.interiors, st = rt.stats, s = [...rt.sites].find(s => s.id === 'townhall');
    return { live: rt.live(), job: rt.job, d: s ? +s.d.toFixed(1) : null, built: st.built, freed: st.freed, peakLive: st.peakLive, maxSlice: +st.maxSlice.toFixed(2), attachMs: +st.attachMs.toFixed(2), buildMs: st.buildMs, over: st.over || [], sites: rt.sites.size, s3: W.solids3d.count() }; });
  const go = (x, z) => page.evaluate((x, z) => { const W = window.world; W.teleport(x, z + W.town.dz); }, x, z);
  // 1. the spawn: the hall is data
  await go(26, 6); await settle(); await new Promise(r => setTimeout(r, 3000));
  res.atSpawn = await state();
  await page.evaluate(() => { const st = window.world.interiors.stats; st.sliceMs.length = 0; st.maxSlice = 0; st.over = []; });
  // 2. the forecourt, within 30 m of the doors: built in slices
  await go(4, 32);
  const t0 = Date.now();
  await page.waitForFunction(() => window.world.interiors.live().some(s => s.id === 'townhall'), { timeout: 60000, polling: 50 }).catch(() => {});
  res.builtAfterMs = Date.now() - t0;
  res.atDoor = await state();
  res.slices = await page.evaluate(() => { const a = [...window.world.interiors.stats.sliceMs].sort((x, y) => x - y); return { n: a.length, max: a.at(-1), p95: a[Math.floor(a.length * 0.95)], over4: a.filter(v => v > 4).length }; });
  // 3. in the house, on the back cross aisle: the frame there (the game's own camera)
  const inHouse = await page.evaluate(() => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'), THREE = W.THREE;
    const p = new THREE.Vector3(-4.1, 2.31, -9.5).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, W.cam.yaw); W.H.pos.y = 2.31;
    const f = new THREE.Vector3(0, 0, 1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-f.x, -f.z); return p.toArray(); });
  res.inHouseAt = inHouse;
  await new Promise(r => setTimeout(r, 3000));
  res.inside = await page.evaluate(() => new Promise(done => {
    const W = window.world, t = []; let last = performance.now();
    const tick = now => { t.push(now - last); last = now; if (t.length < 300) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); const i = W.renderer.info.render;
      done({ ms: +(t.reduce((a, b) => a + b) / t.length).toFixed(2), p95: +t[Math.floor(t.length * 0.95)].toFixed(2), calls: i.calls, tris: i.triangles, feet: +W.H.pos.y.toFixed(2), visible: [...W.interiors.sites].flatMap(s => [...s.live.values()].map(g => g.visible)) }); } };
    requestAnimationFrame(tick); }));
  await page.screenshot({ path: `${OUT}/interiors-hall-house-${tier}.jpg`, type: 'jpeg', quality: 85 });
  // the proof still: the house from the back, as hall-ab frames it
  await page.evaluate(() => { const W = window.world, dz = W.town.dz; W.preRender = () => { W.camera.position.set(-9.5, 4.4, 50 + dz); W.camera.lookAt(0, 1.6, 69 + dz); W.camera.updateMatrixWorld(); }; });
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: `${OUT}/interiors-hall-proof-${tier}.jpg`, type: 'jpeg', quality: 85 });
  await page.evaluate(() => { window.world.preRender = null; });
  // plan 20: the detail pass's own frame cost where it shows (the foyer, the school office): world.priceAB('detail'),
  // GPU-synced frames with every live interior's detail off, then on
  res.detailAB = {};
  for (const [k, x, y, z, yaw] of [['foyer', -6, 0.76, -14.5, -Math.PI / 2], ['school', -15.5, 0.75, -13, Math.PI / 2]]) {
    await page.evaluate((x, y, z, yaw) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'), THREE = W.THREE;
      const p = new THREE.Vector3(x, y, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = y; W.cam.yaw = yaw + s.anchor.rotation.y; }, x, y, z, yaw);
    await new Promise(r => setTimeout(r, 2500));
    // the A/B is a few tenths of a ms in a ~15 ms frame: 5 runs of 15 rounds, the median run
    res.detailAB[k] = await page.evaluate(() => { const r = [...Array(5)].map(() => window.world.priceAB('detail', 15, 12)).sort((a, b) => a.cost - b.cost); return { ...r[2], runs: r.map(x => x.cost) }; });
    await page.screenshot({ path: `${OUT}/interiors-detail-${k}-${tier}.jpg`, type: 'jpeg', quality: 85 });
  }
  // 4. away past 60 m: freed
  await go(26, -70); await settle();
  await page.waitForFunction(() => !window.world.interiors.live().length, { timeout: 20000, polling: 100 }).catch(() => {});
  res.away = await state();
} finally { await browser.close(); }
const hall = r => r.live.some(s => s.id === 'townhall');            // kit A sites near the spawn may be live too
res.ok = !!(res.atSpawn && !hall(res.atSpawn) && hall(res.atDoor) && res.slices.max <= 4 && !hall(res.away) && res.away.freed > 0);
fs.writeFileSync(`${OUT}/interiors-browser-${tier}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
