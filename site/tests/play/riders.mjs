// Plan 22 R2 gate (played): the town's riders. Near the spawn, every ridden two-wheeler within 40 m is watched for 20 s
// of sim (every 4th frame): his wrists on the grips, his ankles over the pegs or pedals, a bicycle's crank turning with
// its speed. Bars: hands within 3 cm of the grips, feet within 3 cm of the pegs / pedals, every moving bicycle's crank
// turned. Stills (a scooter, a motorbike, a bicycle from the side, him hidden) go to build-cache/review/play/riders/.
//   node tests/play/riders.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('riders', { hour: 8.5 });   // the morning rush: at 11:00 about two two-wheelers are out in the whole town
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // stand on the walk by the nearest through road (not a alley or lane), 20 m along it
  const spot = await page.evaluate(() => {
    const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 6; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) { const Rd = T.roads[k]; if (['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || Rd.total < 60) continue;
        const [ax, az] = Rd.pts[0], [bx, bz] = Rd.pts[1], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(1, 20 / L), tx = (bx - ax) / L, tz = (bz - az) / L, d = Rd.w / 2 + 1.2;
        const x = ax + (bx - ax) * t - tz * d, z = az + (bz - az) * t + tx * d; W.teleport(x, z); return { kind: Rd.kind, x, z }; }
    }
    return null;
  });
  R.expect(!!spot, 'spot', spot ? `by a ${spot.kind} at ${spot.x.toFixed(0)},${spot.z.toFixed(0)}` : 'no through road near the spawn');
  await settle(page);
  await page.evaluate(() => window.world.step(300, 1 / 30, false));          // 10 s: the riders made, the roads filled
  const res = await page.evaluate(() => {
    const W = window.world, L = W.townLife, h = W.H.pos, T = W.THREE, v = new T.Vector3(), w = new T.Vector3();
    const bone = (g, n) => { let b = null; g.traverse(o => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
    const seen = new Map(), worst = { hand: 0, foot: 0 }, bad = [];
    for (let f = 0; f < 600; f++) {
      W.step(1, 1 / 30, false);
      if (f % 4) continue;
      const stop = W.kerbState(), stood = stop && ['off', 'stand', 'on'].includes(stop.phase) ? stop.car.m : null;   // off the bike by design: kerbstop.mjs checks them
      for (const g of L.cars()) {
        if (g === stood) continue;
        const rd = g.userData.rider, M = g.userData.pts; if (!rd || !M || !rd.parent) continue;
        if (Math.hypot(g.position.x - h.x, g.position.z - h.z) > 40) continue;
        g.updateWorldMatrix(true, true);
        const s = seen.get(g.uuid) || { kind: M.ride, hand: 0, foot: 0, crank0: null, crank: 0, moved: 0, p: [g.position.x, g.position.z], n: 0 }; seen.set(g.uuid, s); s.n++;
        s.moved = Math.max(s.moved, Math.hypot(g.position.x - s.p[0], g.position.z - s.p[1]));
        const bars = M.bars ? [...M.bars].sort((a, b) => b[0] - a[0]) : M.wheel;   // a car's driver: the wheel's rim (plan 24 V1)
        for (const [i, sd] of ['L', 'R'].entries()) { const b = bone(rd, 'hand' + sd); if (!b) continue; b.getWorldPosition(v); g.localToWorld(w.set(...bars[i])); s.hand = Math.max(s.hand, v.distanceTo(w)); }
        const ck = g.getObjectByName('crank'); let ft = null;
        if (ck) { const arms = ck.children.filter(o => o.isGroup); ft = [arms[1].localToWorld(new T.Vector3(0.13, -0.17, 0)), arms[0].localToWorld(new T.Vector3(-0.13, -0.17, 0))]; s.crank0 ??= ck.rotation.x; s.crank = Math.abs(ck.rotation.x - s.crank0); }
        else if (M.pedals) ft = M.pedals.map(p => g.localToWorld(new T.Vector3(...p)));
        else if (M.pegs) { const [, py, pz] = M.pegs, k = M.ride === 'scooter' ? 0.12 : 0.2; ft = [g.localToWorld(new T.Vector3(k, py, pz)), g.localToWorld(new T.Vector3(-k, py, pz))]; }
        const C = M.ride === 'scooter' ? rd.userData.sole : rd.userData.ball;   // his contact point: the ball of the foot (the sole on a floorboard)
        if (ft && C) for (const [i, sd] of ['L', 'R'].entries()) { const b = bone(rd, 'foot' + sd); if (!b || !C[sd]) continue; b.localToWorld(v.copy(C[sd])); s.foot = Math.max(s.foot, v.distanceTo(ft[i])); }
      }
    }
    const list = [...seen.values()];
    for (const s of list) { worst.hand = Math.max(worst.hand, s.hand); worst.foot = Math.max(worst.foot, s.foot); if (s.hand > 0.03 || s.foot > 0.03) bad.push(`${s.kind} hand ${(s.hand * 100).toFixed(1)} foot ${(s.foot * 100).toFixed(1)} cm`); }
    const bikes = list.filter(s => s.kind === 'bicycle' && s.moved > 2);
    return { n: list.length, kinds: [...new Set(list.map(s => s.kind))], worst, bad, bikes: bikes.length, still: bikes.filter(s => s.crank < 0.5).length };
  });
  R.expect(res.n >= 3, 'seen', `${res.n} ridden two-wheelers and driven cars watched near him (${res.kinds.join(', ')})`);
  R.expect(res.worst.hand <= 0.03, 'hands', `wrists within ${(res.worst.hand * 100).toFixed(1)} cm of the grips`, res.bad.slice(0, 6).join('; '));
  R.expect(res.worst.foot <= 0.03, 'feet', `ankles within ${(res.worst.foot * 100).toFixed(1)} cm of the pegs / pedals`, res.bad.slice(0, 6).join('; '));
  R.expect(res.bikes === 0 || res.still === 0, 'crank', `${res.bikes - res.still} of ${res.bikes} moving bicycles turned their cranks`);
  // stills: one of each kind, from the side, 3 m off, him hidden
  for (const kind of ['scooter', 'motorbike', 'bicycle']) {
    const ok = await page.evaluate(kind => {
      const W = window.world;
      for (let f = 0; f < 900; f++) {
        const h = W.H.pos, g = W.townLife.cars().filter(g => g.userData.rider && g.userData.pts?.ride === kind).sort((a, b) => Math.hypot(a.position.x - h.x, a.position.z - h.z) - Math.hypot(b.position.x - h.x, b.position.z - h.z))[0];
        if (!g) { W.step(1, 1 / 30, false); continue; }
        const r = g.rotation.y, sx = Math.cos(r), sz = -Math.sin(r);            // the vehicle's +x side (his left)
        W.hero.visible = false; W.teleport(g.position.x + sx * 3, g.position.z + sz * 3, Math.atan2(sx, sz)); W.cam.pitch = 0.05; W.cam.dist = W.cam.want = 2.2;
        W.step(1, 1 / 30, true); return true;
      }
      return false;
    }, kind);
    if (ok) await page.screenshot({ path: `${out}/${kind}.png` });
    else R.warn('still-' + kind, 'none near him');
  }
  await page.evaluate(() => { window.world.hero.visible = true; });
  return done();
});
