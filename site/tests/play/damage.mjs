// Plan 25 C5 gate (played): his car driven into the town's walls, square on at 1, 3, 6, 11 and 16 m/s and at 40 degrees
// at 10, with town life off (nothing else takes part). Every panel vertex is read in the car's own frame before and
// after, so the dent is measured, not looked at.
// Bars: under 1 m/s past the wall's share nothing moves; past it a dent at the struck spot on the struck face, as deep as
// the closing speed says (2 cm a m/s past 1, the crumple jitter 0.75-1.25), nothing past its reach moves, no two
// vertices that were one come apart (no seams), the dent is still there after he gets out. A lamp goes out from 5 cm,
// the windscreen cracks from 9 m/s, a crash (10 m/s) smokes and stalls: no drive for 2.5 s, then it goes again.
// Stills before and after (front three-quarter) go to build-cache/review/play/damage/.
//   node tests/play/damage.mjs [--kind=sedan]
import { boot, settle, SPAWN } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
import fs from 'node:fs';

const KIND = arg('kind') || 'sedan';
const RUNS = [[1, 0], [3, 0], [6, 0], [11, 0], [16, 0], [10, 40]];
const DEPTH = c => Math.min(0.4, 0.02 * Math.max(0, c - 1)), REACH = c => Math.min(0.85, 0.28 + 0.035 * c);

run(async () => {
  const { page, out, R, done } = await boot('damage', { query: '&life=0' });
  await page.evaluate(([x, z]) => { window.world.teleport(x, z + window.world.town.dz); window.world.step(60, 1 / 30, false); }, SPAWN);
  await settle(page);
  // targets: walls from the ground to over the roof, a face wider than the car, approached along a clear line 9 m out
  const T = await page.evaluate(() => {
    const W = window.world, S3 = W.solids3d, F = 16, out = [], tmp = { x: 0, z: 0 };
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
          for (const sg of [1, -1]) {
            const dx = b[o + 3 + a * 3] * sg, dz = b[o + 5 + a * 3] * sg, fx = cx + dx * ea, fz = cz + dz * ea;
            out.push({ key, k, fx, fz, dx, dz, eo, g });
          }
        }
      }
    }
    out.sort((p, q) => ((p.k * 2654435761) >>> 0) % 997 - ((q.k * 2654435761) >>> 0) % 997);
    return out;
  });
  R.expect(T.length >= RUNS.length, 'targets', `${T.length} wall faces`);
  let ti = 0;
  for (const [v, ang] of RUNS) {
    const tag = `wall@${v}${ang ? '/' + ang : ''}`;
    let r = null;
    for (; ti < T.length && !r; ti++) {
      r = await page.evaluate(async ([t, v, ang, kind]) => {
        const W = window.world, S3 = W.solids3d, a = ang * Math.PI / 180;
        // heading: into the face (-d), turned by ang; start 9 m back along that heading from the face's middle
        const ix = -t.dx, iz = -t.dz, hx = ix * Math.cos(a) - iz * Math.sin(a), hz = ix * Math.sin(a) + iz * Math.cos(a), L = 9;
        const sx = t.fx - hx * L, sz = t.fz - hz * L, sy = W.groundAt(sx, sz);
        if (Math.abs(sy - t.g) > 0.3 || Math.abs(W.groundAt((sx + t.fx) / 2, (sz + t.fz) / 2) - t.g) > 0.3) return null;   // flat run in
        if (S3.pushFlat(sx, sz, sy + 0.2, sy + 1.8, 2.6, { x: 0, z: 0 })) return null;
        if (W.solidsNear(sx, sz).some(q => sx > q[0] - 2.6 && sx < q[2] + 2.6 && sz > q[1] - 2.6 && sz < q[3] + 2.6)) return null;
        for (const y of [0.35, 0.9]) for (const w of [-1, 0, 1]) {            // the face is the first thing met, the whole width
          const hit = S3.ray({ x: sx - hz * w, y: sy + y, z: sz + hx * w }, { x: hx, y: 0, z: hz }, 14);
          const flat = L - w * (-hz * t.dx + hx * t.dz) / (hx * t.dx + hz * t.dz);   // where a flat wall would be on this line
          if (!hit || Math.abs(hit.t - flat) > 0.3) return null;               // a pipe, a step in the wall or a corner would take the blow at its own angle
        }
        W.unride(); W.teleport(sx, sz); W.step(2, 1 / 30, false);
        const h = Math.atan2(hx, hz), live = W.rideHere(kind, h); W.keys.clear(); W.step(1, 1 / 30, false);
        return { sx, sz, h, ok: true };
      }, [T[ti], v, ang, KIND]);
    }
    if (!r) { R.expect(false, tag + ':start', 'no clean wall approach left'); continue; }
    const m = await page.evaluate(async ([v, DEP, REA]) => {
      const W = window.world, live = W.ride.live, g = live.g, THREE = W.THREE, DEPTH = new Function('return ' + DEP)(), REACH = new Function('return ' + REA)();
      const meshes = []; g.traverse(o => { if (!o.isMesh || o.name === 'smoke' || o.name === 'lamp out' || o.name === 'door hole') return; for (let p = o; p && p !== g; p = p.parent) if (p === W.hero || p.userData.wheel || p.userData.cabin || p.name === 'door') return; meshes.push(o); });   // the door swings when he gets out: not a panel the hit moved
      const snap = () => { g.updateMatrixWorld(true); const iv = g.matrixWorld.clone().invert(), M = new THREE.Matrix4(), e = new THREE.Vector3();
        return meshes.map(m => { M.multiplyMatrices(iv, m.matrixWorld); const P = m.geometry.attributes.position, A = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { e.fromBufferAttribute(P, i).applyMatrix4(M); A[i * 3] = e.x; A[i * 3 + 1] = e.y; A[i * 3 + 2] = e.z; } return A; }); };
      // the steering wheel turns with the steer and the driver's door is shut: both stay put while he drives straight
      // stills (the 11 m/s run): the canvas the frame it is drawn, a front three-quarter view a little above the bonnet
      const stills = {}, still = k => { if (v !== 11) return; W.cam.yaw = W.ride.h + Math.PI * 0.2; W.cam.pitch = 0.2; W.cam.dist = W.cam.want = 5.5; W.step(1, 1 / 30, true); stills[k] = W.renderer.domElement.toDataURL('image/png'); };
      still('before-11'); still('before-11');
      const pre = snap(), t0 = performance.now();
      let hitF = -1, f = 0, vmaxStall = -1e9, vminStall = 1e9, stallSeen = 0, back = 0;
      for (const end = Math.max(120, Math.ceil(330 / v)); f < end; f++) { if (hitF < 0) W.ride.v = v; W.step(1, 1 / 30, false); if (hitF < 0 && W.ride.wall >= t0) hitF = f; if (hitF >= 0 && f > hitF + 12) break; }
      const D = g.userData.damage, rec = D?.dents[0] || null, post = snap();
      still('after-11');
      // per vertex: how far it moved, and the pre position's distance to the struck spot
      let near = 0, far = 0, most = 0, seams = 0, nv = 0;
      if (rec) for (let mi = 0; mi < meshes.length; mi++) {
        const A = pre[mi], B = post[mi]; if (A.length !== B.length) continue;
        const key = new Map();
        for (let i = 0; i < A.length; i += 3) {
          const d = Math.hypot(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2]), dx = A[i] - rec.at.x, dy = (A[i + 1] - rec.at.y) * 1.4, dz = A[i + 2] - rec.at.z, r = Math.hypot(dx, dy, dz);
          nv++; most = Math.max(most, d); if (r < 0.3) near = Math.max(near, d); if (r > REACH(rec.close) + 0.05) far = Math.max(far, d);
          const k = `${A[i].toFixed(4)},${A[i + 1].toFixed(4)},${A[i + 2].toFixed(4)}`, was = key.get(k);
          if (!was) key.set(k, [B[i], B[i + 1], B[i + 2]]); else if (Math.hypot(was[0] - B[i], was[1] - B[i + 1], was[2] - B[i + 2]) > 2e-4) seams++;
        }
      }
      const lamps = [...(D?.lamps || [])], cracked = !!D?.cracked, screenMap = !!g.getObjectByName('car screen')?.material?.map;
      // the engine: hold reverse through the stall (no drive), then on (it backs away)
      W.keys.add('KeyS'); const v0 = W.ride.v;
      for (let k = 0; k < 60; k++) { W.step(1, 1 / 30, false); if (W.ride.stall > 0) { stallSeen++; vminStall = Math.min(vminStall, W.ride.v); vmaxStall = Math.max(vmaxStall, W.ride.v); } }
      const smoke = W.scene.children.filter(o => o.name === 'smoke').length, smoking = W.smoke.cars.has(g);
      still('after-11-smoke');
      for (let k = 0; k < 40; k++) { W.step(1, 1 / 30, false); back = Math.min(back, W.ride.v); }
      W.keys.clear();
      // kept: out of the car, a few seconds on, the struck spot is where the hit left it
      const keepAt = snap(); W.unride(); W.step(60, 1 / 30, false); const later = snap();
      let drift = 0, dname = ''; for (let mi = 0; mi < meshes.length; mi++) { const A = keepAt[mi], B = later[mi]; if (A.length !== B.length) continue; for (let i = 0; i < A.length; i += 3) { const d = Math.hypot(B[i] - A[i], B[i + 1] - A[i + 1], B[i + 2] - A[i + 2]); if (d > drift) { drift = d; dname = (meshes[mi].name || '?') + '<' + (meshes[mi].parent?.name || '?') + '<' + (meshes[mi].parent?.parent?.name || '?'); } } }
      return { hitF, rec: rec && { at: rec.at.toArray(), n: rec.n.toArray(), depth: rec.depth, close: rec.close, moved: rec.moved }, dents: D?.dents.length || 0, near, far, most, seams, nv, lamps, cracked, screenMap, smoke, smoking,
        stallSeen, v0, vminStall, vmaxStall, back, drift, dname, box: D?.box, still: !!g.parent, stills };
    }, [v, DEPTH.toString(), REACH.toString()]);
    if (m.hitF < 0) { R.expect(false, tag + ':contact', 'never met the wall'); continue; }
    if (v < 1.5) { R.expect(m.dents === 0 && m.most < 1e-4, tag + ':none', `${m.dents} dents, most moved ${(m.most * 1000).toFixed(1)} mm`); continue; }
    const want = v * Math.cos(ang * Math.PI / 180), d = m.rec;
    if (!d) { R.expect(false, tag + ':dent', `no dent (closing about ${want.toFixed(1)} m/s)`); continue; }
    R.expect(Math.abs(d.close - want) <= Math.max(0.15 * want, 0.4), tag + ':close', `the blow taken ${d.close.toFixed(2)} m/s, the run says ${want.toFixed(2)}`);
    R.expect(Math.abs(d.depth - DEPTH(d.close)) < 1e-6 && m.near >= 0.6 * d.depth && m.most <= 1.25 * d.depth + 1e-4, tag + ':depth', `dent ${(d.depth * 100).toFixed(1)} cm: at the spot ${(m.near * 100).toFixed(1)} cm, most anywhere ${(m.most * 100).toFixed(1)} cm`);
    R.expect(m.far < 1e-3, tag + ':local', `past its ${REACH(d.close).toFixed(2)} m reach the most any vertex moved: ${(m.far * 1000).toFixed(2)} mm`);
    R.expect(m.seams === 0, tag + ':seams', `${m.seams} split vertices of ${m.nv}`);
    R.expect(d.n[2] < -0.6 && d.at[2] > m.box.zc + m.box.hl * 0.85 && (!ang || Math.abs(d.at[0]) > m.box.hw * 0.6), tag + ':where', `struck at ${d.at.map(x => x.toFixed(2))} (front face z ${(m.box.zc + m.box.hl).toFixed(2)}, half width ${m.box.hw.toFixed(2)}), blow ${d.n.map(x => x.toFixed(2))}`);
    R.expect((d.depth >= 0.05) === (m.lamps.length > 0), tag + ':lamp', `${m.lamps.length ? 'out: ' + m.lamps.join(' ') : 'all lit'} at ${(d.depth * 100).toFixed(1)} cm`);
    R.expect((d.close >= 9) === (m.cracked && m.screenMap), tag + ':glass', m.cracked ? 'windscreen cracked' : 'windscreen whole');
    const crash = d.close >= 10;
    R.expect(crash === (m.smoking && m.smoke > 3), tag + ':smoke', `${m.smoke} puffs, ${m.smoking ? 'smoking' : 'none'}`);
    if (crash) R.expect(m.stallSeen >= 50 && m.vminStall >= Math.min(m.v0, 0) - 0.05 && m.back < -0.8, tag + ':stall', `stalled ${m.stallSeen} frames, reverse held: speed ${m.vminStall.toFixed(2)}..${m.vmaxStall.toFixed(2)} (from ${m.v0.toFixed(2)}), after ${m.back.toFixed(2)} m/s`);
    else R.expect(m.stallSeen === 0, tag + ':no-stall', `${m.stallSeen} stalled frames`);
    R.expect(m.drift < 1e-5, tag + ':kept', `out of the car 2 s later, the most a vertex moved: ${(m.drift * 1000).toFixed(3)} mm ${m.drift > 1e-5 ? m.dname : ''}`);
    for (const [k, url] of Object.entries(m.stills || {})) fs.writeFileSync(`${out}/${k}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  return done();
});
