// one still of pinned bodies: node tests/body-pin.mjs m-heavy,m-slight -> build-cache/review/stills/body-pin.png
import path from 'node:path';
import { start, run, ROOT } from './lib/harness.mjs';
const pins = process.argv[2] || 'm-heavy,m-slight', out = path.resolve(ROOT, '../build-cache/review/stills/' + (process.argv[3] || 'body-pin') + '.png');
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e)));
  await page.setViewport({ width: 1200, height: 800 });
  await page.goto(`${ctx.url}/lab.html?people=bodies&seeds=1&body=${pins}`);
  await page.waitForFunction(() => window.lab?.done, { timeout: 120000 });
  await page.screenshot({ path: out }); console.log(out, errs.join(' | '));
  await ctx.close?.();
});
