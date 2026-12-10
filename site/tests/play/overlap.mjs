// Collision census (research/open-world/systems/collision.md): at busy spots, every body from every system near him
// (street walkers, riders and cars from townlife, dogs, the people inside a shop, him) in one list (world.bodiesNear),
// sampled every half second; counts the pairs that overlap by kinds, and the bodies inside a solid.
//   node tests/play/overlap.mjs [--secs=12] [--verbose]   -> build-cache/review/play/overlap/*.png + overlap.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
const SECS = +(arg('secs') || 12);

run(async () => {
  const OFF = arg('part') === '0', { page, out, R, done } = await boot(OFF ? 'overlap-off' : 'overlap', { hour: +(arg('hour') || 9), query: OFF ? '&part=0' : '' });
  const spots = await page.evaluate(() => { const W = window.world, dz = W.town.dz, F = W.town.plan.facilities, L = [];
    const f = n => F.find(q => q.name === n); for (const n of ['municipal council', 'bus stand', 'wholesale market and cold storage', 'cinema', 'primary school', 'police station']) { const q = f(n); if (q) L.push({ name: n, x: q.x, z: q.z + dz }); }
    L.push({ name: 'start', x: W.H.pos.x, z: W.H.pos.z }); return L; });
  const all = { pairs: {}, inSolid: {}, samples: 0, bodies: 0, worst: [] };
  for (const s of spots) {
    await page.evaluate((x, z) => window.world.teleport(x, z, 0), s.x, s.z); await settle(page); await page.evaluate(() => window.world.step(60, 1 / 30, false));
    let shot = false;
    for (let t = 0; t < SECS * 2; t++) {
      await page.evaluate(() => window.world.step(15, 1 / 30, false));
      const r = await page.evaluate(() => { const W = window.world, B = W.bodiesNear(W.H.pos.x, W.H.pos.z, 45), pairs = {}, inSolid = {}, worst = [];
        // a person or a dog is a circle; a vehicle its box (half length, half width, facing)
        const inBox = (c, b, pad) => { const dx = c.x - b.x, dz = c.z - b.z, s = Math.sin(b.ry), co = Math.cos(b.ry), u = dx * s + dz * co, v = dx * co - dz * s; return Math.abs(u) < b.hl + pad && Math.abs(v) < b.hw + pad; };
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a.sys === b.sys && a.id === b.id) continue; if (a.ride && a.ride === b.id || b.ride && b.ride === a.id) continue;
          let o = false, d = 0;
          if (a.hl && b.hl) { o = inBox(a, b, Math.min(a.hw, a.hl)) && inBox(b, a, Math.min(b.hw, b.hl)); }
          else if (a.hl || b.hl) { const [bx, c] = a.hl ? [a, b] : [b, a]; o = inBox(c, bx, c.r - 0.05); }
          else { d = Math.hypot(a.x - b.x, a.z - b.z); o = d < a.r + b.r - 0.08; }
          if (o) { const k = [a.kind, b.kind].sort().join('|'); pairs[k] = (pairs[k] || 0) + 1; if (worst.length < 6) worst.push([k, a.sys, b.sys, +a.x.toFixed(1), +a.z.toFixed(1), +d.toFixed(2)]); } }
        for (const b of B) if (!b.hl && !b.down && !W.bodyFreeAt(b.x, b.z, b.y ?? W.groundAt(b.x, b.z), b.r * 0.6)) inSolid[b.kind] = (inSolid[b.kind] || 0) + 1;
        return { n: B.length, pairs, inSolid, worst, sys: [...new Set(B.map(b => b.sys))] }; });
      all.samples++; all.bodies += r.n;
      for (const [k, v] of Object.entries(r.pairs)) all.pairs[k] = (all.pairs[k] || 0) + v;
      for (const [k, v] of Object.entries(r.inSolid)) all.inSolid[k] = (all.inSolid[k] || 0) + v;
      if (r.worst.length && all.worst.length < 30) all.worst.push(s.name, ...r.worst);
      if (!shot && (r.worst.length || t === SECS * 2 - 1)) { await page.evaluate(() => window.world.step(2, 1 / 30, true)); await page.screenshot({ path: path.join(out, s.name.replace(/\W+/g, '-') + '-overlap.png') }); shot = true; }
      if (t === 0 && process.argv.includes('--verbose')) console.log(s.name, r.n, 'bodies from', r.sys.join(','));
    }
  }
  // inside: the people a building holds (world/occupancy.js), pairs closer than two bodies and any inside a shelf or wall,
  // at the busy hour, in a public building of each kind and in a founded grocer
  all.inside = {};
  if (!arg('noin')) {
    await page.evaluate(() => window.world.setHour(+new URLSearchParams(location.search).get('inhour') || 11));
    const ins = await page.evaluate(() => { const W = window.world, dz = W.town.dz, P = W.town.plan, L = [];
      for (const n of ['municipal council', 'police station', 'primary school', 'health centre', 'post office']) { const q = P.facilities.find(f => f.name === n); if (q) L.push({ name: n, x: q.x, z: q.z + dz, pre: 'fac:' + n + ':' }); }
      for (const q of P.lots.filter(L => L.founded && L.use === 'grocer').slice(0, 6)) L.push({ name: 'grocer', x: q.x, z: q.z + dz, pre: `lot:${Math.round(q.x)},${Math.round(q.z + dz)}` });
      return L; });
    const seen = new Set();
    for (const c of ins) {
      if (seen.has(c.name)) continue;
      await page.evaluate((x, z) => window.world.teleport(x, z, 0), c.x, c.z); await settle(page);
      await page.waitForFunction(pre => [...window.world.interiors.sites].some(s => s.id.startsWith(pre)), { timeout: 25000, polling: 300 }, c.pre).catch(() => {});
      const site = await page.evaluate(pre => { const s = [...window.world.interiors.sites].find(s => s.id.startsWith(pre)); return s && { id: s.id, door: s.doors[0] }; }, c.pre);
      if (!site) continue;
      const place = (x, z) => page.evaluate((id, x, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
        const p = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); const fw = new T.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, site.id, x, z);
      const [dx, , dz] = site.door;
      await place(dx, dz + 2);
      await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 100 }, site.id).catch(() => {});
      await place(dx, dz - 1.4); await page.evaluate(() => window.world.step(120, 1 / 30, false));
      let ov = 0, cl = 0, of = 0, k = 0, bld = null;
      for (let t = 0; t < SECS; t++) { await page.evaluate(() => window.world.step(15, 1 / 30, false));
        const r = await page.evaluate(() => { const O = window.world.occupancy; return { o: O?.overlaps?.(), c: O?.clipped?.(), b: O?.building ?? null }; });
        if (r.o) { ov += r.o.n; of += r.o.of; k++; } if (r.c) cl += r.c.n; bld = r.b; }
      await page.evaluate(() => window.world.step(30, 1 / 30, true));
      await page.screenshot({ path: path.join(out, 'inside-' + c.name.replace(/\W+/g, '-') + '.png') });
      all.inside[c.name] = { building: bld, samples: k, people: k ? +(of / k).toFixed(1) : 0, overlapping: ov, inSolid: cl };
      seen.add(c.name);
      if (process.argv.includes('--verbose')) console.log('inside', c.name, JSON.stringify(all.inside[c.name]));
    }
  }
  fs.writeFileSync(path.join(out, 'overlap.json'), JSON.stringify(all, null, 1));
  const n = Object.values(all.pairs).reduce((a, b) => a + b, 0), m = Object.values(all.inSolid).reduce((a, b) => a + b, 0);
  console.log(OFF ? 'PASS OFF' : 'PASS ON', 'parted/contacts', JSON.stringify(await page.evaluate(() => window.world.partStats)), 'pairs', JSON.stringify(all.pairs), 'inSolid', JSON.stringify(all.inSolid), 'samples', all.samples, 'bodies/sample', (all.bodies / all.samples).toFixed(1));
  R.expect(n === 0, 'collision', 'no two bodies overlap', `${n} overlapping pairs over ${all.samples} samples`);
  R.expect(m === 0, 'collision', 'no body inside a wall or solid', `${m} body-samples inside solids`);
  const io = Object.values(all.inside).reduce((a, v) => a + v.overlapping, 0), ic = Object.values(all.inside).reduce((a, v) => a + v.inSolid, 0);
  console.log('INSIDE', JSON.stringify(all.inside));
  R.expect(Object.keys(all.inside).length > 0 || arg('noin'), 'collision', 'buildings visited inside', Object.keys(all.inside).join(', '));
  R.expect(io === 0, 'collision', 'no two people inside stand in each other', `${io} pair-samples`);
  R.expect(ic === 0, 'collision', 'no one inside stands in a shelf, counter or wall', `${ic} body-samples`);
  return done();
});
