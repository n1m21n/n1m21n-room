// Owner 12-08 gate (played): nothing that moves goes through anything else.
//  1. traffic: at the spawn's roads and a junction, every vehicle within 60 m against every other, twice a second for
//     SECS of game time. Bar: no two overlap (boxes as townlife.js keeps them, 5 cm slack).
//  2. on foot: he walks straight at the side of 5 traffic vehicles (cars and two-wheelers) and a parked two-wheeler for
//     3 s each. Bar: his centre never inside one.
//  3. crawling at a wall: the head end of his body (60 cm ahead of the hips) never past the wall's face.
//  4. the scooter: his head tips at most 25 degrees from how it sits standing (owner still: face down on the scooter).
// Stills go to build-cache/review/play/vehicles-solid/.
//   node tests/play/vehicles-solid.mjs [--secs=40]
import { boot, settle, SPAWN, giveCars } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const SECS = +(arg('secs') || 40);

run(async () => {
  const { page, out, R, done } = await boot('vehicles-solid');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  await page.evaluate(() => {
    const W = window.world;
    W.__ov = (a, b) => {          // overlap depth of two turned boxes { x, z, ry, len, wid }, 0 when apart
      let min = Infinity; const dx = b.x - a.x, dz = b.z - a.z;
      for (const h of [a.ry, b.ry]) for (const [ux, uz] of [[Math.sin(h), Math.cos(h)], [Math.cos(h), -Math.sin(h)]]) {
        const e = q => q.len / 2 * Math.abs(ux * Math.sin(q.ry) + uz * Math.cos(q.ry)) + q.wid / 2 * Math.abs(ux * Math.cos(q.ry) - uz * Math.sin(q.ry));
        const o = e(a) + e(b) - Math.abs(dx * ux + dz * uz); if (o <= 0) return 0; min = Math.min(min, o); }
      return min;
    };
  });

  await giveCars(page);
  // 1. traffic against traffic
  const tr = await page.evaluate(SECS => {
    const W = window.world, T = W.town, h = W.H.pos, spots = [], seen = new Set(), ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 3 && spots.length < 4; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {   // the walk of the roads nearest the spawn (as life-solids)
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) { const Rd = T.roads[k]; if (seen.has(k) || ['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || spots.length >= 4) continue; seen.add(k);
        const m = Rd.pts.length >> 1, [ax, az] = Rd.pts[Math.max(0, m - 1)], [bx, bz] = Rd.pts[m], L = Math.hypot(bx - ax, bz - az) || 1, d = Rd.w / 2 + 1.2;
        spots.push([(ax + bx) / 2 - (bz - az) / L * d, (az + bz) / 2 + (bx - ax) / L * d]); }
    }
    let checks = 0, pairs = 0, bad = 0, worst = null;
    for (const [x, z] of spots) {
      W.teleport(x, z); for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);
      W.step(240, 1 / 30, false);
      for (let t = 0; t < SECS * 2; t++) {
        W.step(15, 1 / 30, false); checks++;
        const B = W.townLife.bodies(W.H.pos.x, W.H.pos.z, 60);
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { pairs++; const o = W.__ov(B[i], B[j]);
          if (o > 0.05) { bad++; if (!worst || o > worst.o) worst = { o: +o.toFixed(2), a: B[i].kind, b: B[j].kind, x: +B[i].x.toFixed(1), z: +B[i].z.toFixed(1), same: B[i].T === B[j].T }; } }
      }
    }
    return { checks, pairs, bad, worst, gaveWay: W.townLife.stats?.gaveWay || 0 };
  }, SECS);
  R.expect(tr.pairs > 500, 'traffic-life', `${tr.checks} checks, ${tr.pairs} vehicle pairs looked at`);
  R.expect(tr.bad === 0, 'traffic', `${tr.bad} overlaps between vehicles`, tr.worst ? JSON.stringify(tr.worst) : '');

  // 2. on foot into vehicles
  const wk = await page.evaluate(() => {
    const W = window.world, H = W.H, res = [];
    W.step(240, 1 / 30, false); const B = W.townLife.bodies(H.pos.x, H.pos.z, 80).sort((a, b) => a.v - b.v);
    const pick = [...B.filter(b => !b.c.two).slice(0, 3), ...B.filter(b => b.c.two).slice(0, 2)];
    for (const c of W.chunks.values()) { const v = (c.p.vehicles || []).find(v => ['bicycle', 'scooter', 'motorbike'].includes(v.plan.kind)); if (v && c.lod === 'full') { pick.push({ parked: v, x: v.x, z: v.z, ry: v.ry, len: v.plan.len || 1.8, wid: 0.7, kind: 'parked ' + v.plan.kind }); break; } }
    for (const b of pick) {
      const sx = Math.cos(b.ry), sz = -Math.sin(b.ry), x = b.x + sx * 2.5, z = b.z + sz * 2.5;
      W.teleport(x, z, Math.atan2(-(b.x - x), -(b.z - z))); W.H.unstick = 0; W.step(20, 1 / 30, false);
      W.keys.add('KeyW'); let inside = 0, n = 0;
      for (let k = 0; k < 90; k++) { W.step(1, 1 / 30, false); n++;
        const m = b.parked ? b : b.c.m.position, ry = b.parked ? b.ry : b.c.m.rotation.y, dx = H.pos.x - m.x, dz = H.pos.z - m.z;
        if (Math.abs(dx * Math.sin(ry) + dz * Math.cos(ry)) < b.len / 2 - 0.05 && Math.abs(dx * Math.cos(ry) - dz * Math.sin(ry)) < b.wid / 2 - 0.05) inside++; }
      W.keys.delete('KeyW'); res.push({ kind: b.kind, inside, n });
    }
    return res;
  });
  R.expect(wk.length >= 4, 'walk-life', `${wk.length} vehicles walked at: ${wk.map(w => w.kind).join(', ')}`);
  const wIn = wk.filter(w => w.inside);
  R.expect(wIn.length === 0, 'walk', `${wIn.length} of ${wk.length} vehicles he walked into`, wIn.map(w => `${w.kind}: ${w.inside}/${w.n} steps`).join('; '));
  if (wIn.length) await page.screenshot({ path: `${out}/walk-in.png` });

  // 3. crawling at a wall
  const cr = await page.evaluate(() => {
    const W = window.world, H = W.H, x = H.pos.x, z = H.pos.z;
    W.addBlock('cwall', x, z + 2.0, 3, 0.3, 2.5);
    W.teleport(x, z, Math.PI); H.unstick = 0; H.crawl = true; W.step(10, 1 / 30, false);
    W.keys.add('KeyW'); let worst = -9;
    for (let k = 0; k < 150; k++) { W.step(1, 1 / 30, false); worst = Math.max(worst, H.pos.z + Math.cos(H.yaw) * 0.6 - (z + 2.0 - 0.15)); }
    W.keys.delete('KeyW'); H.crawl = false; W.clearBlocks();
    return { past: +worst.toFixed(3), moved: +(H.pos.z - z).toFixed(2) };
  });
  R.expect(cr.moved > 0.5, 'crawl-life', `he crawled ${cr.moved} m toward the wall`);
  R.expect(cr.past <= 0.05, 'crawl', `head end ${cr.past} m past the wall face (bar 0.05)`);

  // 4. the scooter: head up
  const sc = await page.evaluate(() => {
    const W = window.world, T = W.THREE, hd = W.boneOf('head'), up = new T.Vector3(), q = new T.Quaternion();
    W.step(10, 1 / 30, false); hd.getWorldQuaternion(q); const u0 = up.set(0, 1, 0).applyQuaternion(q).clone();
    const out = {};
    for (const kind of ['scooter', 'motorbike', 'bicycle']) {
      W.rideHere(kind); W.step(30, 1 / 30, true); hd.getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q);
      out[kind] = +(Math.acos(Math.min(1, up.dot(u0))) * 180 / Math.PI).toFixed(1); W.unride();
    }
    return out;
  });
  R.expect(sc.scooter <= 25, 'scooter-head', `head tipped ${sc.scooter} deg on the scooter (bar 25; motorbike ${sc.motorbike}, bicycle ${sc.bicycle})`);
  await page.evaluate(() => { const W = window.world; W.rideHere('scooter'); W.step(20, 1 / 30, true); });
  await page.screenshot({ path: `${out}/scooter.png` });
  await page.evaluate(() => window.world.unride());
  return done();
});
