// Stand by a bus stand's bays and look along them: node tests/playtest/bays.mjs
import path from 'node:path';
import fs from 'node:fs';
import { boot } from '../play/lib.mjs';
import { run as runMain, ROOT } from '../lib/harness.mjs';
const DIR = path.resolve(ROOT, '../build-cache/review/playtest/yard'); fs.mkdirSync(DIR, { recursive: true });
runMain(async () => {
  const B = await boot('bays'), { page } = B;
  const r = await page.evaluate(() => { const W = window.world, F = W.frontNamed('bus stand', W.H.pos.x, W.H.pos.z); W.teleportTo(F); for (let k = 0; k < 600 && W.landing; k++) W.step(1, 1 / 30, false); W.step(60, 1 / 30, false);
    const all = [...W.chunks.values()].flatMap(c => (c.p.vehicles || []).filter(v => v.stand)), v = all.filter(v => v.plan.kind === 'bus').sort((a, b) => Math.hypot(a.x - W.H.pos.x, a.z - W.H.pos.z) - Math.hypot(b.x - W.H.pos.x, b.z - W.H.pos.z))[0] || all[0];
    if (!v) return { stands: all.length };
    W.teleport(v.x + Math.cos(v.ry) * 6, v.z - Math.sin(v.ry) * 6); W.step(60, 1 / 30, false); 
    const y = W.H.pos.y; W.preRender = () => { W.camera.position.set(v.x + Math.sin(v.ry) * 11 + Math.cos(v.ry) * 8, y + 2.6, v.z + Math.cos(v.ry) * 11 - Math.sin(v.ry) * 8); W.camera.lookAt(v.x, y + 1.4, v.z); W.camera.updateMatrixWorld(); }; W.step(2, 1 / 30, true); W.preRender = null;
    return { stands: all.length, kinds: all.reduce((o, v) => (o[v.plan.kind] = (o[v.plan.kind] || 0) + 1, o), {}) }; });
  console.log(JSON.stringify(r));
  await page.screenshot({ path: path.join(DIR, 'bays.jpg'), type: 'jpeg', quality: 80 });
  return B.done();
});
