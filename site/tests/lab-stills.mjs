// Seed lab stills: every room type x seeds, one sheet per type in build-cache/review/sheets/rooms-<type>.png
//   node tests/lab-stills.mjs                     all types, seeds 1-12
//   node tests/lab-stills.mjs --types=kitchen --seeds=1-24
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { start, run, arg, ROOT } from './lib/harness.mjs';

// --units=1bhk,2bhk renders whole units instead (sheets units-<kind>.png)
const UNITS = arg('units') ? arg('units').split(',') : null, BLDS = arg('buildings') ? arg('buildings').split(',') : null, CUT = arg('interiors') || null;
// --buildings=walkup,any [--interiors=1] renders buildings (sheets buildings-<kind>[-cut].png)
const STREETS = arg('streets') ? arg('streets').split(',') : null, VIEW = arg('view') || null;   // --streets=main,market [--view=eye]
const PEOPLE = arg('people') ? arg('people').split(',') : null;   // --people=everyday,lane
const TYPES = PEOPLE ? PEOPLE.map(k => 'people-' + k) : STREETS ? STREETS.map(k => 'street-' + k + (VIEW ? '-' + VIEW : '')) : BLDS ? BLDS.map(k => 'bld-' + k + (CUT != null ? '-cut' : '')) : UNITS ? UNITS.map(u => 'unit-' + u) : (arg('types') || 'living,bedroom,kitchen,bathroom,study,hall').split(',');
const SEEDS = arg('seeds') || '1-12';
const PL = (arg('detail') === '0' ? '-plain' : '') + (arg('tier') === 'low' ? '-low' : '') + (arg('close') ? '-close' : '') + (arg('fake') ? '-fake' : '') + (arg('night') ? '-night' : '');   // --fake=1: straight in through a wall, for plan 20 T8's atlas   // --close=1: a desk's near props from 1.2 m   // --tier=low: the tablet tier's detail (-low)   // --detail=0: rooms before plan 20's detail pass (stills lab-<type>-plain-N)
const STILLS = path.resolve(ROOT, '../build-cache/review/stills'), SHEETS = path.resolve(ROOT, '../build-cache/review/sheets');
run(async () => {
  const ctx = await start(); let bad = 0;
  fs.mkdirSync(SHEETS, { recursive: true });
  for (const t of TYPES) {
    const page = await ctx.browser.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e.message || e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const q = t.startsWith('people-') ? 'people=' + t.slice(7) : t.startsWith('street-') ? 'street=' + t.slice(7).replace(/-eye$/, '') + (VIEW ? '&view=' + VIEW : '') : t.startsWith('bld-') ? 'building=' + t.slice(4).replace('-cut', '') + (CUT != null ? '&interiors=' + CUT : '') : t.startsWith('unit-') ? 'unit=' + t.slice(5) : 'type=' + t;
    await page.goto(`${ctx.url}/lab.html?${q}&seeds=${SEEDS}&save=1${arg('detail') === '0' ? '&detail=0' : ''}${arg('tier') === 'low' ? '&tier=low' : ''}${arg('close') ? '&close=1' : ''}${arg('fake') ? '&fake=1&w=512&h=384' : ''}${arg('night') ? '&night=1' : ''}`);
    await page.waitForFunction(() => window.lab?.done || false, { timeout: 600000, polling: 500 }).catch(e => errs.push('timeout ' + e.message));
    const plans = await page.evaluate(() => window.lab?.plans || []);
    console.log(t, plans.length, 'rooms', errs.length ? 'ERRORS: ' + errs.slice(0, 3).join(' | ') : '');
    bad += errs.length;
    if (plans[0]?.meshes != null) for (const p of plans) console.log(`  #${p.seed} ${p.kind} ${p.floors}F meshes ${p.meshes} build ${p.ms}ms`);
    await page.close();
    for (const f of fs.readdirSync(STILLS)) if (new RegExp(`^lab-${t}${PL}-(\\d+)\\.png$`).test(f)) {
      const n = +f.match(/(\d+)\.png$/)[1], [a, b] = SEEDS.split('-').map(Number);
      if (n < a || n > (b ?? a)) fs.rmSync(path.join(STILLS, f));                   // stale seeds from an older run
    }
    execFileSync('python3', [path.resolve(ROOT, '../tools/sheet.py'), path.join(SHEETS, t.startsWith('people-') ? `people-${t.slice(7)}.png` : t.startsWith('street-') ? `streets-${t.slice(7)}.png` : t.startsWith('bld-') ? `buildings-${t.slice(4)}.png` : t.startsWith('unit-') ? `units-${t.slice(5)}.png` : `rooms-${t}${PL}.png`), path.join(STILLS, `lab-${t}${PL}-[0-9]*.png`), '--title', `${t}${PL} - seeds ${SEEDS}`], { stdio: 'inherit' });
  }
  await ctx.close();
  return bad;
});
