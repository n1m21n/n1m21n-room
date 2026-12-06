// Pillar 17 for the town hall in the real town: the S2 prompts and the counter card on a laptop (mouse on the prompt),
// an iPad and a phone (touch: taps on the 44 px buttons). At the ticket window: the prompt is on screen and clear of every
// other control, a click / tap joins the line, opens the card, buys a ticket, closes it. One Chrome, closed at the end.
//   node tests/use-devices.mjs [url]   -> build-cache/review/use/devices.json, build-cache/review/stills/use-dev-*.jpg
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const OUT = '../build-cache/review/use', ST = '../build-cache/review/stills'; fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(ST, { recursive: true });
const DEV = [{ name: 'laptop', w: 1440, h: 900, dpr: 1, touch: false }, { name: 'ipad', w: 1024, h: 1366, dpr: 2, touch: true }, { name: 'phone', w: 390, h: 844, dpr: 3, touch: true }];
const R = { devices: {} }; let fail = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
try {
  for (const dev of DEV) {
    const D = R.devices[dev.name] = { steps: [] };
    const ok = (name, cond, info = '') => { D.steps.push({ name, ok: !!cond, info }); if (!cond) fail++; console.log(`${cond ? 'ok  ' : 'FAIL'} [${dev.name}] ${name} ${info}`); };
    const page = await browser.newPage(); await page.setViewport({ width: dev.w, height: dev.h, deviceScaleFactor: dev.dpr, hasTouch: dev.touch, isMobile: dev.touch });
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(`${base}/world.html?town=spiral&tier=low&touch=${dev.touch ? 1 : 0}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.world?.ready, { timeout: 240000, polling: 300 });
    await page.evaluate(() => { const W = window.world; W.teleport(4, 32 + W.town.dz); W.setDay(197); W.setHour(11); });
    await page.waitForFunction(() => window.world.uw?.points.length > 0, { timeout: 90000, polling: 500 });
    await page.waitForFunction(() => { const W = window.world, p = W.uw.points.find(p => p.till === 'town hall tickets'); const h = W.hero.position;
      if (Math.hypot(h.x - p.pos.x, h.z - p.pos.z) < 0.3 && Math.abs(h.y - p.pos.y) < 0.1 && W.promptHere()?.length > 0) return true; W.place(p.pos.x, p.pos.y, p.pos.z, p.yaw); return false; }, { timeout: 90000, polling: 1000 }).catch(() => {});
    await sleep(800);
    const sel = dev.touch ? '.prompt button[data-code="KeyE"]' : '.prompt span[data-code="KeyE"]';
    const geo = await page.evaluate((sel, touch) => {
      const b = document.querySelector(sel); if (!b) return null; const r = b.getBoundingClientRect();
      const others = [...document.querySelectorAll('button, a, .joy, .tpad *, .pill')].filter(e => !e.closest('.prompt') && !e.closest('.shop') && e.offsetParent && getComputedStyle(e).visibility !== 'hidden');
      const clash = others.filter(e => { const q = e.getBoundingClientRect(); return q.width && q.height && !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom); }).map(e => (e.className || e.tagName) + ':' + (e.textContent || '').trim().slice(0, 14));
      return { w: r.width, h: r.height, x: r.left, y: r.top, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, clash, text: b.textContent, kbd: !!document.querySelector('.prompt kbd') };
    }, sel, dev.touch);
    ok('the prompt is on screen', geo?.inView, geo && `${Math.round(geo.w)}x${Math.round(geo.h)} at ${Math.round(geo.x)},${Math.round(geo.y)} "${geo.text}"`);
    if (dev.touch) { ok('tap target >= 44 px', geo && geo.w >= 44 && geo.h >= 44); ok('no key hints on touch', geo && !geo.kbd); }
    ok('the prompt overlaps no other control', geo && !geo.clash.length, geo?.clash.join(', '));
    // the HUD itself on this screen: no two controls on top of each other (a toast and the prompt come and go: left out)
    const hud = await page.evaluate(() => {
      const els = [...document.querySelectorAll('button, a, .needs')].filter(e => e.offsetParent && !e.closest('.prompt, .shop, .toast, .keys, [hidden]') && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0');
      const R = els.map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width > 2 && r.height > 2), out = [];
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const [a, p] = R[i], [b, q] = R[j]; if (a.contains(b) || b.contains(a)) continue;
        const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left), oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (ox > 1 && oy > 1) out.push(`${(a.className || a.tagName).toString().slice(0, 16)}:${a.textContent.trim().slice(0, 10)} / ${(b.className || b.tagName).toString().slice(0, 16)}:${b.textContent.trim().slice(0, 10)}`); }
      return out;
    });
    ok('no two HUD controls overlap', !hud.length, hud.slice(0, 4).join('; '));
    const hit = async s => { const el = await page.$(s); if (!el) return false; if (dev.touch) await el.tap(); else await el.click(); await sleep(400); return true; };
    await hit(sel); ok('click / tap joins the line', await page.evaluate(() => window.world.uw.inLine()));
    await hit(sel);
    const card = await page.evaluate(() => { const c = document.querySelector('.shop'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(); return { inView: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, w: r.width, h: r.height, rows: [...c.querySelectorAll('[data-k]')].map(e => Math.round(e.getBoundingClientRect().height)) }; });
    ok('the counter card opens, whole on screen', card?.inView, card && `${Math.round(card.w)}x${Math.round(card.h)}, rows ${card.rows.join('/')}`);
    if (dev.touch) ok('card rows >= 44 px', card && card.rows.length && card.rows.every(h => h >= 44), card?.rows.join('/'));
    await page.evaluate(p => { const W = window.world, pt = W.uw.points.find(p => p.till === 'town hall tickets'), p0 = pt.pos, s = Math.sin(pt.yaw), co = Math.cos(pt.yaw);
      W.preRender = () => { W.camera.position.set(p0.x - s * 3.2 + co * 1.2, p0.y + 2.3, p0.z - co * 3.2 - s * 1.2); W.camera.lookAt(p0.x + s * 1.5, p0.y + 1.1, p0.z + co * 1.5); W.camera.updateMatrixWorld(); }; });
    await sleep(1200); await page.screenshot({ path: `${ST}/use-dev-${dev.name}.jpg`, type: 'jpeg', quality: 80 });
    const m0 = await page.evaluate(() => window.world.money);
    await hit('.shop [data-k="0"]'); const m1 = await page.evaluate(() => window.world.money);
    ok('click / tap buys a ticket', m1 < m0, `${m0} -> ${m1}`);
    await hit('.shop .done'); ok('done closes the card', !(await page.evaluate(() => window.world.uw.shopOpen)));
    ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
    await page.close();
  }
} finally { await browser.close(); }
R.ok = !fail; R.at = new Date().toISOString();
fs.writeFileSync(OUT + '/devices.json', JSON.stringify(R, null, 1));
console.log(fail ? `${fail} failed` : 'all ok');
process.exit(fail ? 1 : 0);
