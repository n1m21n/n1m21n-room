// Tour: every facility type on the plan, once: an outside shot from above, and if it is a walk-in, a shot inside.
//   node tests/play/tour.mjs [--only=cinema,grocer]   -> build-cache/review/play/tour/*.png + tour.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
const ONLY = (arg('only') || '').split(',').filter(Boolean);
const slug = s => s.replace(/[^a-z0-9]+/gi, '-').toLowerCase();

run(async () => {
  const { page, out, R, done } = await boot('tour', { hour: 11 });
  const shot = async (name, cam) => {
    if (cam) await page.evaluate(c => { const W = window.world, T = W.THREE, eye = new T.Vector3(...c.eye), aim = new T.Vector3(...c.aim);
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld(); }; }, cam);
    await page.evaluate(() => window.world.step(4, 1 / 30, true));
    await page.screenshot({ path: path.join(out, name + '.png') }); await page.evaluate(() => { window.world.preRender = null; });
  };
  const go = async (x, z) => { await page.evaluate((x, z) => window.world.teleport(x, z, 0), x, z); await settle(page); await page.evaluate(() => window.world.step(30, 1 / 30, false)); };
  const facs = await page.evaluate(() => { const W = window.world, seen = new Set(), L = [];
    for (const f of W.town.plan.facilities) { if (seen.has(f.name)) continue; seen.add(f.name); L.push({ name: f.name, x: f.x, z: f.z + W.town.dz, w: f.w || 20, d: f.d || 20, a: f.a || 0 }); }
    return L; });
  const rows = [];
  for (const f of facs) {
    if (ONLY.length && !ONLY.includes(f.name)) continue;
    const row = { name: f.name, walkIn: false, inside: false };
    try {
      await go(f.x, f.z);
      const r = Math.max(f.w, f.d), g = await page.evaluate((x, z) => window.world.groundAt(x, z), f.x, f.z);
      await shot(slug(f.name) + '-a-outside', { eye: [f.x + r * 0.9, g + r * 0.6 + 8, f.z + r * 0.9], aim: [f.x, g + 2, f.z] });
      const pre = 'fac:' + f.name + ':';
      await page.waitForFunction(p => [...window.world.interiors.sites].some(s => s.id.startsWith(p)), { timeout: 12000, polling: 300 }, pre).catch(() => {});
      const site = await page.evaluate(p => { const W = window.world; let best = null, bd = Infinity;
        for (const s of W.interiors.sites) if (s.id.startsWith(p)) { const v = new W.THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld), dd = Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z); if (dd < bd) { bd = dd; best = s; } }
        return best && { id: best.id, doors: best.doors }; }, pre);
      row.walkIn = !!site;
      if (site && site.doors?.length) {
        const place = (x, z) => page.evaluate((id, x, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
          const p = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
          const fw = new T.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, site.id, x, z);
        const [dx, , dz] = site.doors[0];
        await place(dx, dz + 3);
        await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, site.id).catch(() => {});
        await place(dx, dz - 3.2); await page.evaluate(() => window.world.step(60, 1 / 30, false));
        row.inside = await page.evaluate(id => window.world.interiors.live().some(s => s.id === id), site.id);
        row.people = await page.evaluate(() => { const L = window.world.occupancy?.live; return L ? L.agents.filter(a => a.state !== 'out' && !a.ghost).length : 0; });
        await shot(slug(f.name) + '-b-inside');
      }
    } catch (e) { row.error = String(e.message || e).slice(0, 160); }
    rows.push(row); console.log(JSON.stringify(row));
  }
  fs.writeFileSync(path.join(out, 'tour.json'), JSON.stringify(rows, null, 1));
  R.ok('tour', `${rows.length} facility types; walk-in ${rows.filter(r => r.walkIn).length}; built inside ${rows.filter(r => r.inside).length}`);
  return done();
});
