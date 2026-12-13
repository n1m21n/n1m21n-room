// Plan 25 C6 gate (played): two-wheelers and falls.
//   A  his bicycle, scooter and motorbike into a wall: at 3 m/s he stays on; at a hit (4-10) or a crash (> 10) he is
//      thrown: flies, lands, slides, lies, gets up and walks; the bike goes down and slides as a knock body and settles.
//   B  him dropped from 1.5, 3 and 6 m: the landing crouch at 1.5, down past 2.5 m, up again and walking.
//   C  his sedan into the side of a town two-wheeler at 9 m/s: its rider is thrown and gets up, the bike goes down.
// Every run reads the body as it is drawn: every 3rd vertex of the posed (skinned) mesh against the floor under it
// (no deeper than 3 cm, every 2nd frame), every bone against the walls and the box world, lying and getting up.
// Stills of him lying go to build-cache/review/play/falls/.
//   node tests/play/falls.mjs [--part=A|B|C]
import { boot, settle, SPAWN } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
import fs from 'node:fs';

const PART = arg('part') || 'ABC';
const WALLS = [['scooter', 3], ['scooter', 7], ['bicycle', 6], ['motorbike', 13]];

// in the page: the measures shared by every part
const KIT = () => {
  const W = window.world, THREE = W.THREE, S3 = W.solids3d, v = new THREE.Vector3(), o = { x: 0, z: 0 };
  // the box world without the downed bikes' own bakes (a body is measured against the world, not its own shape)
  W.__bare = fn => { const keep = [...S3.sets].filter(([k]) => k.startsWith('knock:')); for (const [k] of keep) S3.sets.delete(k); try { return fn(); } finally { for (const [k, v] of keep) S3.sets.set(k, v); } };
  // deepest any vertex is under the floor under it (m); lowest point's gap over its floor
  W.__sink = (root, step = 3, bare = true) => bare ? W.__bare(() => W.__sink0(root, step)) : W.__sink0(root, step);
  // the same against the world with every other downed body in it (only this one's own bake left out)
  W.__sinkOn = (b, step = 3) => { const k = 'knock:' + b.id, own = S3.sets.get(k); S3.sets.delete(k); try { return W.__sink0(b.obj, step); } finally { if (own) S3.sets.set(k, own); } };
  W.__sink0 = (root, step = 3) => {
    let sink = -1, gap = 1e9, at = null; root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);   // updateMatrixWorld: a skinned mesh refreshes its bindMatrixInverse only there
    root.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry?.attributes.position || m.name === 'smoke') return; const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i += step) { if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); v.applyMatrix4(m.matrixWorld);
        let f = W.FALLKIT.floorAt(v.x, v.z, v.y + 0.6); if (f > v.y) { if (!W.FALLKIT.inside(v.x, v.y, v.z)) f = -1e9; /* a top over it that it is not in: an awning */
          else if (v.y >= W.groundAt(v.x, v.z)) { const q = { x: 0, y: 0, z: 0 }; W.FALLKIT.out3(v.x, v.y, v.z, 0.001, q); f = Math.min(f, v.y + Math.hypot(q.x, q.y, q.z)); } }   /* in a box: as deep as its shortest way out */ if (f - v.y > sink) { sink = f - v.y; const q = { x: 0, y: 0, z: 0 }, hit = W.FALLKIT.out3(v.x, v.y, v.z, 0.02, q); let box = null;
          S3.each(v.x - 0.01, v.y - 0.01, v.z - 0.01, v.x + 0.01, v.y + 0.01, v.z + 0.01, (bb, i) => { box ||= { c: [bb[i], bb[i + 1], bb[i + 2]].map(n => +n.toFixed(2)), e: [bb[i + 12], bb[i + 13], bb[i + 14]].map(n => +n.toFixed(2)), u: [bb[i + 4], bb[i + 7], bb[i + 10]].map(n => +n.toFixed(2)) }; });
          at = { hit, q: [q.x, q.y, q.z].map(n => +n.toFixed(3)), box, m: m.name, x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), f: +f.toFixed(2), g: +W.groundAt(v.x, v.z).toFixed(2) }; } gap = Math.min(gap, v.y - f); } });
    return { sink, gap, at };
  };
  // bones inside a wall: the street's boxes (whole height) or a part of the box world
  // bones whose centre is within 1 cm of a box (the limb round it is then 3 cm or more in): out; within 3 cm: W.__touch
  W.__inWall = root => {
    const out = []; W.__touch ||= new Set(); root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);   // updateMatrixWorld: a skinned mesh refreshes its bindMatrixInverse only there
    root.traverse(b => { if (!b.isBone) return; b.getWorldPosition(v);
      const rect = W.solidsNear(v.x, v.z).some(q => !q.o && v.x > q[0] + 0.03 && v.x < q[2] - 0.03 && v.z > q[1] + 0.03 && v.z < q[3] - 0.03);
      // the downed bike's own bake (a coarse hull) is left out: lying across his bike is fine; it is noted as onBike
      if (!rect && W.__bare(() => S3.pushFlat(v.x, v.z, v.y - 0.02, v.y + 0.02, 0.03, o))) W.__touch.add(b.name);
      const flat = !rect && W.__bare(() => S3.pushFlat(v.x, v.z, v.y - 0.01, v.y + 0.01, 0.01, o, fl => ((W.__solid = fl), true)));
      if (!rect && !flat && S3.pushFlat(v.x, v.z, v.y - 0.01, v.y + 0.01, 0.01, o)) (W.__onBike ||= new Set()).add(b.name);
      if (rect || flat) { out.push(b.name); const o2 = { x: 0, z: 0 }, kit = W.FALLKIT.wall(v.x, v.z, v.y - 0.03, 0.07, o2, v.y + 0.03); const q3 = { x: 0, y: 0, z: 0 }, k3 = W.FALLKIT.out3(v.x, v.y, v.z, 0.07, q3); W.__wallAt ||= { k3, q3: [q3.x, q3.y, q3.z].map(n => +n.toFixed(3)), kit, kx: +o2.x.toFixed(3), kz: +o2.z.toFixed(3), b: b.name, rect, flat: flat ? W.__solid : null, x: +v.x.toFixed(2), y: +v.y.toFixed(2), z: +v.z.toFixed(2), g: +W.groundAt(v.x, v.z).toFixed(2) }; } });
    return out;
  };
  W.__walks = () => {                 // he can walk away: the best of four ways (he may have got up facing the wall)
    let best = 0;
    for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { const p = W.H.pos.clone(); W.keys.add(k); W.step(30, 1 / 30, false); W.keys.clear(); W.step(5, 1 / 30, false); best = Math.max(best, Math.hypot(W.H.pos.x - p.x, W.H.pos.z - p.z)); if (best > 1) break; }
    return best;
  };
  // a fall watched to its end: phases in order, deepest sink, bones in walls, stills when he lies
  W.__watch = (body, root, limit, still) => {
    const ph = [], wall = new Set(); let sinkAt = null; W.__wallAt = null; W.__touch = new Set(); W.__onBike = new Set(); let sink = -1, frames = 0, stillTaken = null, lieGap = null;
    for (; frames < limit; frames++) {
      W.step(1, 1 / 30, false); const b = body();
      if (!b) break;
      if (ph.at(-1) !== b.phase) ph.push(b.phase);
      if (frames % 2 === 0) { const s = W.__sink(root()); if (s.sink > sink) { sink = s.sink; sinkAt = { ...s.at, ph: b.phase, t: +(b.t ?? 0).toFixed(2), by: +(b.y ?? 0).toFixed(2) }; } if (b.phase === 'lie') { const g = W.__sink(root(), 3, false).gap; lieGap = lieGap == null ? g : Math.min(lieGap, g); }   /* lying on anything: the bike's bake counts */ const iw = W.__inWall(root()); for (const n of iw) wall.add(n); if (iw.length && W.__wallAt && !W.__wallAt.ph) Object.assign(W.__wallAt, { ph: b.phase, t: +(b.t ?? 0).toFixed(2), by: +(b.y ?? 0).toFixed(2), bx: +(b.x ?? 0).toFixed(2), bz: +(b.z ?? 0).toFixed(2), yaw: +(b.yaw ?? 0).toFixed(2) }); }
      if (still && !stillTaken && b.phase === 'lie' && b.t > 0.4) stillTaken = still();
      if (b.phase === 'done') break;
    }
    return { ph, sink, sinkAt, wallAt: W.__wallAt, touch: [...W.__touch], onBike: [...W.__onBike], wall: [...wall], frames, still: stillTaken, lieGap };
  };
};

run(async () => {
  const keep = { }; let fails = 0;
  if (PART.includes('A') || PART.includes('B')) {
    const { page, out, R, done } = await boot('falls', { query: '&life=0' });
    await page.evaluate(([x, z]) => { window.world.teleport(x, z + window.world.town.dz); window.world.step(60, 1 / 30, false); }, SPAWN);
    await settle(page);
    await page.evaluate(KIT);
    if (PART.includes('A')) {
      // walls from the ground to over head height, a face wider than 1.4 m, approached square on along a clear 9 m run
      const T = await page.evaluate(() => {
        const W = window.world, S3 = W.solids3d, F = 16, out = [];
        for (const [key, S] of S3.sets) {
          if (key === 'inside' || key.includes(':')) continue;
          for (let k = 0; k < S.n; k++) {
            const b = S.b, o = k * F; let up = -1; for (let a = 0; a < 3; a++) if (Math.abs(b[o + 4 + a * 3]) > 0.95) up = a;
            if (up < 0) continue;
            const cx = b[o], cy = b[o + 1], cz = b[o + 2], ey = b[o + 12 + up], g = W.groundAt(cx, cz);
            if (cy - ey > g + 0.15 || cy + ey < g + 1.8) continue;
            for (let a = 0; a < 3; a++) {
              if (a === up) continue;
              const ea = b[o + 12 + a], eo = b[o + 12 + (3 - up - a)]; if (eo < 1.4) continue;
              for (const sg of [1, -1]) out.push({ fx: cx + b[o + 3 + a * 3] * sg * ea, fz: cz + b[o + 5 + a * 3] * sg * ea, dx: b[o + 3 + a * 3] * sg, dz: b[o + 5 + a * 3] * sg, g });
            }
          }
        }
        return out.sort((p, q) => ((Math.round(p.fx * 7) * 2654435761) >>> 0) % 997 - ((Math.round(q.fx * 7) * 2654435761) >>> 0) % 997);
      });
      R.expect(T.length >= WALLS.length, 'targets', `${T.length} wall faces`);
      let ti = 0;
      for (const [kind, v] of WALLS) {
        const tag = `${kind}>wall@${v}`, want = v >= 10 ? 'crash' : v >= 4 ? 'hit' : null;
        let r = null;
        for (; ti < T.length && !r; ti++) {
          r = await page.evaluate(([t, kind]) => {
            const W = window.world, S3 = W.solids3d, hx = -t.dx, hz = -t.dz, L = 9;
            const sx = t.fx - hx * L, sz = t.fz - hz * L, sy = W.groundAt(sx, sz);
            if (Math.abs(sy - t.g) > 0.3 || Math.abs(W.groundAt((sx + t.fx) / 2, (sz + t.fz) / 2) - t.g) > 0.3) return null;
            if (S3.pushFlat(sx, sz, sy + 0.2, sy + 1.8, 2.2, { x: 0, z: 0 })) return null;
            if (W.solidsNear(sx, sz).some(q => sx > q[0] - 2.2 && sx < q[2] + 2.2 && sz > q[1] - 2.2 && sz < q[3] + 2.2)) return null;
            for (const y of [0.35, 0.9]) for (const w of [-0.6, 0, 0.6]) {      // the face is the first thing met
              const hit = S3.ray({ x: sx - hz * w, y: sy + y, z: sz + hx * w }, { x: hx, y: 0, z: hz }, 14);
              if (!hit || Math.abs(hit.t - L) > 0.3) return null;
            }
            for (let d = 1; d < 4; d++) for (const s of [-1, 1]) {               // room beside the face to lie in
              const x = t.fx + t.dx * 0.6 + hz * s * d * 0.5, z = t.fz + t.dz * 0.6 - hx * s * d * 0.5; if (!W.FALLKIT.free(x, z)) return null; }
            W.unride(); W.teleport(sx, sz); W.step(2, 1 / 30, false);
            W.rideHere(kind, Math.atan2(hx, hz)); W.keys.clear(); W.step(1, 1 / 30, false);
            return { sx, sz };
          }, [T[ti], kind]);
        }
        if (!r) { R.expect(false, tag + ':start', 'no clean wall approach left'); continue; }
        const m = await page.evaluate(([v, still]) => {
          const W = window.world, t0 = performance.now(), live = W.ride.live;
          let f = 0, thrownAt = -1, wallAt = -1;
          for (; f < 120; f++) { if (wallAt < 0 && W.ride) W.ride.v = v; W.step(1, 1 / 30, false);
            if (wallAt < 0 && (W.ride?.wall >= t0 || !W.ride)) wallAt = f; if (!W.ride) { thrownAt = f; break; } if (wallAt >= 0 && f > wallAt + 20) break; }
          if (thrownAt < 0) { const on = !!W.ride; W.unride(); W.step(2, 1 / 30, false); return { thrown: false, on, wallAt }; }
          const cause = W.fall?.cause, bike = W.knock.live.find(b => b.obj === live.g), kl = W.knock.live.map(b => b.id + (b.obj === live.g ? '*' : ''));
          const shot = () => {   // the camera put by hand: 3.4 m off him on the side with the most open air, 1.6 m up, looking at his chest
            const b = W.fall, S3 = W.solids3d, o = { x: 0, z: 0 }; let best = null;
            for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; let free = 0; for (let d = 0.5; d <= 3.4; d += 0.3) { if (S3.pushFlat(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, b.y + 0.4, b.y + 1.8, 0.25, o)) break; free = d; } if (!best || free > best.free) best = { a, free }; }
            const d = Math.min(3.4, best.free), cx = b.x + Math.sin(best.a) * d, cz = b.z + Math.cos(best.a) * d;
            W.preRender = () => { W.camera.position.set(cx, b.y + 1.6, cz); W.camera.lookAt(b.x, b.y + 0.2, b.z); };
            W.step(1, 1 / 30, true); const url = W.renderer.domElement.toDataURL('image/png'); W.preRender = null; return url; };
          const w = W.__watch(() => W.fall || { phase: 'done' }, () => W.hero, 420, still ? shot : null);
          let settled = false, bs = null; for (let k = 0; k < 180 && bike && !bike.settled; k++) W.step(1, 1 / 30, false);
          if (bike) { settled = bike.settled; bs = W.__sink(bike.obj, 2); bs.onBody = W.__sinkOn(bike, 2).gap; }
          const walked = W.fall ? 0 : W.__walks();
          return { thrown: true, kl, wallAt, band: cause?.band, close: cause?.close, bike: !!bike, settled, bs, walked, ...w };
        }, [v, v === 13]);
        if (!want) { R.expect(!m.thrown && m.on, tag + ':stays-on', m.thrown ? 'thrown at a bump' : m.on ? 'still riding' : 'off the ride'); continue; }
        R.expect(m.thrown, tag + ':thrown', m.thrown ? `thrown, ${m.band} at ${m.close.toFixed(1)} m/s` : `not thrown (${JSON.stringify(m)})`);
        if (!m.thrown) continue;
        R.expect(m.band === want, tag + ':band', `${m.band}, want ${want}`);
        R.expect(['fly', 'slide', 'lie', 'up', 'done'].every(p => m.ph.includes(p)), tag + ':phases', m.ph.join(' > ') + ` in ${(m.frames / 30).toFixed(1)} s`);
        R.expect(m.sink <= 0.03, tag + ':above-ground', `deepest vertex under the floor: ${(m.sink * 100).toFixed(1)} cm`, JSON.stringify(m.sinkAt));
        R.expect(m.lieGap != null && m.lieGap <= 0.06, tag + ':on-ground', `lying, lowest point ${m.lieGap == null ? '-' : (m.lieGap * 100).toFixed(1)} cm over the floor`);
        R.expect(!m.wall.length, tag + ':clear', m.wall.length ? `bones in a wall: ${m.wall.slice(0, 6).join(', ')}` : 'no bone in a wall', JSON.stringify(m.wallAt));
        if (m.touch.length && !m.wall.length) R.warn(tag + ':touch', `bones within 3 cm of a solid: ${m.touch.slice(0, 6).join(', ')}`);
        R.expect(m.walked > 1, tag + ':walks', `walked ${m.walked.toFixed(1)} m after getting up`);
        R.expect(m.bike && m.settled, tag + ':bike', m.bike ? (m.settled ? 'the bike went down and settled' : 'the bike still moving') : 'no bike body', JSON.stringify(m.kl));
        if (m.bs) R.expect(m.bs.sink <= 0.03 && (m.bs.gap <= 0.05 || m.bs.onBody <= 0.05), tag + ':bike-rests', `bike: deepest ${(m.bs.sink * 100).toFixed(1)} cm, lowest ${(m.bs.gap * 100).toFixed(1)} cm over the floor` + (m.bs.gap > 0.05 && m.bs.onBody <= 0.05 ? ` (it lies across another downed body: ${(m.bs.onBody * 100).toFixed(1)} cm over it)` : ''), JSON.stringify(m.bs.at));
        if (m.still) keep[`${kind}-${v}-lying`] = m.still;
      }
    }
    if (PART.includes('B')) for (const h of [1.5, 3, 6]) {
      const tag = `drop@${h}`;
      const m = await page.evaluate(([h, x, z]) => {
        const W = window.world; W.unride(); W.teleport(x, z + W.town.dz); W.step(20, 1 / 30, false);
        W.H.pos.y += h; W.H.onGround = false; W.H.vy = 0; W.H.fallTop = null;
        let landed = false, crouch = false, f = 0;
        for (; f < 90; f++) { W.step(1, 1 / 30, false); if (W.land) crouch = true; if (W.H.onGround || W.fall) { landed = true; if (f > 2 && (W.fall || W.land || W.H.onGround)) break; } }
        const down = !!W.fall, w = down ? W.__watch(() => W.fall || { phase: 'done' }, () => W.hero, 300) : null;
        W.step(20, 1 / 30, false);
        const s = W.__sink(W.hero), walked = W.fall ? 0 : W.__walks();
        return { landed, crouch, down, w, s, walked };
      }, [h, ...SPAWN]);
      R.expect(m.landed, tag + ':lands', m.landed ? 'landed' : 'still in the air');
      if (h < 2.5) R.expect(m.crouch && !m.down, tag + ':crouch', m.down ? 'went down from 1.5 m' : m.crouch ? 'the landing crouch' : 'no landing at all');
      else {
        R.expect(m.down && m.w.ph.includes('lie') && m.w.ph.includes('done'), tag + ':down', m.down ? m.w.ph.join(' > ') : 'stayed up');
        if (m.w) { R.expect(m.w.sink <= 0.03, tag + ':above-ground', `deepest vertex under the floor: ${(m.w.sink * 100).toFixed(1)} cm`); R.expect(!m.w.wall.length, tag + ':clear', m.w.wall.join(', ') || 'no bone in a wall'); }
      }
      R.expect(m.s.sink <= 0.03, tag + ':stands', `standing after: deepest ${(m.s.sink * 100).toFixed(1)} cm`);
      R.expect(m.walked > 1, tag + ':walks', `walked ${m.walked.toFixed(1)} m`);
    }
    for (const [k, d] of Object.entries(keep)) fs.writeFileSync(`${out}/${k}.png`, Buffer.from(d.split(',')[1], 'base64'));
    fails += await done();
  }

  if (PART.includes('C')) {
    const { page, out, R, done } = await boot('falls-c');
    await page.evaluate(KIT);
    const spot = await page.evaluate(() => {
      const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z);
      for (let rr = 0; rr <= 8; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== rr) continue;
        const e = T.index.get(i + ',' + j); if (!e) continue;
        for (const k of e.roads) { const Rd = T.roads[k]; if (['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || Rd.total < 80) continue;
          const [ax, az] = Rd.pts[0], [bx, bz] = Rd.pts[1], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(0.5, 40 / L);
          return { x: ax + (bx - ax) * t, z: az + (bz - az) * t }; } }
      return null; });
    R.expect(!!spot, 'road', spot ? 'a town road' : 'no town road near the spawn');
    let got = 0;
    if (spot) for (let tries = 0; tries < 6 && got < 2; tries++) {
      await page.evaluate(s => { const W = window.world; W.unride(); W.teleport(s.x, s.z); W.step(240, 1 / 30, false); }, spot);
      const m = await page.evaluate(() => {
        const W = window.world, TL = W.townLife;
        const all = TL.bodies(W.H.pos.x, W.H.pos.z, 120).filter(b => b.T && b.c.two && b.c.rider);
        if (!all.length) return { skip: 'no two-wheeler near' };
        all.sort((p, q) => Math.hypot(p.x - W.H.pos.x, p.z - W.H.pos.z) - Math.hypot(q.x - W.H.pos.x, q.z - W.H.pos.z));
        const b = all[0], c = b.c; c.hit = { t: 999, va: 0, vl: 0 }; c.v = 0;
        const held = TL.bodies(b.x, b.z, 30).filter(q => q.c !== c && !q.c.hit); for (const q of held) { q.c.hit = { t: 999, va: 0, vl: 0 }; q.c.v = 0; }
        W.step(3, 1 / 30, false);
        const P = { x: c.m.position.x, z: c.m.position.z, h: c.m.rotation.y }, rt = [Math.cos(P.h), -Math.sin(P.h)];
        let sx = null, sz, h;
        for (const sg of [1, -1]) { const x = P.x + sg * rt[0] * 7.5, z = P.z + sg * rt[1] * 7.5, y = W.groundAt(x, z);
          if (W.solidsNear(x, z).some(q => !q.o && x > q[0] - 2.4 && x < q[2] + 2.4 && z > q[1] - 2.4 && z < q[3] + 2.4) || W.solids3d.pushFlat(x, z, y + 0.3, y + 1.5, 2.4, { x: 0, z: 0 })) continue;
          sx = x; sz = z; h = Math.atan2(-sg * rt[0], -sg * rt[1]); break; }
        if (sx == null) { for (const q of held) q.c.hit = { t: 0.01, va: 0, vl: 0 }; c.hit = { t: 0.01, va: 0, vl: 0 }; return { skip: 'no clear side' }; }
        const rider = c.rider, n0 = TL.thrown.length;
        W.teleport(sx, sz); W.rideHere('sedan', h); W.keys.clear();
        let f = 0; for (; f < 90 && !c.down; f++) { W.ride.v = 9; W.step(1, 1 / 30, false); }
        for (const q of held) q.c.hit = { t: 0.01, va: 0, vl: 0 };
        if (!c.down) { W.unride(); return { skip: 'never went down', f, hit: !!c.hit, near: Math.hypot(W.ride?.live.g.position.x - P.x, W.ride?.live.g.position.z - P.z) }; }
        W.ride.v = 0; W.unride(); W.step(1, 1 / 30, false);
        const th = TL.thrown.find(t => t.rd === rider), bike = W.knock.live.find(k => k.obj === c.m);
        const w = th ? W.__watch(() => th.b, () => rider.g, 420) : null;
        let settled = false; for (let k = 0; k < 120 && bike && !bike.settled; k++) W.step(1, 1 / 30, false); settled = !!bike?.settled;
        const bs = bike ? W.__sink(bike.obj, 2) : null; if (bs) bs.onBody = W.__sinkOn(bike, 2).gap;   // the same with the other downed bodies' shapes: lying across another is resting
        return { thrown: !!th, n: TL.thrown.length - n0, w, bike: !!bike, settled, bs, onBike: rider.g.parent === c.m };
      });
      if (m.skip) { R.warn('car>rider', m.skip + (m.f != null ? ` ${JSON.stringify(m)}` : '')); continue; }
      got++; const tag = `car>rider#${got}`;
      R.expect(m.thrown && !m.onBike, tag + ':thrown', m.thrown ? 'the rider is thrown off' : 'the rider stayed on');
      if (m.w) {
        R.expect(['lie', 'up', 'done'].every(p => m.w.ph.includes(p)), tag + ':phases', m.w.ph.join(' > '));
        R.expect(m.w.sink <= 0.03, tag + ':above-ground', `deepest vertex under the floor: ${(m.w.sink * 100).toFixed(1)} cm`, JSON.stringify(m.w.sinkAt));
        R.expect(!m.w.wall.length, tag + ':clear', m.w.wall.length ? `bones in a wall: ${m.w.wall.slice(0, 6).join(', ')}` : 'no bone in a wall', JSON.stringify(m.w.wallAt));
        if (m.w.touch.length && !m.w.wall.length) R.warn(tag + ':touch', `bones within 3 cm of a solid: ${m.w.touch.slice(0, 6).join(', ')}`);
      }
      R.expect(m.bike && m.settled, tag + ':bike', m.bike ? (m.settled ? 'the bike went down and settled' : 'still moving') : 'no bike body');
      if (m.bs) R.expect(m.bs.sink <= 0.03 && (m.bs.gap <= 0.05 || m.bs.onBody <= 0.05), tag + ':bike-rests', `bike: deepest ${(m.bs.sink * 100).toFixed(1)} cm, lowest ${(m.bs.gap * 100).toFixed(1)} cm over the floor` + (m.bs.gap > 0.05 && m.bs.onBody <= 0.05 ? ` (it lies across another downed body: ${(m.bs.onBody * 100).toFixed(1)} cm over it)` : ''), JSON.stringify(m.bs.at));
    }
    R.expect(got >= 1, 'car>rider:runs', `${got} runs`);
    fails += await done();
  }
  return fails;
});
