// Plan 22 R1 gate (played): every ride driven at full speed into the town's walls, posts and pillars, with frame hitches
// (every other frame at the 50 ms cap), and then reversed. A ride that ends up inside or past the box it was aimed at
// tunnelled; one that cannot back away 0.5 m in a second is stuck. Bar: 0 tunnels, 0 stuck. Stills of the first
// failures go to build-cache/review/play/ride-walls/.
//   node tests/play/ride-walls.mjs [--targets=50] [--kinds=bicycle,scooter,motorbike,car]
import { boot, settle, SPAWN } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const KINDS = (arg('kinds') || 'bicycle,scooter,motorbike,hatch').split(','), NT = +(arg('targets') || 50);
// districts (world x, z; the spawn is in town coords): the spawn's market, the radial's market, the west lanes, the east
// spiral. --regions=N takes the first N, NT targets in each
const REGIONS = [null, [115, -1560], [-300, -1660], [200, -1700]].slice(0, +(arg('regions') || 1));

run(async () => {
  const { page, out, R, done } = await boot('ride-walls');
  const tot = { runs: 0, tunnels: 0, stuck: 0, skipped: 0 }, fails = [];
  for (const [ri, reg] of REGIONS.entries()) {
  await page.evaluate(([x, z]) => window.world.teleport(x, z), reg || [SPAWN[0], SPAWN[1] + await page.evaluate(() => window.world.town.dz)]);
  await page.evaluate(() => window.world.step(60, 1 / 30, false));
  await settle(page);
  // targets: upright boxes that stand from the ground to above a rider's chest, approached square to one face from 14 m
  // out along a clear line (the first thing a ray from the start meets is this face)
  const targets = await page.evaluate(NT => {
    const W = window.world, S3 = W.solids3d, F = 16, out = [], tmp = { x: 0, z: 0 };
    // clear at knee, chest and head height, middle and both shoulders: the first thing met is this face, 14 m on
    W.__clear = ({ sx, sz, dx, dz, g }) => { const d = { x: -dx, y: 0, z: -dz };
      return ![0.35, 0.9, 1.4].some(y => [-0.5, 0, 0.5].some(w => { const hit = S3.ray({ x: sx - dz * w, y: g + y, z: sz + dx * w }, d, 16); return !hit || Math.abs(hit.t - 14) > 0.25; })); };
    for (const [key, S] of S3.sets) {
      if (key === 'inside') continue;
      for (let k = 0; k < S.n; k++) {
        const b = S.b, o = k * F;
        let up = -1; for (let a = 0; a < 3; a++) if (Math.abs(b[o + 4 + a * 3]) > 0.95) up = a;
        if (up < 0) continue;
        const cx = b[o], cy = b[o + 1], cz = b[o + 2], ey = b[o + 12 + up], g = W.groundAt(cx, cz);
        if (cy - ey > g + 0.4 || cy + ey < g + 1.4) continue;               // not from the ground up past a rider
        for (let a = 0; a < 3; a++) {
          if (a === up) continue;
          const ea = b[o + 12 + a], eo = b[o + 12 + (3 - up - a)];
          if (eo < 0.12) continue;                                        // the face he hits must be wider than a hair
          for (const sg of [1, -1]) {
            const dx = b[o + 3 + a * 3] * sg, dz = b[o + 5 + a * 3] * sg, sx = cx + dx * (ea + 14), sz = cz + dz * (ea + 14), sy = W.groundAt(sx, sz);
            if (Math.abs(sy - g) > 1.2 || S3.pushFlat(sx, sz, sy + 0.2, sy + 1.8, 1.4, tmp)) continue;
            if (W.solidsNear(sx, sz).some(r => sx > r[0] - 1.4 && sx < r[2] + 1.4 && sz > r[1] - 1.4 && sz < r[3] + 1.4)) continue;   // nor in a 2D street solid
            if (!W.__clear({ sx, sz, dx, dz, g })) continue;
            out.push({ key, k, cx, cz, dx, dz, ea, eo, ax: a, sx, sz, g });
          }
        }
      }
    }
    // spread: shuffle by a fixed hash, then one per box
    out.sort((p, q) => ((p.k * 2654435761 + p.ax) >>> 0) % 997 - ((q.k * 2654435761 + q.ax) >>> 0) % 997);
    const seen = new Set(), pick = [];
    for (const t of out) { const id = t.key + ':' + t.k; if (seen.has(id)) continue; seen.add(id); pick.push(t); if (pick.length >= NT) break; }
    return { n: out.length, pick };
  }, NT);
  R.expect(targets.pick.length >= Math.min(NT, 20), 'targets', `region ${ri}: ${targets.pick.length} wall targets (of ${targets.n} clean approaches)`);
  for (const kind of KINDS) {
    const res = await page.evaluate((T, kind) => {
      const W = window.world, bad = [];
      let tunnels = 0, stuck = 0, runs = 0, skipped = 0, thrown = 0;
      for (const t of T) {
        W.unride(); W.teleport(t.sx, t.sz);
        for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);   // his chunks built
        if (!W.__clear(t)) { skipped++; continue; }                                                                   // a chunk that came in since
        const live = W.rideHere(kind, Math.atan2(-t.dx, -t.dz));
        const rideR = live.radius || 0.5; W.ride.v = live.maxV;
        // how far in front of the face (along its outward normal), and how far along it, he is
        const along = p => (p.x - t.cx) * t.dx + (p.z - t.cz) * t.dz, side = p => Math.abs(-(p.x - t.cx) * t.dz + (p.z - t.cz) * t.dx);
        W.keys.clear(); W.keys.add('KeyW');
        let worst = Infinity, k = 0;
        for (; k < 90; k++) { W.step(1, k % 2 ? 0.05 : 1 / 30, false); const p = live.g.position; if (side(p) < t.eo + rideR * 0.5) worst = Math.min(worst, along(p)); }   // live.g: a thrown rider's bike is the same group, now a knock body
        if (!W.ride) {                                     // plan 25 C6: a two-wheeler into a wall throws him; the bike still must not go through
          W.keys.clear(); thrown++; runs++; for (let j = 0; j < 400 && W.fall; j++) W.step(1, 1 / 30, false);
          const K = W.knock; for (let i = K.live.length - 1; i >= 0; i--) { const b = K.live[i]; if (String(b.id).startsWith('mine:')) { W.scene.remove(b.obj); W.solids3d.remove('knock:' + b.id); K.live.splice(i, 1); } }   // the next run meets the wall, not this bike
          if (worst < t.ea) { tunnels++; if (bad.length < 8) bad.push({ ...t, kind, worst: +(worst - t.ea).toFixed(2), back: 0, tun: true, stk: false }); }
          continue;
        }
        W.keys.clear(); W.keys.add('KeyS'); const p0 = W.ride.live.g.position.clone();
        W.step(30, 1 / 30, false); W.keys.clear();
        const back = W.ride.live.g.position.distanceTo(p0);
        runs++;
        const tun = worst < t.ea, stk = back < 0.5 && !tun;
        if (tun) tunnels++; if (stk) stuck++;
        if ((tun || stk) && bad.length < 8) bad.push({ ...t, kind, worst: +(worst - t.ea).toFixed(2), back: +back.toFixed(2), tun, stk });
      }
      W.unride();
      return { runs, tunnels, stuck, bad, skipped, thrown };
    }, targets.pick, kind);
    tot.runs += res.runs; tot.tunnels += res.tunnels; tot.stuck += res.stuck; tot.skipped += res.skipped;
    R.expect(res.tunnels === 0, kind, `${res.runs} runs at full speed (${res.skipped} approaches no longer clear): ${res.tunnels} through a wall`, res.bad.filter(b => b.tun).slice(0, 2).map(b => `${b.key} at ${b.cx.toFixed(0)},${b.cz.toFixed(0)} ${b.worst} m`).join('; '));
    R.expect(res.stuck === 0, kind, `${res.stuck} stuck after hitting (${res.thrown} threw him, C6)`, res.bad.filter(b => b.stk).slice(0, 2).map(b => `${b.key} backed ${b.back} m`).join('; '));
    if (arg('dump')) console.log(JSON.stringify(res.bad.map(b => ({ kind: b.kind, key: b.key, k: b.k, c: [+b.cx.toFixed(1), +b.cz.toFixed(1)], d: [+b.dx.toFixed(2), +b.dz.toFixed(2)], ea: +b.ea.toFixed(2), eo: +b.eo.toFixed(2), worst: b.worst, back: b.back }))));
    fails.push(...res.bad);
  }
  }
  R.expect(tot.runs >= 40, 'total', `${tot.runs} runs at full speed in ${REGIONS.length} district(s): ${tot.tunnels} through a wall, ${tot.stuck} stuck (${tot.skipped} approaches skipped)`);
  // stills: the first failures as he left them, from behind and above
  for (const [i, b] of fails.slice(0, 6).entries()) {
    await page.evaluate(b => { const W = window.world; W.unride(); W.teleport(b.sx, b.sz); W.rideHere(b.kind, Math.atan2(-b.dx, -b.dz)); W.ride.v = W.ride.live.maxV; W.keys.add('KeyW');
      for (let k = 0; k < 90; k++) W.step(1, k % 2 ? 0.05 : 1 / 30, false); W.keys.clear(); if (W.ride) W.ride.v = 0; W.step(20, 1 / 30, false); W.step(1, 1 / 30, true); }, b);
    await page.screenshot({ path: `${out}/fail-${i}-${b.kind}.png` });
  }
  return done();
});
