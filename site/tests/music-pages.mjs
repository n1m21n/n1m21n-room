// Rendered checks for the music pages (site/music): what music/check.mjs cannot see without a browser.
//   node tests/music-pages.mjs [--url=http://localhost:5181] [--verbose]
// Per page and device: no console / network errors; no sideways scroll; every visible text uses a brand font,
// is at least the brand minimum size and meets WCAG contrast against what is really behind it (4.5:1, 3:1 for
// large text); controls in the hero and platform links are at least 44px tall on touch.
// Behaviour: the technical-details toggle opens and its charts draw; GA4 events fire with the right names
// (music_play, tech_details_open, listen_elsewhere, file_download) into dataLayer; Google's hosts are blocked so
// a test run never reaches the real GA property.
import { start, reporter, run, DEVICES, sleep } from './lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const RULES = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'brand-rules.json'), 'utf8'));
const order = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../catalog/order.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../catalog/themes.json'), 'utf8'));
const album = id => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../catalog/albums/${id}.json`), 'utf8'));
// one dark and one light album, plus the newest; a track from each
const dark = order.find(id => themes[id].scheme === 'dark'), light = order.find(id => themes[id].scheme === 'light');
const ids = [...new Set([order[0], dark, light])];
const PAGES = ['/music/', '/music/catalogue/', ...ids.map(id => `/music/${id}/`), ...ids.map(id => { const a = album(id); return `/music/${id}/${a.tracks.at(-1).id}/`; })];
const DEVS = DEVICES.filter(d => ['iphone-se', 'laptop'].includes(d.name));

// touch profiles get a tap (a mouse click under touch emulation does not always reach a <summary>)
const press = (page, dev, sel) => dev.touch ? page.tap(sel) : page.click(sel);

function audit(R) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => f.slice(0, 3).map((v, i) => v * f[3] + b[i] * (1 - f[3]));
  const lum = c => { const v = c.map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const con = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] >= 1) break; }
    let b = [255, 255, 255]; for (const c of stack.reverse()) b = over(c, b); return b; };
  const out = { overflow: document.documentElement.scrollWidth - innerWidth, small: [], contrast: [], fonts: [], targets: [] };
  const fams = new Set(R.allowedFamilies);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement; if (!n.textContent.trim() || seen.has(el)) continue; seen.add(el);
    if (el.closest('svg, [hidden], .sr, details:not([open]) > :not(summary)')) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!r.width || !r.height || s.visibility === 'hidden' || +s.opacity === 0) continue;
    const px = parseFloat(s.fontSize), bold = +s.fontWeight >= 700, label = `${el.tagName.toLowerCase()}.${el.className || ''} "${n.textContent.trim().slice(0, 30)}"`;
    if (px < R.minFontPx) out.small.push(`${label} ${px}px`);
    const fam = s.fontFamily.split(',')[0].trim().replace(/["']/g, '');
    if (!fams.has(fam)) out.fonts.push(`${label} ${fam}`);
    let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
    const bg = bgOf(el), fg = over([...rgba(s.color).slice(0, 3), rgba(s.color)[3] * op], bg), c = con(fg, bg);
    const need = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
    if (c < need) out.contrast.push(`${label} ${c.toFixed(2)}:1 (needs ${need})`);
  }
  for (const el of document.querySelectorAll('.acts .btn, .svc, .chips button, .tech > summary')) {
    const r = el.getBoundingClientRect(); if (r.width && r.height < 44 && !el.matches('.chips button')) out.targets.push(`${el.className} ${Math.round(r.height)}px`);
  }
  return out;
}

run(async () => {
  const T = reporter('music-pages');
  const ctx = await start();
  try {
    for (const dev of DEVS) for (const u of PAGES) {
      T.section(`${dev.name} ${u}`);
      const page = await ctx.browser.newPage(), errors = [];
      page.on('pageerror', e => errors.push('exception: ' + e.message));
      page.on('requestfailed', r => { if (!/googletagmanager|google-analytics|fonts\.g/.test(r.url()) && !/ABORTED/.test(r.failure()?.errorText || '')) errors.push('request failed ' + r.url()); });
      page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
      page.on('response', r => { if (r.status() >= 400) errors.push(`http ${r.status()} ${r.url()}`); });
      // never send test traffic to the real GA property: block Google's tag and collection hosts; the page still
      // queues events in window.dataLayer, which is what we read (__ev)
      await page.setRequestInterception(true);
      page.on('request', r => /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/.test(r.url()) ? r.abort() : r.continue());
      await page.evaluateOnNewDocument(() => {
        window.dataLayer = window.dataLayer || [];
        Object.defineProperty(window, '__ev', { get: () => window.dataLayer.filter(a => a[0] === 'event').map(a => [a[1], a[2]]) });
        // pages without the tag (none configured): give app.js a gtag that queues the same way
        if (!window.gtag) window.gtag = function () { window.dataLayer.push(arguments); };
      });
      await page.setViewport({ width: dev.w, height: dev.h, deviceScaleFactor: dev.dpr, hasTouch: dev.touch, isMobile: dev.touch });
      await page.goto(ctx.url + u, { waitUntil: 'networkidle2' });
      await page.evaluate(() => document.fonts.ready);
      // open the technical details so they are audited too
      const hasTech = await page.$('details.tech');
      if (hasTech) {
        await page.$eval('details.tech > summary', e => e.click()); await sleep(300);
        const w = await page.$$eval('details.tech svg.chart', s => s.map(x => x.getBoundingClientRect().width));
        T.expect(w.length > 0 && w.every(x => x > 200), u, `charts draw (${w.map(Math.round).join(', ')}px)`);
        T.expect(await page.evaluate(() => __ev.some(e => e[0] === 'tech_details_open')), u, 'tech_details_open event');
      }
      const a = await page.evaluate(audit, RULES);
      T.expect(a.overflow <= 1, u, `no sideways scroll`, `${a.overflow}px wider`);
      T.expect(!a.small.length, u, `text at least ${RULES.minFontPx}px`, a.small.slice(0, 4).join('; '));
      T.expect(!a.fonts.length, u, 'brand fonts only', a.fonts.slice(0, 4).join('; '));
      T.expect(!a.contrast.length, u, 'text contrast (WCAG AA)', a.contrast.slice(0, 5).join('; '));
      if (dev.touch) T.expect(!a.targets.length, u, 'touch targets 44px', a.targets.slice(0, 4).join('; '));
      // events: play, platform link, download (navigation blocked on the element itself, after the analytics listener)
      if (u.split('/').length > 3 && u !== '/music/catalogue/') {
        await press(page, dev, '.acts .btn.primary'); await sleep(1500);
        T.expect(await page.evaluate(() => __ev.some(e => e[0] === 'music_play' && e[1]?.track_id)), u, 'music_play event');
        for (const [sel, ev] of [['a.svc', 'listen_elsewhere'], ['.acts a[download]', 'file_download']]) {
          if (!(await page.$(sel))) continue;
          await page.$eval(sel, el => { el.addEventListener('click', e => e.preventDefault(), { once: true }); el.click(); });
          T.expect(await page.evaluate(n => __ev.some(e => e[0] === n), ev), u, `${ev} event`);
        }
      }
      T.expect(!errors.length, u, 'no console or network errors', [...new Set(errors)].slice(0, 3).join(' | '));
      await page.close();
    }
  } finally { await ctx.close(); }
  return T.finish();
});
