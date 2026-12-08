// Plan 22 R3 gate (played): one road network. He stands on the walk by N road ends and N junctions near the spawn and
// watches the traffic for SECS of game time, sampled ~4 times a second. In view (within VIEW m of him):
//   - no vehicle appears, vanishes or jumps (a teleport through a window's seam);
//   - looks: the distinct models seen, per class (two-wheelers, four-wheelers);
//   - every two-wheeler carries a rider;
// and no parked two-wheeler near any spot stands in a traffic lane. Stills of a few spots go to
// build-cache/review/play/traffic-view/.
//   node tests/play/traffic-view.mjs [--ends=10] [--juncs=10] [--secs=60]
import { boot, settle, SPAWN } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
import { lanes } from '../../src/world/roadspec.js';

const NE = +(arg('ends') || 10), NJ = +(arg('juncs') || 10), SECS = +(arg('secs') || 60), VIEW = 55;

run(async () => {
  const { page, out, R, done } = await boot('traffic-view');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // the spots: road ends (dead ends and ends into another road) and through junctions, nearest the spawn first
  const spots = await page.evaluate((NE, NJ) => {
    const W = window.world, T = W.town, h = W.H.pos, ends = [], juncs = [], seen = new Set();
    const along = (Rd, s) => { const c = Rd.cum || []; let m = 1; while (m < Rd.pts.length - 1 && c[m] < s) m++; const [ax, az] = Rd.pts[m - 1], [bx, bz] = Rd.pts[m], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.max(0, Math.min(1, (s - (c[m - 1] || 0)) / L)); return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / L, tz: (bz - az) / L }; };
    const stand = (Rd, s) => { const p = along(Rd, s), d = Rd.w / 2 + 1.2; return { x: p.x - p.tz * d, z: p.z + p.tx * d }; };
    const ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 6 && (ends.length < NE || juncs.length < NJ); rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== rr) continue;
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) {
        const Rd = T.roads[k]; if (seen.has(k) || ['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2) continue; seen.add(k);
        const J = T.junctions(k), tot = Rd.total;
        for (const [end, s] of [[-1, 0], [1, tot]]) if (ends.length < NE && tot > 40) { const p = stand(Rd, end < 0 ? 12 : tot - 12); ends.push({ k, kind: Rd.kind, what: J.some(q => q.end === end) ? 'end at a road' : 'dead end', ...p }); }
        for (const q of J) if (q.end === 0 && juncs.length < NJ && !juncs.some(o => Math.hypot(o.jx - along(Rd, q.s).x, o.jz - along(Rd, q.s).z) < 30)) {
          const o = T.roads[q.other], p = stand(Rd, q.s + o.w / 2 + 8 < tot ? q.s + o.w / 2 + 8 : q.s - o.w / 2 - 8), c = along(Rd, q.s);
          juncs.push({ k, kind: Rd.kind, what: 'junction with ' + o.kind, jx: c.x, jz: c.z, ...p });
        }
      }
    }
    return [...ends.slice(0, NE), ...juncs.slice(0, NJ)];
  }, NE, NJ);
  R.expect(spots.length >= Math.min(NE + NJ, 6), 'spots', `${spots.length} spots (${spots.filter(s => !s.jx).length} road ends, ${spots.filter(s => s.jx).length} junctions)`);
  const looks = { two: new Set(), four: new Set() }, pops = [];
  let seen = 0, twoSeen = 0, noRider = 0, parkedBad = 0, parkedN = 0;
  const stillAt = [0, Math.floor(spots.length / 2), spots.length - 1];
  for (const [si, s] of spots.entries()) {
    const res = await page.evaluate((s, SECS, VIEW) => {
      const W = window.world, L = W.townLife, h = W.H.pos;
      W.unride(); W.teleport(s.x, s.z);
      for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);
      W.step(150, 1 / 30, false);                                               // 5 s: the windows open and fill (a teleport fills at once)
      const st0 = { ...L.stats }, snap = () => { const m = new Map(); for (const g of L.cars()) m.set(g.uuid, { x: g.position.x, z: g.position.z, look: g.userData.look, two: !!g.userData.two, rider: !!g.userData.rider?.parent && g.userData.rider.visible !== false }); return m; };
      const d = p => Math.hypot(p.x - h.x, p.z - h.z), pops = [], looks = { two: [], four: [] }, ids = new Set(); let twoSeen = 0, noRider = 0;
      let prev = snap();
      for (let t = 0; t < SECS * 4; t++) {
        W.step(8, 1 / 30, false);
        const cur = snap();
        for (const [id, p] of cur) {
          const q = prev.get(id);
          if (!q) { if (d(p) < VIEW) pops.push({ what: 'appeared', at: +d(p).toFixed(1), t: t / 4 }); }
          else if (Math.hypot(p.x - q.x, p.z - q.z) > 6 && (d(p) < VIEW || d(q) < VIEW)) pops.push({ what: 'jumped ' + Math.hypot(p.x - q.x, p.z - q.z).toFixed(1) + ' m', at: +Math.min(d(p), d(q)).toFixed(1), t: t / 4 });
          if (d(p) < VIEW) { (p.two ? looks.two : looks.four).push(p.look); if (!ids.has(id)) { ids.add(id); if (p.two) { twoSeen++; if (!p.rider) noRider++; } } }
        }
        for (const [id, q] of prev) if (!cur.has(id) && d(q) < VIEW) pops.push({ what: 'vanished', at: +d(q).toFixed(1), t: t / 4 });
        prev = cur;
      }
      // parked two-wheelers round the spot: each one's corners against its nearest road's outer lane
      const T = W.town, parked = [];
      for (let i = T.ci(h.x) - 1; i <= T.ci(h.x) + 1; i++) for (let j = T.cj(h.z) - 1; j <= T.cj(h.z) + 1; j++) for (const v of T.parked(i, j)) {
        if (v.plan.car || v.lot) continue;
        const len = v.plan.kind === 'bicycle' ? 1.75 : 1.9, wid = 0.7, fx = Math.sin(v.ry), fz = Math.cos(v.ry), corners = [];
        for (const a of [-1, 1]) for (const b of [-1, 1]) corners.push([v.x + fx * a * len / 2 + fz * b * wid / 2, v.z + fz * a * len / 2 - fx * b * wid / 2]);
        parked.push({ id: v.id, corners });
      }
      const roadsAt = (x, z) => { const e = T.index.get(T.ci(x) + ',' + T.cj(z)); return e ? [...e.roads].map(k => ({ k, kind: T.roads[k].kind, w: T.roads[k].w, pts: T.roads[k].pts })) : []; };
      const pk = parked.map(p => ({ ...p, roads: roadsAt(p.corners[0][0], p.corners[0][1]).filter(r => r.kind !== 'alley') }));
      const st = L.stats, dl = k => (st[k] || 0) - (st0[k] || 0);
      return { pops, looks, ids: ids.size, twoSeen, noRider, parked: pk, stats: { turns: dl('turns'), uturns: dl('uturns'), seam: dl('seam'), seamNear: dl('seamNear'), spawned: dl('spawned'), refused: dl('refused'), riders: st.riders, cars: st.cars } };
    }, s, SECS, VIEW);
    // a parked two-wheeler in a lane: a corner nearer its road's centre line than the outer lane's edge
    const segD = (x, z, pts) => { let b = Infinity; for (let m = 1; m < pts.length; m++) { const [ax, az] = pts[m - 1], [bx, bz] = pts[m], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
    let bad = 0;
    for (const p of res.parked) {
      const inLane = p.roads.some(r => { const ln = lanes(r), edge = Math.max(...ln) + (ln.length > 1 ? Math.abs(ln[1] - ln[0]) / 2 : r.w / 8); return p.corners.some(([x, z]) => segD(x, z, r.pts) < edge); });
      if (inLane) bad++;
    }
    parkedN += res.parked.length; parkedBad += bad;
    res.looks.two.forEach(l => looks.two.add(l)); res.looks.four.forEach(l => looks.four.add(l));
    seen += res.ids; twoSeen += res.twoSeen; noRider += res.noRider; pops.push(...res.pops.map(p => ({ ...p, spot: si })));
    console.log(`${s.what} (${s.kind} ${s.k}): ${res.ids} vehicles in view, ${res.pops.length} pops${res.pops.length ? ' ' + JSON.stringify(res.pops.slice(0, 3)) : ''}; looks ${new Set(res.looks.two).size} two / ${new Set(res.looks.four).size} four; riders ${res.twoSeen - res.noRider}/${res.twoSeen}; parked in lane ${bad}/${res.parked.length}; ${JSON.stringify(res.stats)}`);
    if (stillAt.includes(si)) {                                                  // a still: from him, looking along the road
      await page.evaluate(() => {                                              // face the nearest ridden two-wheeler (else any vehicle), 7 m back from it
        const W = window.world, h = W.H.pos, all = W.townLife.cars().filter(g => Math.hypot(g.position.x - h.x, g.position.z - h.z) < 30);
        const d = g => Math.hypot(g.position.x - h.x, g.position.z - h.z), pick = all.filter(g => g.userData.rider).sort((a, b) => d(a) - d(b))[0] || all.sort((a, b) => d(a) - d(b))[0];
        if (pick) { const p = pick.position, dx = p.x - h.x, dz = p.z - h.z, L = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz);
          const sx = -dz / L * 2.5, sz = dx / L * 2.5;                         // 2.5 m to the side, so he doesn't hide it
          W.teleport(p.x - dx / L * 7 + sx, p.z - dz / L * 7 + sz, Math.atan2(-(dx - sx), -(dz - sz))); W.cam.pitch = 0.1; }
        W.step(6, 1 / 30, true); });
      await page.screenshot({ path: `${out}/spot-${si}.png` });
    }
  }
  R.expect(seen >= 40, 'life', `${seen} vehicles watched in view at ${spots.length} spots for ${SECS} s each`);
  R.expect(pops.length === 0, 'network', `${pops.length} vehicles appeared, vanished or jumped within ${VIEW} m`, pops.slice(0, 4).map(p => `spot ${p.spot}: ${p.what} at ${p.at} m`).join('; '));
  R.expect(looks.two.size >= 8 && looks.four.size >= 8, 'variety', `${looks.two.size} two-wheeler and ${looks.four.size} four-wheeler models seen in view`);
  R.expect(noRider === 0 && twoSeen > 0, 'riders', `${twoSeen - noRider} of ${twoSeen} two-wheelers in view had a rider`);
  R.expect(parkedBad === 0, 'parked', `${parkedBad} of ${parkedN} parked two-wheelers stand in a traffic lane`);
  return done();
});
