// Body polish: soft knees keep the ankles at rest height, the fingers close index-first with the little finger trailing, the toe bone exists and bends.
//   node tests/polish.mjs   (CHROME=/path/to/chrome if not on a Mac)
import { start, openPage, reporter, run } from './lib/harness.mjs';

run(async () => {
  const R = reporter('polish'), ok = (m, c, d = '') => R.expect(!!c, 'polish', m, String(d));
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const r = await page.evaluate(async () => {
    const d = window.dev, A = await import('/src/acts.js'), T = await import('/src/anim/toes.js'), THREE = d.THREE, man = d.man, B = man.bones, out = {};
    d.renderer.setAnimationLoop(null); man.root.position.set(0, 0, 0); man.root.rotation.set(0, 0, 0);
    // soft knees: bent, and the ankles still at rest height
    for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);
    A.applyAct(man, A.ACTS.sigh(1.5, 1.5, { tt: 1.5 })); man.root.updateMatrixWorld(true);
    out.ankleL = B.footL.getWorldPosition(new THREE.Vector3()).y; out.ankleR = B.footR.getWorldPosition(new THREE.Vector3()).y;
    out.knee = B.shinL.quaternion.angleTo(B.shinL.userData.rest);
    // fingers: a fist, one frame at a time at 60 fps: index leads, little finger trails
    const bone = n => B[n], ang = n => bone(n).quaternion.angleTo(bone(n).userData.rest);
    A.relaxHands(B); let t = 0;
    for (let i = 0; i < 8; i++) { A.applyAct(man, { grip: { handR: i < 2 ? 'relax' : 'fist' }, dt: 1 / 60, tick: ++t }); }
    out.idx = ang('idx1R'); out.pky = ang('pky1R');
    // toes: a bone on each foot, weighted; heel up bends it
    out.toes = !!B.toeL && !!B.toeR && B.toeL.parent === B.footL;
    let bad = 0, n = 0; man.root.traverse(o => { if (!o.isSkinnedMesh) return; const w = o.geometry.attributes.skinWeight; for (let i = 0; i < w.count; i++) { const s = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i); n++; if (Math.abs(s - 1) > 0.02) bad++; } });
    out.badW = bad; out.nW = n;
    for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);
    B.footL.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(B.toeL.userData.axis, 0.5)); man.root.updateMatrixWorld(true); T.toePass(B, 1);
    out.toeBend = B.toeL.quaternion.angleTo(B.toeL.userData.rest);
    return out; });
  ok('soft knee: ankles stay within 3 mm of rest height 0.115', Math.abs(r.ankleL - 0.115) < 0.003 && Math.abs(r.ankleR - 0.115) < 0.003, `${r.ankleL.toFixed(4)} / ${r.ankleR.toFixed(4)}`);
  ok('soft knee: the knee is bent a little (0.05-0.3 rad)', r.knee > 0.05 && r.knee < 0.3, r.knee.toFixed(3));
  ok('fingers: the index closes ahead of the little finger', r.idx > r.pky + 0.02, `idx ${r.idx.toFixed(2)} pky ${r.pky.toFixed(2)}`);
  ok('toe bones on both feet', r.toes);
  ok('skin weights still sum to 1 after the split', r.badW === 0, `${r.badW}/${r.nW} off`);
  ok('toe bends when the heel is up', r.toeBend > 0.2, r.toeBend.toFixed(2));
  await ctx.close();
  return R.finish();
});
