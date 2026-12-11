// Interaction IK: a hand stays on a (moving) prop and the hips on a seat while a clip plays underneath; feet stay planted.
//   node tests/interact.mjs   (CHROME=/path/to/chrome if not on a Mac)
import { start, openPage, reporter, run } from './lib/harness.mjs';

run(async () => {
  const R0 = reporter('interact'), R = { ok: (m, c, d) => R0.expect(!!c, 'interact', m, d === undefined ? '' : String(d)) };
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const r = await page.evaluate(async () => {
    const d = window.dev, K = await import('/src/anim/clips.js'), A = await import('/src/acts.js'), I = await import('/src/anim/interact.js'), THREE = d.THREE, man = d.man, B = man.bones;
    const out = {}, W = n => B[n].getWorldPosition(new THREE.Vector3());
    for (const place of [{ x: 0, z: 0, ry: 0 }, { x: 2.3, z: -1.1, ry: 0.9 }]) {
      man.root.position.set(place.x, 0, place.z); man.root.rotation.set(0, place.ry, 0); man.root.updateMatrixWorld(true);
      const key = place.ry ? 'moved' : 'origin';
      // 1. hand on a prop that drifts in front of him while a drink clip plays
      const clip = await K.ensure('drink_soda'), prop = new THREE.Vector3();
      let worst = 0, n = 0;
      for (let t = 0; t < 8; t += 0.1) {
        const local = new THREE.Vector3(-0.2 + Math.sin(t) * 0.05, 1.15 + Math.sin(t * 1.7) * 0.06, 0.22 + Math.cos(t) * 0.04);
        const patch = I.holdPatch(man, 'R', () => prop.copy(local).applyMatrix4(man.root.matrixWorld));
        man.root.position.y = 0; A.applyAct(man, { clip: { name: 'drink_soda', t }, ...patch });
        worst = Math.max(worst, W('handR').distanceTo(prop.copy(local).applyMatrix4(man.root.matrixWorld))); n++;
      }
      out['hold_' + key] = worst;
      // 2. sit on seats of two heights
      for (const seat of [0.45, 0.62]) {
        let hipErr = 0, footDrift = 0, footLift = 0, f0 = null;
        for (let t = 0; t < 10; t += 0.25) {
          man.root.position.y = 0; A.applyAct(man, { clip: { name: 'sit_high_stool', t }, ...I.seatPatch(seat) });
          hipErr = Math.max(hipErr, Math.abs((W('hips').y - man.root.position.y * 0) - (seat + I.HIP_ABOVE_SEAT)));
          const f = [W('footL'), W('footR')]; f0 = f0 || f.map(v => v.clone());
          footDrift = Math.max(footDrift, ...f.map((v, i) => Math.hypot(v.x - f0[i].x, v.z - f0[i].z)));
          footLift = Math.max(footLift, ...f.map(v => Math.abs(v.y - 0.115)));
        }
        out[`seat${seat}_${key}`] = { hipErr, footDrift, footLift };
      }
    }
    return out;
  });
  for (const k of ['origin', 'moved']) {
    R.ok(`hand holds a moving prop within 2 cm for 8 s under a clip (${k})`, r['hold_' + k] < 0.02, (r['hold_' + k] * 100).toFixed(2) + ' cm');
    for (const s of [0.45, 0.62]) { const q = r[`seat${s}_${k}`];
      R.ok(`seat ${s} m (${k}): hips within 2 cm, feet planted within 2 cm of the floor and still`, q.hipErr < 0.02 && q.footDrift < 0.02 && q.footLift < 0.02, `hips ${(q.hipErr * 100).toFixed(1)} drift ${(q.footDrift * 100).toFixed(1)} lift ${(q.footLift * 100).toFixed(1)} cm`); }
  }
  await ctx.close();
  return R0.finish();
});
