// Asset bench sheets (Block 1b): hero / variants / group sheets per asset, copied to build-cache/review/sheets/bench/.
//   node tests/bench-stills.mjs --assets=cafe/chair-steel,cafe/umbrella --modes=hero,variants
//   node tests/bench-stills.mjs --group=cafe            every cafe asset (hero + variants) and the group sheet
// Fails on a page error, a size more than 10 % off the measure sheet, or a mesh count over budget.
import path from 'node:path';
import fs from 'node:fs';
import { start, run, arg, ROOT } from './lib/harness.mjs';

const STILLS = path.resolve(ROOT, '../build-cache/review/stills'), SHEETS = path.resolve(ROOT, '../build-cache/review/sheets/bench');
run(async () => {
  const ctx = await start(); let bad = 0;
  fs.mkdirSync(SHEETS, { recursive: true });
  const page0 = await ctx.browser.newPage(); await page0.goto(`${ctx.url}/bench.html?mode=none`);
  const { ASSETS } = await page0.evaluate(async () => ({ ASSETS: Object.keys((await import('/src/world/assets/index.js')).ASSETS) })); await page0.close();
  if (arg('catalog')) {                                   // --catalog=all|furniture,street: one sheet per family
    const page = await ctx.browser.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    await page.goto(`${ctx.url}/bench.html?mode=catalog&family=${arg('catalog')}&save=1&tile=440`);
    await page.waitForFunction(() => window.bench?.done || false, { timeout: 600000, polling: 500 }).catch(e => errs.push('timeout ' + e.message));
    const b = await page.evaluate(() => window.bench || {});
    if (b.error) errs.push(b.error.slice(0, 400));
    for (const c of b.checks || []) console.log(`${c.err ? 'FAIL' : 'ok  '} ${c.family}/${c.id} ${c.size.join('x')} m meshes ${c.meshes}${c.err ? ' ' + c.err : ''}`);
    if (errs.length) console.log('ERRORS\n  ' + errs.slice(0, 5).join('\n  '));
    for (const f of fs.readdirSync(STILLS)) if (f.startsWith('bench-catalog-')) fs.copyFileSync(path.join(STILLS, f), path.join(SHEETS, f));
    await ctx.close(); return errs.length + (b.checks || []).filter(c => c.err).length;
  }
  const group = arg('group'), modes = (arg('modes') || 'hero,variants').split(',');
  const ids = group ? ASSETS.filter(k => k.startsWith(group + '/')) : arg('assets').split(',').filter(Boolean);
  const jobs = ids.flatMap(id => modes.map(m => [id, m]));
  if (group && arg('groupsheet') !== '0') jobs.push([group, 'group']);
  for (const [id, mode] of jobs) {
    const page = await ctx.browser.newPage(), errs = [];
    page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 300)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    const t0 = Date.now();
    await page.goto(`${ctx.url}/bench.html?asset=${id}&mode=${mode}&save=1`);
    await page.waitForFunction(() => window.bench?.done || false, { timeout: 600000, polling: 500 }).catch(e => errs.push('timeout ' + e.message));
    const b = await page.evaluate(() => window.bench || {});
    if (b.error) errs.push(b.error.slice(0, 400));
    const off = (b.checks || []).filter(c => !c.ok || c.overBudget);
    console.log(`${errs.length || off.length ? 'FAIL' : 'ok  '} ${id} ${mode} ${((Date.now() - t0) / 1000).toFixed(1)}s` + (errs.length ? '\n  ' + errs.slice(0, 3).join('\n  ') : ''));
    for (const c of off) console.log(`  #${c.seed ?? 'hero'} size ${c.size.join('x')} want ${c.want.map(v => +v.toFixed(2)).join('x')} meshes ${c.meshes}/${c.budget}`);
    if (mode === 'hero') console.log(`  hero size ${b.checks?.[0]?.size.join('x')} meshes ${b.checks?.[0]?.meshes}`);
    bad += errs.length + off.length;
    await page.close();
    const name = mode === 'group' ? `bench-${id}-group` : `bench-${id.replace('/', '-')}-${mode}`, src = path.join(STILLS, name + '.png');
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(SHEETS, name + '.png'));
  }
  await ctx.close();
  return bad;
});
