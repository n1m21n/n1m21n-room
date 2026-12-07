// Is the world alive? Eye-level stills where he plays, with what is in view counted: cars, people, plants, buildings.
//   node tests/life-probe.mjs [url] [--out dir] [--tag name]
// Spots: the default spawn (old world), the spiral town's spawn street, a mid-town spiral arm, the town's edge, the jungle.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/life';
const ti = process.argv.indexOf('--tag'), TAG = ti > 0 ? process.argv[ti + 1] : 'now';
fs.mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const res = {};
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
  page.on('pageerror', e => (res.errors ||= []).push(String(e).slice(0, 300)));
  const count = () => page.evaluate(() => { const W = window.world; let cars = 0, people = 0, visitors = 0, zones = {};
    for (const c of W.chunks.values()) { zones[c.p.zone + '/' + c.lod] = (zones[c.p.zone + '/' + c.lod] || 0) + 1; cars += c.traffic?.cars?.length || 0; people += c.people?.people?.length || 0; visitors += c.visitors?.people?.length || c.visitors?.group?.children?.length || 0; }
    const TL = W.townLife?.stats; let parked = 0; for (const c of W.chunks.values()) parked += c.parked ? (c.p.vehicles || []).length : 0;
    return { cars: cars + (TL?.cars || 0), people: people + (TL?.walkers || 0), parked, visitors, zones, calls: W.renderer.info.render.calls }; });
  const settle = () => page.waitForFunction(() => ![...window.world.chunks.values()].some(c => c.building), { timeout: 60000, polling: 300 }).catch(() => {});
  const shoot = async (name, x, z, yaw) => {
    await page.evaluate((x, z, yaw) => { const W = window.world; W.teleport(x, z, yaw); }, x, z, yaw);
    await settle(); await new Promise(r => setTimeout(r, 4000)); await settle();
    await page.waitForFunction(() => { const W = window.world, c = W.chunks.get(W.plan(Math.round(W.H.pos.x / W.K.PX), Math.round(W.H.pos.z / W.K.PZ)).key); return c && c.lod === 'full'; }, { timeout: 60000, polling: 300 }).catch(() => {});   // the chunk under him at full detail
    await page.evaluate(() => { const W = window.world, h = W.H.pos, yw = W.cam.yaw, fx = -Math.sin(yw), fz = -Math.cos(yw);
      W.preRender = () => { W.camera.position.set(h.x - fx * 4, 2.2, h.z - fz * 4); W.camera.lookAt(h.x + fx * 30, 1.4, h.z + fz * 30); W.camera.updateMatrixWorld(); }; });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 85 });
    res[name] = await count(); await page.evaluate(() => { window.world.preRender = null; });
    res[name].frame = await page.evaluate(() => new Promise(done => { const t = []; let last = performance.now(), n = 0;
      const tick = () => { const now = performance.now(); t.push(now - last); last = now; if (++n < 90) requestAnimationFrame(tick); else { t.sort((a, b) => a - b); done({ ms: +(t.reduce((a, b) => a + b) / t.length).toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1) }); } };
      requestAnimationFrame(tick); }));
  };
  for (const [q, spots] of (process.argv.includes('--nolife') ? [['?town=spiral&life=0', 'town']] : [['', 'old'], ['?town=spiral', 'town']])) {
    await page.goto(base + '/world.html' + (q ? q + '&' : '?') + 'tier=low&dpr=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
    await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.setHour(10.5); });
    await settle(); await new Promise(r => setTimeout(r, 3000));
    if (spots === 'old') { const s = await page.evaluate(() => [window.world.H.pos.x, window.world.H.pos.z, window.world.cam.yaw]); await shoot('old-spawn', ...s); continue; }
    const pts = await page.evaluate(() => { const W = window.world, T = W.town, P = T.plan, dz = T.dz, sp = T.spawn();
      const arm = P.roads.filter(r => r.kind === 'spiral')[3] || P.roads.find(r => r.kind === 'spiral'), m = arm.pts[Math.floor(arm.pts.length / 2)], m2 = arm.pts[Math.floor(arm.pts.length / 2) + 1];
      const local = P.roads.find(r => r.kind === 'local' && r.pts.length > 2), l = local.pts[1], l2 = local.pts[2];
      const r = Math.hypot(...m) ; let ex = 0, ez = 0; // the town's edge: past the last ring, looking out
      let R = 0; for (const L of P.lots) R = Math.max(R, Math.hypot(L.x, L.z));
      const J = window.world.LAND?.jungle; 
      return { spawn: [sp.x, sp.z, sp.yaw], arm: [m[0], m[1] + dz + 0.0, Math.atan2(-(m2[0] - m[0]), -(m2[1] - m[1]))], local: [l[0], l[1] + dz, Math.atan2(-(l2[0] - l[0]), -(l2[1] - l[1]))], edge: (() => { const rd = P.roads.filter(r => r.kind === 'radial')[2], [ax, az] = rd.pts[0], [bx, bz] = rd.pts[rd.pts.length - 1], far = Math.hypot(ax, az) > Math.hypot(bx, bz) ? [ax, az, bx, bz] : [bx, bz, ax, az], L = Math.hypot(far[0] - far[2], far[1] - far[3]), ux = (far[0] - far[2]) / L, uz = (far[1] - far[3]) / L; return [far[0] - ux * 30, far[1] - uz * 30 + dz, Math.atan2(-ux, -uz)]; })(), jungle: null }; });
    await shoot('town-spawn', ...pts.spawn); await shoot('town-arm', ...pts.arm); await shoot('town-local', ...pts.local); await shoot('town-edge', ...pts.edge);
    // the jungle: the nearest chunk the world calls jungle, walking out west/north from the town
    const j = await page.evaluate(() => { const W = window.world; for (let d = 300; d < 3000; d += 60) for (const [x, z] of [[-d, W.town.dz - d], [-d, W.town.dz], [0, W.town.dz - d]]) if (W.plan(Math.round(x / W.K.PX), Math.round(z / W.K.PZ)).zone === 'jungle') return [x, z]; return null; });
    if (j) await shoot('jungle', j[0], j[1], 0);
    const c = await page.evaluate(() => { const W = window.world; for (let d = 900; d < 3000; d += 60) for (const [x, z] of [[d, W.town.dz], [d, W.town.dz + d]]) if (W.plan(Math.round(x / W.K.PX), Math.round(z / W.K.PZ)).zone === 'country') return [x, z]; return null; });
    if (c) await shoot('country', c[0], c[1], Math.PI / 2);
  }
} finally { await browser.close(); }
console.log(JSON.stringify(res, null, 1));
