// Our world from the same views as the GTA V reference sheets (research/open-world/12: fundamentals): shop inside, home
// ground floor, home upstairs, street from the default camera and at eye level, country from his height and from above.
//   node tests/parity/views.mjs [--out=fundamentals]
import { start } from '../lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';
const OUT = process.argv.find(a => a.startsWith('--out='))?.slice(6) || 'fundamentals';
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/' + OUT); fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
const warm = () => page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; } W.step(30, 1 / 30, false); });
const snap = async (name, fn, ...a) => { const info = await page.evaluate(fn, ...a); await page.evaluate(() => world.step(3, 1 / 30, true)); await page.screenshot({ path: path.join(DIR, 'ours-' + name + '.png') }); console.log(name, JSON.stringify(info)); };
await warm();
await snap('street', () => { const W = world; W.teleport(0, 4.2, 0); W.step(60, 1 / 30, false); return { want: W.cam.want }; });
await snap('street-eye', () => { const W = world; W.cam.want = 3.2; W.cam.pitch = 0.12; W.step(60, 1 / 30, false); return {}; });
await snap('shop', () => { const W = world; const b = W.trip('shop'); W.step(3, 1 / 30, false); const ok = W.enter(); W.step(60, 1 / 30, false); return { ok, shop: W.inside?.shop?.name, want: W.cam.want, pitch: W.cam.pitch }; });
await snap('home', () => { const W = world; W.teleport(0, 4.2, 0); W.step(5, 1 / 30, false);
  for (const c of W.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) if (!lot.shops.length && lot.b.floors > 1) { const d = W.doorOf(lot); W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(3, 1 / 30, false); if (W.enter()) { W.step(60, 1 / 30, false); return { kind: lot.b.kind, f: W.inside.f }; } }
  return null; });
await snap('home-up', () => { const W = world; W.stairs(1); W.step(60, 1 / 30, false); return { f: W.inside?.f }; });
await snap('home-up-eye', () => { const W = world; W.cam.want = 3.2; W.cam.pitch = 0.15; W.step(60, 1 / 30, false); return {}; });
await snap('country', () => { const W = world; W.teleport(237.2, -3.9, 0); return {}; });
await warm();
await snap('country-2', () => { const W = world; W.teleport(237.2, -3.9, 0); W.step(60, 1 / 30, false); return { want: W.cam.want }; });
await snap('country-high', () => { const W = world; W.cam.want = 30; W.cam.pitch = 0.55; W.step(60, 1 / 30, false); return {}; });
console.log('errors', errors.length, errors[0] || '');
await ctx.close();
