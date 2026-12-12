// Entertainment -> founding: a game room the agents founded, seen from its street and from inside. One gate, a few stills.
//   node tests/play/gameroom.mjs   -> build-cache/review/play/gameroom/
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { run, arg } from '../lib/harness.mjs';
const USE = arg('use') || 'game room';
run(async () => {
  const { page, out, R, done } = await boot('gameroom', { hour: 20, keepCards: false });
  const lots = await page.evaluate(USE => { const W = window.world; return W.town.plan.lots.map((L, i) => [i, L]).filter(([, L]) => L.use === USE && L.founded).map(([i, L]) => ({ i, x: L.x, z: L.z, ward: L.ward })); }, USE);
  R.expect(lots.length > 0, 'gameroom', 'game rooms stand in the built town', `${lots.length} lots`);
  let shot = 0;
  for (const q of lots.slice(0, 3)) {
    await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz + 14, 0), [q.x, q.z]); await settle(page);
    const dz = await page.evaluate(() => window.world.town.dz), id = `lot:${Math.round(q.x)},${Math.round(q.z + dz)}`;   // the town's lots are shifted by dz
    const has = await page.waitForFunction(id => [...window.world.interiors.sites].some(s => s.id === id), { timeout: 30000, polling: 300 }, id).then(() => true).catch(() => false);
    await page.evaluate(() => window.world.step(3, 1 / 30, true)); await page.screenshot({ path: path.join(out, `front-${shot}.png`) });
    if (!has) { R.expect(false, 'gameroom', `room ${q.i} has a walk-in inside`, id); shot++; continue; }
    const ok = await page.evaluate(id => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id); if (!s?.doors?.length) return false;
      s.anchor.updateWorldMatrix(true, false); const [x, , z] = s.doors[0], v = new W.THREE.Vector3(x, 0, z - 2.2).applyMatrix4(s.anchor.matrixWorld); W.teleport(v.x, v.z, 0); W.H.pos.y = v.y + 0.2; return true; }, id);
    await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, id).catch(() => {});
    await page.evaluate(() => window.world.step(6, 1 / 30, true)); await page.screenshot({ path: path.join(out, `inside-${shot}.png`) });
    R.expect(ok, 'gameroom', `room ${q.i} opens and is entered`, id); shot++;
  }
  process.exitCode = (await done()) ? 1 : 0;
});
