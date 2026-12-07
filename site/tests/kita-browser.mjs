// Kit A in the real game (research/open-world/objects/kit-a-public.md): each public type picked is a walk-in building
// in the spiral town. Per type: go to the facility, wait for its site, stand outside its door (the outside still), walk
// up until the ground floor is built (every interiors slice since he set off logged, p95 under 4 ms), step into the entry room (the inside still). Low tier.
//   node tests/kita-browser.mjs [url] [--types=library,post office] [--out dir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/kita';
const TYPES = (process.argv.find(a => a.startsWith('--types=')) || '--types=library,post office,police station,hospital').slice(8).split(',');
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const res = { types: {} };
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1200, height: 800 });
  page.on('pageerror', e => (res.errors ||= []).push(String(e).slice(0, 300)));
  page.on('console', m => { if (m.type() === 'warning' && /kit A/.test(m.text())) (res.warn ||= []).push(m.text().slice(0, 200)); });
  await page.goto(base + '/world.html?town=spiral&tier=low&test=1&dpr=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready && window.world.interiors, { timeout: 180000, polling: 200 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; window.world.setHour(11); });
  const settle = () => page.waitForFunction(() => ![...window.world.chunks.values()].some(c => c.building), { timeout: 40000, polling: 300 }).catch(() => {});
  for (const type of TYPES) {
    const out = res.types[type] = {};
    // the facility's centre (plan coords): go there, let the chunks build, find its site
    const c = await page.evaluate(t => { const f = window.world.town.plan.facilities.find(f => f.name === t); return f && [f.x, f.z]; }, type);
    if (!c) { out.error = 'no facility'; continue; }
    // the slices count from before he arrives: the facility's floors build while he walks up (every slice <= 4 ms)
    await page.evaluate(() => { const st = window.world.interiors.stats; st.sliceMs.length = 0; st.maxSlice = 0; st.over = []; });
    await page.evaluate((x, z) => { const W = window.world; W.teleport(x, z + W.town.dz); }, c[0], c[1]); await settle();
    await page.waitForFunction(t => [...window.world.interiors.sites].some(s => s.id.startsWith('fac:' + t + ':')), { timeout: 40000, polling: 300 }, type).catch(() => {});
    const site = await page.evaluate(t => { const s = [...window.world.interiors.sites].find(s => s.id.startsWith('fac:' + t + ':')); return s && { id: s.id, doors: s.doors, box: s.box, floors: s.floors.length }; }, type);
    if (!site) { out.error = 'no site'; continue; }
    Object.assign(out, site);
    const place = (x, z, back) => page.evaluate((id, x, z, back) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), THREE = W.THREE;
      const p = new THREE.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
      const f = new THREE.Vector3(0, 0, back ? -1 : 1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-f.x, -f.z); return p.toArray(); }, site.id, x, z, back);
    const [dx, , dzz] = site.doors[0];                    // the entrance (streetDoors puts the stair core's door last)
    // 1. outside: he stands 6 m out from the main door; the camera is up and back on the front's axis, the whole front in frame
    await place(dx, dzz + 6, true); await settle();
    await page.evaluate((id, box) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), THREE = W.THREE, M = s.anchor.matrixWorld;
      const span = Math.max(box[3] - box[0], box[4] * 1.6), eye = new THREE.Vector3(0, 6 + box[4] * 0.3, box[5] + span * 0.75).applyMatrix4(M), aim = new THREE.Vector3(0, box[4] * 0.4, 0).applyMatrix4(M);
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; }, site.id, site.box);
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: `${OUT}/${type.replace(/\W+/g, '-')}-out.png` });
    await page.evaluate(() => { window.world.preRender = null; });
    // 2. at the door: the ground floor is built (or builds now)
    const t0 = Date.now();
    await place(dx, dzz + 4, true);
    await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 50 }, site.id).catch(() => {});
    out.builtAfterMs = Date.now() - t0;
    out.slices = await page.evaluate(() => { const a = [...window.world.interiors.stats.sliceMs].sort((x, y) => x - y); return { n: a.length, max: +(a.at(-1) || 0).toFixed(1), p95: +(a[Math.floor(a.length * 0.95)] || 0).toFixed(1), over4: a.filter(v => v > 4).length, over: (window.world.interiors.stats.over || []).slice(0, 8) }; });
    // 3. inside the entry room, 3 m in from the main door, looking in
    await place(dx, dzz - 3.2, true); await new Promise(r => setTimeout(r, 1500));
    out.frame = await page.evaluate(() => new Promise(done => { const t = []; let last = performance.now(), n = 0;
      const tick = () => { const now = performance.now(); t.push(now - last); last = now; if (++n < 60) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); const i = window.world.renderer.info.render; done({ ms: +(t.reduce((a, b) => a + b) / t.length).toFixed(2), calls: i.calls, tris: i.triangles }); } };
      requestAnimationFrame(tick); }));
    await page.screenshot({ path: `${OUT}/${type.replace(/\W+/g, '-')}-in.png` });
  }
  res.sites = await page.evaluate(() => [...window.world.interiors.sites].map(s => s.id));
  res.ok = !res.errors && Object.values(res.types).every(t => !t.error && t.builtAfterMs < 60000 && t.slices.p95 <= 4);   // max logged, not gated: first-time textures and bake merges still run a few slices to ~11 ms (objects/kit-a-public.md, 12)
} finally { await browser.close(); }
console.log(JSON.stringify(res, null, 1));
