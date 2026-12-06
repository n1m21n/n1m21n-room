// S2/S3 proof in the grey-box room (use-lab.html): queue at the counter, buy a stamp, the stamp is in the satchel, the
// clerk says next. Laptop (keys and mouse) and phone (touch, taps on the 48 px prompt buttons). Refusals: closed (?hour=8),
// full (?full=1), staff only, wrong item. Stills to build-cache/review/use-lab/.
//   node tests/use-lab.mjs          (one Chrome: wait if another headless Chrome is running)
import fs from 'node:fs';
import path from 'node:path';
import { start, reporter, run, sleep, ROOT } from './lib/harness.mjs';

const SHOTS = path.resolve(ROOT, '../build-cache/review/use-lab');
fs.mkdirSync(SHOTS, { recursive: true });
const R = reporter('use-lab');

async function open(ctx, dev, query = '') {
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push('exception: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon|fonts\.g/.test(r.url())) errors.push(`http ${r.status()}: ${r.url().slice(0, 120)}`); });
  await page.setViewport({ width: dev.w, height: dev.h, deviceScaleFactor: dev.dpr, hasTouch: dev.touch, isMobile: dev.touch });
  await page.goto(`${ctx.url}/use-lab.html${query}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.lab?.ready, { timeout: 60000 });
  await sleep(500);
  return { page, errors };
}
const st = page => page.evaluate(() => window.lab.state());
const until = async (page, fn, arg, ms = 20000) => { await page.waitForFunction(fn, { timeout: ms, polling: 100 }, arg); };
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });

// press E / Q / a digit the way this device would: a key on the laptop, a tap on the prompt (or the card) on the phone
async function press(page, dev, code) {
  if (!dev.touch) { await page.keyboard.press(code); return; }
  const sel = /^Digit/.test(code) ? `.shop [data-k="${+code.slice(5) - 1}"]` : code === 'KeyE' && await page.$('.shop:not([hidden]) .done') ? '.shop .done' : `.prompt button[data-code="${code}"]`;
  const el = await page.$(sel); if (!el) throw new Error(`no ${sel} to tap`);
  await el.tap();
}

async function flow(ctx, dev) {
  const g = dev.name;
  R.section(`${g}: queue, buy a stamp, next`);
  const { page, errors } = await open(ctx, dev, dev.touch ? '?touch=1' : '');
  await page.evaluate(() => { const t = window.lab.q.tail(); window.lab.goto(t.x + 0.3, t.z + 0.8, Math.PI); });
  await sleep(400);
  let s = await st(page);
  R.expect(/join the line/.test(s.prompt), g, 'near the line the prompt offers to join', s.prompt);
  if (dev.touch) {
    const b = await page.$$eval('.prompt button', bs => bs.map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }));
    R.expect(b.length && b.every(([w, h]) => w >= 44 && h >= 44), g, `prompt tap targets >= 44 px (${b.map(x => x.map(Math.round).join('x')).join(', ')})`);
    R.expect(!(await page.$('.prompt kbd')), g, 'no key hints on touch');
    const clash = await page.evaluate(() => { const p = document.querySelector('.prompt button').getBoundingClientRect();
      return ['.joy', '.keysbtn', '.tpad .jump', '.tmap'].filter(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width && !(r.right <= p.left || r.left >= p.right || r.bottom <= p.top || r.top >= p.bottom); }); });
    R.expect(!clash.length, g, 'the prompt overlaps no touch control', clash.join(', '));
  } else R.expect(!!(await page.$('.prompt span[data-code="KeyE"] kbd')), g, 'laptop prompt shows the E key (and is clickable)');
  await shot(page, `${g}-1-join`);
  await press(page, dev, 'KeyE');
  await sleep(300);
  s = await st(page);
  R.expect(s.place > 0, g, `joined the line at place ${s.place + 1} of ${s.line.length}`, JSON.stringify(s.line));
  await until(page, () => { const s = window.lab.state(); return s.place > 0 && s.atSlot; });
  s = await st(page);
  R.expect(/leave the line · \d+(st|nd|rd|th) in line/.test(s.prompt), g, 'in the line the prompt says his place and leave', s.prompt);
  await shot(page, `${g}-2-in-line`);
  // the clerk serves the ones in front: "next" each time, until he is at the counter
  await until(page, () => { const s = window.lab.state(); return s.place === 0 && s.atSlot; }, null, 30000);
  s = await st(page);
  const nexts = await page.evaluate(() => window.lab.log.filter(l => l[0] === 'q' && l[1] === 'next').length);
  R.expect(nexts >= 1, g, `the clerk said next ${nexts}x before his turn`);
  R.expect(/buy at the counter/.test(s.prompt), g, 'at the front the prompt is the verb', s.prompt);
  await shot(page, `${g}-3-front`);
  await press(page, dev, 'KeyE');
  await sleep(700);
  s = await st(page);
  R.expect(s.shop, g, 'the counter card opens');
  R.expect(s.using === 'buy', g, 'he takes the buy pose (hands on the counter)');
  const hands = await page.evaluate(() => ({ h: window.lab.hands(), c: window.lab.contacts() && ['L', 'R'].map(k => window.lab.contacts()[k].toArray()) }));
  const dist = hands.h && hands.c ? Math.max(...[0, 1].map(i => Math.hypot(...hands.h[i].map((v, k) => v - hands.c[i][k])))) : 9;
  R.expect(dist < 0.12, g, `hands reach the counter contacts (worst ${dist.toFixed(3)} m)`);
  const before = s.money;
  await press(page, dev, 'Digit1');                         // a stamp
  await sleep(500);
  s = await st(page);
  R.expect(s.stamp === 1 && s.receipt === 1, g, `stamp and receipt in the satchel (stamp ${s.stamp}, receipt ${s.receipt})`);
  R.expect(s.money < before && s.pool === before - s.money && s.flow.post === before - s.money, g, `paid ${before - s.money} through the ledger (pool ${s.pool}, flow.post ${s.flow.post})`);
  R.expect(/stamp/.test(s.bubble), g, 'the clerk hands it over', s.bubble);
  await shot(page, `${g}-4-bought`);
  await press(page, dev, 'KeyE');                           // done
  await sleep(400);
  s = await st(page);
  R.expect(!s.shop && s.place < 0, g, 'done: the card closes and he leaves the counter');
  R.expect(/next|Next/.test(s.bubble), g, 'the clerk says next', s.bubble);
  await shot(page, `${g}-5-next`);
  // the satchel shows the stamp
  if (dev.touch) await (await page.$('.satbtn')).tap(); else await page.keyboard.press('KeyI');
  await sleep(300);
  const rows = await page.$$eval('.satchel .row b', bs => bs.map(b => b.textContent));
  R.expect(rows.some(t => /stamp/.test(t)), g, `the satchel card lists the stamp (${rows.join(', ')})`);
  if (dev.touch) {
    const sz = await page.$$eval('.satchel .row', rs => rs.map(r => r.getBoundingClientRect().height));
    R.expect(sz.every(h => h >= 44), g, `satchel rows >= 44 px tall (${sz.map(Math.round).join(', ')})`);
  }
  await shot(page, `${g}-6-satchel`);
  R.expect(!errors.length, g, 'no page errors', errors.join(' | '));
  await page.close();
}

async function refusals(ctx, dev) {
  const g = `${dev.name} refusals`;
  R.section(g);
  let { page, errors } = await open(ctx, dev, `?hour=8${dev.touch ? '&touch=1' : ''}`);
  await page.evaluate(() => { const t = window.lab.q.tail(); window.lab.goto(t.x + 0.3, t.z + 0.8, Math.PI); }); await sleep(300);
  let s = await st(page);
  R.expect(/closed · opens \d\d:\d\d/.test(s.prompt), g, 'at 08:00 the counter says closed and when it opens (S4 hours)', s.prompt);
  await press(page, dev, 'KeyE'); await sleep(200);
  s = await st(page);
  R.expect(s.place < 0 && /closed/i.test(s.bubble), g, 'pressing it: not joined, the clerk says closed', s.bubble);
  await shot(page, `${dev.name}-r1-closed`);
  await page.close();

  ({ page, errors } = await open(ctx, dev, `?full=1${dev.touch ? '&touch=1' : ''}`));
  await page.evaluate(() => window.lab.goto(0.9, 2.6, Math.PI)); await sleep(300);
  s = await st(page);
  R.expect(/line is full/.test(s.prompt), g, 'a full line refuses', s.prompt);
  await shot(page, `${dev.name}-r2-full`);
  // staff only door, then the postbox without a letter
  await page.evaluate(() => window.lab.goto(3.6, -4.7, Math.PI)); await sleep(300);
  s = await st(page);
  R.expect(/staff only/.test(s.prompt), g, 'the back door is staff only', s.prompt);
  await shot(page, `${dev.name}-r3-staff`);
  await page.evaluate(() => window.lab.goto(-3.1, -1.2, -Math.PI / 2)); await sleep(300);
  s = await st(page);
  R.expect(/needs a letter/.test(s.prompt), g, 'the postbox needs a letter (wrong item)', s.prompt);
  await shot(page, `${dev.name}-r4-item`);
  R.expect(!errors.length, g, 'no page errors', errors.join(' | '));
  await page.close();
}

run(async () => {
  const ctx = await start();
  try {
    for (const dev of [{ name: 'laptop', w: 1280, h: 800, dpr: 1, touch: false }, { name: 'phone', w: 390, h: 844, dpr: 2, touch: true }]) {
      await flow(ctx, dev);
      await refusals(ctx, dev);
    }
  } finally { await ctx.close(); }
  console.log(`stills: ${SHOTS}`);
  return R.finish();
});
