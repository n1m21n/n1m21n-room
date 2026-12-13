// Gate (played): a townsperson coming back to their seat lowers onto it, turning as they go, and does not snap down.
// Stills of the way down go to build-cache/review/play/sitdown/.
//   node tests/play/sitdown.mjs
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, byRoad, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('sitdown', { hour: 17.5 });
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  await byRoad(page); await settle(page);
  // a sitter near him, stood up a step from their seat: they walk back to it and sit, the way they arrive
  const found = await page.evaluate(() => {
    const W = window.world, v = new W.THREE.Vector3();
    const all = [...W.chunks.values()].flatMap(c => c.people?.people || []).concat([...W.townLife.roadFolk()]).filter(n => n.kind === 'sit');
    const d = n => (n.p.g.getWorldPosition(v), Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z));
    const n = all.sort((a, b) => d(a) - d(b))[0];
    if (!n) return { folk: all.length };
    n.p.g.getWorldPosition(v);
    const f = new W.THREE.Vector3(0, 0, 1).applyQuaternion(n.p.g.getWorldQuaternion(new W.THREE.Quaternion()));
    W.teleport(v.x + f.x * 3.5, v.z + f.z * 3.5, Math.atan2(f.x, f.z)); W.step(10, 1 / 30, false);
    n.home ||= { x: n.p.g.position.x, z: n.p.g.position.z, ry: n.p.g.rotation.y };   // as a knock records it
    if (n.L) { n.home.x = n.L.x; n.home.z = n.L.z; n.home.ry = n.Lry; }
    window.__sitter = n; window.__front = { x: f.x, z: f.z };
    (n.L || n.p.g.position).x += 1.2;
    return { folk: all.length };
  });
  R.expect(await page.evaluate(() => !!window.__sitter), 'someone who sits out is near', JSON.stringify(found));
  if (!await page.evaluate(() => !!window.__sitter)) return done();
  // side on, so the way down shows
  const still = name => page.evaluate(() => {
    const W = window.world, T = W.THREE, n = window.__sitter, F = window.__front, at = new T.Vector3(); n.p.g.updateMatrixWorld(true);
    n.p.g.getWorldPosition(at); at.y += 0.7;
    const c = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 300);
    c.position.set(at.x + F.z * 2.4 + F.x * 0.8, at.y + 0.4, at.z - F.x * 2.4 + F.z * 0.8); c.lookAt(at);
    W.renderer.render(W.scene, c); return W.renderer.domElement.toDataURL('image/jpeg', 0.85);
  }).then(url => fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')));
  const head = () => page.evaluate(() => { const n = window.__sitter, v = new window.world.THREE.Vector3(); n.p.g.updateMatrixWorld(true); n.p.bones.head.getWorldPosition(v); return +v.y.toFixed(3); });
  let started = false;
  for (let k = 0; k < 150 && !started; k++) started = await page.evaluate(() => { window.world.step(1, 1 / 30, true); return !!window.__sitter.sit; });
  R.expect(started, 'they walk back and start to sit', started ? 'yes' : 'no sit in 5 s');
  const ys = [];
  for (let k = 0; started && k < 45; k++) {
    ys.push(await head()); if (k % 9 === 0) await still(`sit-${String(k).padStart(2, '0')}`);
    await page.evaluate(() => window.world.step(1, 1 / 30, true));
  }
  if (started) {
    const drop = ys[0] - ys.at(-1), worst = Math.max(...ys.slice(1).map((y, i) => ys[i] - y));
    R.expect(drop > 0.2, 'their head ends lower than standing', `${(drop * 100).toFixed(0)} cm`);
    R.expect(worst < drop / 4, 'they go down over many frames', `biggest step ${(worst * 100).toFixed(1)} cm of ${(drop * 100).toFixed(0)}`);
  }
  return done();
});
