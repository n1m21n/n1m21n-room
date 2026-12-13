// Person steps: a new walker is built a step a frame (crowd.js makePersonSteps, grown by pedestrians.js within 1.5 ms
// a frame), but the profile saw 4-5 ms of growing a street frame: some steps are longer than the budget. This builds
// 40 people step by step on the real GPU page and prints each step's time (median, worst) by its place in the order.
//   node tests/play/person-steps.mjs
import { start, run, reporter } from '../lib/harness.mjs';

run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), R = reporter('play-person-steps');
  await page.goto(`${ctx.url}/lab.html?people=bodies&seeds=1`);
  await page.waitForFunction(() => window.lab?.done, { timeout: 180000 });
  const r = await page.evaluate(async () => {
    const c = await import('/src/crowd.js'), base = await c.loadCrowdBase(), by = [], per = [];
    for (let k = 0; k < 6; k++) { const it = c.makePersonSteps(base, c.genPerson(9000 + k, {})); while (!it.next().done); }   // warm: shaders, shared caches
    for (let s = 0; s < 40; s++) {
      const it = c.makePersonSteps(base, c.genPerson(500 + s, {})); let i = 0, tot = 0;
      for (;;) { const t = performance.now(), x = it.next(), d = performance.now() - t; tot += d; (by[i] ||= []).push(d); i++; if (x.done) break; }
      per.push(tot);
    }
    const q = (a, f) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(f * b.length))]; };
    return { steps: by.map((a, i) => ({ i, n: a.length, med: q(a, 0.5), p90: q(a, 0.9), max: Math.max(...a) })), per: { med: q(per, 0.5), max: Math.max(...per) } };
  });
  console.log(`a person: ${r.per.med.toFixed(1)} ms median, ${r.per.max.toFixed(1)} ms worst, in ${r.steps.length} steps at most`);
  for (const s of r.steps) console.log(`step ${String(s.i).padStart(2)}  n ${String(s.n).padStart(2)}  med ${s.med.toFixed(2).padStart(6)}  p90 ${s.p90.toFixed(2).padStart(6)}  max ${s.max.toFixed(2).padStart(6)} ms`);
  const long = r.steps.filter(s => s.p90 > 1.5);
  (long.length ? R.warn : R.ok)('budget', long.length ? `steps over the 1.5 ms a frame at p90: ${long.map(s => `#${s.i} ${s.p90.toFixed(1)}`).join(', ')}` : 'every step within 1.5 ms at p90');
  R.finish(); await ctx.close();
});
