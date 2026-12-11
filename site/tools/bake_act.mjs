// Bake a hand-written act (src/acts.js) into a clip (JSON, src/clips format) and optionally render it from a fixed camera.
//   CHROME=... node tools/bake_act.mjs greet --secs=4 --fps=15 --out=/tmp/x [--video]    -> /tmp/x/greet.json (+ frames/*.png)
// Used to test the video pipeline against a known truth, and to turn existing acts into data.
import fs from 'node:fs';
import path from 'node:path';
import { start, openPage, run, arg } from '../tests/lib/harness.mjs';
run(async () => {
  const act = process.argv[2], secs = +arg('secs', 4), fps = +arg('fps', 15), out = path.resolve(arg('out', '.')), video = process.argv.includes('--video');
  const cam = arg('cam', '25');      // camera yaw off the man's front, degrees
  fs.mkdirSync(path.join(out, 'frames'), { recursive: true });
  const ctx = await start(), { page } = await openPage(ctx, { w: 640, h: 480, dpr: 1 });
  const n = Math.round(secs * fps);
  const res = await page.evaluate(async (act, n, fps, video, camYaw) => {
    const d = window.dev, THREE = d.THREE, B = d.man.bones, root = d.man.root, A = await import('/src/acts.js');
    if (d.player.st.seated) d.player.stand(); d.player.cancelAuto?.();
    root.position.set(-4, 0, 4); root.rotation.set(0, 0, 0); d.sky('day');
    const rest = () => { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); root.rotation.set(0, 0, 0); root.position.set(-4, 0, 4); root.updateMatrixWorld(true); };
    rest(); const Rr = {}, rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    for (const [k, b] of Object.entries(B)) Rr[k] = rq.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    const bones = {}, rootArr = [], shots = []; let first = true;
    for (let f = 0; f < n; f++) {
      const t = f / fps; root.position.set(-4, 0, 4);
      A.applyAct(d.man, A.ACTS[act](t, t, { tt: t })); root.updateMatrixWorld(true);
      rootArr.push(0, +(root.position.y).toFixed(4), 0);
      for (const [k, b] of Object.entries(B)) {
        const dq = Rr[k].clone().multiply(b.userData.rest.clone().invert()).multiply(b.quaternion).multiply(Rr[k].clone().invert());
        if (first === false && bones[k]) { const a = bones[k], l = a.length; if (a[l - 4] * dq.x + a[l - 3] * dq.y + a[l - 2] * dq.z + a[l - 1] * dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); }
        (bones[k] ||= []).push(+dq.x.toFixed(4), +dq.y.toFixed(4), +dq.z.toFixed(4), +dq.w.toFixed(4));
      }
      first = false;
      if (video) {
        const c = root.position, a = camYaw * Math.PI / 180, cam = d.camera;
        cam.position.set(c.x + Math.sin(a) * 3.4, 1.0, c.z + Math.cos(a) * 3.4); cam.lookAt(c.x, 0.95, c.z); cam.fov = 38; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        d.render(); shots.push(d.renderer.domElement.toDataURL('image/png'));
      }
    }
    for (const k of Object.keys(bones)) if (!bones[k].some((v, i) => i % 4 === 3 && Math.abs(v) < 0.99999)) delete bones[k];
    return { bones, root: rootArr, shots };
  }, act, n, fps, video, +cam);
  const clip = { v: 1, name: act, fps, frames: n, loop: false, tags: { category: 'act' }, source: { license: 'own' }, root: res.root, bones: res.bones };
  fs.writeFileSync(path.join(out, act + '.json'), JSON.stringify(clip));
  res.shots.forEach((s, i) => fs.writeFileSync(path.join(out, 'frames', `f${String(i).padStart(4, '0')}.png`), Buffer.from(s.split(',')[1], 'base64')));
  console.log(`baked ${act}: ${n} frames, ${Object.keys(clip.bones).length} bones, ${res.shots.length} images`);
  await ctx.close();
});
