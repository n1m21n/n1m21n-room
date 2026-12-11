// Stills of the base POSES and the hand-written ACTS for the animation catalogue (tools/catalog.py packs them).
//   CHROME=... node tools/catalog_shots.mjs --out=/tmp/cat
// ACTS are shown with no props (no chair/desk), at three act-times; some seated acts therefore hover.
import fs from 'node:fs';
import path from 'node:path';
import { start, openPage, run, arg } from '../tests/lib/harness.mjs';
run(async () => {
  const out = path.resolve(arg('out', '/tmp/cat')); fs.mkdirSync(out, { recursive: true });
  const ctx = await start(), { page } = await openPage(ctx, { w: 360, h: 360, dpr: 1 });
  const res = await page.evaluate(async () => {
    const d = window.dev, M = await import('/src/man.js'), A = await import('/src/acts.js'), THREE = d.THREE, B = d.man.bones, root = d.man.root;
    if (d.player.st.seated) d.player.stand(); d.sky('day'); d.renderer.setAnimationLoop(null); d.player.st.frozen = true;
    const P = new THREE.Vector3(-4, 0, 4), shot = () => {
      const a = 25 * Math.PI / 180, cam = d.camera;
      const h = B.hips.getWorldPosition(new THREE.Vector3()), ty = Math.max(0.55, Math.min(0.95, h.y)); cam.position.set(h.x + Math.sin(a) * 3.2, ty + 0.2, h.z + Math.cos(a) * 3.2); cam.lookAt(h.x, ty, h.z); cam.updateMatrixWorld(); d.render();
      return d.renderer.domElement.toDataURL('image/jpeg', 0.8);
    };
    const place = () => { root.rotation.set(0, 0, 0); root.position.x = P.x; root.position.z = P.z; root.updateMatrixWorld(true); };
    const poses = {}, acts = {};
    for (const n of Object.keys(M.POSES)) { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); d.man.pose(n); place(); if (n === 'lying') { root.rotation.set(-Math.PI / 2, 0, 0); root.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), 1.1); root.position.y = 0.3; root.updateMatrixWorld(true); } poses[n] = { shots: [shot()] }; }
    for (const n of Object.keys(A.ACTS)) {
      const sh = [], err = [];
      for (const t of [0.8, 2.5, 4.2]) {
        try { root.position.y = 0; A.applyAct(d.man, A.ACTS[n](t, t, { tt: t })); place(); sh.push(shot()); } catch (e) { err.push(String(e.message || e).slice(0, 80)); break; }
      }
      acts[n] = { shots: sh, err };
    }
    return { poses, acts };
  });
  for (const k of ['poses', 'acts']) for (const [n, v] of Object.entries(res[k])) {
    const dir = path.join(out, k, n); fs.mkdirSync(dir, { recursive: true });
    v.shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.jpg`), Buffer.from(s.split(',')[1], 'base64')));
    if (v.err?.length) console.log(k, n, 'ERR', v.err[0]);
  }
  console.log(Object.keys(res.poses).length, 'poses', Object.keys(res.acts).length, 'acts');
  await ctx.close();
});
