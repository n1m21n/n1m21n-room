// How far apart are two clips on the puppet? Plays both frame by frame and measures joint positions (man-local, metres).
//   CHROME=... node tools/clipdiff.mjs truth.json other.json [--sheet=out.png]
import fs from 'node:fs';
import { start, openPage, run } from '../tests/lib/harness.mjs';
run(async () => {
  const [a, b] = process.argv.slice(2).filter(x => !x.startsWith('--')).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const r = await page.evaluate(async (A, Bc) => {
    const d = window.dev, THREE = d.THREE, B = d.man.bones, root = d.man.root, K = await import('/src/anim/clips.js');
    const J = ['head', 'upperarmL', 'forearmL', 'handL', 'upperarmR', 'forearmR', 'handR', 'shinL', 'footL', 'shinR', 'footR', 'chest'];
    const pose = (c, t) => { for (const x of Object.values(B)) x.quaternion.copy(x.userData.rest); root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.updateMatrixWorld(true); K.applyClip(d.man, c, t, { root: true }); root.updateMatrixWorld(true);
      return J.map(n => root.worldToLocal(B[n].getWorldPosition(new THREE.Vector3())).toArray()); };
    const n = Math.min(A.frames, Bc.frames), fps = A.fps, err = Object.fromEntries(J.map(j => [j, []])); let rootErr = 0;
    for (let f = 0; f < n; f++) { const t = f / fps, pa = pose(A, t), pb = pose(Bc, t);
      J.forEach((j, i) => err[j].push(Math.hypot(pa[i][0] - pb[i][0], pa[i][1] - pb[i][1], pa[i][2] - pb[i][2]))); }
    const out = {}; for (const j of J) { const e = err[j]; out[j] = { mean: e.reduce((s, v) => s + v, 0) / e.length, max: Math.max(...e) }; }
    return out;
  }, a, b);
  let all = 0, k = 0, worst = 0;
  for (const [j, v] of Object.entries(r)) { console.log(j.padEnd(10), 'mean', (v.mean * 100).toFixed(1).padStart(5), 'cm   max', (v.max * 100).toFixed(1).padStart(5), 'cm'); all += v.mean; k++; worst = Math.max(worst, v.max); }
  console.log(`overall mean ${(all / k * 100).toFixed(1)} cm, worst ${(worst * 100).toFixed(1)} cm`);
  await ctx.close();
});
