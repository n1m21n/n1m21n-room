// Gate (played): getting on, sitting, steering and getting off every two-wheeler. He gets off, walks back on and gets
// off again on a bicycle, a scooter and a motorbike in turn (the same him, so nothing may carry from one to the next):
// no frame may throw his body more than 25 cm or turn a forearm more than 60 degrees, he ends on the seat, and his
// wrists sit a palm from the grips. Side stills of each phase go to build-cache/review/play/mounts/.
//   node tests/play/mounts.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('mounts');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // n frames of play, seen from his side; returns the largest jump of the hips (m) and turn of a forearm (deg) in one frame
  const play = (n) => page.evaluate(n => {
    const W = window.world, T = W.THREE, bone = k => W.man.bones[k], p = new T.Vector3(), q = new T.Quaternion(); let jump = 0, turn = 0, at = 0, was = null;
    for (let f = 0; f < n; f++) {
      W.cam.yaw = window.__live.g.rotation.y + Math.PI / 2; W.cam.pitch = 0.1; W.cam.dist = W.cam.want = 2.6;
      W.step(1, 1 / 30, f === n - 1); W.hero.updateMatrixWorld(true);
      const now = { p: bone('hips').getWorldPosition(p).clone(), L: bone('forearmL').getWorldQuaternion(q).clone(), R: bone('forearmR').getWorldQuaternion(q).clone() };
      if (was) { jump = Math.max(jump, now.p.distanceTo(was.p)); const a = Math.max(now.L.angleTo(was.L), now.R.angleTo(was.R)) * 180 / Math.PI; if (a > turn) { turn = a; at = f; } }
      was = now;
    }
    return { jump, turn, at };
  }, n);
  const seat = () => page.evaluate(() => {
    const W = window.world, T = W.THREE, L = window.__live, v = new T.Vector3(), on = W.hero.parent === L.g;
    L.g.updateMatrixWorld(true); W.hero.updateMatrixWorld(true);
    const st = L.steer?.[0] || L.g, grips = (L.grips || []).map(g => st.localToWorld(g.clone()));
    const wrists = ['handL', 'handR'].map((k, i) => grips[i] ? W.man.bones[k].getWorldPosition(v).distanceTo(grips[i]) : -1);
    const bend = ['L', 'R'].map(s => { const a = W.man.bones['hand' + s]; return a.quaternion.angleTo(a.userData.rest) * 180 / Math.PI; });
    return { on, wrists, bend };
  });
  for (const [i, kind] of ['bicycle', 'scooter', 'motorbike'].entries()) {
    await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), [SPAWN[0], SPAWN[1] - i * 4]);
    await settle(page);
    await page.evaluate(k => { const W = window.world; window.__live = W.rideHere(k, W.H.yaw, 7); W.step(20, 1 / 30, false); W.use(); }, kind);
    let worst = { jump: 0, turn: 0 };
    const part = async (name, n) => { const r = await play(n); worst = { jump: Math.max(worst.jump, r.jump), turn: Math.max(worst.turn, r.turn), where: r.turn > worst.turn ? `${name} frame ${r.at}` : worst.where }; await page.screenshot({ path: `${out}/${kind}-${name}.png` }); };
    await play(75);                                                   // off first
    const near = await page.evaluate(() => window.world.mount());
    R.expect(near, kind + ' remount', near ? 'found' : 'no vehicle beside him after getting off');
    await part('1-walk', 4); await part('2-hands', 10); await part('3-leg-over', 10); await part('4-settle', 8); await part('5-seated', 30);
    const s = await seat();
    R.expect(s.on && s.wrists.every(d => d > 0.09 && d < 0.18), kind + ' seated', `on=${s.on} wrist-grip ${s.wrists.map(d => d.toFixed(2)).join('/')} m, wrist bend ${s.bend.map(Math.round).join('/')} deg`);
    for (const [key, name] of [['a', '6-left'], ['d', '7-right']]) {
      await page.keyboard.down(key); await part(name, 20); await page.keyboard.up(key);
      const t = await seat(); console.log(`${kind} ${name}: wrist-grip ${t.wrists.map(d => d.toFixed(2)).join('/')} m, wrist bend ${t.bend.map(Math.round).join('/')} deg`);
    }
    await play(20); await page.evaluate(() => window.world.use());
    await part('8-off-leg', 14); await part('9-off', 40);
    const off = await page.evaluate(() => window.world.hero.parent !== window.__live.g);
    R.expect(off, kind + ' off', off ? 'standing beside it' : 'still on it');
    R.expect(worst.jump < 0.25 && worst.turn < 60, kind + ' smooth', `largest one-frame hip jump ${worst.jump.toFixed(2)} m, forearm turn ${Math.round(worst.turn)} deg at ${worst.where}`);
  }
  // the car: out by the door, back in, steering both ways
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), [SPAWN[0], SPAWN[1] - 14]);
  await settle(page);
  await page.evaluate(() => { const W = window.world; window.__live = W.rideHere('hatch', W.H.yaw, 7); W.step(20, 1 / 30, false); W.use(); });
  let worst = { jump: 0, turn: 0 };
  const part = async (name, n) => { const r = await play(n); worst = { jump: Math.max(worst.jump, r.jump), turn: Math.max(worst.turn, r.turn), where: r.turn > worst.turn ? `${name} frame ${r.at}` : worst.where }; await page.screenshot({ path: `${out}/car-${name}.png` }); };
  for (const [k, n] of [['1-out-swing', 20], ['2-out-sit', 20], ['3-out-door', 20], ['4-out', 60]]) await part(k, n);
  const near = await page.evaluate(() => window.world.mount());
  R.expect(near, 'car back in', near ? 'found' : 'no car beside him after getting out');
  for (const [k, n] of [['5-walk', 12], ['6-door', 14], ['7-sit', 14], ['8-swing', 14], ['9-seated', 60]]) await part(k, n);
  for (const [key, name] of [['a', 'left'], ['d', 'right']]) { await page.keyboard.down(key); await part(name, 20); await page.keyboard.up(key); }
  R.expect(await page.evaluate(() => window.world.hero.parent === window.__live.g), 'car seated', 'in the car');
  R.expect(worst.jump < 0.25 && worst.turn < 60, 'car smooth', `largest one-frame hip jump ${worst.jump.toFixed(2)} m, forearm turn ${Math.round(worst.turn)} deg at ${worst.where}`);
  return done();
});
