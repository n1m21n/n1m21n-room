// People group (Block 1c-1): what the crowd costs in the open world. Stands in a busy street at midday, then times
// frames (rAF, ms) and draw calls with the street's people shown and hidden; also per-person meshes.
//   node tests/crowd-time.mjs [--hour=11]   -> prints people, meshes per person, calls and ms with / without them
import { start, run, arg, sleep } from './lib/harness.mjs';
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&hour=${arg('hour') || 11}&dpr=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready && window.world.crowdReady, { timeout: 180000 });
  await sleep(12000);
  const r = await page.evaluate(async () => {
    const W = window.world, groups = [...W.chunks.values()].flatMap(c => [c.people?.group, c.visitors?.group || c.visitors].filter(Boolean));
    let people = 0, meshes = 0; for (const g of groups) for (const p of g.children) { people++; p.traverse(o => { if (o.isMesh) meshes++; }); }
    const time = () => new Promise(res => { const ts = []; const f = t => { ts.push(t); ts.length < 121 ? requestAnimationFrame(f) : res(ts); }; requestAnimationFrame(f); });
    const stat = async () => { await time(); const ts = await time(), d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); return { ms: +(d.reduce((a, b) => a + b) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(2), calls: W.stats().calls }; };
    const on = await stat(); for (const g of groups) g.visible = false; const off = await stat(); for (const g of groups) g.visible = true;
    return { people, meshesPer: people ? +(meshes / people).toFixed(1) : 0, on, off };
  });
  console.log(JSON.stringify(r), 'errors', errs.length, errs.slice(0, 2).join(' | '));
  await ctx.close();
});
