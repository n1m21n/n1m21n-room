import { boot, settle } from '../play/lib.mjs';
import { run as runMain } from '../lib/harness.mjs';
runMain(async () => {
  const B = await boot('pr', { query: '&rain=0&seed=1' }), { page } = B;
  await page.evaluate(() => window.world.teleport(-227, -886, 0)); await settle(page);
  for (let k = 0; k < 40; k++) { await page.evaluate(() => window.world.step(10, 1 / 30, false)); await new Promise(r => setTimeout(r, 80)); }
  console.log('R', await page.evaluate(() => { const W = window.world, es = [...W.occupancy.walkers.pool.values()].filter(e => e.p); let bad = 0; for (const e of es) if (Object.values(e.p.bones).some(b => !Number.isFinite(b.quaternion.x))) bad++;
    const e = es[0], v = e.g.getWorldPosition(new W.THREE.Vector3()), h = W.H.pos; W.preRender = () => { W.camera.position.set(h.x, h.y + 2.2, h.z + 0.3); W.camera.lookAt(v.x, v.y + 1.1, v.z); W.camera.updateMatrixWorld(); }; W.step(3, 1 / 30, true); return `${bad} of ${es.length} broken`; }));
  await page.screenshot({ path: '/tmp/claude-0/s/546401777384/scratchpad/heads-fixed.jpg' });
  return B.done();
});
