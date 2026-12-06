// Plan 12 step 2: every opened room is a closed cell. From his head in up to 20 rooms (homes on every floor, shops),
// rays against the room's own boxes (solids3d 'inside'):
//   up     240 rays in the upper hemisphere (above 20 deg): any that escapes 30 m is a hole in the ceiling (must be 0)
//   side   72 level rays at head height: the share that escapes is the windows and doors (reported, not gated)
//   lens   where the camera settles after 2 s: distance from the pivot (indoor bar 2-3.5 m, or the room's room)
//   node tests/parity/cells.mjs [--rooms=20]
import { start } from '../lib/harness.mjs';
import { installStreets } from './streets.mjs';
const N = +(process.argv.find(a => a.startsWith('--rooms='))?.slice(8) || 20);
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(installStreets);
const rows = await page.evaluate(N => {
  const W = world, V = W.THREE.Vector3, S3 = W.solids3d, out = [];
  for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; }
  const probe = (name) => {
    const o = W.H.pos.clone(); o.y += 1.55; let up = 0, upN = 0, side = 0; const leakAt = {};
    for (let i = 0; i < 240; i++) {                       // golden spiral over the cap above 20 deg
      const y = Math.sin(0.35) + (1 - Math.sin(0.35)) * (i + 0.5) / 240, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const d = new V(r * Math.cos(a), y, r * Math.sin(a)); upN++;
      if (!S3.ray(o, d, 30)) { up++;                        // where it leaves: through the ceiling plane inside the footprint, or a wall
        const I = W.inside, b = I.lot.b, sg = I.lot.ry ? -1 : 1, ox = I.c.p.x + I.lot.x, oz = I.c.p.z + I.lot.z;
        const t = (I.y0 + b.FH - 0.3 - o.y) / d.y, px = (o.x + d.x * t - ox) * sg, pz = (o.z + d.z * t - oz) * sg;
        let x0 = 1e9, x1 = -1e9; for (const k of b.cols) { x0 = Math.min(x0, k.x0); x1 = Math.max(x1, k.x1); }
        const core = b.cols.find(k => k.type === 'core'), zs = b.z1 - Math.min(4.2, b.D * 0.42);
        const where = px < x0 || px > x1 || pz < b.z0 || pz > b.z1 ? 'wall' : core && px > core.x0 && px < core.x1 && pz < zs ? 'shaft' : 'ceiling';
        let exit = '';
        if (where === 'wall') {                             // the height over this floor where it crosses the footprint's edge
          for (let u = 0; u < t; u += 0.02) { const qx = (o.x + d.x * u - ox) * sg, qz = (o.z + d.z * u - oz) * sg;
            if (qx < x0 || qx > x1 || qz < b.z0 || qz > b.z1) { exit = 'at' + (o.y + d.y * u - I.y0).toFixed(2); break; } } }
        if (where === 'shaft') {                            // which face of the shaft it leaves by, and at what height over the floor above
          for (let u = t; u < t + 12; u += 0.02) { const qx = (o.x + d.x * u - ox) * sg, qz = (o.z + d.z * u - oz) * sg, qy = o.y + d.y * u - I.y0 - b.FH;
            const f = qx < core.x0 ? 'W' : qx > core.x1 ? 'E' : qz < b.z0 ? 'N' : qz > zs ? 'lobby' : qy > 2 * b.FH ? 'top' : '';
            if (f) { exit = f + '@' + qy.toFixed(2); break; } } }
        (leakAt[where] ||= []).push([+px.toFixed(2), +pz.toFixed(2), exit]);
      }
    }
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; if (!S3.ray(o, new V(Math.cos(a), 0, Math.sin(a)), 30)) side++; }
    const lens = W.camera.position.distanceTo(W.cam.target);
    out.push({ room: name, f: W.inside?.f, H: W.inside?.lot.b.H, upLeak: up, leakAt: Object.fromEntries(Object.entries(leakAt).map(([k, v]) => [k, v.slice(0, 3)])), sideOpen: +(side / 72).toFixed(2), lens: +lens.toFixed(2) });
  };
  W.eachOpenLot((c, lot) => {                           // plan 12 step 3: open lots only, street after street until N rooms
    const d = W.doorOf(lot); W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(3, 1 / 30, false);
    if (!W.enter()) return false;
    W.step(60, 1 / 30, false); probe(`${lot.b.kind}@${Math.round(c.p.x + lot.x)},${Math.round(c.p.z + lot.z)}`);
    for (let f = 1; f < lot.b.floors && out.length < N - 1; f++) { W.stairs(1); W.step(60, 1 / 30, false); probe(`${lot.b.kind}@${Math.round(c.p.x + lot.x)},${Math.round(c.p.z + lot.z)}`); }
    W.teleport(c.p.x + d.x, c.p.z + d.z + 3); W.step(3, 1 / 30, false);
    return out.length >= N - 1;
  });
  W.teleport(0, 4.2); for (let i = 0; i < 300; i++) W.step(1, 1 / 30, false);
  { const ok = W.trip('shop'); W.step(3, 1 / 30, false); if (ok && W.enter()) { W.step(60, 1 / 30, false); probe('shop:' + (W.inside?.shop?.name || '?')); } }
  return out;
}, N);
for (const r of rows) console.log(JSON.stringify(r));
// a leak: out through the ceiling, the top of the shaft, or the slab band (no window there); windows and doors are openings
const gap = H => ([, , e]) => /^top/.test(e) || /^[NWE]@-0\.[0-3]/.test(e) || (/^at/.test(e) && +e.slice(2) > H - 0.02);
const leaks = rows.filter(r => (r.leakAt.ceiling || []).length || [...(r.leakAt.shaft || []), ...(r.leakAt.wall || [])].some(gap(r.H))), near = rows.filter(r => r.lens < 1.2);
console.log(`rooms ${rows.length}  gaps (ceiling, slab band, shaft top) ${leaks.length}  lens under 1.2 m ${near.length}  side open mean ${(rows.reduce((s, r) => s + r.sideOpen, 0) / Math.max(1, rows.length)).toFixed(2)}`);
console.log('errors', errors.length, errors[0] || '');
await ctx.close();
process.exit(leaks.length ? 1 : 0);
