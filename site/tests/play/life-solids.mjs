// Plan 22 R1 gate (played): the town's moving life against the one world. He stands on the walk of N roads near the
// spawn; for 40 s of game time every traffic vehicle and every walker within 50 m is checked twice a second against the
// box world (S3, which holds buildings, pad parts, street props and the parked bake) and the 2D street solids. An agent
// that is ever inside a solid counts once. Bar: 0 cars, 0 walkers inside a solid. Stills of the first failures go to
// build-cache/review/play/life-solids/.
//   node tests/play/life-solids.mjs [--spots=6] [--secs=40]
import { boot, settle, SPAWN, giveCars } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const NS = +(arg('spots') || 6), SECS = +(arg('secs') || 40);

run(async () => {
  const { page, out, R, done } = await boot('life-solids');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  if (arg('cars') !== '0') await giveCars(page);
  // spots: on the walk of the roads nearest the spawn, one per road, the middle of a straight-ish stretch
  const spots = await page.evaluate(NS => {
    const W = window.world, T = W.town, h = W.H.pos, out = [], seen = new Set();
    const ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 3 && out.length < NS; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) {
        const Rd = T.roads[k]; if (seen.has(k) || Rd.kind === 'alley' || Rd.pts.length < 2 || out.length >= NS) continue; seen.add(k);
        const m = Rd.pts.length >> 1, [ax, az] = Rd.pts[Math.max(0, m - 1)], [bx, bz] = Rd.pts[m], L = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / L, tz = (bz - az) / L;
        const d = Rd.w / 2 + 1.2; out.push({ k, kind: Rd.kind, x: (ax + bx) / 2 - tz * d, z: (az + bz) / 2 + tx * d });
      }
    }
    // plan 26 (owner, 2026-12-08: a walker through the bus stop at the junction): the first through junction of two drivable
    // roads nearest the spawn, standing on its corner walk, where bus stops, signs and crossing walks meet
    let jb = null;
    T.roads.forEach((Rd, k) => { if (['alley', 'lane'].includes(Rd.kind)) return; for (const q of T.junctions(k)) { if (q.end !== 0) continue;
      const c = Rd.cum || []; let m = 1; while (m < Rd.pts.length - 1 && c[m] < q.s) m++; const [ax, az] = Rd.pts[m - 1], [bx, bz] = Rd.pts[m], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.max(0, Math.min(1, (q.s - (c[m - 1] || 0)) / L));
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = Math.hypot(x - h.x, z - h.z); if (!jb || d < jb.d) jb = { d, x, z, tx: (bx - ax) / L, tz: (bz - az) / L, w: Rd.w, k, kind: Rd.kind }; } });
    if (jb) out.push({ k: jb.k, kind: jb.kind + ' junction', x: jb.x - jb.tx * 14 - jb.tz * (jb.w / 2 + 1.2), z: jb.z - jb.tz * 14 + jb.tx * (jb.w / 2 + 1.2) });
    return out;
  }, NS);
  R.expect(spots.length >= Math.min(NS, 3), 'spots', `${spots.length} road spots`);
  const fails = [];
  let carsSeen = 0, walkSeen = 0, carsIn = 0, walkIn = 0;
  for (const s of spots) {
    const res = await page.evaluate((s, SECS) => {
      const W = window.world, S3 = W.solids3d, L = W.townLife, tmp = { x: 0, z: 0 }, bad = [];
      W.unride(); W.teleport(s.x, s.z);
      for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);
      W.step(60, 1 / 30, false);                                                       // the windows open and fill
      const h = W.H.pos, inRect = (x, z, r) => W.solidsNear(x, z).find(q => {
        if (!q.o) return x > q[0] - r && x < q[2] + r && z > q[1] - r && z < q[3] + r;
        const [cx, cz, sx, sz, hw, hl] = q.o, dx = x - cx, dz = z - cz;            // a parked car's own turned box (as collide uses it)
        return Math.abs(dx * sx + dz * sz) < hl + r && Math.abs(dx * sz - dz * sx) < hw + r; });
      // which box (its set and size), for the report
      const which = (x, z, y0, y1, r) => { for (const [key, S] of S3.sets) for (let k = 0; k < S.n; k++) { const o = k * 16, b = S.b; let ins = true;
        for (let a = 0; a < 3 && ins; a++) { const ux = b[o + 3 + a * 3], uy = b[o + 4 + a * 3], uz = b[o + 5 + a * 3], yc = Math.max(y0, Math.min(y1, b[o + 1])), u = (x - b[o]) * ux + (yc - b[o + 1]) * uy + (z - b[o + 2]) * uz; if (Math.abs(u) > b[o + 12 + a] + r) ins = false; }
        if (ins) return `box ${key}#${k}${S.names?.[k] ? ' ' + S.names[k] : ''} y${(b[o + 1] - b[o + 13]).toFixed(2)}..${(b[o + 1] + b[o + 13]).toFixed(2)} ${(2 * b[o + 12]).toFixed(2)}x${(2 * b[o + 14]).toFixed(2)}`; } return 'box ?'; };
      const solid = (x, z, y0, y1, r) => S3.pushFlat(x, z, y0, y1, r, tmp) ? which(x, z, y0, y1, r) : (q => q ? `rect ${q.o ? 'parked car' : 'street'} ${q.slice(0, 4).map(v => v.toFixed(1)).join(',')}` : null)(inRect(x, z, r));
      const cars = new Map(), walk = new Map();
      for (let t = 0; t < SECS * 6; t++) {               // every 5 frames: a walker moves under 25 cm between looks, so a thin board is not stepped over
        W.step(5, 1 / 30, false);
        const carSet = new Set(L.cars());
        for (const m of carSet) {
          const p = m.position; if (Math.hypot(p.x - h.x, p.z - h.z) > 50) continue;
          if (!m.userData.__half) { const r0 = m.rotation.y; m.rotation.y = 0; m.updateMatrixWorld(true); const sz = new W.THREE.Box3().setFromObject(m).getSize(new W.THREE.Vector3()); m.rotation.y = r0; m.updateMatrixWorld(true); m.userData.__half = sz.z / 2; m.userData.__wid = sz.x / 2; }   // its own footprint, unturned (+z forward)
          const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y), hl = m.userData.__half, hw = m.userData.__wid;
          const id = m.uuid; if (!cars.has(id)) cars.set(id, null);
          if (cars.get(id)) continue;
          const g = W.groundAt(p.x, p.z), r = Math.max(0.2, hw * 0.8);
          for (const o of hl > 1.2 ? [-(hl - hw), 0, hl - hw] : [0]) {
            const what = solid(p.x + fx * o, p.z + fz * o, g + 0.35, g + 1.2, r);
            if (what) { cars.set(id, { what, x: p.x, z: p.z, ry: m.rotation.y, t }); break; }
          }
        }
        for (const n of L.walkers()) {
          const q = n.g, p = q.position; if (!q.visible || Math.hypot(p.x - h.x, p.z - h.z) > 50) continue;
          const id = q.uuid; if (!walk.has(id)) walk.set(id, null);
          if (walk.get(id)) continue;
          const g = W.groundAt(p.x, p.z), what = solid(p.x, p.z, g + 0.45, g + 1.5, 0.16);   // a body's half width at the hips
          if (what) walk.set(id, { what, x: p.x, z: p.z, t, state: n.state, kind: n.kind, held: +n.held.toFixed(1), walkBoxes: n.walk, lp: n.lp?.map(v => +v.toFixed(2)), L: n.L, near: n.near && Object.fromEntries(Object.entries(n.near).map(([k, v]) => [k, +v.toFixed(2)])) });
        }
      }
      for (const [, v] of cars) if (v && bad.length < 6) bad.push({ who: 'car', ...v });
      for (const [, v] of walk) if (v && bad.length < 12) bad.push({ who: 'walker', ...v });
      return { cars: cars.size, carsIn: [...cars.values()].filter(Boolean).length, walk: walk.size, walkIn: [...walk.values()].filter(Boolean).length, bad };
    }, s, SECS);
    carsSeen += res.cars; walkSeen += res.walk; carsIn += res.carsIn; walkIn += res.walkIn;
    console.log(`road ${s.k} (${s.kind}): ${res.cars} vehicles, ${res.carsIn} inside a solid; ${res.walk} walkers, ${res.walkIn} inside`);
    if (arg('dump')) console.log(JSON.stringify(res.bad));
    fails.push(...res.bad.map(b => ({ ...b, spot: s })));
  }
  R.expect(carsSeen > 10 && walkSeen > 10, 'life', `${carsSeen} vehicles and ${walkSeen} walkers watched at ${spots.length} spots for ${SECS} s`);
  R.expect(carsIn === 0, 'traffic', `${carsIn} of ${carsSeen} vehicles were inside a solid`, fails.filter(f => f.who === 'car').slice(0, 3).map(f => `${f.what} at ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join('; '));
  R.expect(walkIn === 0, 'walkers', `${walkIn} of ${walkSeen} walkers were inside a solid`, fails.filter(f => f.who === 'walker').slice(0, 3).map(f => `${f.what} at ${f.x.toFixed(1)},${f.z.toFixed(1)}`).join('; '));
  // stills: stand 6 m off the first failures and look at them
  for (const [i, f] of fails.slice(0, 4).entries()) {
    await page.evaluate(f => { const W = window.world; W.teleport(f.x + 5, f.z + 5); W.step(20, 1 / 30, false); W.cam?.lookAt?.(f.x, W.groundAt(f.x, f.z) + 1, f.z); W.step(1, 1 / 30, true); }, f);
    await page.screenshot({ path: `${out}/fail-${i}-${f.who}.png` });
  }
  return done();
});
