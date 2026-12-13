// Plan 23 A4 / plan 24 M2 gate (played): stairs, kerbs and doorways in the browser. On an open patch near the spawn a
// flight is built in the box world (drawn and solid), he walks and runs it up and down with W held (Shift for the run),
// as the owner does, and every frame is watched:
//   flights: standard (0.17 rise, 0.28 tread), steep Indian (0.19 / 0.25), a 2 m landing at the top
//   a kerb 0.15 m, a doorway 0.9 m wide in a wall
// Bars (fail): he gets to the top (or through) in time; never stuck (no headway for 1 s); his body never inside a solid
// (bodyFree each frame); no foot bone inside a step (3 cm ball). Reported (warn, the M2 work): the biggest one-frame lift
// of his feet (a snap up each tread where GTA's foot IK lifts smoothly) and his pace on the flight against the flat.
// Stills: from behind (W walks by the camera), three moments of each walk up, to build-cache/review/play/stairs/.
//   node tests/play/stairs.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('stairs');
  const soft = (c, g, m) => c ? R.ok(g, m) : R.warn(g, m);    // reported, not failed: the M2 foot-IK work
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // an open, flat 12 x 16 m patch near him (as climb.mjs)
  const spot = await page.evaluate(() => {
    const W = window.world, h = W.H.pos, S3 = W.solids3d, o = { x: 0, z: 0 }, g = (x, z) => W.groundAt(x, z);
    for (let r = 4; r < 90; r += 2) for (let a = 0; a < 24; a++) {
      const cx = h.x + Math.cos(a / 24 * Math.PI * 2) * r, cz = h.z + Math.sin(a / 24 * Math.PI * 2) * r, g0 = g(cx, cz);
      let ok = true;
      for (let i = -6; i <= 6 && ok; i++) for (let j = -8; j <= 8 && ok; j++) {
        const x = cx + i, z = cz + j;
        if (Math.abs(g(x, z) - g0) > 0.06 || S3.pushFlat(x, z, g0 + 0.05, g0 + 2.6, 0.5, o)) ok = false;
        else if (W.solidsNear(x, z).some(q => !q.o && x > q[0] - 0.5 && x < q[2] + 0.5 && z > q[1] - 0.5 && z < q[3] + 0.5)) ok = false;
      }
      if (ok) return { x: cx, z: cz, y: g0 };
    }
    return null;
  });
  R.expect(!!spot, 'spot', spot ? `open patch at ${spot.x.toFixed(1)},${spot.z.toFixed(1)}` : 'no open patch near the spawn');
  if (!spot) return done();

  // flat pace first: 3 s of walk and of run on the patch, metres per second
  const flat = await page.evaluate(s => { const W = window.world, out = {};
    for (const [k, run] of [['walk', false], ['run', true]]) { W.clearBlocks(); W.teleport(s.x, s.z - 6); W.H.yaw = 0; W.cam.yaw = Math.PI; W.step(6, 1 / 30, false);
      W.keys.add('KeyW'); if (run) W.keys.add('ShiftLeft'); W.step(20, 1 / 30, false); const z0 = W.H.pos.z; W.step(60, 1 / 30, false); out[k] = (W.H.pos.z - z0) / 2; W.keys.clear(); W.step(10, 1 / 30, false); }
    return out; }, spot);
  R.expect(flat.walk > 0.8, 'flat', `flat pace: walk ${flat.walk.toFixed(2)} m/s, run ${flat.run.toFixed(2)} m/s`);

  const CASES = [
    { id: 'flight-std', kind: 'flight', rise: 0.17, tread: 0.28, n: 12, w: 1.6 },
    { id: 'flight-steep', kind: 'flight', rise: 0.19, tread: 0.25, n: 14, w: 1.2 },
    { id: 'kerb', kind: 'flight', rise: 0.15, tread: 3, n: 1, w: 4 },
    { id: 'doorway', kind: 'door', gap: 0.9 },
  ];
  // the flight's blocks: tread k is a solid step from the ground to (k+1)*rise, then a 2 m landing at the top
  const build = (C, s) => page.evaluate((C, s) => { const W = window.world; W.clearBlocks(); const z0 = s.z - 2;
    if (C.kind === 'door') { const side = (4 - C.gap) / 2; W.addBlock('wl', s.x - C.gap / 2 - side / 2, z0, side, 0.23, 2.4); W.addBlock('wr', s.x + C.gap / 2 + side / 2, z0, side, 0.23, 2.4); W.addBlock('lintel', s.x, z0, C.gap + 0.2, 0.23, 0.35, 0, W.groundAt(s.x, z0) + 2.1); return { top: s.y, far: z0 + 2.5 }; }
    for (let k = 0; k < C.n; k++) W.addBlock('t' + k, s.x, z0 + k * C.tread + C.tread / 2, C.w, C.tread, (k + 1) * C.rise);
    const top = W.addBlock('land', s.x, z0 + C.n * C.tread + 1, C.w, 2, C.n * C.rise).top;
    return { top, far: z0 + C.n * C.tread + 1.4, z0, span: [z0, z0 + C.n * C.tread] }; }, C, s);

  // walk (or run) toward +z (up) or -z (down) until he passes `far` or 12 s go by; watch every frame
  // span: [z at the first tread, z at the top tread's far edge]: the pace is timed over the flight alone (the run-up and
  // the landing at full speed made a run read 68 % of the flat)
  const walk = (dir, run, far, still, span = null) => page.evaluate(async ([dir, run, far, still, span]) => {
    const W = window.world, S3 = W.solids3d, o = { x: 0, y: 0, z: 0 }, v = new W.THREE.Vector3();
    W.H.yaw = dir > 0 ? 0 : Math.PI; W.cam.yaw = dir > 0 ? Math.PI : 0; W.keys.add('KeyW'); if (run) W.keys.add('ShiftLeft');
    let frames = 0, inBody = 0, feetIn = [], maxLift = 0, lastY = W.H.pos.y, best = W.H.pos.z * dir, idle = 0, stuck = false, landClip = false;
    const z0 = W.H.pos.z, y0 = W.H.pos.y; let fIn = -1, fOut = -1;
    while (frames < 360) {
      W.cam.yaw = still ? Math.PI / 2 : (dir > 0 ? Math.PI : 0); W.step(1, 1 / 30, false); frames++;
      const p = W.H.pos; maxLift = Math.max(maxLift, p.y - lastY); lastY = p.y; if (W.land) landClip = true;
      if (!W.bodyFreeHere()) inBody++;
      W.hero.updateWorldMatrix(true, true);
      for (const n of ['footL', 'footR']) { const b = W.boneOf(n); if (b) { b.getWorldPosition(v); v.y += 0.04; if (S3.push(v, 0.03, o) && feetIn.length < 6) feetIn.push(`${n} f${frames} ${(Math.hypot(o.x, o.y, o.z) * 100).toFixed(1)} cm`); } }
      if (span) { if (fIn < 0 && p.z >= span[0]) fIn = frames; if (fOut < 0 && p.z >= span[1]) fOut = frames; }
      if (p.z * dir > best + 0.02) { best = p.z * dir; idle = 0; } else if (++idle > 30) { stuck = true; break; }
      if (p.z * dir > far * dir) break;
    }
    W.keys.clear(); W.step(8, 1 / 30, false);
    return { frames, inBody, feetIn, maxLift, stuck, landClip, pace: span && fIn >= 0 && fOut > fIn ? (span[1] - span[0]) / ((fOut - fIn) / 30) : Math.abs(W.H.pos.z - z0) / (frames / 30), dy: W.H.pos.y - y0, y: W.H.pos.y };
  }, [dir, run, far, still, span]);

  for (const C of CASES) {
    const B = await build(C, spot);
    for (const run of [false, true]) {
      const gait = run ? 'run' : 'walk', tag = `${C.id}:${gait}`;
      await page.evaluate(s => { const W = window.world; W.teleport(s.x, s.z - 4); W.H.yaw = 0; W.step(6, 1 / 30, false); }, spot);
      const up = await walk(1, run, B.far, false, C.kind === 'flight' && C.n > 1 ? B.span : null);
      const topOk = C.kind === 'door' ? !up.stuck : Math.abs(up.y - B.top) < 0.08;
      R.expect(topOk && !up.stuck, tag + ':up', `${C.kind === 'door' ? 'through' : 'up'} in ${(up.frames / 30).toFixed(1)} s, ended y ${up.y.toFixed(2)}${C.kind === 'door' ? '' : ` (top ${B.top.toFixed(2)})`}${up.stuck ? ', STUCK' : ''}`);
      R.expect(up.inBody === 0, tag + ':body', `${up.inBody} frames with his body inside a solid`);
      { const deep = up.feetIn.some(t => parseFloat(t.split(' ').at(-2)) > 5); if (deep) R.fail(tag + ':feet', 'a foot over 5 cm into a step: ' + up.feetIn.join('; ')); else soft(up.feetIn.length === 0, tag + ':feet', `${up.feetIn.length} foot frames up to 5 cm into a tread (toes on the nosing; foot IK is M2)` + (up.feetIn.length ? ': ' + up.feetIn.join('; ') : '')); }
      if (C.kind === 'flight') {
        const fp = flat[gait], ratio = up.pace / fp;
        soft(up.maxLift < 0.09, tag + ':lift', `biggest one-frame lift ${(up.maxLift * 100).toFixed(1)} cm (a snap per tread above 9 cm; GTA eases the body up with foot IK)`);
        if (C.n > 1) soft(ratio > 0.3 && ratio < 0.6, tag + ':pace', `pace up ${up.pace.toFixed(2)} m/s = ${(ratio * 100).toFixed(0)} % of the flat (Fujiyama and Tyler 2004: 37-54 % on 152-185 mm risers, walking and hurrying)`);
        // and down again: from the landing back to the ground, no landing clip on a flight
        const dn = await walk(-1, run, spot.z - 4, false);
        R.expect(!dn.stuck && Math.abs(dn.y - spot.y) < 0.1, tag + ':down', `down in ${(dn.frames / 30).toFixed(1)} s, ended y ${dn.y.toFixed(2)}${dn.stuck ? ', STUCK' : ''}`);
        R.expect(dn.inBody === 0, tag + ':down-body', `${dn.inBody} body frames inside a solid going down`); soft(dn.feetIn.length === 0, tag + ':down-feet', `${dn.feetIn.length} foot frames into a tread going down` + (dn.feetIn.length ? ': ' + dn.feetIn.join('; ') : ''));
        soft(!dn.landClip, tag + ':down-land', dn.landClip ? 'the fall-landing clip played going down a flight' : 'no fall-landing clip going down');
      }
    }
    // stills: walk up again, the camera to the side, three moments
    if (C.kind === 'flight' && C.n > 1) {
      await page.evaluate(s => { const W = window.world; W.teleport(s.x, s.z - 4); W.H.yaw = 0; W.step(6, 1 / 30, false); W.keys.add('KeyW'); }, spot);
      for (const [i, n] of [30, 60, 95].entries()) {
        await page.evaluate(n => { const W = window.world; for (let k = 0; k < n - (window.__sn || 0); k++) { W.cam.yaw = Math.PI; W.cam.pitch = 0.32; W.step(1, 1 / 30, k > n - (window.__sn || 0) - 4); } window.__sn = n; }, n);
        await page.screenshot({ path: `${out}/${C.id}-${i}.png` });
      }
      await page.evaluate(() => { window.__sn = 0; window.world.keys.clear(); });
    }
  }
  await page.evaluate(() => window.world.clearBlocks());
  return done();
});
