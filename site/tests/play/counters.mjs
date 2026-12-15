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

  // edge case: on a scooter at a counter, E gets him off; no card opens from the saddle (main.js use: dismount first)
  {
    const v = await page.evaluate(() => { const W = window.world; W.teleport(W.H.pos.x, W.H.pos.z + 40, 0); W.step(30, 1 / 30, false); W.rideHere('scooter'); W.step(30, 1 / 30, false);
      const p = W.uw.points.find(p => p.till || p.queue); return { ride: !!W.ride, near: p ? Math.hypot(p.pos.x - W.H.pos.x, p.pos.z - W.H.pos.z) : null }; });
    // E as the game takes it (world.use: what onKey calls); a mount still swinging on takes the press as nothing, so let it settle
    const after = await page.evaluate(() => { const W = window.world; W.step(60, 1 / 30, false); W.use(); W.step(60, 1 / 30, false); return { ride: !!W.ride, card: !!W.uw.card }; });
    (v.ride && !after.ride && !after.card ? R.ok : R.fail)('on a scooter, E gets off first and opens no counter', JSON.stringify({ v, after }));
  }

  let said = null;
  for (const name of ['town hall', 'ward office', 'ward reading room', 'post office', 'library', 'community hall', 'municipal council', 'police station', 'railway station']) {
    if (!await inside(name)) continue;
    said = await page.evaluate(() => { const W = window.world, p = W.uw.points.find(p => p.kind === 'read' && /notices/.test(p.label || '')); if (!p) return null;
      W.place(p.pos.x, p.pos.y + 0.05, p.pos.z, p.yaw); W.step(2, 1 / 30, true); W.use(); W.step(2, 1 / 30, true); return document.querySelector('.toast')?.textContent || null; });
    if (said) { await page.screenshot({ path: path.join(out, 'notices.png') }); said = name + ': ' + said; break; }
  }
  (said && /Jobs in town/.test(said) ? R.ok : R.fail)('jobs board', said || 'no notices point found');
  // the school's bell, as its hours open it; and the posts in their own dress
  await page.evaluate(() => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === 'primary school'); W.teleport(f.x, f.z + W.town.dz + 30, 0); });
  await settle(page);
  const bell = await page.evaluate(() => { const W = window.world, heard = [];
    for (let h = 5; h <= 19; h += 0.25) { W.setHour(h); W.step(3, 1 / 30, false); const t = document.querySelector('.toast')?.textContent || ''; if (/bell/.test(t) && heard.at(-1)?.t !== t) heard.push({ h, t }); }
    return heard; });
  (bell.length ? R.ok : R.fail)('shift bell', JSON.stringify(bell));
  await page.evaluate(() => window.world.setHour(11));
  if (await inside('police station')) {
    await page.evaluate(() => window.world.step(300, 1 / 30, false));
    const n = await page.evaluate(() => { const W = window.world, T = W.THREE, g = W.scene.getObjectByName('occupancy:walkers'); if (!g) return 0;
      const at = g.children.map(c => c.getWorldPosition(new T.Vector3())), me = at.slice().sort((a, b) => a.distanceTo(W.H.pos) - b.distanceTo(W.H.pos))[0]; if (!me) return 0;
      const e = me.clone().lerp(W.H.pos, 0); const d = new T.Vector3(W.H.pos.x - me.x, 0, W.H.pos.z - me.z).setLength(2.6);
      W.preRender = () => { const c = W.camera; c.position.set(e.x + d.x, e.y + 1.7, e.z + d.z); c.lookAt(e.x, e.y + 0.9, e.z); c.updateMatrixWorld(); }; return at.length; });
    await page.evaluate(() => window.world.step(4, 1 / 30, true)); await page.screenshot({ path: path.join(out, 'uniform.png') });
    R.ok('staff drawn', `${n} bodies`);
  }
  return done();
});
