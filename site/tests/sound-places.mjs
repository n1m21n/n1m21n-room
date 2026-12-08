// Recorded places (tools/ambience.py -> /media/amb, places.json): stand in each kind of place and check that the beds it
// lists are the ones playing, that nothing failed to load, and how many buffers are held. Mute the Mac first.
//   node tests/sound-places.mjs [--places=main,alley,shop,...]
import { start, run, arg } from './lib/harness.mjs';
const ALL = ['main', 'market', 'lane', 'alley', 'night', 'beach', 'jungle', 'country', 'shop', 'home', 'rain'];
const PLACES = (arg('places') || ALL.join(',')).split(',');
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [], bad = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  page.on('requestfailed', r => r.url().includes('/media/amb/') && bad.push(r.url().split('/').pop()));
  page.on('response', r => r.url().includes('/media/amb/') && r.status() >= 400 && bad.push(`${r.status()} ${r.url().split('/').pop()}`));
  const go = (fn, ...a) => page.evaluate(fn, ...a), settle = n => go(n => world.step(n), n);
  const boot = async (q = '') => { await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1${q}`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 }); await page.keyboard.press('Shift'); };
  // the nearest chunk centre whose plan matches (zone, or street kind in the city)
  const find = want => go(want => {
    for (let r = 0; r < 40; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const p = world.plan(i, j), k = p.oldAlley ? 'alley' : p.st?.kind;
      if (want === p.zone || (p.zone === 'city' && want === k)) return [p.x ?? i * world.K.PX, p.z ?? j * world.K.PZ];
    }
    return null;
  }, want);
  const listen = async () => { for (let k = 0; k < 6; k++) { await settle(8); await new Promise(r => setTimeout(r, 500)); } return go(() => world.sound()); };
  const rows = [];
  await boot();
  for (const pl of PLACES) {
    let ex;
    await go(() => { world.setHour(11); if (world.inside) world.teleport(0, 4.2); });
    if (pl === 'rain') { await boot('&rain=0.5'); await go(() => world.setHour(11)); await go(() => world.teleport(0, 4.2)); ex = 'rain_out'; }
    else if (pl === 'night') { await go(() => { world.setHour(22); world.teleport(0, 4.2); }); ex = '_night'; }
    else if (pl === 'shop') { await go(() => world.teleport(0, 4.2)); await settle(10); await go(() => { world.trip('shop'); world.enter(); }); ex = 'shop_'; }
    else if (pl === 'home') { await go(() => world.teleport(0, 4.2)); await settle(10); await go(() => { world.trip('home'); world.enter(); world.stairs(1); }); ex = 'home'; }
    else { const at = await find(pl); if (!at) { rows.push([pl, 'none in this world']); continue; } await go(at => world.teleport(at[0], at[1]), at); ex = pl; }
    const s = await listen(), beds = s.beds.map(b => `${b.slot}=${b.name}@${b.g}`);
    const ok = s.beds.some(b => b.slot.includes(ex));
    rows.push([pl, ok ? 'ok' : 'MISSING ' + ex, beds.join('  '), `${s.state} loaded ${s.loaded}/${s.cached}`, 'tex ' + JSON.stringify(s.texture)]);
  }
  for (const r of rows) console.log(r.join(' | '));
  console.log('page errors', errs.length, errs.slice(0, 3).join(' | '), '| failed loads', bad.length, bad.slice(0, 5).join(' '));
  if (errs.length || bad.length || rows.some(r => r[1].startsWith('MISSING'))) process.exitCode = 1;
  await ctx.close();
});
