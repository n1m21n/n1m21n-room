// Collision in real play (research/open-world/systems/collision.md): the overlap census samples still scenes; this one
// plays. He walks (keys held) along busy streets and through busy buildings, every frame is checked, and it counts
// what a player sees: two bodies inside each other (people, dogs, him, the indoor people ghosts included), a body
// inside a car, cars inside each other, a body inside a wall or a shelf, and a pass-through: two bodies that were on
// one side of each other and a frame later on the other, closer than two bodies (walked through, even if parted after).
//   node tests/play/collide.mjs [--secs=10] [--part=0] [--noin]   -> build-cache/review/play/collide/*.png + collide.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, giveCars } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
const SECS = +(arg('secs') || 10), FPS = 30;

run(async () => {
  const OFF = arg('part') === '0', { page, out, R, done } = await boot(OFF ? 'collide-off' : 'collide', { hour: +(arg('hour') || 9), query: OFF ? '&part=0' : '' });
  // the probe, in the page: one frame's census of every body near him
  await page.evaluate(() => {
    const W = window.world;
    const inBox = (c, b, pad) => { const dx = c.x - b.x, dz = c.z - b.z, s = Math.sin(b.ry), co = Math.cos(b.ry), u = dx * s + dz * co, v = dx * co - dz * s; return Math.abs(u) < b.hl + pad && Math.abs(v) < b.hw + pad; };
    W._probe = { last: new Map(), tot: { pp: 0, pd: 0, ph: 0, pc: 0, cc: 0, wall: 0, park: 0, thru: 0, frames: 0, in: 0, inGhost: 0, inThru: 0, inClip: 0, inHero: 0, seen: 0 }, worst: [] };
    W._probeFrame = (tag) => {
      const P = W._probe, T = P.tot, B = W.bodiesNear(W.H.pos.x, W.H.pos.z, 30), now = new Map(); T.frames++; T.seen += B.length;
      const note = (k, a, b) => { if (P.worst.length < 40) P.worst.push([tag, k, a.sys, b?.sys, +a.x.toFixed(1), +a.z.toFixed(1)]); P.hit = true; };
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j]; if (a.sys === b.sys && a.id === b.id) continue; if (a.part || b.part) continue;
        if (a.hl && b.hl) { if (inBox(a, b, -0.1) || inBox(b, a, -0.1)) { T.cc++; note('car-car', a, b); } continue; }
        if (a.hl || b.hl) { const [bx, c] = a.hl ? [a, b] : [b, a]; if (c.ride || bx.ride) continue; if (inBox(c, bx, c.r - 0.05)) { T.pc++; note('in-car', c, bx); } continue; }
        const d = Math.hypot(a.x - b.x, a.z - b.z), k = a.uid < b.uid ? a.uid + '|' + b.uid : b.uid + '|' + a.uid;
        if (d < a.r + b.r - 0.05) { const h = a.sys === 'hero' || b.sys === 'hero', g = a.kind === 'dog' || b.kind === 'dog'; if (h) T.ph++; else if (g) T.pd++; else T.pp++; note(h ? 'hero-body' : g ? 'dog-body' : 'body-body', a, b); }
        if (d < 1.2) { const ux = a.x - b.x, uz = a.z - b.z, was = P.last.get(k);   // which side: the sign along the line they last met on
          if (was && d < a.r + b.r && ux * was[0] + uz * was[1] < 0) { T.thru++; note('through', a, b); }
          now.set(k, was && d < a.r + b.r ? was : [ux, uz]); }
      }
      P.last = now;
      if (!W.occupancy?.live) for (const b of B) if (!b.hl && !b.down && !W.bodyFreeAt(b.x, b.z, b.y ?? W.groundAt(b.x, b.z), b.r * 0.6, b.kind === 'dog' ? W.dogTall : undefined)) { T.wall++; note('in-wall', b); }
      if (!W.occupancy?.live) for (const b of B) { if (b.hl || b.down || b.ride) continue;   // parked cars are the street's own list
        if (W.solidsNear(b.x, b.z).some(q => { if (!q.o) return false; const [cx, cz, sx, sz, hw, hl] = q.o, dx = b.x - cx, dz = b.z - cz; return Math.abs(dx * sx + dz * sz) < hl && Math.abs(dx * sz - dz * sx) < hw; })) { T.park++; note('in-parked', b); } }
      // inside: every drawn body in the building he is in, ghosts too
      const O = W.occupancy, L = O?.live;
      if (L) { const A = L.agents.filter(a => a.state !== 'out'); T.in += A.length; T.inGhost += A.filter(a => a.ghost).length;
        for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j];
          if (a.state === 'use' && a.role === 'audience' || b.state === 'use' && b.role === 'audience' || Math.abs(a.y - b.y) > 1) continue;
          const d = Math.hypot(a.x - b.x, a.z - b.z), k = 'i' + Math.min(a.id, b.id) + '|' + Math.max(a.id, b.id), ux = a.x - b.x, uz = a.z - b.z, was = P.last.get(k);
          if (d < 0.5) { T.inThru += was && ux * was[0] + uz * was[1] < 0 ? 1 : 0; if (P.worst.length < 40 && d < 0.42) P.worst.push([tag, 'in-body', a.ghost ? 'ghost' : a.state, b.ghost ? 'ghost' : b.state, +d.toFixed(2)]); if (d < 0.42) P.hit = true; }
          if (d < 1.2) now.set(k, was && d < 0.5 ? was : [ux, uz]); }
        P.last = new Map([...P.last, ...now]);
        const c = O.clipped(); if (c) T.inClip += c.n; const o = O.overlaps(); if (o) T.inHero += o.me; }
    };
  });
  const frame = async (n, tag) => { for (let i = 0; i < n; i++) await page.evaluate((t, d) => { window.world.step(1, 1 / 30, d); window.world._probeFrame(t); }, tag, i % 3 === 0); };
  const shotIf = async (name) => { const hit = await page.evaluate(() => { const h = window.world._probe.hit; window.world._probe.hit = false; return h; });
    if (hit) { await page.evaluate(() => window.world.step(1, 1 / 30, true)); await page.screenshot({ path: path.join(out, name + '.png') }); } return hit; };

  // streets: from each busy spot he walks a road (W held, turning a quarter every few seconds), every frame checked
  const spots = await page.evaluate(() => { const W = window.world, dz = W.town.dz, F = W.town.plan.facilities, L = [];
    for (const n of ['bus stand', 'wholesale market and cold storage', 'cinema', 'municipal council', 'primary school']) { const q = F.find(f => f.name === n); if (q) L.push({ name: n, x: q.x, z: q.z + dz }); }
    L.push({ name: 'start', x: W.H.pos.x, z: W.H.pos.z }); return L; });
  await page.evaluate(() => window.world.setHour(17));
  if (arg('cars') !== '0') await giveCars(page);
  const per = {};
  for (const s of spots) {
    await page.evaluate((x, z) => window.world.teleport(x, z, 0), s.x, s.z); await settle(page); await frame(30, s.name);
    const t0 = await page.evaluate(() => ({ ...window.world._probe.tot }));
    let shots = 0;
    for (let leg = 0; leg < 4; leg++) {
      await page.evaluate(leg => { const W = window.world; W.keys.clear(); W.keys.add('KeyW'); if (leg % 2) W.keys.add('ShiftLeft'); W.cam.yaw += Math.PI / 2; }, leg);
      for (let k = 0; k < SECS * FPS / 4; k += 15) { await frame(15, s.name); if (shots < 2 && await shotIf(s.name.replace(/\W+/g, '-') + '-' + shots)) shots++; }
    }
    await page.evaluate(() => window.world.keys.clear());
    const t1 = await page.evaluate(() => ({ ...window.world._probe.tot }));
    per[s.name] = Object.fromEntries(Object.keys(t1).map(k => [k, t1[k] - t0[k]]));
    console.log(s.name, JSON.stringify(per[s.name]));
  }
  // inside: the busiest buildings at the busy hour; he walks in and about
  if (!arg('noin')) {
    await page.evaluate(() => window.world.setHour(11));
    const ins = await page.evaluate(() => { const W = window.world, dz = W.town.dz, P = W.town.plan, L = [];
      for (const n of ['post office', 'municipal council', 'health centre', 'police station']) { const q = P.facilities.find(f => f.name === n); if (q) L.push({ name: n, x: q.x, z: q.z + dz, pre: 'fac:' }); }
      const g = P.lots.find(L => L.founded && L.use === 'grocer' && L.w > 5.5 && L.d > 8); if (g) L.push({ name: 'grocer', x: g.x, z: g.z + dz, pre: `lot:${Math.round(g.x)},${Math.round(g.z + dz)}` });
      return L; });
    for (const c of ins) {
      await page.evaluate((x, z) => window.world.teleport(x, z, 0), c.x, c.z); await settle(page);
      await page.waitForFunction(pre => [...window.world.interiors.sites].some(s => s.id.startsWith(pre)), { timeout: 25000, polling: 300 }, c.pre).catch(() => {});
      const ok = await page.evaluate(pre => { const W = window.world, s = [...W.interiors.sites].filter(s => s.id.startsWith(pre)).sort((a, b) => Math.hypot(a.anchor.position.x - W.H.pos.x, a.anchor.position.z - W.H.pos.z) - Math.hypot(b.anchor.position.x - W.H.pos.x, b.anchor.position.z - W.H.pos.z))[0];
        if (!s) return false; const T = W.THREE, [dx, , dz] = s.doors[0], p = new T.Vector3(dx, 0, dz - 2).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0);
        const fw = new T.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); return true; }, c.pre);
      if (!ok) { console.log(c.name, 'no interior'); continue; }
      await frame(60, c.name);
      const t0 = await page.evaluate(() => ({ ...window.world._probe.tot }));
      let shots = 0;
      for (let leg = 0; leg < 4; leg++) {
        await page.evaluate(leg => { const W = window.world; W.keys.clear(); W.keys.add('KeyW'); W.cam.yaw += leg ? Math.PI / 2 : 0; }, leg);
        for (let k = 0; k < SECS * FPS / 4; k += 15) { await frame(15, c.name); if (shots < 2 && await shotIf(c.name.replace(/\W+/g, '-') + '-in-' + shots)) shots++; }
      }
      await page.evaluate(() => window.world.keys.clear());
      const t1 = await page.evaluate(() => ({ ...window.world._probe.tot, ghosted: window.world.occupancy?.live?.stats?.ghosted ?? null }));
      per[c.name + ' (in)'] = Object.fromEntries(Object.keys(t1).map(k => [k, k === 'ghosted' ? t1[k] : t1[k] - (t0[k] || 0)]));
      console.log(c.name, 'in', JSON.stringify(per[c.name + ' (in)']));
    }
  }
  const P = await page.evaluate(() => window.world._probe);
  fs.writeFileSync(path.join(out, 'collide.json'), JSON.stringify({ tot: P.tot, per, worst: P.worst }, null, 1));
  const T = P.tot;
  R.expect(T.frames > 0, 'collide', `${T.frames} frames played`);
  for (const [k, lab] of [['pp', 'person in person'], ['pd', 'dog in a body'], ['ph', 'him in a body'], ['pc', 'body in a car'], ['cc', 'car in a car'], ['wall', 'body in a wall'], ['park', 'body in a parked car'], ['thru', 'walked through'], ['inGhost', 'indoor ghosts (walk through)'], ['inThru', 'indoor walked through'], ['inClip', 'indoor in furniture']])
    (T[k] ? R.warn : R.ok)('collide', `${lab}: ${T[k]} body-frames of ${T.frames}`);
  console.log(JSON.stringify(T));
  console.log(JSON.stringify(P.worst.slice(0, 20)));
  return done();
});
