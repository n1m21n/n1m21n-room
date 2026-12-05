// Plan 11 P1.5 (ledger D7.01, test furniture-solid): every piece of furniture is solid. In each building entered (homes
// upstairs), for each furniture box (collision flag 1: tables, beds, sofas, cupboards, chairs): stand on free floor 0.9 m
// out from a side, walk straight at its centre for 2.5 s. Pass per approach:
//   depth   his body (a round column: 0.255 m to the knee, 0.3 m above) never more than 3 cm inside the box
//   onTop   he never ends up standing on it (feet above its top while over it)
//   steps   no frame moves him more than 0.4 m
//   node tests/parity/furniture.mjs [--n=40]
import { start } from '../lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';
const N = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 40);
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/parity/p1');
fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2&boxes=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9 && W.solids3d.sets.size >= 9) break; } });
const lots = await page.evaluate(() => { const out = []; for (const c of world.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) out.push([c.p.x + world.doorOf(lot).x, c.p.z + world.doorOf(lot).z]); return out; });
const res = []; let tried = 0;
for (const [dx, dz] of lots) {
  if (res.length >= N) break;
  const r = await page.evaluate((dx, dz, left) => {
    const W = world, F = 16, out = [];
    W.teleport(dx, dz); W.step(3, 1 / 30, false); if (!W.enter()) return null; W.step(5, 1 / 30, false);
    let S = W.solids3d.sets.get('inside'); if (!S?.seats?.length && W.inside.lot.b.floors > 1) { W.stairs(1); W.step(5, 1 / 30, false); S = W.solids3d.sets.get('inside'); }
    if (!S) return out; const b = S.b, y0 = W.H.pos.y, o = { x: 0, z: 0 };
    // a box's own frame: centre c, axes u (x), v (y), w (z), half sizes h
    const inBox = (i, px, pz, py0, py1, r) => {   // how far a column of radius r reaches into box i (<= 0: clear)
      const c = [b[i], b[i + 1], b[i + 2]], h = [b[i + 12], b[i + 13], b[i + 14]];
      let worst = -1e9;
      for (let t = 0; t <= 4; t++) { const py = py0 + (py1 - py0) * t / 4, d = [px - c[0], py - c[1], pz - c[2]];
        const l = [0, 1, 2].map(k => d[0] * b[i + 3 + k * 3] + d[1] * b[i + 4 + k * 3] + d[2] * b[i + 5 + k * 3]);
        if (Math.abs(l[1]) > h[1]) continue;
        const ex = Math.abs(l[0]) - h[0], ez = Math.abs(l[2]) - h[2], out = Math.hypot(Math.max(ex, 0), Math.max(ez, 0)), ins = Math.min(Math.max(ex, ez), 0);
        worst = Math.max(worst, r - (out + ins)); }
      return worst;
    };
    for (let i = 0, k = 0; k < S.n && out.length < left; k++, i += F) {
      if (b[i + 15] !== 1) continue;
      const top = b[i + 1] + b[i + 13], h0 = b[i + 12], h2 = b[i + 14];
      if (top - y0 < 0.3 || top - y0 > 2.4 || b[i + 1] - b[i + 13] - y0 > 0.3 || Math.min(h0, h2) < 0.1) continue;   // standing furniture only
      const name = S.names?.[k] || '?';
      for (const [ax, sg] of [[0, 1], [0, -1], [2, 1], [2, -1]]) {
        const hh = ax ? h2 : h0, ux = b[i + 3 + ax * 3], uz = b[i + 5 + ax * 3];
        const sx = b[i] + ux * sg * (hh + 0.9), sz = b[i + 2] + uz * sg * (hh + 0.9);
        if (W.solids3d.pushFlat(sx, sz, y0 + 0.1, y0 + 1.7, 0.32, o)) continue;
        const sy = W.solids3d.down(sx, sz, y0 + 0.5, y0 - 0.5); if (!sy || Math.abs(sy.y - y0) > 0.1) continue;
        W.H.pos.set(sx, y0, sz); W.H.vel?.set?.(0, 0, 0); W.step(3, 1 / 30, false);
        const r = { name, kind: b[i + 1] - y0 < 0.5 ? 'low' : 'tall', top: +(top - y0).toFixed(2), depth: 0, onTop: false, maxStep: 0 };
        let last = W.H.pos.clone();
        for (let f = 0; f < 75; f++) {
          const dx = b[i] - W.H.pos.x, dz = b[i + 2] - W.H.pos.z; W.cam.yaw = Math.atan2(-dx, -dz); W.keys.clear(); W.keys.add('KeyW'); W.step(1, 1 / 30, false);
          const m = W.H.pos.distanceTo(last); if (m > r.maxStep) r.maxStep = +m.toFixed(3); last = W.H.pos.clone();
          const d = Math.max(inBox(i, W.H.pos.x, W.H.pos.z, W.H.pos.y + 0.05, W.H.pos.y + 0.45, 0.255), inBox(i, W.H.pos.x, W.H.pos.z, W.H.pos.y + 0.45, W.H.pos.y + 1.7, 0.3));   // legs are the narrower part (main.js: BODY_R * 0.85 below STEP_UP) if (d > r.depth) r.depth = +d.toFixed(3);
          if (W.H.pos.y > top - 0.05 && inBox(i, W.H.pos.x, W.H.pos.z, top - 0.02, top - 0.02, 0) > 0) r.onTop = true;
        }
        W.keys.clear();
        r.pass = r.depth <= 0.03 && !r.onTop && r.maxStep < 0.4; out.push(r);
      }
    }
    return out;
  }, dx, dz, N - res.length);
  tried++; if (r) res.push(...r);
  await page.evaluate(() => world.teleport(0, 4.2));
}
const bad = res.filter(r => !r.pass);
for (const r of bad.slice(0, 12)) console.log(JSON.stringify(r));
const kinds = {}; for (const r of res) kinds[r.name] = (kinds[r.name] || 0) + 1;
console.log('pieces:', Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`furniture-solid: ${res.length - bad.length}/${res.length} walk-ins held (buildings tried ${tried}); worst depth ${Math.max(0, ...res.map(r => r.depth)).toFixed(3)}; errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
fs.writeFileSync(path.join(DIR, 'furniture.json'), JSON.stringify({ res, errors }, null, 1));
await ctx.close(); process.exit(!bad.length && res.length ? 0 : 1);
