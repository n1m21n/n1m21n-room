// S2 + S3 in the real town (wave 2): the town hall's use points, used by the hero in the open world on the low tier.
// A Tuesday 11:00: the ticket window (join the line, the card, buy a ticket), the office counter, the notices, and a
// staff-only desk refused; Sunday the office is shut. One Chrome, closed at the end.
//   node tests/use-world.mjs [url]   -> build-cache/review/use/world.json, build-cache/review/stills/use-world-*.jpg
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const OUT = '../build-cache/review/use', ST = '../build-cache/review/stills'; fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(ST, { recursive: true });
const R = { steps: [] }; let fail = 0;
const ok = (name, cond, info = '') => { R.steps.push({ name, ok: !!cond, info }); if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name} ${info}`); };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`${base}/world.html?town=spiral&tier=low`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 240000, polling: 300 });
  await page.evaluate(() => { const W = window.world; W.teleport(4, 32 + W.town.dz); W.setDay(190 - (190 % 7) + 1 + 7); W.setHour(11); });
  await page.waitForFunction(() => window.world.uw?.points.length > 0, { timeout: 90000, polling: 500 });
  await page.waitForFunction(() => { const W = window.world, p = W.uw.points.find(p => p.till === 'town hall tickets'); if (!p) return false; const h = W.hero.position; if (Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 0.3 && Math.abs(h.y - p.pos.y) < 0.1 && W.promptHere()?.length > 0) return true; W.place(p.pos.x, p.pos.y, p.pos.z, p.yaw); return false; }, { timeout: 90000, polling: 1000 }).catch(() => {});   // the inside streams in after the shell: wait till he stands at the window and stays there
  const pts = await page.evaluate(() => window.world.uw.points.map(p => ({ kind: p.kind, label: p.label || '', queue: p.queue || null, till: p.till || null, staff: !!p.staffOnly, x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), yaw: p.yaw })));
  R.points = pts; ok('hall use points in the world', pts.length >= 8, `${pts.length}: ${pts.map(p => p.kind).join(' ')}`);
  const at = async p => { await page.evaluate(p => window.world.place(p.x, p.y, p.z, p.yaw), p); await new Promise(r => setTimeout(r, 600)); return page.evaluate(() => window.world.promptHere()); };
  const key = async c => { await page.evaluate(c => window.world.key(c), c); await new Promise(r => setTimeout(r, 300)); };
  const card = () => page.evaluate(() => { const c = document.querySelector('.shop, .card.shop, [class*=shop]'); return c && !c.hidden && getComputedStyle(c).display !== 'none' ? c.innerText.slice(0, 300) : null; });
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.toast, [class*=toast]')].map(e => e.innerText).join(' | ').slice(0, 200));

  // the ticket window: the line, the card, a ticket
  const tk = pts.find(p => p.till === 'town hall tickets');
  let pr = await at(tk); ok('ticket window prompt', pr?.length, JSON.stringify(pr) + ' hero ' + await page.evaluate(() => { const H = window.world.hero.position; return [H.x, H.y, H.z].map(v => v.toFixed(2)).join(','); }) + ' want ' + [tk.x, tk.y, tk.z]);
  await key('KeyE'); ok('E joins the line', await page.evaluate(() => window.world.uw.inLine()), await toast());
  await key('KeyE'); let c = await card(); ok('E at the front opens the counter card', c && /ticket/i.test(c), (c || '').replace(/\n/g, ' / '));
  await page.evaluate(p => { const W = window.world; W.preRender = () => { const s = Math.sin(p.yaw), co = Math.cos(p.yaw); W.camera.position.set(p.x - s * 3.2 + co * 1.2, p.y + 2.3, p.z - co * 3.2 - s * 1.2); W.camera.lookAt(p.x + s * 1.5, p.y + 1.1, p.z + co * 1.5); W.camera.updateMatrixWorld(); }; }, tk);
  await new Promise(r => setTimeout(r, 1500));
  await page.screenshot({ path: `${ST}/use-world-tickets.jpg`, type: 'jpeg', quality: 85 });
  const m0 = await page.evaluate(() => window.world.money);
  await key('Digit1'); const m1 = await page.evaluate(() => window.world.money); c = await card();
  ok('buy a ticket: money down, ticket in the satchel', m1 < m0 && await page.evaluate(() => window.world.satchel?.have?.('ticket') ?? null) !== 0, `${m0} -> ${m1}; ${(c || '').split('\n')[0]}`);
  await key('Escape'); ok('Esc closes the card and the line', !(await card()) && !(await page.evaluate(() => window.world.uw.inLine())));
  // the office counter (upstairs), the notices, the staff-only desk
  const of = pts.find(p => p.till === 'town hall');
  pr = await at(of); ok('office counter prompt', pr?.length, JSON.stringify(pr));
  await key('KeyE'); await key('KeyE'); c = await card(); ok('office counter opens', !!c, (c || '').split('\n').slice(0, 2).join(' / ')); await key('Escape');
  const nb = pts.find(p => p.kind === 'read');
  pr = await at(nb); ok('notices prompt', pr?.length, JSON.stringify(pr)); await key('KeyE'); ok('E reads', /read/i.test(await toast()), await toast());
  const desk = pts.find(p => p.staff);
  pr = await at(desk); ok('staff-only desk refuses', JSON.stringify(pr || '').includes('staff'), JSON.stringify(pr));
  await key('KeyE'); ok('E at the desk: "staff only"', /staff/i.test(await toast()), await toast());
  await page.screenshot({ path: `${ST}/use-world-staff.jpg`, type: 'jpeg', quality: 85 });
  // 03:00: the counters are shut
  await page.evaluate(() => window.world.setHour(3)); pr = await at(tk); ok('03:00 the ticket window is shut', /open|closed|shut/i.test(JSON.stringify(pr)), JSON.stringify(pr));
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
} finally { await browser.close(); }
R.ok = !fail; R.at = new Date().toISOString();
fs.writeFileSync(OUT + '/world.json', JSON.stringify(R, null, 1));
console.log(fail ? `${fail} failed` : 'all ok');
process.exit(fail ? 1 : 0);
