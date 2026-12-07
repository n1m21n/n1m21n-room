// Plan 22 R2 gate (played): climb and vault. On an open patch near the spawn a block is put in the box world (drawn and
// solid); he stands in front of it, Space is pressed as the owner presses it, and every frame is watched:
//   ledges 1.0, 1.5 and 2.0 m deep enough to stand on -> a climb that ends standing on top
//   a wall 0.9 m high and 0.25 m thick -> a vault that ends on the far side
//   walking off the 2.0 m ledge -> a fall with the landing clip
// Bars: the right move starts; hands within 3 cm of the edge while they are on it; no foot or hand inside the block; he
// ends free (nothing in his body) where the move says; a landing over 1.1 m plays the landing clip. Stills (side view, four
// moments of each move) go to build-cache/review/play/climb/.
//   node tests/play/climb.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('climb');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // an open, flat 10 x 10 m patch near him: no street solid, no box, the ground within 6 cm
  const spot = await page.evaluate(() => {
    const W = window.world, h = W.H.pos, S3 = W.solids3d, o = { x: 0, z: 0 };
    const g = (x, z) => W.groundAt(x, z);
    for (let r = 4; r < 80; r += 2) for (let a = 0; a < 24; a++) {
      const cx = h.x + Math.cos(a / 24 * Math.PI * 2) * r, cz = h.z + Math.sin(a / 24 * Math.PI * 2) * r, g0 = g(cx, cz);
      let ok = true;
      for (let i = -5; i <= 5 && ok; i++) for (let j = -5; j <= 5 && ok; j++) {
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
  const CASES = [
    { id: 'ledge-1.0', h: 1.0, d: 2.0, want: 'climb' },
    { id: 'ledge-1.5', h: 1.5, d: 2.0, want: 'climb' },
    { id: 'ledge-2.0', h: 2.0, d: 2.0, want: 'climb', drop: true },
    { id: 'wall-0.9', h: 0.9, d: 0.25, want: 'vault' },
  ];
  for (const C of CASES) {
    // the block 1.2 m ahead of him (+z), 4 m wide; he faces it
    await page.evaluate((C, s) => { const W = window.world; W.clearBlocks(); W.teleport(s.x, s.z - 1.6); W.H.yaw = 0; W.cam.yaw = Math.PI;
      W.addBlock(C.id, s.x, s.z + C.d / 2 - 0.85 + 0.85, 4, C.d, C.h); W.step(4, 1 / 30, false); }, C, spot);
    // walk up to it (W held) until he stops against it, then Space
    await page.evaluate(() => { const W = window.world; W.cam.yaw = Math.PI; W.keys.add('KeyW'); W.step(30, 1 / 30, false); W.keys.delete('KeyW'); W.step(8, 1 / 30, false); W.H.yaw = 0; });
    const probe = await page.evaluate(() => { const W = window.world, t = W.travProbe(0); if (!t) return { at: [W.H.pos.x, W.H.pos.y, W.H.pos.z].map(v => +v.toFixed(2)), ray: W.solids3d.ray({ x: W.H.pos.x, y: W.H.pos.y + 0.8, z: W.H.pos.z }, { x: 0, y: 0, z: 1 }, 2) }; return { kind: t.kind, h: +t.h.toFixed(2), thick: +t.thick.toFixed(2), wallD: +t.wallD.toFixed(2) }; });
    await page.keyboard.press('Space');
    const shots = [0.2, 0.45, 0.7, 1.01];
    const res = await page.evaluate(async (C) => {
      const W = window.world, S3 = W.solids3d, B = W.heroBones || null, o = { x: 0, y: 0, z: 0 };
      const T0 = W.trav; if (!T0) return { started: null };
      const kind = T0.kind, top = T0.top, end = { ...T0.end };
      let gap = 0, gaps = [], clip = [], frames = 0, stuck = false;
      const parts = ['footL', 'footR', 'handL', 'handR', 'shinL', 'shinR'];
      const v = new W.THREE.Vector3();
      while (W.trav && frames < 200) {
        W.step(1, 1 / 30, false); frames++;
        const T = W.trav; if (!T) break;
        if (T.hands >= 1) { gap = Math.max(gap, T.gap); if (T.gap > 0.03 && gaps.length < 40) gaps.push(T.t.toFixed(2) + ':' + (T.gap * 100).toFixed(0)); }
        W.hero.updateWorldMatrix(true, true);
        for (const n of parts) { const b = W.boneOf(n); if (!b) continue; b.getWorldPosition(v); if (S3.push(v, 0.03, o) && clip.length < 6) clip.push(`${n} at t ${T.t.toFixed(2)} (${Math.hypot(o.x, o.y, o.z).toFixed(3)} m in)`); }
        // the head is a ball about 12 cm round, its centre 10 cm along the head bone (which starts at the neck)
        { const b = W.boneOf('head'); if (b) { const q = new W.THREE.Quaternion(); b.getWorldPosition(v); b.getWorldQuaternion(q); v.add(new W.THREE.Vector3(0, 0.1, 0).applyQuaternion(q)); if (S3.push(v, 0.12, o) && clip.length < 6) clip.push(`head at t ${T.t.toFixed(2)} (${Math.hypot(o.x, o.y, o.z).toFixed(3)} m in)`); } }
      }
      if (frames >= 200) stuck = true;
      W.step(6, 1 / 30, false);
      const p = W.H.pos, free = W.bodyFreeHere();
      return { started: kind, top, end, gap, gaps, clip, frames, stuck, at: { x: p.x, y: p.y, z: p.z }, free };
    }, C);
    R.expect(res.started === C.want, C.id + ':move', `Space started ${res.started || 'nothing (a jump)'}, wanted ${C.want}`, JSON.stringify(probe));
    if (!res.started) continue;
    const endOk = C.want === 'climb' ? Math.abs(res.at.y - res.top) < 0.06 : res.at.y < res.top - 0.5 && Math.hypot(res.at.x - res.end.x, res.at.z - res.end.z) < 0.4;
    R.expect(endOk && !res.stuck, C.id + ':end', `${res.frames} frames (${(res.frames / 30).toFixed(2)} s), ended at y ${res.at.y.toFixed(2)} (top ${res.top.toFixed(2)})${C.want === 'vault' ? ' on the far side' : ' on top'}`);
    R.expect(res.gap <= 0.03, C.id + ':hands', `hands within ${(res.gap * 100).toFixed(1)} cm of the edge while on it`, res.gaps.join(' '));
    R.expect(res.clip.length === 0, C.id + ':clip', `${res.clip.length} foot/hand/shin frames inside the block`, res.clip.join('; '));
    R.expect(res.free, C.id + ':free', 'nothing in his body where he ended');
    // stills: replay it with the camera to the side, four moments
    await page.evaluate((C, s) => { const W = window.world; W.teleport(s.x, s.z - 1.6); W.H.yaw = 0; W.cam.yaw = Math.PI; W.cam.pitch = 0.12; W.keys.add('KeyW'); W.step(30, 1 / 30, false); W.keys.delete('KeyW'); W.step(8, 1 / 30, false); W.H.yaw = 0; for (let k = 0; k < 20; k++) { W.cam.yaw = Math.PI / 2; W.step(1, 1 / 30, true); } }, C, spot);
    await page.keyboard.press('Space');
    for (const [i, at] of shots.entries()) {
      await page.evaluate(at => { const W = window.world; let n = 0; while (W.trav && W.trav.t < at && n++ < 200) { W.cam.yaw = Math.PI / 2; W.step(1, 1 / 30, true); } if (!W.trav) for (let k = 0; k < 6; k++) { W.cam.yaw = Math.PI / 2; W.step(1, 1 / 30, true); } }, at);
      await page.screenshot({ path: `${out}/${C.id}-${i}.png` });
    }
    if (C.drop) {
      // off the edge he climbed: turn round, walk off, fall 2 m, the landing clip
      const d = await page.evaluate(() => { const W = window.world; let n = 0; while (W.trav && n++ < 200) W.step(1, 1 / 30, false);
        W.H.yaw = Math.PI; W.cam.yaw = 0; W.keys.add('KeyW'); let landed = false, k = 0, fell = 0, y0 = W.H.pos.y;
        for (; k < 120; k++) { W.step(1, 1 / 30, false); if (k === 45) W.keys.delete('KeyW'); W.cam.yaw = 0; fell = Math.max(fell, y0 - W.H.pos.y); if (W.land) { landed = true; break; } }
        for (let j = 0; j < 4; j++) { W.cam.yaw = -Math.PI / 2; W.step(1, 1 / 30, true); } return { landed, fell, frames: k, onGround: W.H.onGround }; });
      await page.screenshot({ path: `${out}/drop-landing.png` });
      R.expect(d.landed, 'drop', `walked off the 2.0 m ledge: fell ${d.fell.toFixed(2)} m, landing clip ${d.landed ? 'played' : 'did not play'}`);
    }
  }
  await page.evaluate(() => window.world.clearBlocks());
  return done();
});
