// Plan 25 C1 gate (played): his car driven into a traffic car from the front, the side and the back at 5, 12 and 20 m/s.
// The traffic car is held still (its driver is waiting), so the right answer is a 1-D impulse along the contact normal
// with restitution 0.2: he keeps (m1 - 0.2 m2) / (m1 + m2) of his speed and it slides off at 1.2 m1 / (m1 + m2).
// Bars: 0 frames where the two boxes overlap more than 5 cm, both speeds within 15 % of that, a band from the closing
// speed, the hit car stands. Stills of each run's contact frame go to build-cache/review/play/contact/.
// C2 people: he walks and runs into a walker (steering at them), two walkers are set walking head-on, and one is knocked
// down. Bars: never closer than his 0.3 + their 0.25 m less 5 cm, the people's band (walk: brush, run: bump), the knocked
// walker takes the impulse's speed, one put down lies and is up again in time, nobody ends in a box.
//   node tests/play/contact.mjs [--kinds=sedan,suv] [--speeds=5,12,20] [--cars=0] [--people=0]
import { boot, settle } from './lib.mjs';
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
        W.teleport(sx, sz); W.keys.clear(); W.step(1, 1 / 30, false);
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

run(async () => {
  const { page, out, R, done } = await boot('contact');
  // a town road near the spawn with traffic on it
  const spot = await page.evaluate(() => {
    const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z);
    for (let rr = 0; rr <= 8; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== rr) continue;
      const e = T.index.get(i + ',' + j); if (!e) continue;
      for (const k of e.roads) { const Rd = T.roads[k]; if (['gali', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || Rd.total < 80) continue;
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

  let total = 0;
  if (arg('cars') !== '0') for (const kind of KINDS) for (const side of SIDES) for (const v of SPEEDS) {
    const r = await page.evaluate(([kind, side, v, E, spot]) => {
      const W = window.world, TL = W.townLife;
      W.unride(); W.teleport(spot.x, spot.z); W.step(2, 1 / 30, false);
      const all = TL.bodies(W.H.pos.x, W.H.pos.z, 120).filter(b => b.T && !b.c.two && b.len > 3);
      if (!all.length) return { skip: 'no traffic car near' };
      all.sort((p, q) => Math.hypot(p.x - W.H.pos.x, p.z - W.H.pos.z) - Math.hypot(q.x - W.H.pos.x, q.z - W.H.pos.z));
      const b = all[0], c = b.c; c.hit = { t: 999, va: 0, vl: 0 }; c.v = 0;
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
      const stood = c.v === 0, others = mine().filter(q => q.who !== c).length;
      c.hit = { t: 0.01, va: 0, vl: 0 };
      W.unride(); W.step(2, 1 / 30, false);
      return { kind: b.kind, over, worst, hitAt, stood, frames, others, dbg };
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
  }
  if (arg('cars') !== '0') R.expect(total >= SIDES.length * SPEEDS.length * KINDS.length - 1, 'runs', `${total} runs`);
  if (arg('people') !== '0') await people(page, R, spot, out);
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
