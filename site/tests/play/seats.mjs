// Plan 24 V1 gate (played): seats. Every car kind is put on an open patch by him, and he gets out by the driver's door
// and back in again with E, as the owner does; every frame is watched.
// Bars (fail):
//   in and out finish (the door plan runs to its end), the door opens to its full swing and ends shut
//   seated and driving: his head under the roof (2 cm), his knees and feet inside the body's sides, his hands on the
//   wheel's rim within 2 cm (the wrist bones on the IK targets)
//   no frame jumps him more than 15 cm (no cut), and out ends with him free of every solid, beside the shut door
// Reported (warn): his feet on the pedals within 5 cm; the time in and out against GTA's 2-3 s.
// Stills (build-cache/review/play/seats/): the sedan in five moments of getting in, then each kind driving, seen from
// its driver's side front three-quarter, and a town car with its driver.
//   node tests/play/seats.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

const KINDS = ['hatch', 'sedan', 'wagon', 'coupe', 'suv', 'pickup', 'van', 'kei', 'taxi'];

run(async () => {
  const { page, out, R, done } = await boot('seats');
  const soft = (c, g, m) => c ? R.ok(g, m) : R.warn(g, m);
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  const spot = await page.evaluate(() => {                 // an open, flat 14 x 14 m patch (as stairs.mjs)
    const W = window.world, h = W.H.pos, S3 = W.solids3d, o = { x: 0, z: 0 }, g = (x, z) => W.groundAt(x, z);
    for (let r = 4; r < 90; r += 2) for (let a = 0; a < 24; a++) {
      const cx = h.x + Math.cos(a / 24 * Math.PI * 2) * r, cz = h.z + Math.sin(a / 24 * Math.PI * 2) * r, g0 = g(cx, cz);
      let ok = true;
      for (let i = -7; i <= 7 && ok; i++) for (let j = -7; j <= 7 && ok; j++) {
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

  // one car: in it (rideHere), out by E, in again by E; watch every frame of both, measure the seated pose after
  const cycle = (kind, stills) => page.evaluate(async ([kind, s, stills]) => {
    const W = window.world, T = W.THREE, v = new T.Vector3(), w = new T.Vector3(), shots = [];
    W.teleport(s.x, s.z); W.H.yaw = 0; W.step(4, 1 / 30, false);
    const live = W.rideHere(kind, 0.3); W.step(6, 1 / 30, false);
    const g = live.g, hero = W.hero, res = { kind, ok: true, notes: [] };
    if (!live.doorSet) return { kind, ok: false, notes: ['no door on this car'] };
    const B = n => W.boneOf(n);
    // the seated / driving pose against the car: head under the roof, knees and feet inside the sides, hands on the rim
    const pose = () => {
      g.updateWorldMatrix(true, true); hero.updateWorldMatrix(true, true);
      const q = {}, loc = n => { const b = B(n); if (!b) return null; b.getWorldPosition(v); return g.worldToLocal(v.clone()); };
      const head = loc('head');
      let top = -9, tz = 0; hero.traverse(m => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position; if (!p) return;   // the top of his hair, off the skinned mesh
        for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); if (m.isSkinnedMesh) m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); g.worldToLocal(v); if (v.y > top) { top = v.y; tz = v.z; } } });
      q.headTop = top; q.roof = live.roofAt ? live.roofAt(tz) : null;
      q.side = Math.max(...['shinL', 'shinR', 'footL', 'footR'].map(n => Math.abs(loc(n)?.x ?? 0))); q.half = live.wid / 2;
      const wm = live.wheelMesh; wm.updateWorldMatrix(true, false);
      q.hand = Math.max(...['L', 'R'].map((sd, i) => { B('hand' + sd).getWorldPosition(v); return v.distanceTo(wm.localToWorld(w.set(...live.grips[i]))); }));
      q.foot = Math.max(...['L', 'R'].map((sd, i) => { B('foot' + sd).getWorldPosition(v); g.worldToLocal(v); return Math.hypot(v.x - live.pedals[i][0], v.z - live.pedals[i][2]); }));   // over the pedal (the ankle stands its own height above the sole)
      return q;
    };
    res.drive = pose();
    // watch one door run (dir out or in) to its end
    const watch = async (tag, shootAt) => {
      let f = 0, jump = 0, open = 0, last = hero.getWorldPosition(new T.Vector3()), phases = new Set();
      while (f < 300) {
        W.step(1, 1 / 30, false); f++;
        const p = hero.getWorldPosition(new T.Vector3()); jump = Math.max(jump, p.distanceTo(last)); last = p;
        if (live.doorG) open = Math.max(open, -live.doorG.rotation.y);
        const d = W.ride?.door; if (d) { let t = d.t, i = 0; const o = d.dir > 0 ? d.plan : [...d.plan].reverse().filter(q => q[0] !== 'walk'); while (i < o.length - 1 && t > o[i][1]) { t -= o[i][1]; i++; } phases.add(o[i][0]);
          if (shootAt && shootAt.includes(o[i][0]) && !shots.includes(o[i][0]) && t > o[i][1] * 0.6) { shots.push(o[i][0]); W.step(1, 1 / 30, true); await window.__shot?.(tag + '-' + o[i][0]); } }
        if (!W.ride?.door && f > 2) break;
      }
      return { frames: f, jump, open, shut: live.doorG ? Math.abs(live.doorG.rotation.y) < 0.01 : true, phases: [...phases] };
    };
    W.keys.clear(); W.key('KeyE');
    res.out = await watch('out', null);
    res.outRide = !!W.ride; res.free = W.bodyFreeHere();
    { const p = hero.getWorldPosition(new T.Vector3()); g.worldToLocal(p); res.outAt = [p.x, p.z]; }
    W.step(10, 1 / 30, false);
    const ok = W.mount(); res.mounted = ok;
    res.in = await watch('in', stills ? ['walk', 'open', 'sit', 'swing', 'shut'] : null);
    res.inRide = !!W.ride && !W.ride.door;
    W.step(4, 1 / 30, false);
    res.seated = pose();
    return res;
  }, [kind, spot, stills]);

  // the page asks for a screenshot mid-run (stills of the moments of getting in)
  let shotN = 0;
  await page.exposeFunction('__shot', async name => { shotN++; await page.screenshot({ path: `${out}/sedan-${String(shotN).padStart(2, '0')}-${name}.png` }); });
  await page.evaluate(() => { const W = window.world; W.cam.pitch = 0.18; });

  const cm = x => (x * 100).toFixed(1);
  for (const kind of KINDS) {
    const r = await cycle(kind, kind === 'sedan');
    if (!r.drive) { R.fail(kind + ':door', r.notes.join('; ')); continue; }
    R.expect(!r.outRide && r.out.open > 1.0 && r.out.shut, kind + ':out', `out in ${(r.out.frames / 30).toFixed(1)} s (${r.out.phases.join(' > ')}), door to ${r.out.open.toFixed(2)} rad and shut`);
    R.expect(r.free, kind + ':out-free', `stood beside the door at ${r.outAt.map(v => v.toFixed(2)).join(', ')} (car frame), ${r.free ? 'free of solids' : 'INSIDE a solid'}`);
    R.expect(r.mounted && r.inRide && r.in.open > 1.0 && r.in.shut, kind + ':in', `in in ${(r.in.frames / 30).toFixed(1)} s (${r.in.phases.join(' > ')}), door to ${r.in.open.toFixed(2)} rad and shut`);
    R.expect(Math.max(r.out.jump, r.in.jump) < 0.15, kind + ':smooth', `biggest one-frame move ${cm(Math.max(r.out.jump, r.in.jump))} cm`);
    for (const [tag, q] of [['drive', r.drive], ['seated', r.seated]]) {
      if (q.roof != null) R.expect(q.headTop < q.roof - 0.02, `${kind}:${tag}:head`, `top of his hair ${q.headTop.toFixed(2)} m under the roof ${q.roof.toFixed(2)} m`);
      R.expect(q.side < q.half - 0.03, `${kind}:${tag}:legs`, `knees and feet ${q.side.toFixed(2)} m from the middle (body half width ${q.half.toFixed(2)})`);
      R.expect(q.hand <= 0.02, `${kind}:${tag}:hands`, `wrists ${cm(q.hand)} cm from the wheel's rim targets`);
      soft(q.foot <= 0.05, `${kind}:${tag}:feet`, `ankles ${cm(q.foot)} cm off the pedals (plan view)`);
    }
    soft(r.in.frames / 30 < 3.2 && r.out.frames / 30 < 3.2, kind + ':time', `in ${(r.in.frames / 30).toFixed(1)} s, out ${(r.out.frames / 30).toFixed(1)} s (GTA about 2-3 s)`);
    // a still of it driving: from the driver's side front three-quarter, 4 m off
    await page.evaluate(() => { const W = window.world, g = W.ride?.live.g; if (!g) return; W.cam.yaw = g.rotation.y + Math.PI * 0.25; W.cam.pitch = 0.12; W.cam.dist = W.cam.want = 4.2; W.step(12, 1 / 30, false); W.step(1, 1 / 30, true); });
    await page.screenshot({ path: `${out}/drive-${kind}.png` });
    await page.evaluate(() => window.world.unride());
  }
  return done();
});
