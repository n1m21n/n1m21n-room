// Gate (played): he waves at a townsperson; they stop, face him and speak, and their mouth opens, rounds and shuts in
// phrases, then stays shut when the talk is over. Stills of the face go to build-cache/review/play/talk/.
//   node tests/play/talk.mjs
import path from 'node:path';
import { boot, settle, byRoad, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('talk');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  await byRoad(page); await settle(page);
  // a walker with a life in the town: he steps in front of them and waves
  const found = await page.evaluate(() => {
    const W = window.world, v = new W.THREE.Vector3();
    for (let tries = 0; tries < 40; tries++) {
      W.step(30, 1 / 30, false);
      const all = [...W.chunks.values()].flatMap(c => c.people?.people || []).concat([...W.townLife.roadFolk()]).filter(n => n.pid != null && n.kind === 'walk' && n.state === 'walk');
      const d = n => (n.p.g.getWorldPosition(v), Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z));
      const n = all.sort((a, b) => d(a) - d(b))[0]; if (!n) continue;
      n.p.g.getWorldPosition(v); const ry = n.p.g.getWorldQuaternion(new W.THREE.Quaternion()), f = new W.THREE.Vector3(0, 0, 1).applyQuaternion(ry);
      W.teleport(v.x + f.x * 1.5, v.z + f.z * 1.5, Math.atan2(f.x, f.z)); W.step(1, 1 / 30, false); W.key('Digit6'); W.step(3, 1 / 30, false);
      if (n.hold > 0) { window.__talker = n; return true; }
      window.__why = { folk: all.length, after: +d(n).toFixed(2), move: W.H.move || null, ride: !!W.ride, said: document.querySelector('.toast')?.textContent };
    }
    return false;
  });
  const why = await page.evaluate(() => { const W = window.world, f = [...W.townLife.roadFolk()], c = [...W.chunks.values()].flatMap(c => c.people?.people || []);
    return JSON.stringify({ road: f.length, roadPid: f.filter(n => n.pid != null).length, street: c.length, streetPid: c.filter(n => n.pid != null).length, last: window.__why }); });
  R.expect(found, 'someone stops to talk', found ? 'yes' : 'no walker answered in 40 tries: ' + why);
  // a close still of the face, from a metre in front, a little to one side
  const still = name => page.evaluate(() => {
    const W = window.world, T = W.THREE, n = window.__talker, at = new T.Vector3(); n.p.g.updateMatrixWorld(true);
    n.p.bones.head.getWorldPosition(at); at.y += 0.08;
    const f = new T.Vector3(0, 0, 1).applyQuaternion(n.p.g.getWorldQuaternion(new T.Quaternion()));
    const c = new T.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 300);
    c.position.set(at.x + f.x * 0.9 + f.z * 0.25, at.y + 0.02, at.z + f.z * 0.9 - f.x * 0.25); c.lookAt(at);
    W.renderer.render(W.scene, c); const url = W.renderer.domElement.toDataURL('image/jpeg', 0.85);
    return url;
  }).then(async url => { const fs = await import('node:fs'); fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); });
  const seen = {}, stills = new Set();
  let changes = 0, last = '';
  for (let k = 0; found && k < 150; k++) {
    const m = await page.evaluate(() => { window.world.step(2, 1 / 30, true); return window.__talker.hold > 0 ? window.__talker.mouth || 'shut' : 'over'; });
    if (m === 'over') break;
    seen[m] = (seen[m] || 0) + 1; if (m !== last) changes++; last = m;
    if (!stills.has(m)) { stills.add(m); await still('mouth-' + m); }
  }
  R.expect(seen.a && seen.o && seen.shut, 'open, rounded and shut all seen', JSON.stringify(seen));
  R.expect(changes > 8, 'the mouth keeps moving', `${changes} changes`);
  const after = await page.evaluate(() => { const W = window.world, n = window.__talker; if (!n) return null; W.step(240, 1 / 30, false); return n.mouth || 'shut'; });
  R.expect(after === 'shut', 'shut when the talk is over', String(after));
  return done();
});
