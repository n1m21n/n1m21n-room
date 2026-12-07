// Plan 25 C1 gate (played): his car driven into a traffic car from the front, the side and the back at 5, 12 and 20 m/s.
// The traffic car is held still (its driver is waiting), so the right answer is a 1-D impulse along the contact normal
// with restitution 0.2: he keeps (m1 - 0.2 m2) / (m1 + m2) of his speed and it slides off at 1.2 m1 / (m1 + m2).
// Bars: 0 frames where the two boxes overlap more than 5 cm, both speeds within 15 % of that, a band from the closing
// speed, the hit car stands. Stills of each run's contact frame go to build-cache/review/play/contact/.
//   node tests/play/contact.mjs [--kinds=sedan,suv] [--speeds=5,12,20]
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const KINDS = (arg('kinds') || 'sedan').split(','), SPEEDS = (arg('speeds') || '5,12,20').split(',').map(Number), SIDES = ['front', 'side', 'back'];
const E = 0.2;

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
  for (const kind of KINDS) for (const side of SIDES) for (const v of SPEEDS) {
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
        const clear = !W.solidsNear(x, z).some(q => x > q[0] - 2.4 && x < q[2] + 2.4 && z > q[1] - 2.4 && z < q[3] + 2.4) && !W.solids3d.pushFlat(x, z, W.groundAt(x, z) + 0.3, W.groundAt(x, z) + 1.5, 2.4, { x: 0, z: 0 });
        if (clear || sg < 0 && sx == null) { sx = x; sz = z; h = Math.atan2(-sg * rt[0], -sg * rt[1]); if (clear) break; }
      }
      W.teleport(sx, sz); const live = W.rideHere(kind, h); W.keys.clear();
      const n0 = W.contactLog.length, me = () => ({ x: live.g.position.x, z: live.g.position.z, h: W.ride.h, hw: live.wid / 2, hl: live.len / 2 });
      const dbg = { near: 1e9 }; let over = 0, worst = 0, hitAt = null, frames = 0, before = v;
      for (; frames < 150; frames++) {
        if (hitAt == null) W.ride.v = v;
        before = W.ride.v;
        W.step(1, 1 / 30, false);
        dbg.near = Math.min(dbg.near, Math.hypot(me().x - tg().x, me().z - tg().z)); dbg.live = TL.bodies(tg().x, tg().z, 2).some(q => q.c === c); dbg.moved = Math.hypot(me().x - sx, me().z - sz); dbg.v = W.ride.v;
        const d = window.__sat(me(), tg()); worst = Math.max(worst, d); if (d > 0.05) over++;
        const L = hitAt == null && W.contactLog.slice(n0).find(q => q.who === c);
        if (L) {
          hitAt = { frame: frames, v: before, after: W.ride.v, slide: Math.hypot(c.hit?.va || 0, c.hit?.vl || 0), band: L.band, close: L.close, m1: L.m1, m2: L.m2, kind: L.kind, mine: L.kind === b.kind };
        }
        if (hitAt && frames > hitAt.frame + 45) break;
      }
      const stood = c.v === 0, others = W.contactLog.slice(n0).filter(q => q.who !== c).length;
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
  R.expect(total >= SIDES.length * SPEEDS.length * KINDS.length - 1, 'runs', `${total} runs`);

  // stills: a sedan into the side of one at 12 m/s, the frame after the hit, from beside and above
  await page.evaluate(() => { const W = window.world, TL = W.townLife; W.unride();
    const b = TL.bodies(W.H.pos.x, W.H.pos.z, 120).filter(b => b.T && !b.c.two && b.len > 3)[0]; if (!b) return;
    b.c.hit = { t: 999, va: 0, vl: 0 }; W.step(3, 1 / 30, false);
    const P = b.c.m.position, h0 = b.c.m.rotation.y, rt = [Math.cos(h0), -Math.sin(h0)];
    W.teleport(P.x + rt[0] * 10, P.z + rt[1] * 10); W.rideHere('sedan', Math.atan2(-rt[0], -rt[1])); const n0 = W.contactLog.length;
    for (let k = 0; k < 90 && W.contactLog.length === n0; k++) { W.ride.v = 12; W.step(1, 1 / 30, false); }
    W.step(4, 1 / 30, false); W.cam.yaw = W.ride.h + Math.PI * 0.6; W.cam.pitch = 0.3; W.cam.dist = W.cam.want = 7; W.step(1, 1 / 30, true); });
  await page.screenshot({ path: `${out}/side-12.png` });
  return done();
});
