// Plan 22 R6: the play gates. Each gate plays the real game the way the owner does (keys held, rides driven, the HUD
// looked at) in one headless Chrome on the Mac's GPU, on a manual clock (world.step), and writes what it saw to
// build-cache/review/play/<gate>/ (report.json + stills) for the owner. Node checks stay as fast pre-checks; a pillar
// score is only written from these sheets. One Chrome at a time, under a minute or two each, always closed.
import fs from 'node:fs';
import path from 'node:path';
import { start, reporter, arg, ROOT } from '../lib/harness.mjs';

export const PLAY_OUT = path.resolve(ROOT, '../build-cache/review/play');
export const SPAWN = [26, -924];                       // seed n1m21n, the spiral town's spawn (21-next-session.md)

// boot the spiral town on a manual clock at a fixed hour; returns { ctx, page, errors, out, R, done }
export async function boot(gate, { w = 1280, h = 800, hour = 11, query = '', keepCards = false, touch = false } = {}) {
  const out = path.join(PLAY_OUT, gate); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const ctx = await start(), R = reporter('play-' + gate);
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push('exception: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: touch, isMobile: false });
  try {
    await page.goto(ctx.url + `/world.html?town=spiral&test=1&manual=1&tier=low&dpr=1&hour=${hour}${query}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 250 });
  } catch (e) { await ctx.close(); throw new Error('world never booted: ' + (errors.slice(0, 3).join(' | ') || e.message)); }
  await page.evaluate(keep => { document.querySelectorAll(keep ? '.intro, #intro, .boot, #boot' : '.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; }, keepCards);
  const done = async () => { if (errors.length) R.fail('errors', [...new Set(errors)].slice(0, 4).join(' | ')); const n = R.finish(); await ctx.close(); return n; };
  return { ctx, page, errors, out, R, done };
}

// step the sim (no drawing) until no chunk near him is still building, or n steps
export const settle = (page, n = 400) => page.evaluate(n => { const W = window.world; for (let k = 0; k < n; k += 10) { W.step(10, 1 / 30, false); if (![...W.chunks.values()].some(c => c.building) && !W.fading) return k; } return n; }, n);

export const seed = () => arg('seed') || 'n1m21n';
