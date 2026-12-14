// Plan 36 L4 gate: while a person stands and sways (weight foot to foot, breath, slump from their own body clock), the
// planted foot stays where it is: under 1 cm of slip over 60 s, for 12 people of every build.   node tests/body-sway.mjs
// The planted foot is the lower one; its anchor resets each time the weight moves to the other foot.
import { start, run } from './lib/harness.mjs';
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage();
  await page.goto(`${ctx.url}/lab.html?people=bodies&seeds=1`);
  await page.waitForFunction(() => window.lab?.done, { timeout: 120000 });
  const r = await page.evaluate(async () => {
    const c = await import('/src/crowd.js'), base = await c.loadCrowdBase(), out = [];
    for (let s = 0; s < 12; s++) {
      const gp = c.genPerson(500 + s, { body: { type: ['heavy', 'slight', 'muscular', 'lean', 'athletic', 'average'][s % 6] } }), p = c.makePerson(base, gp), g = p.g || p;
      let foot = { L: null, R: null }; g.traverse(o => { if (o.isBone && /^foot[LR]$/.test(o.name)) foot[o.name.slice(-1)] = o; });
      const at = b => { const e = b.matrixWorld.elements; return [e[12], e[13], e[14]]; };
      let side = null, anchor = null, slip = 0, swaps = 0;
      for (let k = 0, dt = 1 / 30; k < 60 * 30; k++) {
        const t = k * dt; p.blink(dt); p.idle(t); g.updateMatrixWorld(true);
        const L = at(foot.L), R = at(foot.R), low = L[1] <= R[1] ? 'L' : 'R', P = low === 'L' ? L : R;
        if (low !== side || Math.abs(L[1] - R[1]) < 0.004) { if (low !== side) swaps++; side = low; anchor = P; continue; }   // weight changing feet: a new anchor
        slip = Math.max(slip, Math.hypot(P[0] - anchor[0], P[2] - anchor[2]));
      }
      out.push({ seed: 500 + s, slip_mm: +(slip * 1000).toFixed(2), swaps });
    }
    return out;
  });
  const worst = Math.max(...r.map(x => x.slip_mm)), shifts = r.every(x => x.swaps >= 4);
  for (const x of r) console.log(`  seed ${x.seed}: planted foot slips ${x.slip_mm} mm at most, weight moved ${x.swaps} times`);
  const ok = worst < 10 && shifts;
  console.log(`body-sway: worst ${worst} mm (under 10), weight moves every person: ${shifts} -> ${ok ? 'PASS' : 'FAIL'}`);
  await ctx.close(); if (!ok) process.exitCode = 1;
});
