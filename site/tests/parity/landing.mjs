// Plan 11 P1 (ledger D6.02, test free-landing): every entry and floor change ends on free floor, never inside furniture,
// a wall or a stair step. For each city building near the start: in at the street door, in at each shop door, then the
// stairwell keys (E up, Q down) on every floor there is. After each landing (5 frames settled) the check:
//   free    a body column (0.24 m round, from 8 cm above his feet to his head) meets no collision box of the room
//   depth   no sole, knee or hip is more than 3 cm inside a drawn mesh (tests/parity/probe.mjs, as the body course)
//   floor   his feet are within 5 cm of the floor he is on (no float, no sink)
//   node tests/parity/landing.mjs [--n=20]
import { start } from '../lib/harness.mjs';
import { installParity } from './probe.mjs';
import fs from 'node:fs';
import path from 'node:path';
const N = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 20);
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/parity/p1');
fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2&boxes=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9 && W.solids3d.sets.size >= 9) break; } });
await page.evaluate(installParity); await page.evaluate(() => P.calibrate());
const lots = await page.evaluate(() => { const out = []; for (const c of world.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') c.p.st.lots.forEach((lot, i) => out.push([c.p.x, c.p.z, i])); return out; });
const res = [];
for (const [cx, cz, li] of lots.slice(0, N)) {
  const r = await page.evaluate((cx, cz, li) => {
    const W = world, out = [], _o = { x: 0, z: 0 };
    const c = [...W.chunks.values()].find(k => k.p.x === cx && k.p.z === cz), lot = c.p.st.lots[li];
    const check = how => {
      W.keys.clear(); W.step(5, 1 / 30, false);
      const I = W.inside; if (!I) { out.push({ how, skip: 'not inside' }); return; }
      const p = W.H.pos, feet = p.y, floor = I.y0;
      const pushed = W.solids3d.pushFlat(p.x, p.z, feet + 0.08, feet + 1.7, 0.24, _o);
      const ps = P.points(), L = P.meshes(ps.hips, 2.5); let worst = 0, at = '';
      for (const q of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const d = P.depth(ps[q], L); if (d > worst) { worst = d; at = q; } }
      const e = { how, kind: I.lot.b.kind, f: I.f, free: !pushed, depth: +worst.toFixed(3), at, dFloor: +(feet - floor).toFixed(3), x: +p.x.toFixed(2), z: +p.z.toFixed(2) };
      e.pass = e.free && e.depth <= 0.03 && Math.abs(e.dFloor) <= 0.05; out.push(e);
    };
    const d = W.doorOf(lot); W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(3, 1 / 30, false);
    if (!W.enter()) return out;
    check('door');
    for (let f = 1; f < lot.b.floors && W.inside; f++) { const f0 = W.inside.f; W.stairs(1); if (W.inside.f === f0) break; check('up ' + f); }
    while (W.inside && W.inside.f > 0) { const f0 = W.inside.f; W.stairs(-1); if (W.inside.f === f0) break; check('down ' + W.inside.f); }
    W.teleport(c.p.x + d.x, c.p.z + d.z + 3);
    return out;
  }, cx, cz, li);
  res.push(...r);
}
// shop doors: stand at each shop door (trip('shop') picks the nearest) and go in
const shops = await page.evaluate(() => { const W = world, out = [], seen = new Set();
  for (const c of W.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) for (const sh of lot.shops) seen.add(lot);
  return seen.size; });
for (let k = 0; k < Math.min(8, shops); k++) {
  const r = await page.evaluate(k => {
    const W = world, _o = { x: 0, z: 0 }; let n = 0, got = null;
    for (const c of W.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) if (lot.shops.length && n++ === k) got = { c, lot };
    if (!got) return null;
    const d = W.doorOf(got.lot); W.teleport(got.c.p.x + d.x, got.c.p.z + d.z); W.step(2, 1 / 30, false);
    const best = W.trip('shop'); if (!best) return null; W.step(3, 1 / 30, false);
    if (!W.enter()) return { how: 'shop', skip: 'no door' };
    W.keys.clear(); W.step(5, 1 / 30, false);
    const I = W.inside, p = W.H.pos, feet = p.y;
    const pushed = W.solids3d.pushFlat(p.x, p.z, feet + 0.08, feet + 1.7, 0.24, _o);
    const ps = P.points(), L = P.meshes(ps.hips, 2.5); let worst = 0, at = '';
    for (const q of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const dd = P.depth(ps[q], L); if (dd > worst) { worst = dd; at = q; } }
    const e = { how: I.shop ? 'shop' : 'door (shop lot)', kind: I.lot.b.kind, f: I.f, free: !pushed, depth: +worst.toFixed(3), at, dFloor: +(feet - I.y0).toFixed(3), x: +p.x.toFixed(2), z: +p.z.toFixed(2) };
    e.pass = e.free && e.depth <= 0.03 && Math.abs(e.dFloor) <= 0.05;
    W.teleport(best.x, best.z + 3); return e;
  }, k);
  if (r) res.push(r);
}
const done = res.filter(r => !r.skip), pass = done.filter(r => r.pass).length;
for (const r of done.filter(r => !r.pass)) console.log('FAIL', JSON.stringify(r));
const by = {}; for (const r of done) { const k = r.how.split(' ')[0]; by[k] ||= [0, 0]; by[k][1]++; if (r.pass) by[k][0]++; }
console.log('by kind', JSON.stringify(by));
console.log(`landing: ${pass}/${done.length} landings on free floor; errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
fs.writeFileSync(path.join(DIR, 'landing.json'), JSON.stringify({ res, errors }, null, 1));
await ctx.close(); process.exit(pass === done.length && done.length ? 0 : 1);
