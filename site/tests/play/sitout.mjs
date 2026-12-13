// Gate (played): in the live town, people whose day says "sitting out" are on a stool at their own front door, facing
// the road, on the ground, and still there as he walks past. Stills go to build-cache/review/play/sitout/.
//   node tests/play/sitout.mjs
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('sitout');
  // the busiest hour for sitting out, and one of those doors
  const pick = await page.evaluate(() => {
    const W = window.world, n = {};
    for (const h of [8, 11, 15, 17.5, 19, 21]) { W.setHour(h); W.step(1, 1 / 30, false); n[h] = W.sittingOut().length; }
    const hour = +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; W.setHour(hour); W.step(1, 1 / 30, false);
    return { n, hour, doors: W.sittingOut().slice(0, 40).map(q => [q.x, q.z, q.pid]) };
  });
  R.expect(pick.doors.length > 0, 'the town has people sitting out', JSON.stringify(pick.n));
  let found = null;
  for (const [x, z] of pick.doors) {
    await page.evaluate(([x, z]) => window.world.teleport(x, z), [x + 6, z + 6]);
    await settle(page);
    found = await page.evaluate(() => {
      const W = window.world; for (let k = 0; k < 20; k++) W.step(30, 1 / 30, false);
      const sit = [...W.townLife.roadFolk()].filter(n => n.kind === 'sit' && n.p?.g);
      if (!sit.length) return null;
      const d = n => Math.hypot(n.p.g.position.x - W.H.pos.x, n.p.g.position.z - W.H.pos.z), n = sit.sort((a, b) => d(a) - d(b))[0];
      window.__sitter = n; return { sitters: sit.length, pid: n.pid, y: +n.p.g.position.y.toFixed(2) };
    });
    if (found) break;
  }
  R.expect(!!found, 'a townsperson sits out on a road he is on', JSON.stringify(found));
  if (found) {
    const still = async (name, side, dist) => {
      const url = await page.evaluate(([side, dist]) => {
        const W = window.world, T = W.THREE, n = window.__sitter, at = new T.Vector3(); n.p.g.updateMatrixWorld(true);
        n.p.g.visible = true; at.copy(n.p.g.position); at.y += 0.7;
        const f = new T.Vector3(0, 0, 1).applyQuaternion(n.p.g.getWorldQuaternion(new T.Quaternion()));
        const c = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 300);
        c.position.set(at.x + (f.x * (1 - side) + f.z * side) * dist, at.y + 0.5, at.z + (f.z * (1 - side) - f.x * side) * dist); c.lookAt(at);
        W.renderer.render(W.scene, c); return W.renderer.domElement.toDataURL('image/jpeg', 0.85);
      }, [side, dist]);
      fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    };
    await still('0-front', 0, 3); await still('1-side', 1, 2.4); await still('2-street', 0.45, 9);
    const after = await page.evaluate(() => {
      const W = window.world, n = window.__sitter, a = n.p.g.position.clone(); for (let k = 0; k < 40; k++) W.step(30, 1 / 30, false);
      return { moved: +a.distanceTo(n.p.g.position).toFixed(2), there: [...W.townLife.roadFolk()].includes(n) };
    });
    R.expect(after.there && after.moved < 0.2, 'still at their door 40 s on', JSON.stringify(after));
  }
  return done();
});
