// People (1c-1): measure each head mesh against real facial anthropometry (Farkas landmarks), so a face's proportions
// are checked by number, not by eye. Per seed: face height nasion -> chin (n-gn), cheekbone width (zy-zy), jaw-angle
// width (go-go), the thirds (n-sn, sn-gn) and the facial index n-gn / zy-zy. Real adults: index ~0.88-0.94, go/zy ~0.75,
// sn-gn about equal to n-sn.
//   node tests/face-ratios.mjs [--seeds=40-59]
import { start, run, arg } from './lib/harness.mjs';
const [s0, s1] = (arg('seeds') || '40-59').split('-').map(Number);
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage();
  await page.goto(`${ctx.url}/bench.html?mode=none`);
  const rows = await page.evaluate(async (s0, s1) => {
    const { spawn } = await import('/src/crowd.js'), { headMorph } = await import('/src/creator.js'), out = [];
    for (let s = s0; s <= s1; s++) {
      const p = await spawn(s, { style: 'everyday', mood: 'neutral' });
      let face = null; p.g.traverse(o => { if (o.isMesh && o.material?.name !== undefined && o.geometry?.attributes?.position && o === p.head) face = o; });
      face = face || p.head; const P = face.geometry.attributes.position, m = headMorph(p.P.head);
      const at = (x, y, z) => { const v = { x, y, z }; m(v); return v; };   // a landmark of his base head, through this head's field
      const n = at(0, 1.675, 0.15).y, sn = at(0, 1.577, 0.15).y;
      let chin = 9, zy = 0, go = 0, gy = 0;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z < 0.0) continue;
        if (Math.abs(x) < 0.03 && y < chin) chin = y;
        if (y > sn && y < n) zy = Math.max(zy, Math.abs(x) * 2);
      }
      const gyl = chin + (sn - chin) * 0.45;   // jaw angle height: a little under halfway up the lower face
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (z >= 0 && Math.abs(y - gyl) < 0.006) go = Math.max(go, Math.abs(P.getX(i)) * 2); }
      out.push({ s, sex: p.P.fem ? 'f' : 'm', age: p.P.age, ngn: +(n - chin).toFixed(3), zy: +zy.toFixed(3), idx: +((n - chin) / zy).toFixed(2), goZy: +(go / zy).toFixed(2), thirds: +((sn - chin) / (n - sn)).toFixed(2) });
    }
    return out;
  }, s0, s1);
  console.table(rows);
  const mean = k => (rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(2);
  console.log('mean index', mean('idx'), '(real 0.88-0.94)  go/zy', mean('goZy'), '(real ~0.75)  lower/middle third', mean('thirds'), '(real ~1.0-1.1)');
  await ctx.close();
});
