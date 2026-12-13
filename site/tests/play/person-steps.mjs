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
    const c = await import('/src/crowd.js'), cr = await import('/src/creator.js'), base = await c.loadCrowdBase(), by = [], per = [], face = [], lab = [];
    cr.setFacePx(256); c.setTeePx(128);                                // as the open world paints them (main.js)
    for (let k = 0; k < 6; k++) { const it = c.makePersonSteps(base, c.genPerson(9000 + k, {})); while (!it.next().done); }   // warm: shaders, shared caches
    for (let s = 0; s < 40; s++) {
      const it = c.makePersonSteps(base, c.genPerson(500 + s, {})); let i = 0, tot = 0;
      for (;;) { const t = performance.now(), x = it.next(), d = performance.now() - t; tot += d; (by[i] ||= []).push(d); (lab[i] ||= typeof x.value === 'string' ? x.value : 'end'); i++; if (x.done) break; }
      per.push(tot);
    }
    for (let s = 0; s < 40; s++) { const P = c.genPerson(500 + s, {}), t = performance.now(); cr.paintFace(P, P.face.mood); face.push(performance.now() - t); }
    const q = (a, f) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(f * b.length))]; };
    return { steps: by.map((a, i) => ({ i, v: lab[i] || 'end', n: a.length, med: q(a, 0.5), p90: q(a, 0.9), max: Math.max(...a) })), per: { med: q(per, 0.5), max: Math.max(...per) }, face: { med: q(face, 0.5), p90: q(face, 0.9), max: Math.max(...face) } };
  });
  console.log(`a person: ${r.per.med.toFixed(1)} ms median, ${r.per.max.toFixed(1)} ms worst, in ${r.steps.length} steps at most`);
  console.log(`a face painted alone: ${r.face.med.toFixed(1)} ms median, ${r.face.p90.toFixed(1)} p90, ${r.face.max.toFixed(1)} worst`);
  for (const s of r.steps) console.log(`step ${String(s.i).padStart(2)} ${String(s.v).padEnd(6)} n ${String(s.n).padStart(2)}  med ${s.med.toFixed(2).padStart(6)}  p90 ${s.p90.toFixed(2).padStart(6)}  max ${s.max.toFixed(2).padStart(6)} ms`);
  const long = r.steps.filter(s => s.p90 > 1.5);
  (long.length ? R.warn : R.ok)('budget', long.length ? `steps over the 1.5 ms a frame at p90: ${long.map(s => `#${s.i} ${s.p90.toFixed(1)}`).join(', ')}` : 'every step within 1.5 ms at p90');
  R.finish(); await ctx.close();
});
