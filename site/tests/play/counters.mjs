// Played: the cinema's window sells a ticket for the week's film, the notices carry the town's open jobs.
//   node tests/play/counters.mjs
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('counters', { keepCards: false });
  const inside = async name => {
    const at = await page.evaluate(name => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === name); if (!f) return null; const F = W.town.footOf?.(f) || f; return [F.x, F.z + W.town.dz]; }, name);
    if (!at) return false;
    await page.evaluate(([x, z]) => window.world.teleport(x, z, 0), at); await settle(page);
    const pre = 'fac:' + name + ':';
    await page.waitForFunction(p => [...window.world.interiors.sites].some(s => s.id.startsWith(p)), { timeout: 20000, polling: 300 }, pre).catch(() => {});
    const id = await page.evaluate(p => { const W = window.world, s = [...W.interiors.sites].find(s => s.id.startsWith(p)); if (!s?.doors?.length) return null;
      s.anchor.updateWorldMatrix(true, false); const [x, , z] = s.doors[0], v = new W.THREE.Vector3(x, 0, z - 3.2).applyMatrix4(s.anchor.matrixWorld); W.teleport(v.x, v.z, 0); W.H.pos.y = v.y + 0.2; return s.id; }, pre);
    if (!id) return false;
    await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, id).catch(() => {});
    await page.evaluate(() => window.world.step(60, 1 / 30, false));
    return true;
  };

  if (await inside('cinema')) {
    const r = await page.evaluate(() => { const W = window.world, ps = W.uw.points, p = ps.find(p => p.till === 'cinema') || ps.find(p => p.till || p.queue);
      if (!p) return { points: ps.length }; W.setHour(18); W.place(p.pos.x, p.pos.y + 0.05, p.pos.z, p.yaw); W.uw.openCounter(p);
      return { till: p.till || p.facility?.type || p.facility, items: W.uw.card?.items.map(g => [g.label, g.price]) }; });
    const t = r.items?.find(([l]) => /ticket for "/.test(l));
    (t ? R.ok : R.fail)('cinema ticket', JSON.stringify(r));
    await page.evaluate(() => { window.world.step(2, 1 / 30, true); }); await page.screenshot({ path: path.join(out, 'cinema.png') });
    await page.evaluate(() => window.world.uw.close());
  } else R.fail('cinema', 'not walk-in');

  let said = null;
  for (const name of ['town hall', 'ward office', 'ward reading room', 'post office', 'library', 'community hall', 'municipal council', 'police station', 'railway station']) {
    if (!await inside(name)) continue;
    said = await page.evaluate(() => { const W = window.world, p = W.uw.points.find(p => p.kind === 'read' && /notices/.test(p.label || '')); if (!p) return null;
      W.place(p.pos.x, p.pos.y + 0.05, p.pos.z, p.yaw); W.step(2, 1 / 30, true); W.use(); W.step(2, 1 / 30, true); return document.querySelector('.toast')?.textContent || null; });
    if (said) { await page.screenshot({ path: path.join(out, 'notices.png') }); said = name + ': ' + said; break; }
  }
  (said && /Jobs in town/.test(said) ? R.ok : R.fail)('jobs board', said || 'no notices point found');
  return done();
});
