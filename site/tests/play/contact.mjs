// Plan 25 C1 gate (played): his car driven into a traffic car from the front, the side and the back at 5, 12 and 20 m/s.
// The traffic car is held still (its driver is waiting), so the right answer is a 1-D impulse along the contact normal
// with restitution 0.2: he keeps (m1 - 0.2 m2) / (m1 + m2) of his speed and it slides off at 1.2 m1 / (m1 + m2).
// Bars: 0 frames where the two boxes overlap more than 5 cm, both speeds within 15 % of that, a band from the closing
// speed, the hit car stands. Stills of each run's contact frame go to build-cache/review/play/contact/.
// C2 people: he walks and runs into a walker (steering at them), two walkers are set walking head-on, and one is knocked
// down. Bars: never closer than his 0.3 + their 0.25 m less 5 cm, the people's band (walk: brush, run: bump), the knocked
// walker takes the impulse's speed, one put down lies and is up again in time, nobody ends in a box.
//   node tests/play/contact.mjs [--kinds=sedan,suv] [--speeds=5,12,20] [--cars=0] [--people=0] [--props=0]
import { boot, settle, giveCars } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const KINDS = (arg('kinds') || 'sedan').split(','), SPEEDS = (arg('speeds') || '5,12,20').split(',').map(Number), SIDES = ['front', 'side', 'back'];
const E = 0.2;

async function people(page, R, spot, out) {
  await page.evaluate(s => { const W = window.world; W.unride(); W.teleport(s.x, s.z); W.step(150, 1 / 30, false); }, spot);
  for (const run of [false, true]) {
    const tag = run ? 'person>run' : 'person>walk';
    const r = await page.evaluate(([s, run]) => {
      const W = window.world, TL = W.townLife, H = W.H;
      const cands = TL.people(H.pos.x, H.pos.z, 60).filter(b => b.n.kind === 'walk' && b.n.state === 'walk' && !b.n.bump)
        .sort((p, q) => Math.hypot(p.x - H.pos.x, p.z - H.pos.z) - Math.hypot(q.x - H.pos.x, q.z - H.pos.z)).slice(0, 8);
      // a walker he can reach: a start 3 m ahead of them where he can walk (not in a stall), then he steers at them; a
      // walker who turns back and walks off, or one behind a stall he can't pass, is not this test: the next one
      let n = null, over = 0, worst = 0, hit = null, frames = 0, tries = 0, tr = null;
      for (const b0 of cands) {
        const g = b0.n.p.g, f = [Math.sin(g.rotation.y), Math.cos(g.rotation.y)], sx = g.position.x + f[0] * 3, sz = g.position.z + f[1] * 3;
        if (b0.n.bump) continue;
        W.teleport(sx, sz); if (!W.bodyFreeHere()) continue;      // a start inside a stall or a post: the next walker
        W.keys.clear(); W.step(1, 1 / 30, false);
        H.yaw = Math.atan2(-f[0], -f[1]); W.cam.yaw = H.yaw + Math.PI; W.keys.add('KeyW'); W.step(8, 1 / 30, false); W.keys.clear();
        if (Math.hypot(H.pos.x - sx, H.pos.z - sz) < 0.3) continue;
        W.teleport(g.position.x + f[0] * 3, g.position.z + f[1] * 3); W.step(1, 1 / 30, false);
        n = b0.n; tries++; tr = []; const t0 = performance.now(); let best = 9, bestAt = 0;
        W.keys.add('KeyW'); if (run) W.keys.add('ShiftLeft');
        for (frames = 0; frames < 150; frames++) {
          const q = g.position, yaw = Math.atan2(q.x - H.pos.x, q.z - H.pos.z); H.yaw = yaw; W.cam.yaw = yaw + Math.PI;
          const sp = H.speed; W.step(1, 1 / 30, false);
          for (const b of TL.people(H.pos.x, H.pos.z, 2)) { const d = 0.55 - Math.hypot(b.x - H.pos.x, b.z - H.pos.z); worst = Math.max(worst, d); if (d > 0.05) over++; }
          const L = !hit && W.contactLog.find(c => c.who === n && c.t >= t0);
          if (L) hit = { frame: frames, band: L.band, close: L.close, sp, took: n.bump?.v0 || 0, want: Math.abs(L.a2 - L.v2) };
          if (hit && frames > hit.frame + 20) break;
          const dd = Math.hypot(q.x - H.pos.x, q.z - H.pos.z); if (dd < best - 0.05) { best = dd; bestAt = frames; }
          if (frames % 10 === 0) tr.push([frames, +dd.toFixed(2), +H.speed.toFixed(2), n.dir, TL.people(H.pos.x, H.pos.z, 1.5).map(b => (b.n === n ? 'T' : '') + Math.hypot(b.x - H.pos.x, b.z - H.pos.z).toFixed(2) + (b.n.bump ? 'B' : '')).join(' ')]);
          if (!hit && frames - bestAt > 30) break;                 // a second without closing in: walked off, or a thing between
        }
        W.keys.clear();
        if (hit || tries >= 5) break;
      }
      if (!n) return { skip: 'no walker with a clear walk in front' };
      W.step(60, 1 / 30, false);
      return { over, worst, hit, frames, tries, back: !n.bump, speed: n.speed, tr };
    }, [spot, run]);
    if (r.skip) { R.warn?.(tag, r.skip); continue; }
    R.expect(r.over === 0, tag + ':overlap', `${r.over} frames he is inside someone (deepest ${(r.worst * 100).toFixed(0)} cm)`);
    if (!r.hit) { R.expect(false, tag + ':contact', `never touched a walker in ${r.tries} tries ${JSON.stringify(r.tr)}`); continue; }
    R.expect(r.hit.band === (run ? 'bump' : 'brush'), tag + ':band', `closing ${r.hit.close.toFixed(2)} m/s at his ${r.hit.sp.toFixed(1)}: ${r.hit.band}`);
    R.expect(Math.abs(r.hit.took - r.hit.want) <= Math.max(0.15 * r.hit.want, 0.1), tag + ':took', `the walker took ${r.hit.took.toFixed(2)} m/s, impulse says ${r.hit.want.toFixed(2)}`);
    R.expect(r.back, tag + ':recovers', r.back ? 'walking again 2 s on' : 'still staggering 2 s on');
  }
  // C3: his sedan into a walker at 2, 6 and 12 m/s: a stagger, down, thrown. The person is never inside the car (closest
  // point of the car's box to their centre under their 0.25 m less 5 cm), takes the impulse's speed, the car keeps what
  // it says, a stagger walks on in 3 s, one down is up again by its time, and nobody ends in a solid
  for (const v of [2, 6, 12]) {
    const want = v < 4 ? 'bump' : v < 10 ? 'hit' : 'crash', tag = `car>person@${v}`;
    const r = await page.evaluate(([v, want]) => {
      const W = window.world, TL = W.townLife, H = W.H; W.unride(); W.step(2, 1 / 30, false);
      const cands = TL.people(H.pos.x, H.pos.z, 200).filter(b => b.n.kind === 'walk' && b.n.state === 'walk' && !b.n.bump && !b.part)
        .sort((p, q) => Math.hypot(p.x - H.pos.x, p.z - H.pos.z) - Math.hypot(q.x - H.pos.x, q.z - H.pos.z)).slice(0, 40);
      const why = { cands: cands.length, inSolid: 0, room: 0, miss: 0, unclean: 0 };
      for (const b of cands) {
        const n = b.n, g = n.p.g, f = [Math.sin(g.rotation.y), Math.cos(g.rotation.y)];
        const free = (x, z) => !W.solidsNear(x, z).some(q => x > q[0] - 1.05 && x < q[2] + 1.05 && z > q[1] - 1.05 && z < q[3] + 1.05) && !W.solids3d.pushFlat(x, z, W.groundAt(x, z) + 0.3, W.groundAt(x, z) + 1.5, 1.05, { x: 0, z: 0 });
        const D = [9, 7, 5.5, 4.5].find(d => Array.from({ length: Math.ceil(d / 0.4) + 6 }, (_, i) => (i * 0.4 - 0.6) / d).every(u => free(g.position.x + f[0] * d * u, g.position.z + f[1] * d * u)));   // the whole swept path, past them too
        { const q = g.position; if (W.solids3d.pushFlat(q.x, q.z, q.y + 0.3, q.y + 1.5, 0.18, { x: 0, z: 0 })) { why.inSolid++; continue; } }   // already in a solid: not this gate's
        if (!D) { why.room++; continue; } const sx = g.position.x + f[0] * D, sz = g.position.z + f[1] * D;
        const sp = n.speed; n.speed = 0;                                   // they stand: one clean head-on contact along the car's line
        W.teleport(sx, sz); const live = W.rideHere('sedan', Math.atan2(-f[0], -f[1])); W.keys.clear();
        const hw = live.wid / 2, hl = live.len / 2, t0 = performance.now(); let over = 0, worst = 0, hit = null, k = 0;
        for (; k < 120; k++) {
          if (!hit) W.ride.v = v; const before = W.ride.v;
          if (!hit) { const q = g.position, h = Math.atan2(q.x - live.g.position.x, q.z - live.g.position.z); if (Math.hypot(q.x - live.g.position.x, q.z - live.g.position.z) > live.len / 2 + 0.6) W.ride.h = h; }
          const tf = performance.now(); W.step(1, 1 / 30, false);
          const P = live.g.position, fh = [Math.sin(W.ride.h), Math.cos(W.ride.h)], rt = [fh[1], -fh[0]];
          for (const o of TL.people(P.x, P.z, hl + 1)) { const dx = o.x - P.x, dz = o.z - P.z, a = dx * rt[0] + dz * rt[1], c = dx * fh[0] + dz * fh[1];
            const ca = Math.max(-hw, Math.min(hw, a)), cc = Math.max(-hl, Math.min(hl, c)), d = ca === a && cc === c ? -1 : Math.hypot(a - ca, c - cc);
            const pen = o.r - d; if (pen > worst) { worst = pen; why.deep = [o.n === n ? 'him' : 'other', o.part || 'hips', o.down, +(o.n.bump?.t || 0).toFixed(2), k, hit?.k ?? -1, o.n.bump?.band]; } if (pen > 0.05) over++; }
          const L = !hit && W.contactLog.find(q => q.who === n && q.t >= t0);
          if (L) n.speed = sp;
          if (L) hit = { band: L.band, close: L.close, pinned: L.pinned || (W.ride.wall || 0) >= t0 || W.contactLog.filter(q => q.t >= tf).length > 1, before, after: W.ride.v, keep: L.a1 / (L.v1 || 1) * before, took: n.bump?.v0 || 0, want: Math.abs(L.a2 - L.v2) * (L.band === 'hit' || L.band === 'crash' ? Math.hypot(1, 0.5) : 1), k };
          if (hit && k > hit.k + 6) break;
        }
        n.speed = sp;
        if (!hit) { why.miss++; (why.m ??= []).push([+Math.hypot(g.position.x - live.g.position.x, g.position.z - live.g.position.z).toFixed(1), +Math.hypot(live.g.position.x - sx, live.g.position.z - sz).toFixed(1), D, (W.ride.wall || 0) >= t0, n.state, !!n.bump, W.contactLog.filter(q => q.t >= t0).length]); W.unride(); continue; }
        if (hit.pinned) { why.unclean++; W.ride.v = 0; W.step(150, 1 / 30, false); W.unride(); continue; }   // a wall in it too: not a clean read
        W.ride.v = 0; W.step(2, 1 / 30, false);
        const lying = Math.abs(g.rotation.x) > 1.3, P = live.g.position;
        W.cam.yaw = Math.atan2(g.position.x - P.x, g.position.z - P.z) + Math.PI + 0.9; W.cam.pitch = 0.55; W.cam.dist = W.cam.want = 8;   // past the car's corner, onto them W.step(1, 1 / 30, true);
        window.__c3 = { n, g, want };
        return { hit, over, worst, lying, why };
      }
      return { skip: 'no walker with room for a car in front ' + JSON.stringify(why) };
    }, [v, want]);
    if (r.skip) { R.warn?.(tag, r.skip); continue; }
    if (v === 6) {                                                     // the town there built, the car held, then the still
      await page.evaluate(() => { const W = window.world; for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k++) { W.ride.v = 0; W.step(1, 1 / 30, false); } W.step(2, 1 / 30, true); });
      await page.screenshot({ path: `${out}/car-person-6.png` });
    }
    Object.assign(r, await page.evaluate(() => { const W = window.world, { n, g, want } = window.__c3; W.ride.v = 0; W.step(40, 1 / 30, false);
      const lieIn = want === 'bump' ? 0 : W.townLife.people(g.position.x, g.position.z, 2).filter(o => o.n === n).flatMap(o => [0, 0.5, 1].map(u => [g.position.x + (o.x - g.position.x) * u, g.position.z + (o.z - g.position.z) * u]))
        .filter(([x, z]) => W.solids3d.pushFlat(x, z, 0.3, 1.05, 0.15, { x: 0, z: 0 })).length;   // the walk is at 0.15: over its kerb, under an awning
      window.__lie = { boxed: !!n.bump?.boxed, band: n.bump?.band, t: +(n.bump?.t || 0).toFixed(2), dir: n.bump?.dir, at: [+g.position.x.toFixed(2), +g.position.z.toFixed(2)], pts: W.townLife.people(g.position.x, g.position.z, 2).filter(o => o.n === n).map(o => [o.part || 'hips', +o.x.toFixed(2), +o.z.toFixed(2)]),
        tags: W.townLife.people(g.position.x, g.position.z, 2).filter(o => o.n === n).flatMap(o => [0, 0.5, 1].map(u => { const x = g.position.x + (o.x - g.position.x) * u, z = g.position.z + (o.z - g.position.z) * u, t = [];
          W.solids3d.pushFlat(x, z, 0.3, 1.05, 0.15, { x: 0, z: 0 }, k => { t.push(String(k)); return true; }); return [u, t]; })), y: +g.position.y.toFixed(2) };
      W.unride(); W.step(want === 'bump' ? 50 : want === 'hit' ? 100 : 180, 1 / 30, false);
      const q = g.position; return { lieIn, up: !n.bump, inSolid: !!W.solids3d.pushFlat(q.x, q.z, q.y + 0.3, q.y + 1.5, 0.18, { x: 0, z: 0 }) }; }));
    if (want !== 'bump') R.expect(r.lieIn === 0, tag + ':lying-clear', r.lieIn ? `${r.lieIn} body points inside a solid while lying` : 'lies clear of every solid', r.lieIn ? JSON.stringify(await page.evaluate(() => window.__lie)) : undefined);
    R.expect(r.over === 0, tag + ':overlap', `${r.over} frames a person inside the car (deepest ${(r.worst * 100).toFixed(0)} cm)`, JSON.stringify(r.why));
    R.expect(r.hit.band === want, tag + ':band', `closing ${r.hit.close.toFixed(1)} m/s: ${r.hit.band}`);
    R.expect(Math.abs(r.hit.took - r.hit.want) <= Math.max(0.15 * r.hit.want, 0.2), tag + ':took', `the person took ${r.hit.took.toFixed(2)} m/s, impulse says ${r.hit.want.toFixed(2)}`);
    R.expect(Math.abs(r.hit.after - r.hit.keep) <= Math.max(0.15 * Math.abs(r.hit.keep), 0.3), tag + ':car', `the car went on at ${r.hit.after.toFixed(2)} m/s, impulse says ${r.hit.keep.toFixed(2)}`);
    if (want !== 'bump') R.expect(r.lying, tag + ':down', r.lying ? 'down' : 'still standing after the hit');
    R.expect(r.up, tag + ':up', r.up ? 'up and walking again' : 'still down');
    R.expect(!r.inSolid, tag + ':solid', r.inSolid ? 'ended inside a solid' : 'clear of every solid');
  }
  // two walkers set walking head-on, on one line of the walk
  const two = await page.evaluate(() => {
    const W = window.world, TL = W.townLife, H = W.H;
    const all = TL.people(H.pos.x, H.pos.z, 60).filter(b => b.n.kind === 'walk' && b.n.state === 'walk' && !b.n.bump);
    for (const a of all) { const c = all.find(b => b !== a && b.T === a.T && b.n.side === a.n.side); if (!c) continue;
      const A = a.n, C = c.n; C.Lp.x = A.Lp.x + 4; C.Lp.z = A.Lp.z; C.lane = A.lane; C.off = A.off; A.dir = 1; C.dir = -1; C.p.g.position.copy(C.Lp);
      W.teleport(A.p.g.position.x + 6, A.p.g.position.z + 6); W.keys.clear();
      const t0 = TL.touches.length; let near = 9, over = 0;
      for (let k = 0; k < 150; k++) { W.step(1, 1 / 30, false); const d = Math.hypot(A.p.g.position.x - C.p.g.position.x, A.p.g.position.z - C.p.g.position.z); near = Math.min(near, d); if (d < 0.45) over++; }
      const t = TL.touches.slice(t0).filter(q => (q.a === A && q.b === C) || (q.a === C && q.b === A));
      return { near, over, touches: t.map(q => q.close), passed: (C.Lp.x - A.Lp.x) * 1 < 0 || A.dir !== 1 || C.dir !== -1 };
    }
    return { skip: 'no two walkers on one walk' };
  });
  if (two.skip) R.warn?.('person>two', two.skip);
  else {
    R.expect(two.over === 0, 'person>two:overlap', `${two.over} frames closer than 0.45 m (nearest ${two.near.toFixed(2)})`);
    R.expect(two.touches.every(c => c < 3), 'person>two:band', `${two.touches.length} touches, closing ${two.touches.map(c => c.toFixed(1)).join(', ') || '-'} m/s: brush`);
    R.expect(two.passed, 'person>two:pass', two.passed ? 'they got by each other (or one turned back)' : 'still face to face');
  }
  // knocked down: a hit-band shove; down at 1 s, up again by 4.5 s, never in a box
  const down = await page.evaluate(() => {
    const W = window.world, TL = W.townLife, H = W.H;
    const b = TL.people(H.pos.x, H.pos.z, 60).find(b => b.n.kind === 'walk' && b.n.state === 'walk' && !b.n.bump); if (!b) return { skip: 'no walker' };
    const g = b.n.p.g, r = [Math.cos(g.rotation.y), -Math.sin(g.rotation.y)];
    TL.shove(b, r[0] * 4, r[1] * 4, 'hit', g.position.x - r[0], g.position.z - r[1]);
    W.step(30, 1 / 30, false); const lying = Math.abs(g.rotation.x); g.updateMatrixWorld(true); const bb = new W.THREE.Box3().setFromObject(g), feet = g.position.y - (g.userData.lift ?? b.n.lift ?? 0), gap = bb.min.y - feet;
    W.teleport(g.position.x + 2.5, g.position.z + 1.5); W.cam.yaw = Math.atan2(g.position.x - W.H.pos.x, g.position.z - W.H.pos.z) + Math.PI; W.cam.pitch = 0.35; W.cam.dist = W.cam.want = 4; W.step(1, 1 / 30, true);
    return { lying, gap, at: [g.position.x, g.position.z], n: TL.people(H.pos.x, H.pos.z, 60).indexOf(b) };
  });
  if (down.skip) { R.warn?.('person>down', down.skip); return; }
  await page.screenshot({ path: `${out}/person-down.png` });
  const up = await page.evaluate(() => { const W = window.world; W.step(105, 1 / 30, false);
    const b = W.townLife.people(W.H.pos.x, W.H.pos.z, 8).filter(b => b.n.kind === 'walk'); return { anyDown: b.some(q => q.down), still: b.filter(q => q.n.bump).length }; });
  R.expect(down.lying > 1.3, 'person>down:lies', `turned ${(down.lying * 57.3).toFixed(0)} degrees from standing a second after the hit`);
  R.expect(Math.abs(down.gap) < 0.06, 'person>down:on-ground', `lowest point ${(down.gap * 100).toFixed(0)} cm from the walk`);
  R.expect(!up.anyDown, 'person>down:up', up.anyDown ? 'still down 4.5 s on' : 'up and walking 4.5 s on');
}

// C4: his sedan through a bin and a parked two-wheeler at 3 m/s (a bump: it tips) and 8 m/s (a hit: it flies). Bars: the
// contact is logged with the speed's band, the car keeps the impulse's speed, it never sits inside the car, it moves,
// settles within 6 s, ends clear of every solid, and stands again where it was after the chunk is rebuilt from far off.
async function props(page, R, out) {
  for (const type of ['bin', 'two']) for (const v of [3, 8]) {
    const want = v < 4 ? 'bump' : 'hit', tag = `car>${type}@${v}`;
    let r;
    for (let spot = 0; spot < 4 && !(r && !r.skip); spot++) {              // none near with a clean run: another street, 70 m off
    if (spot) await page.evaluate(s => { const W = window.world; W.unride(); const a = s * 2.1; W.teleport(W.H.pos.x + Math.sin(a) * 70, W.H.pos.z + Math.cos(a) * 70);
      for (let k = 0; k < 400 && [...W.chunks.values()].some(c => c.building); k++) W.step(1, 1 / 30, false); W.step(10, 1 / 30, false); }, spot);
    r = await page.evaluate(([type, v, want]) => {
      const W = window.world, K = W.knock, H = W.H, S = W.solids3d; W.unride(); W.step(2, 1 / 30, false);
      const ground = (b, every = 1) => {                                  // every vertex against the floor under it: deepest in, nearest above
        b.obj.updateMatrixWorld(true); let sink = 0, gap = Infinity, at = null; const v = new W.THREE.Vector3(), pu = { x: 0, y: 0, z: 0 }; let hb = 0;   // inside: under the terrain, or in a box (a kerb, a step, a wall)
        b.obj.traverse(o => { if (!o.isMesh) return; const P = o.geometry.attributes.position;
          for (let i = 0; i < P.count; i += every) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); hb = 0; const f = K.floorAt(v.x, v.z, v.y + 0.05), d = v.y - f, h = (S.push(v, 0.001, pu, (x, y, z, fl, dp) => (hb = Math.max(hb, dp - 0.001), true)), hb), inn = Math.max(W.groundAt(v.x, v.z) - v.y, h);
            if (inn > sink) { sink = inn; at = [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), +f.toFixed(2), +h.toFixed(2), [...S.sets.keys()].filter(k => { S.only(k); const n = S.push(v, 0.001, pu); S.only(null); return n; }).join(' '), +(b.y).toFixed(2), +b.ang.toFixed(2), +Math.hypot(b.vx, b.vz).toFixed(2)]; } gap = Math.min(gap, d); } });
        return { sink, gap, at };
      };
      const items = [...W.chunks.values()].flatMap(c => (c.kn?.items || []).map(it => ({ it, c }))).filter(({ it }) => it.type === type && !K.knocked.has(it.id))
        .sort((a, b) => Math.hypot(a.it.x - H.pos.x, a.it.z - H.pos.z) - Math.hypot(b.it.x - H.pos.x, b.it.z - H.pos.z)).slice(0, 60);
      const why = { cands: items.length, room: 0, miss: 0, unclean: 0 };
      const gy = (x, z) => W.groundAt(x, z);
      let g0 = 0; const free = (x, z, r, past) => !S.pushFlat(x, z, g0 + 0.3, g0 + 1.5, r, { x: 0, z: 0 }) && (!past || [0.65, 0.95, 1.25].every(h => !S.push({ x, y: g0 + h, z }, 0.45, { x: 0, y: 0, z: 0 }, (nx, ny) => Math.abs(ny) < 0.7)));   // at the street's height (groundAt is a roof's top over a building), and past it as the body meets things: balls
      for (const { it: it0 } of items) {
        if (K.knocked.has(it0.id)) continue;
        W.teleport(it0.x + 3, it0.z + 3); W.step(3, 1 / 30, false);        // near it first: its street's solids load with the chunk
        const c = [...W.chunks.values()].find(q => q.kn?.items.some(x => x.id === it0.id)); if (!c) continue;
        const it = c.kn.items.find(x => x.id === it0.id);
        let dir = null; S.remove(c.p.key + ':knock'); K.knocked.add(it.id); W.bakeParked(c); K.knocked.delete(it.id); g0 = gy(it.x, it.z);   // the thing itself out of the way                        // the standing ones out of the way: what is past it counts
        for (let a = 0; a < 16 && !dir; a++) {                            // a heading with a clear run in (the thing itself aside)
          const h = a * Math.PI / 8, f = [Math.sin(h), Math.cos(h)], D = 5.5;
          const ok = Array.from({ length: Math.ceil((D + 1.8) / 0.4) + 1 }, (_, i) => D - i * 0.4).every(d => { const o = (d > 0 ? d < 1.4 : d > -0.35) || free(it.x - f[0] * d, it.z - f[1] * d, d < 0 ? (type === 'two' ? 1.0 : 0.6) : 1.05, d < 0); return o; });   // past it too: room to fly
          const rx = Math.cos(it.ry), rz = -Math.sin(it.ry), sd = Math.sign(f[0] * rx + f[1] * rz) || 1;   // a bike falls to the side it is pushed: room there too
          if (ok && (type !== 'two' || [0.5, 1.0].every(e => free(it.x + rx * sd * e, it.z + rz * sd * e, 0.45, true)))) dir = { h, f, D };
        }
        K.bakeChunk(c); W.bakeParked(c);
        if (!dir) { why.room++; continue; }
        const sx = it.x - dir.f[0] * dir.D, sz = it.z - dir.f[1] * dir.D;
        W.teleport(sx, sz); const live = W.rideHere('sedan', dir.h); W.keys.clear();
        const hw = live.wid / 2, hl = live.len / 2, t0 = performance.now(); let over = 0, worst = 0, hit = null, k = 0; const sinkRun = { sink: 0 };
        for (; k < 120; k++) {
          if (!hit || k < hit.k + 8) W.ride.v = v;                          // he drives on a little after: the car meets it again
          if (!hit) { const P = live.g.position; if (Math.hypot(it.x - P.x, it.z - P.z) > hl + 0.8) W.ride.h = Math.atan2(it.x - P.x, it.z - P.z); }
          const before = W.ride.v, tf = performance.now(); W.step(1, 1 / 30, false);
          const L = !hit && W.contactLog.find(q => q.prop === it.id && q.t >= t0);
          if (L) hit = { k, band: L.band, close: L.close, before, after: W.ride.v, keep: L.a1 / (L.v1 || 1) * before, wall: (W.ride.wall || 0) >= tf || (W.ride.pin || 0) >= tf, others: W.contactLog.filter(q => q.t >= tf && (q.prop !== it.id || q.pinned)).length, log: W.contactLog.filter(q => q.t >= tf).map(q => [q.kind, q.band, +q.close.toFixed(2), +(q.a1 || 0).toFixed(2), +(q.v1 || 0).toFixed(2), q.pinned ? 'P' : '', q.chain ? 'C' : '']), stall: W.ride.stall || 0, dents: (live.g.userData.damage?.dents || []).map(d => +d.close.toFixed(2)) };   // pinned: no room behind it (its own bar, not the impulse's)
          const b = K.live.find(q => q.id === it.id), P = live.g.position, fh = [Math.sin(W.ride.h), Math.cos(W.ride.h)], rt = [fh[1], -fh[0]];
          if (b) for (const [cx, cz, cr] of K.circles(b)) { const dx = cx - P.x, dz = cz - P.z, a = dx * rt[0] + dz * rt[1], c = dx * fh[0] + dz * fh[1];
            const ca = Math.max(-hw, Math.min(hw, a)), cc = Math.max(-hl, Math.min(hl, c)), d = ca === a && cc === c ? -1 : Math.hypot(a - ca, c - cc), pen = cr - d;
            if (pen > worst) worst = pen; if (pen > 0.08) { over++; (why.ov ??= []).push([k - (hit?.k ?? -99), +pen.toFixed(2), +b.vx.toFixed(1), +b.vz.toFixed(1), +b.ang.toFixed(2), +b.y.toFixed(2), +W.ride.v.toFixed(1), +(a).toFixed(2), +(c).toFixed(2)]); } }
          if (b && !b.settled && k % 3 === 0) { const g = ground(b, 7); if (g.sink > sinkRun.sink) Object.assign(sinkRun, g, { k: k - (hit?.k ?? 0) }); }
          if (hit && k > hit.k + 10) break;
        }
        if (!hit) { why.miss++; W.unride(); continue; }
        if (hit.wall || hit.others) { why.unclean++; why.u = [hit.wall, hit.others, W.contactLog.filter(q => q.t >= t0).map(q => q.kind + ':' + q.band)]; W.ride.v = 0; W.unride(); continue; }
        W.ride.v = 0; W.unride(); H.pos.x += 0; W.teleport(sx - dir.f[0] * 3, sz - dir.f[1] * 3);
        const b = K.live.find(q => q.id === it.id); let t = 0;
        for (; t < 180 && !b.settled; t++) { W.step(1, 1 / 30, false); if (t % 3 === 0 && !b.settled) {   // settled: solid in S3, its own box (rest is measured with it out)
 const g = ground(b, 7); if (g.sink > sinkRun.sink) Object.assign(sinkRun, g, { k: 'slide' + t }); } }
        const o = b.obj.position, moved = Math.hypot(o.x - b.x0, o.z - b.z0);
        S.remove('knock:' + b.id);
        const rest = ground(b);
        const inSolid = K.circles(b).some(([x, z, rr]) => S.pushFlat(x, z, b.y + 0.25, b.y + 0.8, rr * 0.85, { x: 0, z: 0 }));
        K.rouse(b); b.settled = false; W.step(3, 1 / 30, false);
        W.cam.yaw = dir.h + Math.PI + 0.35; W.cam.pitch = 0.75; W.cam.dist = W.cam.want = 4.5;   // down the clear run in: kerb trees stay out of the shot
        { const d = Math.hypot(o.x - sx, o.z - sz) || 1, u = [(o.x - sx) / d, (o.z - sz) / d]; W.teleport(o.x - u[0] * 2.5, o.z - u[1] * 2.5); W.H.yaw = Math.atan2(u[0], u[1]); W.cam.yaw = W.H.yaw + Math.PI + 0.35; } W.step(2, 1 / 30, false);
        window.__c4 = { id: it.id, x: it.x, z: it.z };
        return { hit, over, worst, sinkRun, rest, settledIn: t / 30, settled: b.settled || t < 180, moved, ang: b.ang, inSolid, why };
      }
      return { skip: `no ${type} with a clear run in ` + JSON.stringify(why) };
    }, [type, v, want]);
    }
    if (r.skip) { R.warn?.(tag, r.skip); continue; }
    if (v === 8) { await page.evaluate(() => { const W = window.world; for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k++) W.step(1, 1 / 30, false); W.step(2, 1 / 30, true); });
      await page.screenshot({ path: `${out}/car-${type}-8.png` });
      await page.evaluate(() => { const W = window.world, c4 = window.__c4, b = W.knock.live.find(q => q.id === c4.id), o = b.obj.position;   // and low from the side, to see it on the ground
        const S = W.solids3d, g = W.groundAt(o.x, o.z), open = (x, z) => !S.pushFlat(x, z, g + 0.3, g + 2.2, 0.5, { x: 0, z: 0 });
        const a = [...Array(16).keys()].map(i => i * Math.PI / 8).find(a => [1.2, 2.4, 3.6, 5.2].every(d => open(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d))) ?? 0;   // a side with room for him and the camera
        W.teleport(o.x + Math.sin(a) * 2.4, o.z + Math.cos(a) * 2.4); W.H.yaw = Math.atan2(o.x - W.H.pos.x, o.z - W.H.pos.z); W.cam.yaw = W.H.yaw + Math.PI + 0.6; W.cam.pitch = 0.22; W.cam.dist = W.cam.want = 3.2; W.step(3, 1 / 30, true); });
      await page.screenshot({ path: `${out}/car-${type}-8-side.png` }); }
    R.expect(r.hit.band === want, tag + ':band', `closing ${r.hit.close.toFixed(1)} m/s: ${r.hit.band}`, JSON.stringify(r.why));
    R.expect(Math.abs(r.hit.after - r.hit.keep) <= Math.max(0.15 * Math.abs(r.hit.keep), 0.3), tag + ':car', `the car went on at ${r.hit.after.toFixed(2)} m/s, impulse says ${r.hit.keep.toFixed(2)}`, JSON.stringify(r.why) + ' ' + JSON.stringify({ log: r.hit.log, stall: r.hit.stall, dents: r.hit.dents, before: r.hit.before }));
    R.expect(r.over === 0, tag + ':overlap', `${r.over} frames it is inside the car (deepest ${(r.worst * 100).toFixed(0)} cm)`, JSON.stringify(r.why.ov));
    R.expect(r.moved > 0.2 || r.ang > 0.8, tag + ':moved', `moved ${r.moved.toFixed(2)} m, turned ${(r.ang * 57.3).toFixed(0)} degrees`);
    R.expect(r.settled, tag + ':settles', r.settled ? `settled in ${r.settledIn.toFixed(1)} s` : 'still moving 6 s on');
    R.expect(r.sinkRun.sink <= 0.03, tag + ':above-ground', `deepest into the ground while it moved: ${(r.sinkRun.sink * 100).toFixed(1)} cm`, JSON.stringify(r.sinkRun));
    R.expect(r.rest.sink <= 0.03 && r.rest.gap <= 0.05, tag + ':rests', `at rest: deepest in ${(r.rest.sink * 100).toFixed(1)} cm, lowest point ${(r.rest.gap * 100).toFixed(1)} cm above the ground`, JSON.stringify(r.rest.at));
    R.expect(!r.inSolid, tag + ':solid', r.inSolid ? 'ended inside a solid' : 'clear of every solid');
  }
  // the chunk rebuilt from far off: the street remembers it (marks.js), so it lies there still, once
  const back = await page.evaluate(async () => {
    const W = window.world, K = W.knock, c4 = window.__c4; if (!c4) return null;
    W.unride(); W.teleport(c4.x + 3000, c4.z + 3000); for (let k = 0; k < 400 && [...W.chunks.values()].some(c => c.building); k++) W.step(1, 1 / 30, false); W.step(30, 1 / 30, false);   // past the far ring, so the chunk is let go, not just dimmed
    W.teleport(c4.x + 3, c4.z + 3); for (let k = 0; k < 600 && ([...W.chunks.values()].some(c => c.building) || ![...W.chunks.values()].some(c => c.kn?.items.some(i => i.id === c4.id))); k++) W.step(1, 1 / 30, false);
    return { knocked: K.knocked.has(c4.id), live: K.live.filter(b => b.id === c4.id).length, standing: [...W.chunks.values()].some(c => c.kn?.items.some(i => i.id === c4.id)) };
  });
  if (back) R.expect(back.knocked && back.live === 1 && back.standing, 'car>prop:remembered', `after a reload: knocked ${back.knocked}, lying ${back.live}, in its chunk ${back.standing}`);
}

run(async () => {
  const { page, out, R, done } = await boot('contact', { query: arg('q') ? '&' + arg('q') : '' });
  // a town road near the spawn with traffic on it
  const spot = await page.evaluate(() => {
    const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 8; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== rr) continue;
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) { const Rd = T.roads[k]; if (['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || Rd.total < 80) continue;
        const [ax, az] = Rd.pts[0], [bx, bz] = Rd.pts[1], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(0.5, 40 / L);
        return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, kind: Rd.kind }; } }
    return null; });
  R.expect(!!spot, 'road', spot ? `a ${spot.kind} road at ${spot.x.toFixed(0)},${spot.z.toFixed(0)}` : 'no town road near the spawn');
  if (!spot) return done();
  await page.evaluate(s => { const W = window.world; W.teleport(s.x, s.z); W.step(240, 1 / 30, false); }, spot);
  await settle(page);

  // overlap of two turned boxes (centre, heading, half width, half length): the smallest push that parts them, 0 if apart
  await page.evaluate(() => {
    window.__sat = (A, B) => {
      const ax = [[Math.cos(A.h), -Math.sin(A.h)], [Math.sin(A.h), Math.cos(A.h)], [Math.cos(B.h), -Math.sin(B.h)], [Math.sin(B.h), Math.cos(B.h)]];
      const ext = (Q, a) => Q.hw * Math.abs(Math.cos(Q.h) * a[0] - Math.sin(Q.h) * a[1]) + Q.hl * Math.abs(Math.sin(Q.h) * a[0] + Math.cos(Q.h) * a[1]);
      let m = Infinity; for (const a of ax) { const d = Math.abs((B.x - A.x) * a[0] + (B.z - A.z) * a[1]); m = Math.min(m, ext(A, a) + ext(B, a) - d); }
      return Math.max(0, m);
    };
  });

  if (arg('cars') !== '0') await giveCars(page);
  let total = 0;
  if (arg('cars') !== '0') for (const kind of KINDS) for (const side of SIDES) for (const v of SPEEDS) {
    const r = await page.evaluate(([kind, side, v, E, spot]) => {
      const W = window.world, TL = W.townLife;
      W.unride(); W.teleport(spot.x, spot.z); W.step(2, 1 / 30, false);
      const all = TL.bodies(W.H.pos.x, W.H.pos.z, 120).filter(b => b.T && !b.c.two && b.len > 3);
      if (!all.length) return { skip: 'no traffic car near' };
      all.sort((p, q) => Math.hypot(p.x - W.H.pos.x, p.z - W.H.pos.z) - Math.hypot(q.x - W.H.pos.x, q.z - W.H.pos.z));
      const open = b => {                                    // nose or tail: no other vehicle stands in his run at it
        if (side === 'side') return true;
        const s = side === 'front' ? 1 : -1, f = [Math.sin(b.ry) * s, Math.cos(b.ry) * s];
        return [1, 2.5, 4, 6, 8, 10, 12].every(d => !TL.bodies(b.x + f[0] * (b.len / 2 + d), b.z + f[1] * (b.len / 2 + d), 3.2).some(q => q.c !== b.c));
      };
      const b = all.find(open) || all[0], c = b.c; c.hit = { t: 999, va: 0, vl: 0 }; c.v = 0;
      const held = TL.bodies(b.x, b.z, 30).filter(q => q.c !== c && !q.c.hit); for (const q of held) { q.c.hit = { t: 999, va: 0, vl: 0 }; q.c.v = 0; }   // the rest hold still: one pair at a time
      W.step(3, 1 / 30, false);
      const tg = () => ({ x: c.m.position.x, z: c.m.position.z, h: c.m.rotation.y, hw: b.wid / 2, hl: b.len / 2 });
      const P = tg(), f = [Math.sin(P.h), Math.cos(P.h)], rt = [Math.cos(P.h), -Math.sin(P.h)];
      const away = side === 'side' ? 3 : 9, myHalf = 2.3;   // from the side he starts in the next lane, not on the walk
      let sx, sz, h;
      if (side === 'front') { sx = P.x + f[0] * (P.hl + away + myHalf); sz = P.z + f[1] * (P.hl + away + myHalf); h = P.h + Math.PI; }
      else if (side === 'back') { sx = P.x - f[0] * (P.hl + away + myHalf); sz = P.z - f[1] * (P.hl + away + myHalf); h = P.h; }
      else for (const sg of [1, -1]) {                       // the side whose start is clear (the other may be the walk)
        const x = P.x + sg * rt[0] * (P.hw + away + myHalf), z = P.z + sg * rt[1] * (P.hw + away + myHalf);
        const clear = !W.solidsNear(x, z).some(q => x > q[0] - 2.4 && x < q[2] + 2.4 && z > q[1] - 2.4 && z < q[3] + 2.4) && !W.solids3d.pushFlat(x, z, W.groundAt(x, z) + 0.3, W.groundAt(x, z) + 1.5, 2.4, { x: 0, z: 0 }) && !TL.bodies(x, z, 5).some(q => q.c !== c);   // nor another car there
        if (clear || sg < 0 && sx == null) { sx = x; sz = z; h = Math.atan2(-sg * rt[0], -sg * rt[1]); if (clear) break; }
      }
      W.teleport(sx, sz); const live = W.rideHere(kind, h); W.keys.clear();
      const t0 = performance.now(), mine = () => W.contactLog.filter(q => q.t >= t0), me = () => ({ x: live.g.position.x, z: live.g.position.z, h: W.ride.h, hw: live.wid / 2, hl: live.len / 2 });
      const dbg = { near: 1e9 }; let over = 0, worst = 0, hitAt = null, frames = 0, before = v;
      for (; frames < 150; frames++) {
        if (hitAt == null) W.ride.v = v;
        before = W.ride.v;
        W.step(1, 1 / 30, false);
        dbg.near = Math.min(dbg.near, Math.hypot(me().x - tg().x, me().z - tg().z)); dbg.live = TL.bodies(tg().x, tg().z, 2).some(q => q.c === c); dbg.moved = Math.hypot(me().x - sx, me().z - sz); dbg.v = W.ride.v;
        const d = window.__sat(me(), tg()); worst = Math.max(worst, d); if (d > 0.05) over++;
        const L = hitAt == null && mine().find(q => q.who === c);
        if (L) {
          hitAt = { frame: frames, v: before, after: W.ride.v, slide: Math.hypot(c.hit?.va || 0, c.hit?.vl || 0), band: L.band, close: L.close, m1: L.m1, m2: L.m2, kind: L.kind, mine: L.kind === b.kind };
        }
        if (hitAt && frames > hitAt.frame + 45) break;
      }
      const stood = c.v === 0, others = mine().filter(q => q.who !== c).length; dbg.oth = mine().filter(q => q.who !== c).slice(-4).map(q => [q.kind, q.band, +q.close.toFixed(2), q.pinned ? 'P' : '', q.who?.kind, q.who?.state, q.who?.bump?.band]);
      c.hit = { t: 0.01, va: 0, vl: 0 }; for (const q of held) q.c.hit = { t: 0.01, va: 0, vl: 0 };
      W.unride(); W.step(2, 1 / 30, false);
      const dm = live.g.userData.damage?.dents.length || 0, dt = c.m.userData.damage?.dents.length || 0;   // C5: both cars carry the hit
      return { kind: b.kind, over, worst, hitAt, stood, frames, others, dbg, dm, dt };
    }, [kind, side, v, E, spot]);
    const tag = `${kind}>${side}@${v}`;
    if (r.skip) { R.warn?.(tag, r.skip); continue; }
    total++;
    R.expect(r.over === 0, tag + ':overlap', `${r.over} frames overlapping (deepest ${(r.worst * 100).toFixed(0)} cm) into a ${r.kind}`);
    if (!r.hitAt) { R.expect(false, tag + ':contact', `never touched it (${r.others} other contacts on the way) ${JSON.stringify(r.dbg)}`); continue; }
    const h = r.hitAt, M = h.m1 + h.m2, keep = (h.m1 - E * h.m2) / M * h.v, slide = (1 + E) * h.m1 / M * h.v;
    const ok = (got, want) => Math.abs(got - want) <= Math.max(0.15 * Math.abs(want), 0.3);
    R.expect(ok(h.after, keep), tag + ':his-speed', `${h.v.toFixed(1)} m/s into ${h.m2} kg: after ${h.after.toFixed(2)} m/s, impulse says ${keep.toFixed(2)}`);
    R.expect(ok(h.slide, slide), tag + ':its-speed', `the ${r.kind} slides off at ${h.slide.toFixed(2)} m/s, impulse says ${slide.toFixed(2)}`);
    const want = h.close < 1 ? 'brush' : h.close < 4 ? 'bump' : h.close < 10 ? 'hit' : 'crash';
    R.expect(h.band === want, tag + ':band', `closing ${h.close.toFixed(1)} m/s: ${h.band}`);
    R.expect(r.stood, tag + ':stands', r.stood ? 'the hit car stands' : 'the hit car drove on');
    if (h.close >= 4) R.expect(r.dm > 0 && r.dt > 0, tag + ':dents', `dents: his car ${r.dm}, the ${r.kind} ${r.dt}`);
  }
  if (arg('cars') !== '0') R.expect(total >= SIDES.length * SPEEDS.length * KINDS.length - 1, 'runs', `${total} runs`);
  if (arg('people') !== '0') await people(page, R, spot, out);
  if (arg('props') !== '0') await props(page, R, out);
  if (arg('cars') === '0') return done();

  // stills: a sedan into the side of one at 12 m/s, the frame after the hit, from beside and above
  await page.evaluate(() => { const W = window.world, TL = W.townLife; W.unride();
    const b = TL.bodies(W.H.pos.x, W.H.pos.z, 120).filter(b => b.T && !b.c.two && b.len > 3)[0]; if (!b) return;
    b.c.hit = { t: 999, va: 0, vl: 0 }; W.step(3, 1 / 30, false);
    const P = b.c.m.position, h0 = b.c.m.rotation.y, rt = [Math.cos(h0), -Math.sin(h0)];
    W.teleport(P.x + rt[0] * 10, P.z + rt[1] * 10); W.rideHere('sedan', Math.atan2(-rt[0], -rt[1])); const t0 = performance.now();
    for (let k = 0; k < 90 && !W.contactLog.some(q => q.t >= t0); k++) { W.ride.v = 12; W.step(1, 1 / 30, false); }
    W.step(4, 1 / 30, false); W.cam.yaw = W.ride.h + Math.PI * 0.6; W.cam.pitch = 0.3; W.cam.dist = W.cam.want = 7; W.step(1, 1 / 30, true); });
  await page.screenshot({ path: `${out}/side-12.png` });
  return done();
});
