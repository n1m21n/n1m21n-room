// Tour: every facility type on the plan, once: an outside shot from above, and if it is a walk-in, a shot inside.
//   node tests/play/tour.mjs [--only=cinema;grocer]   -> build-cache/review/play/tour/*.png + tour.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
const ONLY = (arg('only') || process.env.TOUR_ONLY || '').split(';').filter(Boolean);   // ; between names: some names have commas
// --part=k/n: the k-th of n even slices of the facility list (tour-1..4 run a quarter each, so each run's stills fit its log)
const [PART, PARTS] = (arg('part') || process.env.TOUR_PART || '1/1').split('/').map(Number);
const slug = s => s.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
// the town hall is hand-built (kits/townhall.js), not a planned floor: its rooms as that kit declares them (x0 z0 x1 z1, floor height)
// its entry shot is the foyer's own room shot: the game's camera behind him ends up in the hall's front wall
const HAND = { 'town hall': { site: 'townhall', front: -1, rooms: [['foyer', -8.3, -17, 9.2, -12.8, 0.75], ['auditorium', -10, -11, 10, 6, 0.75], ['practice', -22.6, -11, -13.6, -4, 0.75], ['practice', -22.6, -4, -13.6, 3, 0.75], ['dance', -22.6, 3, -13.6, 8.6, 0.75], ['office', -16.8, -14.7, -11.4, -12.4, 0.75], ['corridor', -13.2, -12, -11.4, 8.6, 0.75]] } };

run(async () => {
  const { page, out, R, done } = await boot(arg('hour') ? 'tour-h' + arg('hour') : 'tour', { hour: +(arg('hour') || 11) });   // --hour=21: the night sheet, beside the day one
  // a dry sky for the review sheet: under the day's rain every front photographs near black
  await page.evaluate(() => { const W = window.world; Object.assign(W.wet, { rain: 0, hold: 0, at: 1e9 }); W.step(480, 1 / 30, false); });
  const shot = async (name, cam) => {
    if (cam) await page.evaluate(c => { const W = window.world, T = W.THREE, eye = new T.Vector3(...c.eye), aim = new T.Vector3(...c.aim);
      W.preRender = () => { W.camera.position.copy(eye); W.camera.lookAt(aim); W.camera.updateMatrixWorld();
        // an inside draws by where the camera is (interiors.js tick, run on the game's camera): ask again for this one
        for (const s of W.interiors.sites) for (const g of s.live.values()) { g.visible = g.userData.bb.containsPoint(eye); if (g.visible) for (const [o, b] of g.userData.details) o.visible = b.containsPoint(eye); }
        // a passer-by right against the lens hides the room: left out of the picture
        const at = new T.Vector3(); W.scene.traverse(o => { if (o.name !== 'occupancy:walkers') return; for (const w of o.children) { w.getWorldPosition(at); at.y = eye.y;
          if (at.distanceTo(eye) < 1.8) { w.visible = false; (W.__hid || (W.__hid = [])).push(w); } } }); }; }, cam);
    await page.evaluate(() => window.world.step(4, 1 / 30, true));
    await page.screenshot({ path: path.join(out, name + '.png') }); await page.evaluate(() => { const W = window.world; W.preRender = null; for (const w of W.__hid || []) w.visible = true; W.__hid = []; });
  };
  const go = async (x, z) => { await page.evaluate((x, z) => window.world.teleport(x, z, 0), x, z); await settle(page); await page.evaluate(() => window.world.step(30, 1 / 30, false)); };
  const facs = await page.evaluate(() => { const W = window.world, seen = new Set(), L = [];
    for (const f of W.town.plan.facilities) { if (seen.has(f.name)) continue; seen.add(f.name); const F = W.town.footOf?.(f); L.push({ name: f.name, x: F ? F.x : f.x, z: (F ? F.z : f.z) + W.town.dz, w: f.w || 20, d: f.d || 20, a: f.a || 0 }); }
    return L; });
  const rows = [], per = Math.ceil(facs.length / PARTS), mine = facs.slice((PART - 1) * per, PART * per);
  for (const f of mine) {
    if (ONLY.length && !ONLY.includes(f.name)) continue;
    const row = { name: f.name, walkIn: false, inside: false };
    try {
      await go(f.x, f.z);
      const r = Math.max(f.w, f.d), g = await page.evaluate((x, z) => window.world.groundAt(x, z), f.x, f.z);
      await shot(slug(f.name) + '-a-outside', { eye: [f.x + r * 0.9, g + r * 0.6 + 8, f.z + r * 0.9], aim: [f.x, g + 2, f.z] });
      const hand = HAND[f.name], pre = hand ? hand.site : 'fac:' + f.name + ':';
      await page.waitForFunction(p => [...window.world.interiors.sites].some(s => s.id.startsWith(p)), { timeout: 12000, polling: 300 }, pre).catch(() => {});
      const site = await page.evaluate(p => { const W = window.world; let best = null, bd = Infinity;
        for (const s of W.interiors.sites) if (s.id.startsWith(p)) { s.anchor.updateWorldMatrix(true, false); const v = new W.THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld), dd = Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z); if (dd < bd) { bd = dd; best = s; } }
        return best && { id: best.id, doors: best.doors }; }, pre);
      row.walkIn = !!site;
      if (!site) {   // an open place (a lot, a tank compound, a play ground): as someone walking up sees it, from the clearest of eight sides
        const eyes = [...Array(8).keys()].map(i => { const a = i * Math.PI / 4, k = Math.min(r * 0.55, 22) + 4; return [f.x + Math.cos(a) * k, g + 3, f.z + Math.sin(a) * k]; });
        const best = await page.evaluate((from, list) => { const W = window.world; let top = 0, share = -1;
          list.forEach((e, i) => { const d = e.map((v, k) => v - from[k]), n = Math.ceil(Math.hypot(...d) / 0.5); let free = 0;
            for (let s = 1; s <= n; s++) { const p = from.map((v, k) => v + d[k] * s / n); if (W.bodyFreeAt(p[0], p[2], p[1] - 0.6, 0.25, 0.9)) free++; }
            if (free / n > share + 0.001) { share = free / n; top = i; } });
          return top; }, [f.x, g + 3, f.z], eyes);
        await shot(slug(f.name) + '-a-front', { eye: eyes[best], aim: [f.x, g + 2, f.z] });
      }
      if (site && site.doors?.length) {
        const place = (x, z, y = 0) => page.evaluate((id, x, z, y) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
          s.anchor.updateWorldMatrix(true, false); const p = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = p.y + y + 0.2;   // the site's own floor, not the sea's
          const fw = new T.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, site.id, x, z, y);
        const [dx, , dz] = site.doors[0], fs_ = hand?.front || 1;   // which way the front faces in the site's frame
        // the front as you walk up to it: at the door's own frame, a few steps out, at eye height
        const toWorld = (pts) => page.evaluate((id, pts) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE; s.anchor.updateWorldMatrix(true, false);
          return pts.map(([x, y, z]) => { const v = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); return [v.x, v.y + y, v.z]; }); }, site.id, pts);
        await place(dx, dz + 3 * fs_);
        { // the front shot: of several places to stand, the first from which the whole way to the door is open air
          const spots = [[2.5, 13, 1.7], [-3.5, 13, 1.7], [6, 11, 1.7], [-7, 11, 1.7], [2.5, 9, 1.7], [-2.5, 9, 1.7], [4, 17, 2.4], [-6, 17, 2.4], [8, 15, 5], [-8, 15, 5], [2, 7, 1.7], [3, 20, 7]];
          const [aim, near, ...eyes] = await toWorld([[dx, 3.2, dz], [dx, 2.4, dz + 2.2 * fs_], ...spots.map(([sx, sz, y]) => [dx + sx, y, dz + sz * fs_])]);
          const best = await page.evaluate((from, list) => { const W = window.world; let top = 0, share = -1;
            list.forEach((e, i) => { const d = e.map((v, k) => v - from[k]), n = Math.ceil(Math.hypot(...d) / 0.35); let s = 1;
              for (; s <= n; s++) { const p = from.map((v, k) => v + d[k] * s / n); if (!W.bodyFreeAt(p[0], p[2], p[1] - 0.6, 0.25, 0.9)) break; }
              const got = (s - 1) / n; if (got > share + 0.001) { share = got; top = i; } });
            return top; }, near, eyes);
          await shot(slug(f.name) + '-a-front', { eye: eyes[best], aim }); }
        { // from across the street: far enough back to take in the roof and what stands on it
          const spots = [[6, 24, 5], [-8, 24, 5], [3, 20, 6], [-3, 20, 6], [10, 28, 9], [-10, 28, 9], [2, 30, 12]];
          const [aim, near, ...eyes] = await toWorld([[dx, 4.5, dz], [dx, 5, dz + 4 * fs_], ...spots.map(([sx, sz, y]) => [dx + sx, y, dz + sz * fs_])]);
          const best = await page.evaluate((from, list) => { const W = window.world; let top = 0, share = -1;
            list.forEach((e, i) => { const d = e.map((v, k) => v - from[k]), n = Math.ceil(Math.hypot(...d) / 0.5); let s = 1;
              for (; s <= n; s++) { const p = from.map((v, k) => v + d[k] * s / n); if (!W.bodyFreeAt(p[0], p[2], p[1] - 0.6, 0.25, 0.9)) break; }
              const got = (s - 1) / n; if (got > share + 0.001) { share = got; top = i; } });
            if (share <= 0.97) return -1;
            // a roof has no body to bump into: the eye must also see down to the street without a surface in the way
            const T = W.THREE, a = new T.Vector3(...from);
            const clear = (o, d, far) => { const ray = new T.Raycaster(o, d.normalize(), 0.05, far); ray.camera = W.camera;
              return !ray.intersectObjects(W.scene.children, true).some(h => h.object.isMesh && h.object.visible); };
            // both ways: from inside a wall or a room the eye's own ray meets no face, but one coming back to it does
            const sees = e => { const o = new T.Vector3(...e), d = a.clone().sub(o), far = d.length(); return clear(o, d, far * 0.6) && clear(a, o.clone().sub(a), far); };
            return [top, ...list.keys()].find(i => sees(list[i])) ?? -1; }, near, eyes);
          const [high] = await toWorld([[dx + 3, 28, dz + 24 * fs_]]);          // hemmed in on every side: over the heads of the neighbours
          await shot(slug(f.name) + '-a-street', { eye: best < 0 ? high : eyes[best], aim }); }
        await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 30000, polling: 200 }, site.id).catch(() => {});
        await place(dx, dz - 3.2 * fs_); await page.evaluate(() => window.world.step(60, 1 / 30, false));
        row.inside = await page.evaluate(id => window.world.interiors.live().some(s => s.id === id), site.id);
        row.people = await page.evaluate(() => { const L = window.world.occupancy?.live; return L ? L.agents.filter(a => a.state !== 'out' && !a.ghost).length : 0; });
        if (!hand) await shot(slug(f.name) + '-b-inside');
        // every ground-floor room: stand in it, look across it from its door side corner at eye height
        const rooms = hand ? hand.rooms.map(([type, x0, z0, x1, z1, y]) => ({ type, x0, z0, x1, z1, y })) : await page.evaluate(id => { const s = [...window.world.interiors.sites].find(s => s.id === id), b = s.plan; if (!b) return [];
          return b.cols.filter(c => c.type === 'unit' && c.unit0).flatMap(c => c.unit0.rooms.map(m => ({ type: m.type, x0: m.rect.x0 + (c.ox || 0), x1: m.rect.x1 + (c.ox || 0), z0: m.rect.z0, z1: m.rect.z1 }))); }, site.id);
        row.rooms = [];
        for (const [i, m] of rooms.entries()) {
          if (m.type === 'hall' && (m.x1 - m.x0) * (m.z1 - m.z0) > 200) continue;
          const cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2, ix = Math.min(0.5, (m.x1 - m.x0) / 4), iz = Math.min(0.5, (m.z1 - m.z0) / 4);
          // he stands on the room's floor clear of its things: the middle, else the nearest clear spot (stood in a kiosk's
          // counter, the unstick lifted him onto it, and a still showed him standing on the counter)
          const clear = await page.evaluate((id, m, cx, cz) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE, y = m.y || 0;
            s.anchor.updateWorldMatrix(true, false); const at = (x, z) => new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld);
            for (let r = 0; r <= 4; r += 0.3) for (let k = 0; k < Math.max(1, Math.round(r * 8)); k++) { const a = k / Math.max(1, Math.round(r * 8)) * Math.PI * 2, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
              if (x < m.x0 + 0.35 || x > m.x1 - 0.35 || z < m.z0 + 0.35 || z > m.z1 - 0.35) continue; const p = at(x, z); if (W.bodyFreeAt(p.x, p.z, p.y + y)) return [x, z]; }
            return [cx, cz]; }, site.id, m, cx, cz);
          await place(clear[0], clear[1], m.y); await page.evaluate(() => window.world.step(20, 1 / 30, false));
          // from whichever of the four corners, then the middles of the four walls, sees furthest across the room (a
          // stack, a bus or an open door can fill one): by what is drawn, so a door leaf with no solid counts too; three
          // rays, to the aim and either side of it. A ray that first meets an outline from within means the camera
          // stands inside that thing: it sees nothing
          const y = m.y || 0, xs = [[m.x0 + ix, m.x1 - ix], [m.x1 - ix, m.x0 + ix]], zs = [[m.z1 - iz, m.z0 + iz], [m.z0 + iz, m.z1 - iz]];
          const spots = [...zs.flatMap(([ez, az]) => xs.flatMap(([ex, ax]) => [[ex, ez, ax, az]])), ...zs.map(([ez, az]) => [cx, ez, cx, az]), ...xs.map(([ex, ax]) => [ex, cz, ax, cz])];
          const W4 = await toWorld(spots.flatMap(([ex, ez, ax, az]) => [[ex, y + 1.65, ez], [ax, y + 0.9, az]]));
          const pick = await page.evaluate(L => { const W = window.world, T = W.THREE, meshes = []; let top = 0, far = -1;
            W.scene.traverseVisible(o => { if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) meshes.push(o); });
            // a lens beside a wall, a door leaf or a curtain shows it as a black or coloured slab down one side: step in
            // toward the aim until nothing is within half a metre either side or behind
            // (the frame's own edges, about 0.74 rad either side of the aim, are where such a slab stands; right beside the lens
            // only what is nearer than its near side shows)
            const half = Math.atan(Math.tan((W.camera?.fov ?? 60) * Math.PI / 360) * (W.camera?.aspect ?? 1.6)), RAYS = [[half, 0.75], [-half, 0.75], [half * 0.6, 0.75], [-half * 0.6, 0.75], [Math.PI / 2, 0.3], [-Math.PI / 2, 0.3]];
            const near = (e, f) => RAYS.some(([a, len]) => { const r = new T.Raycaster(e, f.clone().applyAxisAngle(new T.Vector3(0, 1, 0), a), 0.01, len); r.layers.enableAll(); return r.intersectObjects(meshes, false).length > 0; });
            for (let i = 0; i < L.length; i += 2) { const e0 = new T.Vector3(...L[i]), f = new T.Vector3(...L[i + 1]).sub(e0).setY(0).normalize();
              for (let k = 0; k < 4 && near(e0, f); k++) e0.addScaledVector(f, 0.3);
              L[i] = e0.toArray(); }
            for (let i = 0; i < L.length; i += 2) { const e = new T.Vector3(...L[i]), d = new T.Vector3(...L[i + 1]).sub(e), len = d.length(); let sum = 0;
              for (const turn of [-0.3, 0, 0.3]) { const dir = d.clone().normalize().applyAxisAngle(new T.Vector3(0, 1, 0), turn), ray = new T.Raycaster(e, dir, 0.01, len); ray.layers.enableAll();   // outlines are on their own layer
                const h = ray.intersectObjects(meshes, false)[0]; sum += !h ? len : h.object.material.side === T.BackSide ? 0 : h.distance; }
              if (sum / 3 > far + 0.2) { far = sum / 3; top = i; } }
            return [top, L[top]]; }, W4);
          const eye = pick[1], aim = W4[pick[0] + 1];
          const name = `${slug(f.name)}-c${String(i).padStart(2, '0')}-${m.type}`; await shot(name, { eye, aim }); row.rooms.push(name);
          if (hand && i === 0) fs.copyFileSync(path.join(out, name + '.png'), path.join(out, slug(f.name) + '-b-inside.png'));
        }
      }
    } catch (e) { row.error = String(e.message || e).slice(0, 160); }
    // what the walk so far holds on the graphics card and the heap, and whether the card has given up (all white from then on)
    row.mem = await page.evaluate(() => { const r = window.world.renderer, i = r.info; return { lost: r.getContext().isContextLost(), geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs?.length, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e6) }; });
    rows.push(row); console.log(JSON.stringify({ name: row.name, mem: row.mem, inside: row.inside, error: row.error }));
  }
  fs.writeFileSync(path.join(out, 'tour.json'), JSON.stringify(rows, null, 1));
  const dead = rows.find(r => r.mem?.lost);
  (dead ? R.fail : R.ok)('the picture lasts the whole walk', dead ? `graphics context lost at ${dead.name} (building ${rows.indexOf(dead) + 1} of ${rows.length})` : `${rows.length} buildings, never lost`);
  R.ok('tour', `${rows.length} facility types; walk-in ${rows.filter(r => r.walkIn).length}; built inside ${rows.filter(r => r.inside).length}`);
  return done();
});
