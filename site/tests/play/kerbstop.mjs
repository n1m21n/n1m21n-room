// Gate (played): a townsperson on a two-wheeler pulls up by him, gets off, leaves it parked, walks across the pavement
// to the street's front and back, gets on and rides away. Nothing may float or sink (soles within 25 cm of the ground
// while stood: the road, or the walk at its doorstep), and the stop must end.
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
  return done();
});
