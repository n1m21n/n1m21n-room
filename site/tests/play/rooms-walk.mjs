// Played: from the street door a body can walk into every ground-floor room of every walk-in public building, with the
// game's own collision (furniture, walls, door frames). A flood of free standing places, 20 cm apart, from just inside the
// door; a room it never enters is shut off by something solid.
//   node tests/play/rooms-walk.mjs [--only="library;post office"]
import { boot, settle } from './lib.mjs';
import { run } from '../lib/harness.mjs';

const ONLY = (process.argv.find(a => a.startsWith('--only='))?.slice(7) || '').split(';').filter(Boolean);

run(async () => {
  const { page, R, done } = await boot('rooms-walk', { hour: 11 });
  const facs = await page.evaluate(() => { const W = window.world, seen = new Set(), L = [];
    for (const f of W.town.plan.facilities) { if (seen.has(f.name)) continue; seen.add(f.name); const F = W.town.footOf?.(f) || f; L.push({ name: f.name, x: F.x, z: F.z + W.town.dz }); }
    return L; });
  let rooms = 0, buildings = 0;
  const shut = [];
  for (const f of facs) {
    if (ONLY.length && !ONLY.includes(f.name)) continue;
    await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
    const pre = 'fac:' + f.name + ':';
    await page.waitForFunction(p => [...window.world.interiors.sites].some(s => s.id.startsWith(p)), { timeout: 8000, polling: 300 }, pre).catch(() => {});
    const id = await page.evaluate(p => { const W = window.world, s = [...W.interiors.sites].find(s => s.id.startsWith(p)); if (!s?.doors?.length || !s.plan) return null;
      s.anchor.updateWorldMatrix(true, false); const [x, , z] = s.doors[0], v = new W.THREE.Vector3(x, 0, z - 3).applyMatrix4(s.anchor.matrixWorld); W.teleport(v.x, v.z, 0); W.H.pos.y = v.y + 0.2; return s.id; }, pre);
    if (!id) continue;
    await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, id).catch(() => {});
    await page.evaluate(() => window.world.step(60, 1 / 30, false));
    const got = await page.evaluate(id => {
      const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), b = s.plan, T = W.THREE, v = new T.Vector3();
      s.anchor.updateWorldMatrix(true, false);
      const STEP = 0.2, nx = Math.ceil((b.x1 - b.x0) / STEP), nz = Math.ceil((b.z1 + 1 - b.z0) / STEP);
      const free = (i, j) => { v.set(b.x0 + i * STEP, 0, b.z0 + j * STEP).applyMatrix4(s.anchor.matrixWorld); return W.bodyFreeAt(v.x, v.z, v.y + 0.02, 0.2); };
      const seen = new Uint8Array((nx + 1) * (nz + 1)), todo = [];
      const add = (i, j) => { if (i < 0 || j < 0 || i > nx || j > nz) return; const k = j * (nx + 1) + i; if (seen[k]) return; seen[k] = free(i, j) ? 2 : 1; if (seen[k] === 2) todo.push([i, j]); };
      for (const [dx, , dz] of s.doors) for (const back of [0.6, 1, 1.5, -0.4]) for (const side of [-0.3, 0, 0.3]) add(Math.round((dx + side - b.x0) / STEP), Math.round((dz - back - b.z0) / STEP));
      while (todo.length) { const [i, j] = todo.pop(); add(i + 1, j); add(i - 1, j); add(i, j + 1); add(i, j - 1); }
      const list = b.cols.filter(c => c.type === 'unit' && c.unit0).flatMap(c => c.unit0.rooms.map(m => ({ type: m.type, x0: m.rect.x0 + (c.ox || 0), x1: m.rect.x1 + (c.ox || 0), z0: m.rect.z0, z1: m.rect.z1 })));
      return list.map(m => { let in_ = 0, all = 0;
        for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = b.x0 + i * STEP, z = b.z0 + j * STEP; if (x < m.x0 + 0.35 || x > m.x1 - 0.35 || z < m.z0 + 0.35 || z > m.z1 - 0.35) continue; all++; if (seen[j * (nx + 1) + i] === 2) in_++; }
        return { type: m.type, share: all ? in_ / all : 1 }; });
    }, id);
    // a warden's door (the women's hostel keeps men to the entry) is meant to be shut
    const warden = await page.evaluate(() => window.world.uw.points.some(p => p.label === "the warden's door"));
    const no = got.map((m, i) => ({ ...m, i })).filter(m => m.share === 0), kept = warden && f.name === "women's hostel";
    buildings++; rooms += got.length - (kept ? no.length : 0);
    if (!kept) for (const m of no) shut.push(`${f.name} c${String(m.i).padStart(2, '0')} ${m.type}`);
    console.log(`${f.name.padEnd(34)} rooms ${got.length}  ${kept ? 'kept shut by the warden' : 'shut off'} ${no.length}${no.length && !kept ? ': ' + no.map(m => m.i + ' ' + m.type).join(', ') : ''}`);
  }
  (shut.length ? R.fail : R.ok)('every room can be walked into', `${rooms - shut.length} of ${rooms} rooms in ${buildings} buildings` + (shut.length ? ' · shut: ' + shut.join('; ') : ''));
  return done();
});
