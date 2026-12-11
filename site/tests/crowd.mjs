// Crowd walkers use the same mocap walk cycles as him (crowd.js person.gait): smooth, feet on the ground, feet stay on the ground.
//   node tests/crowd.mjs   (CHROME=/path/to/chrome if not on a Mac)
import { start, openPage, reporter, run } from './lib/harness.mjs';
run(async () => {
  const R = reporter('crowd');
  const ctx = await start(), { page, errors } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const out = await page.evaluate(async () => {
    const { spawn } = await import('/src/crowd.js'), { ensureAll } = await import('/src/anim/clips.js');
    await ensureAll(['cycle_walk_slow', 'cycle_walk', 'cycle_walk_brisk']);
    const res = {};
    for (const seed of [3, 11, 27]) for (const speed of [0.6, 1.1, 1.6]) {
      const p = await spawn(seed); window.dev.scene.add(p.g); p.g.position.set(0, 0, 0);
      const names = Object.keys(p.bones); let prev = null, worst = 0, minY = 9;
      for (let i = 0; i < 240; i++) {
        p.g.position.z += speed / 60; p.gait(speed, 1 / 60); p.g.updateMatrixWorld(true);
        const cur = names.map(n => p.bones[n].quaternion.clone().normalize());
        if (prev) cur.forEach((q, k) => worst = Math.max(worst, q.angleTo(prev[k]) * 180 / Math.PI));
        prev = cur; const v = new window.dev.THREE.Vector3();
        const f = ['footL', 'footR'].map(n => p.bones[n].getWorldPosition(v.clone()));
        minY = Math.min(minY, ...f.map(x => x.y - p.g.position.y));
      }
      res[`${seed}@${speed}`] = { worst, minY, ok: names.every(n => p.bones[n].quaternion.toArray().every(Number.isFinite)) };
      window.dev.scene.remove(p.g);
    }
    return res;
  });
  for (const [k, r] of Object.entries(out)) {
    R.expect(r.ok && r.worst < 25, k, `bone step ${r.worst.toFixed(1)} deg, finite ${r.ok}`);
    R.expect(r.minY > -0.06, k + ' feet', `lowest ankle ${(r.minY * 100).toFixed(1)} cm vs ground`);
  }
  R.expect(!errors.filter(e => !/api\/thought/.test(e)).length, 'no page errors', errors.slice(0, 2).join(' | '));
  await ctx.close();
  return R.finish();
});
