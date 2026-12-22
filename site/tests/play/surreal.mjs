// The surreal layer, to look at: each thing in the sky from below and beside it, townsfolk with odd heads up close,
// and the street under it all. -> build-cache/review/play/surreal/*.png (GitHub keeps them as the run's artifact).
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { run } from '../lib/harness.mjs';

await run(async () => {
  const { page, out, R, done } = await boot('surreal', { hour: 11, tier: 'high' });
  await settle(page);
  // hold the camera where a still asks for it
  const shoot = async (name, eye, at) => {
    await page.evaluate((e, a) => { const W = window.world; W.preRender = () => { W.camera.position.set(...e); W.camera.lookAt(...a); W.camera.updateMatrixWorld(); }; W.step(3, 1 / 30, true); }, eye, at);
    await page.screenshot({ path: path.join(out, name + '.png') });
  };
  await page.evaluate(() => window.world.step(30, 1 / 30, true));
  await page.screenshot({ path: path.join(out, 'street.png') });
  const things = await page.evaluate(() => window.world.surreal.things.map(o => o.g.position.toArray()));
  if (!things.length) R.fail('sky', 'nothing adrift');
  for (const [i, p] of things.slice(0, 5).entries()) await shoot(`sky-${i}`, [p[0] + 9, p[1] - 8, p[2] + 24], p);
  // one of each head kind that the town near him is wearing
  const heads = await page.evaluate(() => { const W = window.world, seen = new Map(), v = new W.THREE.Vector3(), f = new W.THREE.Vector3();
    W.scene.updateMatrixWorld(true);
    W.scene.traverseVisible(o => { if (!o.name.startsWith('oddhead-') || seen.has(o.name)) return; o.getWorldPosition(v); o.getWorldDirection(f); seen.set(o.name, { name: o.name, at: v.toArray(), f: f.toArray() }); });
    return [...seen.values()]; });
  console.log('odd heads near: ' + (heads.map(h => h.name).join(', ') || 'none'));
  for (const h of heads) await shoot(h.name, [h.at[0] + h.f[0] * 1.6, h.at[1] + 0.1, h.at[2] + h.f[2] * 1.6], [h.at[0], h.at[1] - 0.2, h.at[2]]);
  // the rooftop paintings, nearest first, from across the street
  const art = await page.evaluate(() => { const H = window.world.H.pos; return [...window.world.paintings.values()].sort((a, b) => Math.hypot(a[0] - H.x, a[2] - H.z) - Math.hypot(b[0] - H.x, b[2] - H.z)).slice(0, 3); });
  if (!art.length) R.fail('paintings', 'none on the roofs near him');
  for (const [i, [x, y, z, fx, fz]] of art.entries()) await shoot(`painting-${i}`, [x + fx * 9 + fz * 3, y + 1, z + fz * 9 - fx * 3], [x, y + 1.6, z]);
  // the doors: one up close, then walk into it and see that he comes out at its partner
  const d = await page.evaluate(() => window.world.sdoors?.doors.map(d => ({ x: d.x, y: d.y, z: d.z, a: d.a, to: [d.to.x, d.to.z] })) || []);
  if (!d.length) R.fail('doors', 'no doors stood up');
  else {
    const a = d[0], s = Math.sin(a.a), c = Math.cos(a.a);
    await page.evaluate((x, z) => { const W = window.world; W.preRender = null; W.teleport(x, z); }, a.x + s * 4, a.z + c * 4);
    await settle(page);
    await shoot('door', [a.x + s * 4.5 + c * 1.5, a.y + 1.9, a.z + c * 4.5 - s * 1.5], [a.x, a.y + 1.3, a.z]);
    const end = await page.evaluate((x, z) => { const W = window.world; W.preRender = null; W.H.pos.set(x, W.H.pos.y, z); W.step(2, 1 / 30, false); return [W.H.pos.x, W.H.pos.z]; }, a.x, a.z);
    const off = Math.hypot(end[0] - a.to[0], end[1] - a.to[1]);
    console.log(`${d.length} doors; came out ${off.toFixed(1)} m from the partner`);
    if (off > 4) R.fail('doors', 'walking in did not take him to the partner');
    await settle(page); await page.evaluate(() => window.world.step(30, 1 / 30, true));
    await page.screenshot({ path: path.join(out, 'door-out.png') });
  }
  await done();
});
