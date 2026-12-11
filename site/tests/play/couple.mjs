// Bonds in play: two who are out together, found on an evening street, photographed from the side, followed and listened
// to. What it checks: the two are drawn near each other without overlapping, and their talk plays when he walks by them.
//   node tests/play/couple.mjs   -> build-cache/review/play/couple/*.png + report.json
import path from 'node:path';
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('couple', { hour: 18.5 });
  await page.evaluate(() => { const A = window.world.audio, fx = A.fx.bind(A); window.__murmur = 0; A.fx = (n, o) => { if (n === 'murmur') window.__murmur++; return fx(n, o); }; });
  // every pair drawn within 150 m of him: both bodies, so the gap between them can be measured
  const pairs = () => page.evaluate(() => { const W = window.world, B = W.bodiesNear(W.H.pos.x, W.H.pos.z, 150).filter(b => b.sys === 'street');
    const bySeed = new Map(B.map(b => [b.id, b]));
    return B.filter(b => b.ref.n.with && bySeed.has(b.ref.n.mate) && b.id < b.ref.n.mate).map(b => { const m = bySeed.get(b.ref.n.mate);
      return { a: b.id, b: m.id, x: (b.x + m.x) / 2, z: (b.z + m.z) / 2, y: b.y ?? W.groundAt(b.x, b.z), gap: Math.hypot(b.x - m.x, b.z - m.z), min: b.r + m.r, dx: m.x - b.x, dz: m.z - b.z }; }); });
  let found = null;
  const places = [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150], [250, 200], [-250, -200]];
  for (const h of [18.5, 19.5, 17.5, 20.5]) {
    for (const [ox, oz] of places) {
      await page.evaluate((h, x, z) => { window.world.setHour(h); window.world.teleport(x, z, 0); }, h, SPAWN[0] + ox, SPAWN[1] + oz);
      await settle(page); await page.evaluate(() => window.world.step(150, 1 / 30, false));
      const p = await pairs();
      console.log(`hour ${h} at +${ox},+${oz}: ${p.length} pairs drawn`);
      if (p.length) { found = p[0]; break; }
    }
    if (found) break;
  }
  if (!found) { R.fail('a couple on the street', 'none drawn at any of the places and hours tried'); return done(); }
  R.ok('a couple on the street', `gap ${found.gap.toFixed(2)} m`);

  // walk beside them for half a minute: stay 3 m off, count the talk, watch the gap
  let worst = Infinity, widest = 0, seen = 0, shots = 0, now = found;
  for (let k = 0; k < 30; k++) {
    await page.evaluate((x, z) => window.world.teleport(x + 3, z, 0), now.x, now.z);
    await page.evaluate(() => window.world.step(30, 1 / 30, false));
    const q = (await pairs()).find(p => p.a === found.a && p.b === found.b);
    if (!q) continue;
    now = q; seen++; worst = Math.min(worst, q.gap - q.min); widest = Math.max(widest, q.gap);
    if (k % 10 === 2) {                                     // from the side of the line they walk in, so both are in full
      await page.evaluate(q => { const W = window.world, T = W.THREE, l = Math.hypot(q.dx, q.dz) || 1, nx = -q.dz / l, nz = q.dx / l;
        const eye = new T.Vector3(q.x + nx * 3.2, q.y + 1.6, q.z + nz * 3.2), aim = new T.Vector3(q.x, q.y + 1, q.z);
        W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; }, q);
      await page.evaluate(() => window.world.step(2, 1 / 30, true));
      await page.screenshot({ path: path.join(out, `pair-${++shots}.png`) });
      await page.evaluate(() => { window.world.preRender = null; });
    }
  }
  const talk = await page.evaluate(() => window.__murmur);
  (seen >= 10 ? R.ok : R.fail)('they stay together', `seen as a pair ${seen} of 30 seconds, widest gap ${widest.toFixed(2)} m`);
  (worst > -0.1 ? R.ok : R.fail)('they do not overlap', `closest: ${worst.toFixed(2)} m past touching`);
  (talk > 0 ? R.ok : R.fail)('their talk is heard', `${talk} turns of talk played`);
  return done();
});
