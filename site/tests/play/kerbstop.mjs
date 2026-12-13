// Gate (played): a townsperson on a two-wheeler pulls up by him, gets off, leaves it parked, walks across the pavement
// to the street's front and back, gets on and rides away. Nothing may float or sink (soles within 25 cm of the ground
// while stood: the road, or the walk at its doorstep), and the stop must end.
// Then one whose trip ends at home: they stop by a home's door, walk in, the bike stands parked with nobody on it, and
// later they come out of that door, get on and ride away.
// Stills of each phase go to build-cache/review/play/kerbstop/.
//   node tests/play/kerbstop.mjs
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, byRoad, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('kerbstop', { hour: 8.5 });   // the morning rush: at 11:00 about two two-wheelers are out in the whole town
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  await byRoad(page); await settle(page);
  // traffic goes out as riders are made: give it time, then ask for a stop every second until one fits
  const started = await page.evaluate(() => { const W = window.world; W.step(600, 1 / 30, false); for (let k = 0; k < 120; k++) { if (W.kerbStop()) return true; W.step(30, 1 / 30, false); } return false; });
  const why = await page.evaluate(() => JSON.stringify(window.world.kerbWhy()));
  R.expect(started, 'a rider pulls up', started ? 'found one' : 'none in 120 s: ' + why);
  console.log('refusals', why);
  console.log('on the road', await page.evaluate(() => { const g = window.world.townLife.cars(); return `${g.length} vehicles, ${g.filter(o => o.userData.rider && o.userData.two).length} ridden two-wheelers`; }));
  const seen = [];
  const look = () => page.evaluate(() => {
    const W = window.world, T = W.THREE, h = W.kerbState(); if (!h) return null;
    const c = h.car, rd = c.rider, v = new T.Vector3(); c.m.updateMatrixWorld(true);
    const y = n => rd.bones[n].getWorldPosition(v).y;
    return { phase: h.phase, t: h.t, feet: [y('footL'), y('footR')], hips: y('hips') - y('footL'), at: [c.m.position.x, c.m.position.z], ry: c.m.rotation.y, out: c.m.worldToLocal(rd.bones.hips.getWorldPosition(v.clone())).x };
  });
  // a still from the side the rider steps off to; whatever stands nearer than the rider (a gate, a pole) is cut away
  const still = name => page.evaluate(() => {
    const W = window.world, T = W.THREE, h = W.kerbState(); if (!h) return null;
    const m = h.car.m; m.updateMatrixWorld(true);
    const hips = h.car.rider.bones.hips.getWorldPosition(new T.Vector3()), side = Math.sign(m.worldToLocal(hips.clone()).x) || 1;
    const at = m.getWorldPosition(new T.Vector3()).add(hips).multiplyScalar(0.5); at.y = 0.85;
    const eye = m.localToWorld(new T.Vector3(side * 4, 0, -1.4)); eye.y = 1.5;
    const c = new T.PerspectiveCamera(34, innerWidth / innerHeight, Math.max(0.05, eye.distanceTo(at) - 1.6), 300);
    c.position.copy(eye); c.lookAt(at); W.renderer.render(W.scene, c);
    return W.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }).then(url => url && fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')));
  let prev = '', n = 0, low = 0, kerbLow = 0;
  const KERB_Y = await page.evaluate(() => window.world.kerbY ?? 0.15);
  for (let k = 0; started && k < 1200; k++) {
    const s = await look(); if (!s) break;
    if (s.phase !== prev) { seen.push(s.phase); prev = s.phase; }
    if (s.phase === 'stand') low = Math.max(low, Math.abs(Math.min(...s.feet)));
    if (s.phase === 'there') kerbLow = Math.max(kerbLow, Math.abs(Math.min(...s.feet) - KERB_Y));
    if ((s.phase === 'off' || s.phase === 'on') && Math.abs(s.t - 0.5) < 0.04) await still(`${n++}-${s.phase}-mid`);
    else if (s.phase === 'stand' && Math.abs(s.t - 1) < 0.04) await still(`${n++}-stand`);
    else if (s.phase === 'wait' && s.t < 0.04) await still(`${n++}-seated`);
    else if ((s.phase === 'out' || s.phase === 'back') && Math.abs(s.t - 0.9) < 0.04) await still(`${n++}-${s.phase}`);
    else if (s.phase === 'there' && Math.abs(s.t - 2) < 0.04) await still(`${n++}-there`);
    await page.evaluate(() => window.world.step(2, 1 / 30, false));
  }
  R.expect(['off', 'stand', 'on', 'go'].every(p => seen.includes(p)), 'every phase runs', seen.join(' > '));
  R.expect(low < 0.25, 'stood on the road', `lower sole ${low.toFixed(2)} m from the road`);
  R.expect(seen.includes('there'), 'the bike is left parked for an errand at the front', seen.join(' > '));
  R.expect(kerbLow < 0.25, 'stood on the walk at the doorstep', `lower sole ${kerbLow.toFixed(2)} m from the walk`);
  R.expect(started && !(await look()), 'the stop ends', 'rider gone on');

  // a trip that ends at a home's door (indoors 6 s here, so the test sees the way out too)
  const home = await page.evaluate(() => { const W = window.world; for (let k = 0; k < 120; k++) { if (W.kerbStop({ home: true, quick: 6 })) { window._kc = W.kerbState().car; return true; } W.step(30, 1 / 30, false); } return false; });
  const whyH = await page.evaluate(() => JSON.stringify(window.world.kerbWhy()));
  R.expect(home, 'a rider pulls up by a home\'s door', home ? 'found one' : 'none in 120 s: ' + whyH);
  const lookH = () => page.evaluate(() => {
    const W = window.world, c = window._kc, now = W.kerbState(), h = now?.car === c ? now : W.kerbParked().find(q => q.car === c); if (!h) return null;
    return { phase: h.phase, t: h.t, rider: !!c.rider, at: [c.m.position.x, c.m.position.z], inScene: !!c.m.parent };
  });
  const stillH = name => page.evaluate(() => {
    const W = window.world, T = W.THREE, m = window._kc.m; m.updateMatrixWorld(true);
    const at = m.localToWorld(new T.Vector3(1.6, 0, 0)); at.y = 0.9;                  // between the bike and the door
    const eye = m.localToWorld(new T.Vector3(-1.5, 0, -6)); eye.y = 1.7;
    const c = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.3, 300); c.position.copy(eye); c.lookAt(at); W.renderer.render(W.scene, c);
    return W.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }).then(url => url && fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')));
  const seenH = []; let prevH = '', parkedAt = null, moved = 0, ridden = 0;
  for (let k = 0; home && k < 1500; k++) {
    const s = await lookH(); if (!s) break;
    if (s.phase !== prevH) { seenH.push(s.phase); prevH = s.phase; }
    if (s.phase === 'inside') { parkedAt ??= s.at; moved = Math.max(moved, Math.hypot(s.at[0] - parkedAt[0], s.at[1] - parkedAt[1])); if (s.rider) ridden++; }
    if ((s.phase === 'out' || s.phase === 'in' || s.phase === 'emerge') && Math.abs(s.t - 0.4) < 0.04) await stillH(`h${n++}-${s.phase}`);
    else if (s.phase === 'inside' && Math.abs(s.t - 2) < 0.04) await stillH(`h${n++}-parked`);
    await page.evaluate(() => window.world.step(2, 1 / 30, false));
  }
  R.expect(['in', 'inside', 'emerge', 'on', 'go'].every(p => seenH.includes(p)), 'in at the door, out again and away', seenH.join(' > '));
  R.expect(parkedAt && ridden === 0 && moved < 0.3, 'the bike stands parked with nobody on it', parkedAt ? `moved ${moved.toFixed(2)} m, ridden ${ridden} frames` : 'never indoors');
  return done();
});
