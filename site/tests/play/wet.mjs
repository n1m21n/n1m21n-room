// Wet ground: the street in steady rain, by day and after dark, from his own camera at three headings and once from
// above the road. For seeing the puddles, the sheen and the reflections, not for a pass or fail.
//   node tests/play/wet.mjs   -> build-cache/review/play/wet/*.png
import path from 'node:path';
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  let bad = 0;
  for (const hour of [11, 21]) {
    const { page, out, R, done } = await boot(hour === 11 ? 'wet' : 'wet-night', { hour });
    await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
    await page.evaluate(() => { const W = window.world; Object.assign(W.wet, { rain: 1, hold: 1, at: 1e9 }); W.step(240, 1 / 30, false); });
    await settle(page);
    for (const [k, yaw] of [0, 1.6, 3.1].entries()) {
      await page.evaluate(y => { const W = window.world; W.cam.yaw = y; W.step(30, 1 / 30, true); }, yaw);
      await page.screenshot({ path: path.join(out, `wet-${hour}-${k}.png`) });
    }
    // from over the road, looking down along it: the puddles and what they mirror
    await page.evaluate(() => { const W = window.world, T = W.THREE, p = W.H.pos, eye = new T.Vector3(p.x + 6, p.y + 7, p.z + 6), aim = new T.Vector3(p.x - 8, p.y, p.z - 8);
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; W.step(4, 1 / 30, true); });
    await page.screenshot({ path: path.join(out, `wet-${hour}-above.png`) });
    await page.evaluate(() => { window.world.preRender = null; });
    const v = await page.evaluate(() => +(window.world.wet.v || 0).toFixed(2));
    R.expect(v > 0.5, 'wet', 'the ground is wet', 'wet ' + v);
    bad += await done();
  }
  return bad;
});
