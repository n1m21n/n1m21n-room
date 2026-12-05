// Plan 11 P1.4: walk up the real stairs. For each building with a stair core: in at the street door, through the lobby,
// up flight 1 to the half landing, across, up flight 2, and out onto the next floor; then back down. Pass: he arrives on
// the next floor by walking (inside.f changes with no key), and no frame moves him more than 0.4 m (no teleport).
//   node tests/parity/stairs.mjs [--n=6]
import { start } from '../lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';
const N = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 6);
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/parity/p1');
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
const res = await page.evaluate(N => {
  const W = world, out = [];
  const lots = []; for (const c of W.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) if (lot.b.floors > 1 && lot.b.cols.some(k => k.type === 'core') && W.doorOf(lot).core) lots.push({ p: c.p, lot });
  for (const L of lots.slice(0, N)) {
    const { p, lot } = L, b = lot.b, c = b.cols.find(k => k.type === 'core'), s = lot.ry ? -1 : 1;
    const zs = b.z1 - Math.min(4.2, b.D * 0.42), n = Math.ceil(b.FH / 2 / 0.18), run = Math.min(0.27, (zs - b.z0 - 1.1) / n), fw = (c.x1 - c.x0 - 0.08) / 2, land = zs - n * run;
    const w = (bx, bz) => ({ x: p.x + lot.x + s * bx, z: p.z + lot.z + s * bz });
    const d = W.doorOf(lot); W.teleport(p.x + d.x, p.z + d.z); W.step(3, 1 / 30, false);
    if (!W.enter()) { out.push({ lot: b.kind, skip: 'no door' }); continue; }
    const r = { lot: b.kind, FH: b.FH, f0: W.inside.f, path: [], maxStep: 0, ys: [] };
    let last = W.H.pos.clone();
    const go = (bx, bz, tmax = 8) => {
      const t = w(bx, bz);
      for (let k = 0; k < tmax * 30; k++) {
        const dx = t.x - W.H.pos.x, dz = t.z - W.H.pos.z; if (Math.hypot(dx, dz) < 0.25) return true;
        W.cam.yaw = Math.atan2(-dx, -dz); W.keys.add('KeyW'); W.step(1, 1 / 30, false);
        const m = W.H.pos.distanceTo(last); if (m > r.maxStep) r.maxStep = +m.toFixed(3); last = W.H.pos.clone();
        if (k % 6 === 0) r.ys.push(+W.H.pos.y.toFixed(2));
      }
      W.keys.clear(); return false;
    };
    const x1 = c.x0 + fw / 2, x2 = c.x1 - fw / 2;
    r.path.push(go(x1, zs + 0.5), go(x1, land + 0.1), go((x1 + x2) / 2, (b.z0 + land) / 2), go(x2, land + 0.1), go(x2, zs + 0.7));
    W.keys.clear(); W.step(5, 1 / 30, false);
    r.f1 = W.inside?.f ?? null; r.y1 = +W.H.pos.y.toFixed(2);
    // and back down
    r.path.push(go(x2, land + 0.1), go((x1 + x2) / 2, (b.z0 + land) / 2), go(x1, land + 0.1), go(x1, zs + 0.6));
    W.keys.clear(); W.step(5, 1 / 30, false);
    r.f2 = W.inside?.f ?? null; r.y2 = +W.H.pos.y.toFixed(2);
    r.pass = r.f1 === r.f0 + 1 && r.f2 === r.f0 && r.maxStep < 0.4;
    out.push(r);
  }
  return out;
}, N);
for (const r of res) console.log(JSON.stringify({ ...r, ys: r.ys?.filter((_, i) => i % 3 === 0).join(' ') }));
const pass = res.filter(r => r.pass).length;
console.log(`stairs: ${pass}/${res.length} walked up and down a floor; errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, 'stairs.json'), JSON.stringify({ res, errors }, null, 1));
await ctx.close(); process.exit(pass === res.length && res.length ? 0 : 1);
