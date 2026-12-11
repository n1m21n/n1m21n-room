// Dump the puppet's rest skeleton (joint positions + parents, body frame) to src/anim/rig.json.
// The BVH retargeter (src/anim/bvh.js) runs in plain node and reads this instead of loading man.glb.
//   CHROME=/path/to/chrome node tools/dump_rig.mjs
import fs from 'node:fs';
import { start, openPage, run } from '../tests/lib/harness.mjs';
run(async () => {
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const rig = await page.evaluate(() => {
    const d = window.dev, B = d.man.bones, root = d.man.root, THREE = d.THREE;
    for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    const r = n => +n.toFixed(4), out = { bones: {} };
    for (const [n, b] of Object.entries(B)) {
      const p = b.getWorldPosition(new THREE.Vector3()), par = Object.entries(B).find(([, o]) => o === b.parent)?.[0] || null;
      out.bones[n] = { parent: par, pos: [r(p.x), r(p.y), r(p.z)] };
    }
    return out;
  });
  fs.writeFileSync(new URL('../src/anim/rig.json', import.meta.url), JSON.stringify(rig, null, 1) + '\n');
  console.log('rig.json:', Object.keys(rig.bones).length, 'bones');
  await ctx.close();
});
