// People (1c-1): every ear must touch its head. Per seed: the ear's inner face against the head surface beside it
// (positive = a gap of air, m), and the ear's height against the face height (real ear ~ nose length, about 0.3 of n-gn).
//   node tests/ear-gap.mjs [--seeds=1-80]
import { start, run, arg } from './lib/harness.mjs';
const [s0, s1] = (arg('seeds') || '1-80').split('-').map(Number);
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage();
  await page.goto(`${ctx.url}/bench.html?mode=none`);
  const rows = await page.evaluate(async (s0, s1) => {
    const { spawn } = await import('/src/crowd.js'), out = [];
    for (let s = s0; s <= s1; s++) {
      const p = await spawn(s, { style: 'everyday' }); let ear = null; p.g.traverse(o => { if (o.userData.part === 'ear') ear = o; });
      const F = p.head.geometry.attributes.position, E = ear.geometry.attributes.position;
      let gap = -1, y0 = 9, y1 = -9;
      for (const sd of [-1, 1]) {
        let g = 9;                                               // the closest any ear point comes to the skin beside it
        for (let i = 0; i < E.count; i += 3) {
          const x = E.getX(i), y = E.getY(i), z = E.getZ(i); if (Math.sign(x) !== sd) continue;
          y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          let hx = 0; for (let j = 0; j < F.count; j++) if (Math.abs(F.getY(j) - y) < 0.012 && Math.abs(F.getZ(j) - z) < 0.012 && Math.sign(F.getX(j)) === sd) hx = Math.max(hx, Math.abs(F.getX(j)));
          if (hx) g = Math.min(g, Math.abs(x) - hx);
        }
        gap = Math.max(gap, g);
      }
      out.push({ s, gap: +gap.toFixed(3), earH: +(y1 - y0).toFixed(3), size: +p.P.ears.size.toFixed(2), stick: +p.P.ears.stick.toFixed(2) });
    }
    return out;
  }, s0, s1);
  const bad = rows.filter(r => r.gap > 0.004);
  console.log('ears floating (gap > 4 mm):', bad.length, '/', rows.length, bad.slice(0, 8).map(r => `#${r.s} ${r.gap}`).join(' '));
  console.log('ear height m: min', Math.min(...rows.map(r => r.earH)), 'max', Math.max(...rows.map(r => r.earH)), '(face n-gn ~0.24, real ear ~0.3 of it: ~0.07)');
  await ctx.close();
});
