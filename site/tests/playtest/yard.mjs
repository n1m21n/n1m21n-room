// Look at a works yard from outside: node tests/playtest/yard.mjs "water works" [--run=yard]
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from '../play/lib.mjs';
import { arg, run as runMain, ROOT } from '../lib/harness.mjs';
const NAME = process.argv[2] || 'water works', DIR = path.resolve(ROOT, '../build-cache/review/playtest', arg('run') || 'yard'); fs.mkdirSync(DIR, { recursive: true });
runMain(async () => {
  const B = await boot('yard');
  const { page } = B;
  const f = await page.evaluate(n => window.world.walkins().find(f => f.name === n), NAME);
  console.log('facility', JSON.stringify(f));
  for (const [k, [dx, dz]] of Object.entries({ south: [0, 40], east: [40, 0] })) {
    await page.evaluate((x, z) => window.world.teleport(x, z, Math.atan2(0, 0)), f.x + dx, f.z + dz);
    await settle(page); await page.evaluate(() => window.world.step(30, 1 / 30, false));
    await page.evaluate(([x, z, ox, oz]) => { const W = window.world, T = W.THREE, e = new T.Vector3(x + ox, 14, z + oz), a = new T.Vector3(x, 2, z);
      W.preRender = () => { W.camera.position.copy(e); W.camera.lookAt(a); W.camera.updateMatrixWorld(); }; W.step(2, 1 / 30, true); W.preRender = null; }, [f.x, f.z, dx, dz]);
    await page.screenshot({ path: path.join(DIR, `${NAME.replace(/ /g, '-')}-${k}.jpg`), type: 'jpeg', quality: 72 });
    console.log('shot', k, await page.evaluate(() => JSON.stringify([...window.world.chunks.values()].filter(c => c.mesh || c.group).length)));
  }
  return B.done();
});
