// Plan 11 P1 (ledger D6.02, test free-landing): every entry and floor change ends on free floor, never inside furniture,
// a wall or a stair step. For each city building near the start: in at the street door, in at each shop door, then the
// stairwell keys (E up, Q down) on every floor there is. After each landing (5 frames settled) the check:
//   free    a body column (0.24 m round, from 8 cm above his feet to his head) meets no collision box of the room
//   depth   no sole, knee or hip is more than 3 cm inside a drawn mesh (tests/parity/probe.mjs, as the body course)
//   floor   his feet are within 5 cm of the floor he is on (no float, no sink)
//   node tests/parity/landing.mjs [--n=20]
import { start } from '../lib/harness.mjs';
import { installParity } from './probe.mjs';
import { installStreets } from './streets.mjs';
import fs from 'node:fs';
import path from 'node:path';
const N = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 8);   // open home buildings to visit (one a street)
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/parity/p1');
fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2&boxes=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9 && W.solids3d.sets.size >= 9) break; } });
await page.evaluate(installParity); await page.evaluate(installStreets); await page.evaluate(() => P.calibrate());
// plan 12 step 3: open lots only (one home building a street, shops with a running business), street after street
const res = await page.evaluate(N => {
  const W = world, out = [], _o = { x: 0, z: 0 };
  const check = how => {
    W.keys.clear(); W.step(5, 1 / 30, false);
    const I = W.inside; if (!I) { out.push({ how, skip: 'not inside' }); return; }
    const p = W.H.pos, feet = p.y, floor = I.y0;
    const pushed = W.solids3d.pushFlat(p.x, p.z, feet + 0.08, feet + 1.7, 0.24, _o);
    const ps = P.points(), L = P.meshes(ps.hips, 2.5); let worst = 0, at = '';
    for (const q of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const d = P.depth(ps[q], L); if (d > worst) { worst = d; at = q; } }
    const e = { how, kind: I.lot.b.kind, shop: I.shop?.name, f: I.f, free: !pushed, depth: +worst.toFixed(3), at, dFloor: +(feet - floor).toFixed(3), x: +p.x.toFixed(2), z: +p.z.toFixed(2) };
    e.pass = e.free && e.depth <= 0.03 && Math.abs(e.dFloor) <= 0.05;
    W.step(45, 1 / 30, false); e.lens = +Math.min(9, W.cam.hold).toFixed(2); out.push(e);   // the lens once settled (the trip in is ~1 s)
  };
  let homes = 0, shops = 0;
  W.eachOpenLot((c, lot, sh) => {
    if (sh) {                                             // a shop door: stand at it (trip('shop') picks the nearest open one) and go in
      if (shops >= 8) return homes >= N; shops++;
      W.teleport(c.p.x + lot.x, c.p.z + lot.z); const best = W.trip('shop'); if (!best) return false; W.step(3, 1 / 30, false);
      if (!W.enter()) { out.push({ how: 'shop', skip: 'no door' }); return false; }
      check('shop'); W.teleport(best.x, best.z + 3); return false;
    }
    if (homes >= N) return shops >= 8; homes++;
    const d = W.doorOf(lot); W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(3, 1 / 30, false);
    if (!W.enter()) return false;
    check('door');
    for (let f = 1; f < lot.b.floors && W.inside; f++) { const f0 = W.inside.f; W.stairs(1); if (W.inside.f === f0) break; check('up ' + f); }
    while (W.inside && W.inside.f > 0) { const f0 = W.inside.f; W.stairs(-1); if (W.inside.f === f0) break; check('down ' + W.inside.f); }
    W.teleport(c.p.x + d.x, c.p.z + d.z + 3); return false;
  }, { shops: true });
  return out;
}, N);
const done = res.filter(r => !r.skip), pass = done.filter(r => r.pass).length;
for (const r of done.filter(r => !r.pass)) console.log('FAIL', JSON.stringify(r));
const by = {}; for (const r of done) { const k = r.how.split(' ')[0]; by[k] ||= [0, 0]; by[k][1]++; if (r.pass) by[k][0]++; }
console.log('by kind', JSON.stringify(by));
const short = done.filter(r => r.lens < 1.2); for (const r of short) console.log('SHORT LENS', r.how, r.kind, r.shop || '', r.lens);
console.log(`lens: ${done.length - short.length}/${done.length} at 1.2 m or more (min ${Math.min(...done.map(r => r.lens)).toFixed(2)})`);
console.log(`landing: ${pass}/${done.length} landings on free floor; errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
fs.writeFileSync(path.join(DIR, 'landing.json'), JSON.stringify({ res, errors }, null, 1));
await ctx.close(); process.exit(pass === done.length && done.length && !short.length ? 0 : 1);
