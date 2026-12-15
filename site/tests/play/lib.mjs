// Plan 22 R6: the play gates. Each gate plays the real game the way the owner does (keys held, rides driven, the HUD
// looked at) in one headless Chrome on the Mac's GPU, on a manual clock (world.step), and writes what it saw to
// build-cache/review/play/<gate>/ (report.json + stills) for the owner. Node checks stay as fast pre-checks; a pillar
// score is only written from these sheets. One Chrome at a time, under a minute or two each, always closed.
import fs from 'node:fs';
import path from 'node:path';
import { start, reporter, arg, ROOT, SLOW } from '../lib/harness.mjs';

export const PLAY_OUT = path.resolve(ROOT, '../build-cache/review/play');
export const SPAWN = [26, -924];                       // seed n1m21n, the spiral town's spawn (21-next-session.md)

// boot the spiral town on a manual clock at a fixed hour; returns { ctx, page, errors, out, R, done }
export async function boot(gate, { w = 1280, h = 800, hour = 11, query = '', keepCards = false, touch = false, tier = 'low' } = {}) {
  const out = path.join(PLAY_OUT, gate); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const ctx = await start(), R = reporter('play-' + gate);
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push('exception: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: touch, isMobile: false });
  const t0 = Date.now();
  try {
    await page.goto(ctx.url + `/world.html?town=spiral&test=1&manual=1&tier=${tier}&dpr=1&hour=${hour}${query}`, { waitUntil: 'domcontentloaded', timeout: 30000 * SLOW });
    await page.waitForFunction(() => window.world?.ready, { timeout: 180000 * SLOW, polling: 250 });
    console.log(`booted in ${Math.round((Date.now() - t0) / 1000)} s on ${await page.evaluate(() => { const g = window.world.renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; })}`);
  } catch (e) { await ctx.close(); throw new Error('world never booted: ' + (errors.slice(0, 3).join(' | ') || e.message)); }
  await page.evaluate(keep => { document.querySelectorAll(keep ? '.intro, #intro, .boot, #boot' : '.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; }, keepCards);
  const done = async () => { if (errors.length) R.fail('errors', [...new Set(errors)].slice(0, 4).join(' | ')); const n = R.finish(); await ctx.close(); return n; };
  return { ctx, page, errors, out, R, done };
}

// step the sim (no drawing) until no chunk near him is still building, or n steps
export const settle = (page, n = 400) => page.evaluate(n => { const W = window.world; for (let k = 0; k < n; k += 10) { W.step(10, 1 / 30, false); if (![...W.chunks.values()].some(c => c.building) && !W.fading) return k; } return n; }, n);

export const seed = () => arg('seed') || 'n1m21n';

// no household in the town can afford a car, so the road holds none: for the car contact checks, every other vehicle a
// household owns is turned into a car and the roads are made again
export const giveCars = page => page.evaluate(() => {
  const W = window.world, K = ['hatch', 'sedan', 'van', 'suv', 'kei']; let i = 0;
  for (const h of W.sim.hh.values()) for (const v of h.fleet || []) if (i++ % 2 === 0) v.model = K[(i >> 1) % K.length];
  W.sim._rides?.clear(); W.sim._fleet = null;
  const { x, z } = W.H.pos;
  W.teleport(x + 700, z); W.step(300, 1 / 30, false); W.teleport(x, z); for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);
  W.step(300, 1 / 30, false);
});

// stand him on the walk by the nearest through road (not an alley or lane), 20 m along it: where traffic and walkers are
export const byRoad = page => page.evaluate(() => {
  const W = window.world, T = W.town, h = W.H.pos, ci = T.ci(h.x), cj = T.cj(h.z);
  for (let rr = 0; rr <= 6; rr++) for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
    const e = T.index.get(i + ',' + j); if (!e) continue;
    for (const k of e.roads) { const Rd = T.roads[k]; if (['alley', 'lane'].includes(Rd.kind) || Rd.pts.length < 2 || Rd.total < 60) continue;
      const [ax, az] = Rd.pts[0], [bx, bz] = Rd.pts[1], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(1, 20 / L), tx = (bx - ax) / L, tz = (bz - az) / L, d = Rd.w / 2 + 1.2;
      const x = ax + (bx - ax) * t - tz * d, z = az + (bz - az) * t + tx * d; W.teleport(x, z); return { kind: Rd.kind, x, z }; }
  }
  return null;
});
