// Entertainment in play: the cinema at show hours. He walks up to it and in; the house is heard, and who is inside is
// counted and photographed.
//   node tests/play/cinema.mjs   -> build-cache/review/play/cinema/*.png + report.json
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { run } from '../lib/harness.mjs';

run(async () => {
  const { page, out, R, done } = await boot('cinema', { hour: 19 });
  await page.evaluate(() => { const A = window.world.audio, fx = A.fx.bind(A); window.__house = []; A.fx = (n, o) => { if (n === 'house') window.__house.push(o); return fx(n, o); }; });
  const f = await page.evaluate(() => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === 'cinema'); if (!f) return null;
    const F = W.town.footOf?.(f); return { x: F ? F.x : f.x, z: (F ? F.z : f.z) + W.town.dz }; });
  if (!f) { R.fail('a cinema', 'none on the plan'); return done(); }
  await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
  await page.waitForFunction(() => [...window.world.interiors.sites].some(s => s.id.startsWith('fac:cinema:')), { timeout: 60000, polling: 300 }).catch(() => {});
  const site = await page.evaluate(() => { const W = window.world, s = [...W.interiors.sites].find(s => s.id.startsWith('fac:cinema:')), b = s?.plan; if (!b) return null;
    return { id: s.id, door: s.doors[0], rooms: b.cols.filter(c => c.type === 'unit' && c.unit0).flatMap(c => c.unit0.rooms.map(m => ({ type: m.type, x0: m.rect.x0 + (c.ox || 0), x1: m.rect.x1 + (c.ox || 0), z0: m.rect.z0, z1: m.rect.z1 }))) }; });
  if (!site) { R.fail('walk into the cinema', 'no walk-in site built'); return done(); }
  const hall = site.rooms.slice().sort((a, b) => (b.x1 - b.x0) * (b.z1 - b.z0) - (a.x1 - a.x0) * (a.z1 - a.z0))[0];
  const place = (x, z) => page.evaluate((id, x, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
    s.anchor.updateWorldMatrix(true, false); const p = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = p.y + 0.2; }, site.id, x, z);
  const look = (name, from, to) => page.evaluate((id, from, to) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
    s.anchor.updateWorldMatrix(true, false); const e = new T.Vector3(from[0], 0, from[2]).applyMatrix4(s.anchor.matrixWorld), a = new T.Vector3(to[0], 0, to[2]).applyMatrix4(s.anchor.matrixWorld);
    e.y += from[1]; a.y += to[1];
    W.preRender = () => { W.camera.position.copy(e); W.camera.lookAt(a); W.camera.updateMatrixWorld();
      for (const s of W.interiors.sites) for (const g of s.live.values()) { g.visible = g.userData.bb.containsPoint(e); if (g.visible) for (const [o, b] of g.userData.details) o.visible = b.containsPoint(e); } }; }, site.id, from, to)
    .then(() => page.evaluate(() => window.world.step(4, 1 / 30, true))).then(() => page.screenshot({ path: path.join(out, name + '.png') })).then(() => page.evaluate(() => { window.world.preRender = null; }));

  let most = 0, heard = 0, room = null;
  for (const h of [15, 18, 19, 21]) {
    await page.evaluate(h => { window.world.setHour(h); window.__house.length = 0; }, h);
    const [dx, , dz] = site.door;
    await place(dx, dz + 3); await page.evaluate(() => window.world.step(150, 1 / 30, false));
    const said = await page.evaluate(() => window.__house.length);
    await place((hall.x0 + hall.x1) / 2, hall.z1 - 0.8);
    await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, site.id).catch(() => {});
    await page.evaluate(() => window.world.step(300, 1 / 30, false));
    room = await page.evaluate(() => { const a = window.world.acoustic(); return a && (a.kind || a.room && a.key || a.space); });
    const people = await page.evaluate(() => (window.world.occupancy?.live?.agents || []).filter(a => a.state !== 'out' && !a.ghost).length);
    console.log(`hour ${h}: heard ${said} times at the door, ${people} people inside`);
    most = Math.max(most, people); heard += said;
    const cx = (hall.x0 + hall.x1) / 2;
    await look(`h${h}-from-the-back`, [hall.x0 + 0.6, 2.4, hall.z1 - 0.6], [cx, 0.9, (hall.z0 + hall.z1) / 2]);
    await look(`h${h}-from-the-front`, [cx, 1.8, hall.z0 + 0.8], [cx, 0.9, hall.z1 - 1]);
  }
  (heard > 0 ? R.ok : R.fail)('the house is heard at its door', `${heard} times over four hours of the day`);
  (/auditorium/.test(room || '') ? R.ok : R.fail)('the hall has its own echo', `heard in the hall as: ${room}`);
  (most > 0 ? R.ok : R.fail)('people are inside at a show', `most at once: ${most}`);
  // rain stays outside: a downpour is called up while he stands in the hall
  const fell = await page.evaluate(() => { const W = window.world, was = W.wet.rain; W.wet.rain = 0.9; W.rainFx.tick(0.03, W.camera.position, 0.9, W.wind, false, false);
    const bare = W.rainFx.mesh.visible; W.step(1, 1 / 30, false); W.wet.rain = 0.9; W.step(1, 1 / 30, false); const seen = W.rainFx.mesh.visible, rain = W.wet.rain; W.wet.rain = was; return { bare, seen, rain }; });
  (!fell.seen ? R.ok : R.fail)('no rain falls inside the hall', JSON.stringify(fell));
  return done();
});
