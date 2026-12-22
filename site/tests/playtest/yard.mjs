// Look at a works yard from its gate, and count the hands there: node tests/playtest/yard.mjs "water works,slaughterhouse" [--run=yard]
import fs from 'node:fs';
import path from 'node:path';
import { boot } from '../play/lib.mjs';
import { arg, run as runMain, ROOT } from '../lib/harness.mjs';
const NAMES = (process.argv[2] || 'water works').split(','), DIR = path.resolve(ROOT, '../build-cache/review/playtest', arg('run') || 'yard'); fs.mkdirSync(DIR, { recursive: true });
runMain(async () => {
  const B = await boot('yard');
  const { page } = B;
  for (const n of NAMES) {
    const r = await page.evaluate(n => { const W = window.world, F = W.frontNamed(n, W.H.pos.x, W.H.pos.z); if (!F) return null; W.teleportTo(F); for (let k = 0; k < 600 && W.landing; k++) W.step(1, 1 / 30, false); W.step(90, 1 / 30, false);
      const hands = [...W.chunks.values()].flatMap(c => c.yard?.people || []), folk = [...W.chunks.values()].flatMap(c => c.g?.userData?.yardFolk || []).length;
      // the whole plot from above its front
      const f = F.box, [ox, oz] = F.o, y = W.H.pos.y, r = Math.max(f.w, f.d); W.preRender = () => { W.camera.position.set(f.x + ox * r * 0.75, y + r * 0.6, f.z + oz * r * 0.75); W.camera.lookAt(f.x, y, f.z); W.camera.updateMatrixWorld(); }; W.step(2, 1 / 30, true); W.preRender = null;
      return { hands: hands.length, folk }; }, n);
    console.log(n, JSON.stringify(r));
    await page.screenshot({ path: path.join(DIR, `${n.replace(/ /g, '-')}.jpg`), type: 'jpeg', quality: 72 });
  }
  return B.done();
});
