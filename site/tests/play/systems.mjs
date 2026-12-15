// 35 (owner 2026-12-10: "take screenshots in the gameplay to verify we actually build it and it's there"): for each
// system that passes its pillars, go to what it built in the real game and check it is there, then shoot it.
//   council   the council office is a walk-in (its interiors site builds), its notice stand stands on the street side
//   aframe    a grocer's chalkboard stands on the footpath, not the road
//   paper     the paper stand stands at a post office
//   debris    a crash heap stored on the street is drawn there
//   dogs      the dogs are out round a grocer
//   bench     the clinic's waiting bench
//   animals   a grocer's dogs: lying on its walk, solid to him, petted, fed, run off by a knock, guarding their food,
//             kept at a gate by a household, barking at him at night and answering each other
//   markets   a founded grocer at the evening rush: a walk-in with the town's shoppers inside (in line and at the
//             shelves), its room heard as a grocery, its counter's prices at the town's food budget, a week's food bought
//   node tests/play/systems.mjs [--only=council,debris]   -> build-cache/review/play/systems/*.png + report.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
import { WALK, KERB } from '../../src/world/frontage.js';

const ONLY = (arg('only') || '').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);

run(async () => {
  const { page, out, R, done } = await boot('systems', { hour: 11 });
  const shot = async (name, cam) => {
    if (cam) await page.evaluate(c => { const W = window.world, T = W.THREE, eye = new T.Vector3(...c.eye), aim = new T.Vector3(...c.aim);
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; }, cam);
    await page.evaluate(() => window.world.step(4, 1 / 30, true));
    const file = path.join(out, name + '.png'); await page.screenshot({ path: file }); await page.evaluate(() => { window.world.preRender = null; });
    return file;
  };
  const go = async (x, z, yaw) => { await page.evaluate((x, z, yaw) => window.world.teleport(x, z, yaw), x, z, yaw ?? 0); await settle(page); await page.evaluate(() => window.world.step(30, 1 / 30, false)); };
  // a camera h m over the ground, d m out from a point along its facing ry, looking at it y m over its ground
  const floor = (x, z) => page.evaluate((x, z) => { const W = window.world, g = W.groundAt(x, z); return W.knock.floorAt ? W.knock.floorAt(x, z, g + 1) : g; }, x, z);
  const camAt = async (x, z, ry, d = 4, h = 1.7, y = 0.9) => { const ex = x + Math.sin(ry) * d, ez = z + Math.cos(ry) * d; return { eye: [ex, await floor(ex, ez) + h, ez], aim: [x, await floor(x, z) + y, z] }; };

  // how far past the nearest road's edge (not an alley) a world point stands: on the walk is KERB..WALK (frontage.js)
  const edgeOf = (x, z) => page.evaluate((x, z) => { const W = window.world, pz = z - W.town.dz; let m = Infinity;
    for (const R of W.town.plan.roads) { if (R.kind === 'alley') continue; const P = R.pts; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)));
      m = Math.min(m, Math.hypot(x - ax - ex * t, pz - az - ez * t) - R.w / 2); } } return m; }, x, z);
  // --- debris: a crash heap one metre ahead of him, on the street he stands on
  if (want('debris')) {
    await go(26, -924);
    // on the carriageway nearest him (a crash leaves its pieces where the vehicles met, not in a hedge)
    const r = await page.evaluate(() => { const W = window.world, p = W.H.pos, dz = W.town.dz, before = W.marks.onStreet().debris.length; let c = null, bd = Infinity;
      for (const R of W.town.plan.roads) { if (R.kind === 'alley') continue; const P = R.pts; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((p.x - ax) * ex + (p.z - dz - az) * ez) / (ex * ex + ez * ez || 1))), x = ax + ex * t, z = az + ez * t + dz, d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; c = [x, z]; } } }
      const d = W.marks.struck({ at: { x: c[0], z: c[1] }, band: 'crash', mat: 'glass', seed: 7 }); W.marks.struck({ at: { x: c[0] + 0.3, z: c[1] + 0.3 }, band: 'crash', mat: 'plastic', seed: 8 }); W.marks.draw();
      return { stored: !!d, before, after: W.marks.onStreet().debris.length, ward: d?.ward ?? null, drawn: W.marks.group.children.reduce((s, m) => s + (m.count || 0), 0), at: c, dz: W.sim._dz }; });
    R.expect(r.drawn > 0, 'systems', 'debris drawn', JSON.stringify(r)); if (process.argv.includes('--verbose')) console.log('debris', JSON.stringify(r));
    const y = await page.evaluate((x, z) => window.world.knock.floorAt(x, z, window.world.groundAt(x, z) + 1), r.at[0], r.at[1]);
    await shot('debris', { eye: [r.at[0] - 1.6, y + 1.9, r.at[1] + 1.6], aim: [r.at[0], y, r.at[1]] });
  }

  // --- council office: its walk-in site and its notice stand
  // Work r1: the buildings' posts held by the town's people of the trade; at 11 on a weekday they are at them
  if (want('work')) {
    const w = await page.evaluate(async () => { const W = window.world, T = W.agents, { postsOf } = await import('/src/open/agents/work.js'), { whereAt } = await import('/src/social/day.js');
      const P = postsOf(T), d = (W.day ?? 0) - ((W.day ?? 0) % 7) + 1, out = { posts: P.posts, named: P.named, vacant: P.vacant.map(v => v.fac + '/' + v.role), atWork: 0, atPost: 0, roles: {} };
      for (let k = 0; k < 7; k++) for (const [id, q] of P.map) { const s = whereAt(T, T.people[id], d + k, 11); if (s?.where === 'work') { out.atWork++; if (s.chunk && Math.hypot(s.chunk.x - q.at.x, s.chunk.z - q.at.z) < 1) out.atPost++; } if (!k) out.roles[q.role + ':' + T.people[id].occ] = (out.roles[q.role + ':' + T.people[id].occ] || 0) + 1; }
      out.atWork = +(out.atWork / 7).toFixed(1); out.atPost = +(out.atPost / 7).toFixed(1);
      const f = W.town.plan.facilities.find(f => f.name === 'railway station'); out.station = f && { x: f.x, z: f.z + W.town.dz }; return out; });
    if (process.argv.includes('--verbose')) console.log('work', JSON.stringify(w).slice(0, 900));
    R.expect(w.named > 0 && w.atPost >= 0.55 * w.named, 'systems', 'the posts are the town\'s people of the trade, and most days most are at them', `${w.atPost} of ${w.named} named at their building at 11:00 on a week's average; ${w.posts} posts in town`);
    R.expect(Object.keys(w.roles).every(k => { const [r, o] = k.split(':'); return r && o; }), 'systems', 'every named post is held by a trade', '');
    if (w.station) { await go(w.station.x, w.station.z); await settle(page); await shot('work-station'); }
  }
  if (want('entertainment')) {
    const e = await page.evaluate(async () => { const W = window.world, T = W.agents, { townRest } = await import('/src/open/agents/together.js'), { goersAt } = await import('/src/open/agents/fun.js'), { whereAt } = await import('/src/social/day.js');
      const R = townRest(T), alive = T.people.filter(p => !p.dead).length, d = W.day ?? 0, out = { visits: +(R.felt.fun / alive).toFixed(1), turned: R.felt.turned, play: +(R.felt.play / Math.max(1, R.felt.pd)).toFixed(3), fees: {}, house: {} };
      for (const v of R.venues || []) out.fees[v.f.name] = +v.fee.toFixed(1);
      const cin = (R.venues || []).find(v => v.f.name === 'cinema')?.f; if (cin) { let best = 0; for (let k = 0; k < 7; k++) for (const h of [17, 19.5, 21]) { const g = goersAt(T, cin, d + k, h, whereAt); best = Math.max(best, g.sample.length + g.more); } out.house.cinema = best; out.cin = { x: cin.x, z: cin.z + W.town.dz }; }
      return out; });
    if (process.argv.includes('--verbose')) console.log('entertainment', JSON.stringify(e).slice(0, 900));
    R.expect(e.visits > 0 && e.house.cinema > 0, 'systems', 'people go out by their own fun want, and a cinema has a house in the evening', `${e.visits} visits a head a year; best cinema house in a week ${e.house.cinema}`);
    R.expect(e.fees.cinema > 0 && e.fees['playing field'] === 0, 'systems', 'a cinema charges its own cost, a council ground is free', JSON.stringify(e.fees));
    if (e.cin) { await go(e.cin.x, e.cin.z); await settle(page); await shot('entertainment-cinema'); }
  }
  if (want('bonds')) {
    // Bonds r1: the town's couples and the courting, the bond each holds now, and two walking side by side on a road
    const b = await page.evaluate(async () => { const W = window.world, T = W.agents, here = T.people.filter(p => p.died == null && p.left == null);
      const wed = here.filter(p => p.spouse != null), court = here.filter(p => p.court != null), bs = wed.map(p => p.bond).filter(x => x != null).sort((a, c) => a - c);
      const H = T.history.slice(-20), sum = k => H.reduce((s, r) => s + (r[k] || 0), 0);
      return { couples: wed.length / 2, courting: court.length / 2, q: [0.1, 0.5, 0.9].map(f => bs[Math.floor(bs.length * f)]), love: sum('love'), wed20: sum('marriages'), div20: sum('divorces'), parted: sum('parted') }; });
    if (process.argv.includes('--verbose')) console.log('bonds', JSON.stringify(b));
    R.expect(b.courting > 0 && b.love > 0, 'systems', 'people court whoever they meet and are drawn to, and some marry the one they courted', `${b.courting} courting now; ${b.love} of ${b.wed20} marriages in 20 years from courting; ${b.parted} parted`);
    R.expect(b.q[0] < b.q[2] - 0.2, 'systems', 'a couple\'s bond is their own: it spreads with their years together', `bond q10/50/90 ${b.q.join(' / ')}`);
    let seen = null; const stat = [];
    for (const h of [18.5, 19.2, 20]) { await page.evaluate(h => window.world.setHour(h), h);
      for (let k = 0; k < 6 && !seen; k++) { await page.evaluate(() => window.world.step(40, 1 / 30, false));
        seen = await page.evaluate(() => { const L = window.world.townLife?.walkers?.() || []; const m = L.filter(n => n.mate != null && n.apart != null && n.apart < 1.2); if (!m.length) return null; const n = m[0]; n.g.getWorldPosition(window.world.H.pos.clone()); const v = new window.world.THREE.Vector3(); n.g.getWorldPosition(v); return { n: m.length / 2, x: v.x, z: v.z, act: n.act, apart: +n.apart.toFixed(2) }; }); }
      if (seen) break;
      stat.push(await page.evaluate(h => { const L = window.world.townLife?.walkers?.() || [], m = L.filter(n => n.mate != null), ap = m.map(n => n.apart).filter(x => x != null).sort((a, b) => a - b); return { h, walkers: L.length, withMate: m.length, apart: ap.slice(0, 4).map(x => +x.toFixed(1)), acts: [...new Set(m.map(n => n.act))].slice(0, 4) }; }, h));
      await page.evaluate(() => { const W = window.world, L = W.townLife?.walkers?.() || []; if (L.length) { const v = new W.THREE.Vector3(); L[Math.floor(L.length / 2)].g.getWorldPosition(v); W.teleport(v.x + 30, v.z, 0); } }); }
    R.expect(!!seen, 'systems', 'two of one home, or two courting, walk a road side by side', seen ? `${seen.n} pairs in reach, ${seen.apart} m apart (${seen.act})` : 'none seen ' + JSON.stringify(stat));
    if (seen) { await page.evaluate(s => { const W = window.world; W.teleport(s.x + 3, s.z + 3, 0); }, seen); await page.evaluate(() => window.world.step(4, 1 / 30, false)); await shot('bonds-pair', { eye: [seen.x + 4, 3, seen.z + 4], aim: [seen.x, 1, seen.z] }); }
  }
  if (want('council')) {
    const f = await page.evaluate(() => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === 'municipal council'); return f && { x: f.x, z: f.z + W.town.dz }; });
    R.expect(!!f, 'systems', 'council office planned', '');
    if (f) {
      await go(f.x, f.z);
      await page.waitForFunction(() => [...window.world.interiors.sites].some(s => s.id.startsWith('fac:municipal council:')), { timeout: 40000, polling: 300 }).catch(() => {});
      const site = await page.evaluate(() => { const s = [...window.world.interiors.sites].find(s => s.id.startsWith('fac:municipal council:')); return s && { id: s.id, doors: s.doors }; });
      R.expect(!!site, 'systems', 'council office is a walk-in', site ? site.id : 'no interiors site');
      const stand = await page.evaluate(() => { const W = window.world; let best = null; W.scene.traverse(o => { if (o.userData?.key && /council|notice/i.test(String(o.userData.key))) best = { x: o.position.x, z: o.position.z, ry: o.rotation.y, key: o.userData.key }; }); return best; });
      R.expect(!!stand, 'systems', 'council notice stand drawn', JSON.stringify(stand));
      if (stand) { const e = await edgeOf(stand.x, stand.z); R.expect(e >= KERB - 0.05 && e <= WALK + 0.05, 'systems', 'council notice on the walk', `${e.toFixed(2)} m past the road edge`); }
      if (stand) await shot('council-notice', await camAt(stand.x, stand.z, stand.ry, 3.2, 1.7, 1.3));
      if (site) {
        const place = (x, z, back) => page.evaluate((id, x, z, back) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), THREE = W.THREE;
          const p = new THREE.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
          const fw = new THREE.Vector3(0, 0, back ? -1 : 1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, site.id, x, z, back);
        const [dx, , dz] = site.doors[0];
        await place(dx, dz + 7, true); await settle(page); await shot('council-front');
        const top = await page.evaluate(id => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE, [x, , z] = s.doors[0];
          const a = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld), b = new T.Vector3(x, 0, z + 18).applyMatrix4(s.anchor.matrixWorld); return { eye: [b.x, 14, b.z], aim: [a.x, 0, a.z] }; }, site.id);
        await shot('council-above', top);
        await place(dx, dz + 3, true);
        await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 100 }, site.id).catch(() => {});
        await place(dx, dz - 3.2, true); await page.evaluate(() => window.world.step(30, 1 / 30, false));
        const inside = await page.evaluate(id => window.world.interiors.live().some(s => s.id === id), site.id);
        R.expect(inside, 'systems', 'council ground floor built', '');
        await page.evaluate(() => window.world.step(90, 1 / 30, false));
        const occ = await page.evaluate(() => { const O = window.world.occupancy, L = O?.live, a = L ? L.agents.filter(a => a.state !== 'out' && !a.ghost) : [];
          return { building: O?.building ?? null, staff: a.filter(a => a.role !== 'visitor').length, visitors: a.filter(a => a.role === 'visitor').length, in: a.length, states: [...new Set(a.map(a => a.state))].join(','), drawn: O?.walkers?.group?.children.length ?? 0 }; });
        if (process.argv.includes('--verbose')) console.log('uses', await page.evaluate(() => JSON.stringify(window.world.occupancy.live.uses.map(u => [u.kind, u.staffOnly ? 'S' : '', u.room || '', +u.x.toFixed(1), +u.z.toFixed(1), u.by >= 0 ? 'by' : '']).filter(u => u[0] === 'work' && Math.abs(u[4] - 3.1) < 4 && u[3] < -4))));
        if (process.argv.includes('--verbose')) console.log('counter', await page.evaluate(() => { const T = window.world.sim, C = T._plan?.counter; if (!C) return 'no counter year; payers ' + (T._rest?.payers?.size ?? 'none');
          let v = 0, d = 0; for (const a of C.days.values()) { v += a.length; d++; } return `visits ${v} on ${d} days, scale ${C.scale.toFixed(1)}, payers ${T._rest.payers.size}, day ${window.world.occupancy.live.t / 1440 | 0}: ${C.days.get(window.world.occupancy.live.t / 1440 | 0)?.length ?? 0}`; }));
        if (process.argv.includes('--verbose')) console.log('rate', await page.evaluate(() => { const O = window.world.occupancy.occ, f = O.facs.find(f => f.type === 'municipal council'), L = window.world.occupancy.live;
          return [10.5, 11, 12, 13, 15].map(h => { const t = Math.floor(L.t ?? 0) - (Math.floor(L.t ?? 0) % 1440) + h * 60; return h + ':' + (O.rate(f, t) * O.visitOf(f).stay).toFixed(1); }).join(' ') + ' t=' + L.t; }));
        if (process.argv.includes('--verbose')) console.log('occ', JSON.stringify(occ), await page.evaluate(() => JSON.stringify((window.world.occupancy?.live?.agents || []).slice(0, 14).map(a => ({ r: a.role, s: a.state, u: a.use?.kind || a.goal?.kind, p: a.pos ? [+a.pos.x?.toFixed?.(1), +a.pos.z?.toFixed?.(1)] : a.x != null ? [+a.x.toFixed(1), +a.z.toFixed(1)] : null })))), await page.evaluate(() => JSON.stringify((window.world.occupancy?.live?.uses || []).map(u => u.kind).reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {}))));
        R.expect(occ.building === 'municipal council' && occ.in > 0, 'systems', 'council has people inside on an open day', JSON.stringify(occ));
        await shot('council-inside');
        const win = await page.evaluate(id => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), L = W.occupancy.live, M = W.occupancy.walkers?.group?.parent?.matrixWorld, T = W.THREE;
          const c = L?.uses.filter(u => u.kind === 'buy')[1]; if (!c || !M) return null; const w = L.uses.find(u => u.staffOnly && Math.hypot(u.x - c.x, u.z - c.z) < 2) || c;
          const dx = c.x - w.x, dz = c.z - w.z, l = Math.hypot(dx, dz) || 1, P = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(M);
          const e = P(c.x + dx / l * 1.2, c.y + 1.6, c.z + dz / l * 1.2), a = P(w.x, w.y + 1.3, w.z); return { eye: [e.x, e.y, e.z], aim: [a.x, a.y, a.z] }; }, site.id);
        if (win) await shot('council-window', win);
      }
    }
  }

  // --- paper stand at a post office, a grocer's A-frame, the dogs, the clinic bench: read from the game's own prop maps
  for (const [k, fac, kind] of [['paper', 'post office', 'papers'], ['aframe', 'grocer', 'boards'], ['bench', 'clinic', 'benches'], ['dogs', 'grocer', 'dogs']]) {
    if (!want(k)) continue;
    const f = await page.evaluate(t => { const W = window.world, y = W.sim.year, f = W.town.plan.facilities.find(f => f.name === t) || W.town.plan.lots.find(l => l.use === t && l.founded && l.era <= y); return f && { x: f.x, z: f.z + W.town.dz }; }, fac);
    if (!f) { R.expect(false, 'systems', k + ' place', 'no ' + fac); continue; }
    await go(f.x + 6, f.z);
    await page.evaluate(() => window.world.step(60, 1 / 30, false));
    const o = await page.evaluate((kind, x, z) => { const W = window.world, all = W.props()[kind]; let best = null, bd = 1e9;
      for (const g of all) { const p = g.getWorldPosition(new W.THREE.Vector3()), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = { x: p.x, z: p.z, ry: g.rotation.y, d, n: all.length }; } }
      return best; }, kind, f.x, f.z);
    R.expect(!!o && o.d < 60, 'systems', k + ' drawn', JSON.stringify(o));
    if (o && k !== 'dogs') { const e = await edgeOf(o.x, o.z); R.expect(e >= KERB - 0.05 && e <= WALK + 0.05, 'systems', k + ' on the walk', `${e.toFixed(2)} m past the road edge (walk ${KERB}..${WALK})`); }
    if (o) {                                       // he stands by it (the cutaway fades whatever is between the camera and him)
      // from the road: of eight bearings round it, the one whose camera spot lies furthest out over the road, a little high
      let best = 0, be = Infinity; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, e = await edgeOf(o.x + Math.sin(a) * 3, o.z + Math.cos(a) * 3); if (e < be) { be = e; best = a; } }
      // he stands just past it, away from the road and a little to one side, in the shot but not in front of it
      await page.evaluate(([x, z]) => window.world.teleport(x, z, 0), [o.x - Math.sin(best) * 0.9 + Math.cos(best) * 1.2, o.z - Math.cos(best) * 0.9 - Math.sin(best) * 1.2]); await settle(page);
      await shot(k, await camAt(o.x, o.z, best, 3, 3.6, k === 'dogs' ? 0.3 : 0.6));   // high enough to see over a van parked at the kerb
      if (k !== 'dogs') {                          // seen from the road: nothing solid between the road and it (a block drawn over the walk boxed the A-frame in)
        const c = await page.evaluate(([x, z, a]) => { const W = window.world, T = W.THREE, g = W.groundAt(x, z), to = new T.Vector3(x, g + 0.6, z), from = new T.Vector3(x + Math.sin(a) * 3, g + 1, z + Math.cos(a) * 3), d = to.clone().sub(from), L = d.length();
          const h = new T.Raycaster(from, d.normalize(), 0, L).intersectObjects(W.scene.children, true).find(h => h.object.visible && h.object.material && !h.object.material.transparent);
          let ch = []; for (let q = h?.object; q && ch.length < 6; q = q.parent) ch.push((q.name || q.type) + ':' + Object.keys(q.userData || {}).slice(0, 4).join('/')); return { L, at: h ? h.distance : null, ch }; }, [o.x, o.z, best]);
        R.expect(c.at == null || c.at > c.L - 0.6, 'systems', k + ' clear from the road', c.at == null ? 'nothing in the way' : `hit ${c.at.toFixed(2)} m of ${c.L.toFixed(2)}: ${c.ch.join(' < ')}`);
      }
      if (process.argv.includes('--verbose')) { console.log(k, JSON.stringify(o), 'bearing', best, 'edge', be); await shot(k + '-top', { eye: [o.x + 0.01, (await floor(o.x, o.z)) + 6, o.z], aim: [o.x, await floor(o.x, o.z), o.z] }); }
    }
  }
  // --- animals: a grocer's dogs, played with (35 Animals lift)
  if (want('animals')) {
    const dogs = () => page.evaluate(() => window.world.dogs());
    // the grocer that feeds the most dogs (agents/strays.js), on a dry day (on a wet one they are all curled up out of the rain)
    await page.evaluate(() => window.world.step(5, 1 / 30, false));
    const f = await page.evaluate(() => { const W = window.world, n = new Map(); for (const d of W.sim._plan.strays.list) n.set(d.site, (n.get(d.site) || 0) + 1);
      const s = [...n].sort((a, b) => b[1] - a[1])[0][0]; return { x: s.x, z: s.z + W.town.dz }; });
    await go(f.x + 6, f.z); await page.evaluate(() => window.world.step(90, 1 / 30, false));
    for (let k = 0; k < 52 && (await dogs()).some(d => d.act === 'shelter'); k++) await page.evaluate(() => { window.world.setDay(window.world.day + 7); window.world.step(2, 1 / 30, false); });
    let D = await dogs(); const near = D;
    R.expect(near.length > 0, 'systems', 'dogs drawn round the grocer', `${near.length}`);
    let close = 0; for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) if (Math.hypot(D[i].x - D[j].x, D[i].z - D[j].z) < 0.4) close++;
    R.expect(close === 0, 'systems', 'no dog stands inside another', `${close} pairs`);
    const lyers = near.filter(d => d.act !== 'eat' && d.there);
    for (const d of lyers) { const e = await edgeOf(d.x, d.z); R.expect(e >= KERB - 0.05 && e <= WALK + 0.05, 'systems', `dog ${d.id} lies on the walk`, `${e.toFixed(2)} m past the road edge`); }
    R.expect(lyers.every(d => d.lying), 'systems', 'resting dogs lie down', JSON.stringify(lyers.map(d => [d.id, d.act, d.lying])));
    const d0 = lyers[0] || near[0];
    if (d0) {
      // from the road, low, close: the body reads as a dog
      let best = 0, be = Infinity; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, e = await edgeOf(d0.x + Math.sin(a) * 2, d0.z + Math.cos(a) * 2); if (e < be) { be = e; best = a; } }
      const side = best + Math.PI / 2;
      await page.evaluate(([x, z]) => window.world.teleport(x, z, 0), [d0.x - Math.sin(best) * 2.5, d0.z - Math.cos(best) * 2.5]); await settle(page);
      await shot('dog-lying', await camAt(d0.x, d0.z, best + 0.5, 1.8, 1.0, 0.25));
      // solid: put him on top of it and he is pushed off to its edge
      const col = await page.evaluate(([x, z, id]) => { const W = window.world; W.teleport(x + 0.15, z, 0); W.step(10, 1 / 30, false); const p = W.H.pos, d = W.dogs().find(g => g.id === id) || { x, z }; return Math.hypot(p.x - d.x, p.z - d.z); }, [d0.x, d0.z, d0.id]);
            R.expect(col > 0.45, 'systems', 'a dog is solid to him', `he ends ${col.toFixed(2)} m from its middle`);
      // pet it: E beside it; it wags
      await page.evaluate(([x, z, a]) => { const W = window.world; W.teleport(x + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9, 0); }, [d0.x, d0.z, best]);
      await page.evaluate(() => window.world.step(5, 1 / 30, false));
      const pet = await page.evaluate(() => { const W = window.world, n = W.nearDog(), ok = W.petDog(); let most = 0; for (let k = 0; k < 15; k++) { W.step(1, 1 / 30, false); most = Math.max(most, Math.abs(W.dogs().find(d => d.id === n)?.wag ?? 0)); } return { n, ok, most, d: W.dogs().find(d => d.id === n) }; });
      R.expect(pet.ok && pet.most > 0.05, 'systems', 'pet a dog: it wags', JSON.stringify(pet));
      await shot('dog-pet', await camAt(d0.x, d0.z, best + 0.9, 2.2, 1.4, 0.3));
      // feed it: G with a sandwich in the satchel; it stands and eats there, and its hunger goes
      const fed = await page.evaluate(() => { const W = window.world; W.satchel.add('sandwich', 1); const before = W.satchel.have('sandwich'), n = W.nearDog(), ok = W.feedDog(); W.step(15, 1 / 30, false); return { ok, before, after: W.satchel.have('sandwich'), d: W.dogs().find(d => d.id === n) }; });
      R.expect(fed.ok && fed.after === fed.before - 1 && fed.d?.gift && fed.d.hunger === 0 && !fed.d.lying, 'systems', 'feed a dog: it eats and is not hungry', JSON.stringify(fed));
      await shot('dog-fed', await camAt(d0.x, d0.z, best + 0.9, 2.2, 1.4, 0.3));
      await page.evaluate(() => window.world.step(240, 1 / 30, false));   // the gift eaten
      // run into it: it yelps, runs clear, tail tucked
      // he runs straight at it from 2 m (W held, the camera turned so ahead is the dog)
      await page.evaluate(([x, z, a, id]) => { const W = window.world; W.teleport(x + Math.sin(a) * 2, z + Math.cos(a) * 2, 0); W.cam.yaw = Math.atan2(Math.sin(a), Math.cos(a)); W.dogSaid = null; W.dogLog = []; W.dogRan = false; W.dogScared = id; }, [d0.x, d0.z, best, d0.id]);
      await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); for (let k = 0; k < 6; k++) await page.evaluate(id => { const W = window.world; for (let f = 0; f < 5; f++) { W.step(1, 1 / 30, false); W.dogRan ||= !!W.dogs().find(d => d.id === id)?.fled; } }, d0.id); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
      // over the next two thirds of a second: did it run (it stops once clear of him, so one frame can miss it)
      const fl = await page.evaluate(id => { const W = window.world; let ran = !!W.dogRan; for (let k = 0; k < 20; k++) { W.step(1, 1 / 30, false); ran ||= !!W.dogs().find(d => d.id === id)?.fled; } const d = W.dogs().find(d => d.id === id); return { said: W.dogLog?.find(s => s.id === id && s.kind === 'yelp') || W.dogSaid, ran, away: d ? Math.hypot(d.x - W.H.pos.x, d.z - W.H.pos.z) : null, d }; }, d0.id);
      R.expect(fl.said?.kind === 'yelp' && fl.ran && fl.d.tail < -3, 'systems', 'a dog run into yelps and runs off, tail tucked', JSON.stringify(fl));
      await shot('dog-flee', await camAt(fl.d.x, fl.d.z, best, 3.5, 1.6, 0.3));
    }
    // at its food at dusk it warns him off
    // they come in from the homes by the streets: wait (up to two game minutes) for one to reach its place at the food
    // dusk's meal: the first hour from late afternoon its dogs go to eat (the hour moves with the season's sunset)
    const dusk = await page.evaluate(([x, z]) => { const W = window.world; W.teleport(x + 6, z, 0); for (let h = 17; h <= 22; h++) { W.setHour(h + 0.2); W.step(1, 1 / 30, false); if (W.dogs().some(d => d.act === 'eat')) return h + 0.2; } return null; }, [f.x, f.z]);
    await page.evaluate(h => { window.world.setHour(h ?? 19.2); window.world.step(60, 1 / 30, false); }, dusk);
    const split = await page.evaluate(() => { const D = window.world.dogs(); return [D.filter(d => d.act === 'eat').length, D.length]; });
    R.expect(split[0] > 0 && split[0] < split[1], 'systems', `a shop's dogs do not all eat in the same hour (${split[0]} of ${split[1]} eating at ${dusk}h)`);
    const scared = await page.evaluate(() => window.world.dogScared ?? null);   // the dog he ran into runs from him: it is not the one to test the growl on
    let eater = null; const trail = []; for (let k = 0; k < 12 && !eater; k++) { await page.evaluate(() => window.world.step(300, 1 / 30, false)); D = await dogs(); eater = D.find(d => d.act === 'eat' && d.there && !d.fled && d.id !== scared); trail.push([+(await page.evaluate(() => window.world.hour ?? null))?.toFixed?.(2), D.length, D.filter(d => d.act === 'eat').length, D.filter(d => d.path).length]); }
    R.expect(!!eater, 'systems', 'dogs out at the food at dusk', `${dusk}h ${JSON.stringify(trail)}`);
    if (eater) {
      const g = await page.evaluate(([x, z]) => { const W = window.world; W.step(200, 1 / 30, false); { const e = W.dogs().find(d => d.act === 'eat' && d.there && !d.fled && d.id !== W.dogScared); if (e) { x = e.x; z = e.z; } } W.teleport(x + 1.2, z, 0); W.dogSaid = null; W.step(10, 1 / 30, false); return W.dogSaid || { none: true, p: [W.H.pos.x - x, W.H.pos.z - z], d: W.dogs().filter(d => d.act === 'eat').map(d => [d.id, +Math.hypot(d.x - W.H.pos.x, d.z - W.H.pos.z).toFixed(2), d.gift, d.fled]).sort((a, b) => a[1] - b[1]).slice(0, 3) }; }, [eater.x, eater.z]);
      R.expect(g && (g.kind === 'growl' || g.kind === 'bark'), 'systems', 'a dog at its food growls at him', JSON.stringify(g));
      await shot('dog-eat', await camAt(eater.x, eater.z, Math.PI / 3, 2.4, 1.4, 0.3));
    }
    // a household with a dog's year of food to spare keeps the dog at its gate: it eats there after dark
    const kept = await page.evaluate(() => { const L = window.world.sim._plan.strays.list; return [L.filter(d => d.keeper != null).length, L.length]; });
    R.expect(kept[0] > 0 && kept[0] < kept[1], 'systems', `some households keep their gate dog (${kept[0]} of ${kept[1]} dogs)`);
    const late = await page.evaluate(() => { const W = window.world, seen = []; for (let h = 18; h <= 23; h++) { W.setHour(h + 0.2); W.step(2, 1 / 30, false); for (const d of W.dogs()) if (d.keeper != null) seen.push([d.act, d.atHome, h]); } return seen; });
    R.expect(late.some(([a, h]) => a === 'eat' && h), 'systems', `a kept dog eats at its gate in the evening (${late.filter(([a, h]) => a === 'eat' && h).length} dog-hours of ${late.length})`, JSON.stringify(late.slice(0, 12)));
    // at night a dog lying up barks at a stranger coming near, and the street answers
    const night = await page.evaluate(() => {
      const W = window.world; W.setHour(23.2); W.step(2, 1 / 30, false); W.dogLog = [];
      const d = W.dogs().find(d => d.lying && !d.fled && d.id !== W.dogPet && d.id !== W.dogFed && d.id !== W.dogScared); if (!d) return null;   // not the one he ran into: it keeps clear of him, quiet
      // 3 m off it on a side where he stands (a gate dog: one side is the house, and a body put in a wall is pushed out far)
      let gap = null;
      for (const [ox, oz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { W.teleport(d.x + ox, d.z + oz, 0); W.step(10, 1 / 30, false); const q = W.dogs().find(g => g.id === d.id); gap = q && Math.hypot(W.H.pos.x - q.x, W.H.pos.z - q.z); if (gap != null && gap < 4) break; }
      W.step(200, 1 / 30, false); const q = W.dogs().find(g => g.id === d.id);   // past BARK.gap: a dog that spoke a moment ago (at its food) waits before it speaks again
      return { id: d.id, gap: gap && +gap.toFixed(2), act: q?.act, fled: q?.fled, lying: q?.lying, known: q?.known, pet: q?.petT, saidAgo: q && W.dogNight.t - q.saidT, ...W.dogNight, log: (W.dogLog || []).map(e => [e.id, e.kind]) };
    });
    R.expect(!!night && night.log.some(([i, k]) => i === night.id && k === 'bark'), 'systems', 'at night a dog lying up barks at him', JSON.stringify(night));
    R.expect(!!night && new Set(night.log.filter(([, k]) => k === 'bark').map(([i]) => i)).size > 1, 'systems', `the street answers (${night ? new Set(night.log.map(([i]) => i)).size : 0} dogs barked)`, JSON.stringify(night));
  }
  // --- markets: a founded grocer at the evening rush (35 Markets r1)
  if (want('markets')) {
    await page.evaluate(() => window.world.setHour(18.5));
    // the founded grocer with the most homes in walking reach of it: the plan's own flats, nearest grocer each
    const g = await page.evaluate(() => { const W = window.world, P = W.town.plan, yr = W.sim.year, G = P.lots.filter(L => L.founded && L.use === 'grocer' && L.era <= yr);
      const n = new Map(); for (const L of P.lots) if (L.flats && L.era <= yr) { let b = null, bd = Infinity; for (const q of G) { const d = Math.hypot(q.x - L.x, q.z - L.z); if (d < bd) { bd = d; b = q; } } if (b) n.set(b, (n.get(b) || 0) + L.flats); }
      return [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([L, f]) => ({ id: `lot:${Math.round(L.x)},${Math.round(L.z + W.town.dz)}`, x: L.x, z: L.z + W.town.dz, flats: f, of: G.length })); });
    R.expect(g.length > 0, 'systems', 'a founded grocer in the town', '');
    // the busiest that has a shopfront wide enough to open (towngen lotShop: a unit over 2.4 m), so a walk-in
    let site = null, gi = null;
    for (const c of g) {
      await go(c.x, c.z);
      await page.waitForFunction(id => [...window.world.interiors.sites].some(s => s.id === id), { timeout: 25000, polling: 300 }, c.id).catch(() => {});
      site = await page.evaluate(id => { const s = [...window.world.interiors.sites].find(s => s.id === id); return s && { id: s.id, doors: s.doors }; }, c.id);
      if (site) { gi = c; break; }
    }
    if (g.length) {
      R.expect(!!site, 'systems', 'the grocer is a walk-in', site ? `${site.id}, ${gi.flats} flats round it, of ${gi.of} grocers` : 'no interiors site in the busiest five');
      if (site) {
        const place = (x, z, back) => page.evaluate((id, x, z, back) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), THREE = W.THREE;
          const p = new THREE.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
          const fw = new THREE.Vector3(0, 0, back ? -1 : 1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, site.id, x, z, back);
        const [dx, , dz] = site.doors[0];
        await place(dx, dz + 6, true); await settle(page); await shot('grocer-front');
        await place(dx, dz + 2, true);
        await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 100 }, site.id).catch(() => {});
        await place(dx, dz - 1.2, true); await page.evaluate(() => window.world.step(30, 1 / 30, false));
        R.expect(await page.evaluate(id => window.world.interiors.live().some(s => s.id === id), site.id), 'systems', 'the grocer\'s inside built', '');
        await page.evaluate(() => window.world.step(90, 1 / 30, false));
        const occ = await page.evaluate(() => { const O = window.world.occupancy, L = O?.live, a = L ? L.agents.filter(a => a.state !== 'out' && !a.ghost) : [];
          const k = a.filter(a => a.role === 'visitor' && a.use >= 0).map(a => L.uses[a.use]?.kind);
          return { building: O?.building ?? null, staff: a.filter(a => a.role !== 'visitor').length, visitors: a.filter(a => a.role === 'visitor').length, buying: k.filter(x => x === 'buy').length, browsing: k.filter(x => x === 'browse').length, waiting: a.filter(a => a.then === 'wait' || a.state === 'wait').length, drawn: O?.walkers?.group?.children.length ?? 0 }; });
        if (process.argv.includes('--verbose')) console.log('grocer occ', JSON.stringify(occ));
        R.expect(occ.building === 'grocer' && occ.visitors > 0, 'systems', 'shoppers inside the grocer at the evening rush', JSON.stringify(occ));
        R.expect(occ.staff === 0, 'systems', 'no second keeper drawn over the town\'s own', JSON.stringify(occ));
        const clip = await page.evaluate(() => window.world.occupancy?.clipped?.());
        if (process.argv.includes('--verbose')) console.log('grocer clip', JSON.stringify(clip));
        R.expect(clip && clip.n === 0, 'systems', 'no shopper stands inside a shelf, the counter or a wall', JSON.stringify(clip));
        const rs = await page.evaluate(() => window.__roomsense?.tick(0.1));
        R.expect(rs?.room?.kind === 'grocery', 'systems', 'the room is heard as a grocery (its bed and murmur)', JSON.stringify(rs ?? 'no __roomsense'));
        const beds = await page.evaluate(() => fetch('/media/amb/places.json').then(r => r.json()).then(p => p.beds.space_grocery?.[0]?.pool || null));
        R.expect(!!beds?.length, 'systems', 'a grocery bed to play', JSON.stringify(beds));
        R.expect((rs?.tone?.lastN ?? 0) > 0, 'systems', 'the murmur counts the shoppers in', JSON.stringify(rs?.tone));
        const look = await page.evaluate(id => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE, [x, , z] = s.doors[0];
          const e = new T.Vector3(x, 2.3, z - 0.6).applyMatrix4(s.anchor.matrixWorld), a = new T.Vector3(x, 0.8, z - 5).applyMatrix4(s.anchor.matrixWorld); return { eye: [e.x, e.y, e.z], aim: [a.x, a.y, a.z] }; }, site.id);
        await shot('grocer-inside-plan', look);   // the old overhead record view
        await page.evaluate(() => window.world.step(45, 1 / 30, true));
        await shot('grocer-inside');              // what he sees: the game's own lens
        // stand him mid-room (the door has a step up off the sloped street), then let the lens settle
        await page.evaluate(() => { const W = window.world, r = window.__roomsense?.room; if (!r) return; W.teleport((r.min.x + r.max.x) / 2, (r.min.z + r.max.z) / 2, W.H.yaw); W.step(60, 1 / 30, true); });
        await shot('grocer-mid');
        // scale (owner 2026-12-10: people, the keeper, shelves and roof out of proportion): every height as the game draws it
        const dims = await page.evaluate(id => { const W = window.world, T = W.THREE, s = [...W.interiors.sites].find(s => s.id === id), f = s.anchor.getWorldPosition(new T.Vector3()).y;
          const h = o => { const b = new T.Box3().setFromObject(o); return b.isEmpty() ? null : [+(b.min.y - f).toFixed(2), +(b.max.y - f).toFixed(2)]; };
          const wk = []; W.scene.traverse(o => { if (o.name === 'occupancy:walkers') for (const c of o.children) wk.push(h(c)); });
          const inside = []; W.scene.traverse(o => { if (o.userData?.shop === 'grocery') inside.push(h(o)); });
          return { hero: h(W.hero), shoppers: wk.slice(0, 8), interior: inside, camDist: +W.camera.position.distanceTo(W.H.pos).toFixed(2), camY: +(W.camera.position.y - f).toFixed(2), fov: +W.camera.fov.toFixed(1), room: window.__roomsense?.room?.kind ?? null, heroY: +(W.H.pos.y - f).toFixed(3), under: (() => { const d = W.S3?.down?.(W.H.pos.x, W.H.pos.z, W.H.pos.y + 0.4, W.H.pos.y - 1); return d && { y: +(d.y - f).toFixed(3), flags: d.flags }; })(), probes: [-0.3, 0, 0.3].flatMap(ox => [-0.3, 0, 0.3].map(oz => { const d = W.S3?.down?.(W.H.pos.x + ox, W.H.pos.z + oz, W.H.pos.y + 0.6, W.H.pos.y - 1); return d ? +(d.y - f).toFixed(2) : null; })), onGround: W.H.onGround, inside: !!W.inside, heroGroupY: +(W.hero.position.y - f).toFixed(3), heroScale: +(W.hero.children.find(c => c.isBone || c.type === 'Group' || c.isObject3D)?.scale.x ?? 1).toFixed(3) }; }, site.id);
        console.log('grocer scale', JSON.stringify(dims));
        R.expect(dims.camY < 2.1 && dims.camY > 1.2, 'systems', 'inside the shop the lens sits at his eye line, not over the heads', JSON.stringify(dims));
        // the counter: stand at it, open it, read its prices and buy a week's food
        // a grocer's counter has its line (queue.js): E joins it. Stand at the counter and open its till as the game does at the head of the line
        const till = await page.evaluate(id => { const W = window.world, p = W.uw.points.find(p => p.till === 'grocer' && p.lot === id); if (!p) return null;
          W.place(p.pos.x, p.pos.y + 0.05, p.pos.z, p.yaw); W.uw.openCounter(p); return { at: [+p.pos.x.toFixed(1), +p.pos.z.toFixed(1)], lot: p.lot }; }, site.id);
        const card = await page.evaluate(() => window.world.uw.card?.items.map(g => [g.label, g.price]) ?? null);
        const greet = await page.evaluate(() => { const c = window.world.uw.card; return c ? { name: c.name, line: c.line } : null; });
        if (process.argv.includes('--verbose')) console.log('grocer greet', JSON.stringify(greet));
        R.expect(/kg on the shelves/.test(greet?.name || ''), 'systems', 'the grocer\'s shelf is the town\'s stock (kilos on the shelves)', JSON.stringify(greet));
        if (process.argv.includes('--verbose')) console.log('grocer till', JSON.stringify(till), JSON.stringify(card));
        R.expect(!!card?.length, 'systems', 'the grocer\'s counter opens', JSON.stringify({ till, card }));
        if (card?.length) {
          const num = t => +String(t || '').replace(/[^0-9.]/g, '');
          const wk = card.find(([l]) => /week/.test(l || '')), rice = card.find(([l]) => /rice/.test(l || ''));
          R.expect(!!wk && num(wk[1]) >= 15 && num(wk[1]) <= 200, 'systems', 'a week\'s food costs about a week of the town\'s food budget (64 tha at par)', JSON.stringify(wk));
          R.expect(!!rice && num(rice[1]) >= 1 && num(rice[1]) < num(wk?.[1]), 'systems', 'rice is priced under a week\'s food', JSON.stringify(rice));
          await shot('grocer-counter');
          const k = card.findIndex(([l]) => /week/.test(l || ''));
          const sale = await page.evaluate(k => { const W = window.world; W.setHour(9.5); W.step(1, 1 / 30, false); W.H.money = Math.max(W.H.money || 0, 500); const r = W.uw.buy(k); return r && { ok: r.ok, say: r.say }; }, k);
          R.expect(!!sale?.ok && /mine/.test(sale.say || ''), 'systems', 'bought a week\'s food; the keeper says what of it is theirs', JSON.stringify(sale));
          // 35 Markets r4: the receipt in his satchel says where, what, how much and the keeper's share
          const slip = await page.evaluate(() => window.world.satchel.slips?.at(-1) ?? null);
          R.expect(/week/.test(slip || '') && /keeper/.test(slip || '') && /\d/.test(slip || ''), 'systems', 'the receipt says what he bought, where, and for how much', JSON.stringify(slip));
          // 35 Markets r3: with an empty purse the keeper who has made enough from him gives rice on the slate
          const slate = await page.evaluate(lot => { const W = window.world, items = () => W.uw.card.items, at = re => items().findIndex(g => re.test(g.label));
            // the shelf is filled again between buys: a small grocer runs out before the keeper has made enough from him
            W.H.money = 1000; for (let i = 0; i < 12; i++) { W.restock(lot); W.uw.buy(at(/week/)); } W.restock(lot);
            W.H.money = 0; const r = W.uw.buy(at(/rice/)), owing = W.uw.card.name;
            W.H.money = 1000; W.uw.buy(at(/rice/)); return { ok: r?.ok, say: r?.say, owing, after: W.uw.card.name, left: W.H.money }; }, site.id);
          R.expect(slate.ok && /you owe/.test(slate.owing), 'systems', 'an empty purse: rice goes on the slate and the card says what he owes', JSON.stringify(slate));
          R.expect(!/you owe/.test(slate.after), 'systems', 'the slate is cleared the next time he can pay', JSON.stringify(slate));
          // buy the shelf bare: the card says sold out
          const bare = await page.evaluate(() => { const W = window.world; let n = 0;
            for (; n < 600; n++) { W.H.money = 1000; const k = W.uw.card.items.findIndex(g => /week/.test(g.label)); if (!W.uw.buy(k)?.ok) break; }
            const c = W.uw.card; return { bought: n, name: c.name, prices: c.items.map(g => g.price) }; });
          R.expect(bare.prices.includes('sold out'), 'systems', 'bought down, the card says sold out', JSON.stringify(bare));
          await shot('grocer-sold-out');
          // the shelves as he finds them next time in: built from what is left (towngen SHELF_FILL), beside grocer-inside-plan
          await page.evaluate(() => window.world.uw.close());
          await page.evaluate(() => { const W = window.world; W.teleport(W.H.pos.x + 300, W.H.pos.z, 0); W.step(60, 1 / 30, false); });
          await page.waitForFunction(id => !window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, site.id).catch(() => {});
          // 300 m off, the grocer's chunk was let go: walk back first, so its site is streamed in again before standing at its door
          await go(gi.x, gi.z);
          await page.waitForFunction(id => [...window.world.interiors.sites].some(s => s.id === id), { timeout: 30000, polling: 300 }, site.id).catch(() => {});
          await place(dx, dz + 2, true);
          await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 100 }, site.id).catch(() => {});
          await place(dx, dz - 1.2, true); await page.evaluate(() => window.world.step(30, 1 / 30, false));
          await page.evaluate(() => { window.world.hero.visible = false; });   // he stands just inside, under this lens: the shelves are the subject
          await shot('grocer-bare-plan', look);
          await page.evaluate(() => { window.world.hero.visible = true; });
        }
      }
    }
  }
  // --- nature (35 nature r1): a storm day blows the street's bins over downwind; a ward's grounds grow as green as it runs
  if (want('nature')) {
    const st = await page.evaluate(async () => { const W = window.world, G = await import('/src/open/agents/green.js'), T = W.sim, tip = G.tipGust();
      let d = -1; for (let k = 0; k < 365; k++) if (G.gustOn(T, k) >= tip) { d = k; break; }
      const gr = G.greenest(T); return { day: d, gust: d >= 0 ? +G.gustOn(T, d).toFixed(1) : 0, tip: +tip.toFixed(1), best: gr?.best, worst: gr?.worst }; });
    if (process.argv.includes('--verbose')) console.log('nature', JSON.stringify(st));
    R.expect(st.day >= 0, 'systems', 'a storm in the year that outweighs a bin', JSON.stringify(st));
    if (st.day >= 0) {
      await page.evaluate(d => window.world.setDay(d), st.day);
      await go(26, -924);                                         // a fresh chunk loads on the storm day
      const down = await page.evaluate(() => { const K = window.world.knock; return K.live.filter(b => b.type === 'bin' && !/^(down|mine):/.test(b.id)).map(b => ({ x: b.obj.position.x, z: b.obj.position.z, ang: +b.ang.toFixed(2) })); });
      if (process.argv.includes('--verbose')) console.log('blown', down.length, JSON.stringify(down.slice(0, 3)));
      R.expect(down.length > 0 && down.every(b => b.ang > 1), 'systems', 'the storm has blown the street\'s bins over', JSON.stringify(down.slice(0, 4)));
      if (down.length) { const b = down[0]; await shot('nature-storm-bin', await camAt(b.x, b.z, 0.6, 3.2, 1.8, 0.2)); }
      // r2: the rain falls on screen, and a bin he stands up in the gale goes over again
      const wet = await page.evaluate(() => { const W = window.world; W.step(300, 1 / 30, false); return { rain: +(W.wet.rain || 0).toFixed(2), falling: W.rainFx.mesh.visible, drops: W.rainFx.mesh.geometry.drawRange.count / 2 }; });
      R.expect(wet.rain <= 0.03 || wet.falling, 'systems', 'when it rains, rain falls', JSON.stringify(wet));
      await shot('nature-storm-street');
      const again = await page.evaluate(() => { const W = window.world, K = W.knock, b = K.live.find(b => b.type === 'bin' && b.settled && !/^(down|mine):/.test(b.id)); if (!b) return null;
        W.standBack(b); const up = !K.knocked.has(b.id); W.step(150, 1 / 30, false); return { up, over: K.knocked.has(b.id) }; });
      R.expect(!again || (again.up && again.over), 'systems', 'a bin stood up in the gale blows over again', JSON.stringify(again));
    }
    for (const [tag, w] of [['green', st.best], ['bare', st.worst]]) {
      if (!w) continue;
      // the ward's biggest open ground
      const L = await page.evaluate(ward => window.world.grounds(0, window.world.town.dz, 2000).filter(g => g.ward === ward).sort((a, b) => b.w * b.d - a.w * a.d)[0] || null, w.ward);
      R.expect(!!L, 'systems', `the ${tag} ward has a ground to look at`, `ward ${w.ward}`);
      if (!L) continue;
      await go(L.x, L.z + 12, Math.PI);
      // across the ground at his eye, from the first spot in from its near edge whose view is open: an eye in a hedge or a
      // tree sits inside its ink hull and the still comes out black (5 m up sat in the crowns)
      const nx = -Math.sin(L.a || 0), nz = Math.cos(L.a || 0), half = Math.max(3, (L.d || 10) * 0.42);
      const view = await page.evaluate((L, nx, nz, half) => { const W = window.world, T = W.THREE, rc = new T.Raycaster(); let pick = null;
        W.hero.visible = false;                         // his own head is where the eye goes (its ink hull: a black still)
        for (const f of [1, 0.6, 0.3, 0, -0.3]) {
          const ex = L.x + nx * half * f, ez = L.z + nz * half * f, ax = ex - nx * half, az = ez - nz * half;
          W.teleport(ex, ez, 0); W.step(10, 1 / 30, false); const y = W.H.pos.y;
          const eye = new T.Vector3(ex, y + 1.7, ez), dir = new T.Vector3(ax - ex, -1.3, az - ez).normalize(); rc.set(eye, dir); rc.far = 4;
          const hit = rc.intersectObjects(W.scene.children, true).find(h => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; });
          // a ray from inside a box meets none of its faces (they face out): ask the boxes round the eye too
          const bb = new T.Box3(); let inBox = null;
          W.scene.traverseVisible(o => { if (inBox || !o.isMesh || !o.geometry || o === W.hero) return; bb.setFromObject(o); const sz = bb.max.x - bb.min.x + bb.max.z - bb.min.z;
            if (sz < 120 && bb.max.y - bb.min.y > 0.5 && bb.containsPoint(eye)) inBox = (o.name || o.parent?.name || o.type).slice(0, 40); });
          const v = { eye: [ex, y + 1.7, ez], aim: [ax, y + 0.4, az], f, near: hit ? +hit.distance.toFixed(2) : null, inBox, y: +y.toFixed(2) };
          pick ||= v; if (!inBox && (!hit || hit.distance > 2.5)) return v;
        }
        return pick; }, L, nx, nz, half);
      console.log(`the ${tag} ground seen from ${view.f} of the way in: ${JSON.stringify(view)} ground ${JSON.stringify(L)}`);
      await shot(`nature-ground-${tag}`, { eye: view.eye, aim: view.aim });
      await page.evaluate(() => { window.world.hero.visible = true; });
    }
    // r2: birds on a green ground on a dry day: they come down to eat, and go up when he walks in among them
    const dry = await page.evaluate(async () => { const W = window.world, { rainOn } = await import('/src/world/sky.js'), T = W.sim; for (let k = 0; k < 365; k++) if (!rainOn(T.seed, T.year, k)) { W.setDay(k); return k; } return null; });
    const park = await page.evaluate(() => { const W = window.world, P = W.town.plan, f = P.facilities.find(f => f.name === 'ward park') || P.facilities.find(f => f.name === 'common'); return f && { x: f.x, z: f.z + W.town.dz }; });
    if (dry != null && park) {
      await go(park.x + 30, park.z);
      const far = await page.evaluate(() => { const W = window.world; W.step(900, 1 / 30, false); const L = W.birds.list; return { n: L.length, grass: L.filter(b => b.state === 'grass').length, at: L.find(b => b.state === 'grass') || null }; });
      R.expect(far.n > 0 && far.grass > 0, 'systems', 'birds by the park, some down eating', JSON.stringify(far));
      if (far.at) {
        await shot('nature-birds', { eye: [far.at.x + 2.5, far.at.y + 1.3, far.at.z + 2.5], aim: [far.at.x, far.at.y + 0.2, far.at.z] });
        const near = await page.evaluate(at => { const W = window.world; W.teleport(at.x, at.z); W.step(8, 1 / 30, false); return W.birds.list.filter(b => b.state === 'fly').length; }, far.at);
        R.expect(near > 0, 'systems', 'they go up when he walks in', `${near} in the air`);
        await shot('nature-birds-up', { eye: [far.at.x + 6, far.at.y + 2.5, far.at.z + 6], aim: [far.at.x, far.at.y + 2, far.at.z] });
        // his food: what falls while he eats on the grass brings the hungry ones down to his feet (skylife.js drop)
        const crumbs = await page.evaluate(at => { const W = window.world; W.teleport(at.x, at.z, 0); W.step(450, 1 / 30, false); W.satchel.add('sandwich', 1); W.eat('sandwich');
          let most = 0; for (let k = 0; k < 20; k++) { W.step(30, 1 / 30, false); const fx = W.H.pos.x + Math.sin(W.H.yaw) * 1.3, fz = W.H.pos.z + Math.cos(W.H.yaw) * 1.3;
            most = Math.max(most, W.birds.list.filter(b => b.state === 'grass' && Math.hypot(b.x - fx, b.z - fz) < 1.6).length); } return { most, eating: !!W.eater?.active }; }, far.at);
        R.expect(crumbs.most > 0, 'systems', 'birds come down to the crumbs at his feet while he eats', JSON.stringify(crumbs));
        if (crumbs.most > 0) await shot('nature-birds-crumbs', await camAt(far.at.x, far.at.z, 2.4, 3, 1.4, 0.3));
      }
    }
    // the grocers' birds (agents/birds.js, shopbirds.js): down on the shop walk at the morning feed, up into the trees when he walks in
    if (dry != null) {
      const site = await page.evaluate(async () => { const W = window.world, B = await import('/src/open/agents/birds.js'), L = B.birds(W.sim), per = new Map();
        for (const b of L) per.set(b.site, [...(per.get(b.site) || []), b]); const best = [...per.values()].sort((a, b) => b.length - a.length)[0]; return best ? { x: best[0].x, z: best[0].z + W.town.dz, n: best.length, all: L.length } : null; });
      R.expect(!!site && site.n > 0, 'systems', 'the grocers keep birds', JSON.stringify(site));
      if (site) {
        await page.evaluate(() => window.world.setHour(7.3)); await go(site.x + 25, site.z);
        const down = await page.evaluate(() => { const W = window.world; W.step(600, 1 / 30, false); const L = W.shopBirds.list; return { n: L.length, ground: L.filter(b => b.mode === 'ground').length, perch: L.filter(b => b.mode === 'perch').length, at: L.find(b => b.mode === 'ground') || null }; });
        R.expect(down.ground > 0, 'systems', 'birds down on a grocer\'s walk at the morning feed', JSON.stringify(down));
        if (down.at) {
          // from the road side of the walk (the side nearest a road edge), low, so the shop front stands behind them
          let side = 0, be = Infinity; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, e = await edgeOf(down.at.x + Math.sin(a) * 2, down.at.z + Math.cos(a) * 2); if (e < be) { be = e; side = a; } }
          await shot('nature-shopbirds', await camAt(down.at.x, down.at.z, side, 3.2, 1.2, 0.15));
          const up = await page.evaluate(at => { const W = window.world; W.teleport(at.x, at.z); W.step(10, 1 / 30, false); const L = W.shopBirds.list; return { fly: L.filter(b => b.mode === 'fly').length, ground: L.filter(b => Math.hypot(b.x - at.x, b.z - at.z) < 3 && b.mode === 'ground').length }; }, down.at);
          R.expect(up.fly > 0, 'systems', 'the grocer\'s birds go up when he walks in', JSON.stringify(up));
          await shot('nature-shopbirds-up', await camAt(down.at.x, down.at.z, side, 6, 1.6, 2.4));
        }
        await page.evaluate(() => window.world.setHour(11));
      }
    }
  }
  fs.writeFileSync(path.join(out, 'files.txt'), fs.readdirSync(out).join('\n'));
  return done();
});
