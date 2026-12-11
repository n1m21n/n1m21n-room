// Gameplay reels as a player plays: the HUD on, the camera swung round, walks, runs, stops and turns, in places that
// are built. He stops when he arrives or is held up: never pushes at a wall. 4:3, every frame stepped and captured.
// node tests/play/reel-play.mjs [--only=grocer,council,dogs,rush,night]  -> build-cache/reel/play-<scene>.mp4
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createServer } from 'vite';
import { ROOT } from '../lib/harness.mjs';
import { settle, SPAWN } from './lib.mjs';

const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const ONLY = (arg('only') || '').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
const W_ = 1440, H_ = 1080, FPS = 30, OUT = path.resolve(ROOT, '../build-cache/reel');
const vite = await createServer({ root: ROOT, server: { port: 5291, strictPort: false, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' });
await vite.listen(); const url = vite.resolvedUrls.local[0].replace(/\/$/, '');
process.argv.push('--url=' + url);
const { start } = await import('../lib/harness.mjs');
const ex = (a) => new Promise(r => execFile('ffmpeg', a, r));
const ctx = await start(), jobs = [];
try {
  const page = await ctx.browser.newPage();
  await page.setViewport({ width: W_, height: H_, deviceScaleFactor: 1 });
  await page.goto(url + `/world.html?town=spiral&test=1&manual=1&tier=high&dpr=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 250 });
  await page.setRequestInterception(true); page.on('request', r => r.isNavigationRequest() && r.frame() === page.mainFrame() ? r.abort() : r.continue());
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; });

  let dir, i, held = new Set(), swing = 0, wp = {};
  const begin = name => { dir = path.join(OUT, 'play-' + name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); i = 0; swing = 0; wp = {}; };
  const release = async () => { for (const k of held) await page.keyboard.up(k); held.clear(); };
  const finish = async name => { await release(); const mp4 = path.join(OUT, 'play-' + name + '.mp4'), d = dir;
    jobs.push(ex(['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(d, '%04d.jpg'), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4])
      .then(() => ex(['-y', '-loglevel', 'error', '-i', mp4, '-c:v', 'libx264', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4.replace('.mp4', '-phone.mp4')])));
    console.log(name, i, 'frames'); };
  // [seconds, keys, camera swing rad/s | a waypoint name]
  const run = async PLAY => { for (const [secs, keys, how] of PLAY) {
    for (const k of held) if (!keys.includes(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of keys) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    let stuck = 0, last = null, stopped = false;
    for (let f = 0; f < Math.round(secs * FPS); f++, i++) {
      const rate = typeof how === 'number' ? how : 0; swing += (rate - swing) * 0.12;
      const tgt = typeof how === 'string' ? wp[how] : null;
      const st = await page.evaluate((s, fps, tgt) => { const W = window.world, p = W.H.pos; let near = false;
        if (tgt) { near = Math.hypot(tgt[0] - p.x, tgt[1] - p.z) < 0.9; const want = Math.atan2(-(tgt[0] - p.x), -(tgt[1] - p.z)); let d = want - W.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); W.cam.yaw += d * 0.18; }
        else W.cam.yaw += s / fps;
        W.step(1, 1 / fps, true); return { x: W.H.pos.x, z: W.H.pos.z, near }; }, swing, FPS, tgt);
      if (held.size && !stopped) { if (last && Math.hypot(st.x - last.x, st.z - last.z) < 0.015) stuck++; else stuck = 0;
        if (st.near || stuck > 4) { await release(); stopped = true; } }
      last = st;
      await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 });
    } } };
  const hour = h => page.evaluate(h => window.world.setHour(h), h);
  const tp = async (x, z, yaw) => { await page.evaluate((x, z, y) => { const W = window.world; W.teleport(x, z, y); W.cam.yaw = y; }, x, z, yaw); await settle(page, 400); await page.evaluate(() => window.world.step(60, 1 / 30, false)); };

  // a walk-in site: take 1 on the street to its window, cut, take 2 browsing the room clear of its walls
  const walkin = async (name, h, findSite) => {
    await hour(h); const site = await findSite(); if (!site) { console.log('skip', name); return; }
    const place = (x, z) => page.evaluate((id, x, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), T = W.THREE;
      const p = new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
      const fw = new T.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); return { yaw: W.cam.yaw, x: p.x, z: p.z }; }, site.id, x, z);
    const [dx, , dz] = site.doors[0];
    await place(dx, dz + 2); await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 60000, polling: 100 }, site.id).catch(() => {});
    const o = await place(dx, dz + 11); await settle(page, 300); await page.evaluate(() => window.world.step(60, 1 / 30, false));
    begin(name);
    wp.front = await page.evaluate((id, x, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), p = new W.THREE.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld); return [p.x, p.z]; }, site.id, dx, dz + 2.2);
    await page.evaluate(y => { window.world.cam.yaw = y; }, o.yaw);
    await run([[1.2, [], 0.9], [1.5, [], -1.4], [0.9, [], 0.5], [1.6, ['KeyW'], 'front'], [1.2, ['KeyW', 'ShiftLeft'], 'front'], [1.0, [], 0.8], [0.8, [], -0.5]]);
    await release(); await place(dx, dz - 1.2);
    await page.evaluate(() => { const W = window.world, r = window.__roomsense?.room; if (r) W.teleport((r.min.x + r.max.x) / 2, (r.min.z + r.max.z) / 2, W.H.yaw); W.step(45, 1 / 30, false); });
    Object.assign(wp, await page.evaluate(() => { const r = window.__roomsense?.room; if (!r) return {}; const m = 1.2, x0 = r.min.x + m, x1 = r.max.x - m, z0 = r.min.z + m, z1 = r.max.z - m, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      return { a: [x0 + (cx - x0) * 0.3, z0 + (cz - z0) * 0.4], b: [x1 - (x1 - cx) * 0.3, z0 + (cz - z0) * 0.3], c: [cx, z1 - (z1 - cz) * 0.4] }; }));
    swing = 0; await run([[1.0, [], 0.7], [1.0, [], -1.2], [1.4, ['KeyW'], 'a'], [0.9, [], 1.1], [0.7, [], -0.6], [1.4, ['KeyW'], 'b'], [1.0, [], 1.4], [1.2, ['KeyW'], 'c']]);
    await finish(name);
  };

  // a street walk: along the nearest long road's footpath, waypoints ahead on it, looking round at the traffic
  const street = async (name, h, at, PLAY) => {
    await hour(h);
    const r = await page.evaluate(([x, z]) => { const W = window.world, dz = W.town.dz; let b = null, bd = Infinity;
      for (const R of W.town.plan.roads) { if (R.kind === 'alley') continue; const P = R.pts; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez); if (L < 80) continue;
        const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - dz - az) * ez) / (L * L))), d = Math.hypot(x - ax - ex * t, z - dz - az - ez * t); if (d < bd) { bd = d; b = { ax, az, ex, ez, L, w: R.w }; } } }
      const ux = b.ex / b.L, uz = b.ez / b.L, o = b.w / 2 + 1.3, pt = s => [b.ax + ux * s - uz * o, b.az + uz * s + ux * o + dz], far = s => [b.ax + ux * s + uz * o, b.az + uz * s - ux * o + dz];
      return { start: pt(8), p1: pt(22), p2: pt(40), x1: far(44), p3: far(62), yaw: Math.atan2(-ux, -uz) }; }, at);
    await tp(r.start[0], r.start[1], r.yaw); begin(name); Object.assign(wp, r); await page.evaluate(y => { window.world.cam.yaw = y; }, r.yaw);
    await run(PLAY); await finish(name);
  };

  if (want('grocer')) await walkin('grocer', 18.5, async () => {
    const g = await page.evaluate(() => { const W = window.world, P = W.town.plan, yr = W.sim.year, G = P.lots.filter(L => L.founded && L.use === 'grocer' && L.era <= yr);
      const n = new Map(); for (const L of P.lots) if (L.flats && L.era <= yr) { let b = null, bd = Infinity; for (const q of G) { const d = Math.hypot(q.x - L.x, q.z - L.z); if (d < bd) { bd = d; b = q; } } if (b) n.set(b, (n.get(b) || 0) + L.flats); }
      return [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([L]) => ({ id: `lot:${Math.round(L.x)},${Math.round(L.z + W.town.dz)}`, x: L.x, z: L.z + W.town.dz })); });
    for (const c of g) { await page.evaluate((x, z) => window.world.teleport(x, z, 0), c.x, c.z); await settle(page);
      await page.waitForFunction(id => [...window.world.interiors.sites].some(s => s.id === id), { timeout: 25000, polling: 300 }, c.id).catch(() => {});
      const s = await page.evaluate(id => { const s = [...window.world.interiors.sites].find(s => s.id === id); return s && { id: s.id, doors: s.doors }; }, c.id); if (s) return s; }
  });
  if (want('council')) await walkin('council', 11, async () => {
    const f = await page.evaluate(() => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === 'municipal council'); return f && { x: f.x, z: f.z + W.town.dz }; });
    if (!f) return null; await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
    await page.waitForFunction(() => [...window.world.interiors.sites].some(s => s.id.startsWith('fac:municipal council:')), { timeout: 40000, polling: 300 }).catch(() => {});
    return page.evaluate(() => { const s = [...window.world.interiors.sites].find(s => s.id.startsWith('fac:municipal council:')); return s && { id: s.id, doors: s.doors }; });
  });
  if (want('dogs')) {
    // the grocer that feeds the most dogs, at dusk when they eat; he walks up, looks at them, then runs at one: it bolts
    await hour(19.2);
    const f = await page.evaluate(() => { const W = window.world, n = new Map(); for (const d of W.sim._plan.strays.list) n.set(d.site, (n.get(d.site) || 0) + 1);
      const s = [...n].sort((a, b) => b[1] - a[1])[0][0]; return { x: s.x, z: s.z + W.town.dz }; });
    await tp(f.x + 9, f.z, Math.atan2(9, 0)); await page.evaluate(() => window.world.step(240, 1 / 30, false));
    const d = await page.evaluate(() => { const W = window.world, p = W.H.pos; return W.dogs().filter(d => d.there).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; });
    if (d) { begin('dogs'); wp.near = [d.x + 1.8, d.z + 0.4]; wp.dog = [d.x, d.z];
      await page.evaluate(([x, z]) => { const W = window.world, p = W.H.pos; W.cam.yaw = Math.atan2(-(x - p.x), -(z - p.z)); }, wp.dog);
      await run([[1.0, [], 0.6], [1.0, [], -0.9], [2.2, ['KeyW'], 'near'], [1.2, [], 0.7], [1.0, [], -0.7], [1.6, ['KeyW', 'ShiftLeft'], 'dog'], [1.6, [], 1.2], [1.2, [], -0.5]]);
      await finish('dogs'); }
  }
  // the evening rush: he walks the footpath, stops to look at the traffic, jogs on, crosses
  if (want('rush')) await street('rush', 18.2, SPAWN, [[1.0, [], 0.8], [1.0, [], -1.0], [2.4, ['KeyW'], 'p1'], [1.2, [], 1.5], [1.0, [], -1.2], [2.2, ['KeyW', 'ShiftLeft'], 'p2'], [2.0, ['KeyW'], 'x1'], [1.4, [], 0.9]]);
  if (want('night')) await street('night', 21.6, [SPAWN[0] - 200, SPAWN[1] - 150], [[1.2, [], -0.7], [2.6, ['KeyW'], 'p1'], [1.4, [], 1.3], [0.8, [], -1.6], [2.6, ['KeyW'], 'p2'], [1.6, ['KeyW', 'ShiftLeft'], 'x1'], [1.2, [], 0.8]]);
  await Promise.all(jobs);
} finally { await ctx.close(); await vite.close(); }
