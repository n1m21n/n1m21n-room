// The crowd draws bodies from a linear basis of the body field (crowd.js shapeBasis). Check it against the exact field
// on 60 pinned bodies: every vertex within 2 mm, 99% of normals within 2 degrees.   node tests/body-basis.mjs
import { start, run } from './lib/harness.mjs';
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage();
  await page.goto(`${ctx.url}/lab.html?people=bodies&seeds=1`);
  await page.waitForFunction(() => window.lab?.done, { timeout: 120000 });
  const r = await page.evaluate(async () => {
    const c = await import('/src/crowd.js'), b = await import('/src/body.js');
    const base = await c.loadCrowdBase();
    // the shared (merged) body meshes of a plain person; each is shaped both ways
    let WN, nh = [0,0,0,0], W, hist = [0,0,0,0], worst = 0, worstN = 0, sum = 0, cnt = 0;
    const plain = c.genPerson(9, {}); delete plain.body.B; const pp = c.makePerson(base, plain);
    const meshes = []; (pp.g || pp).traverse?.(o => { if (o.isSkinnedMesh && o.geometry._stable) meshes.push(o); });
    for (let s = 0; s < 60; s++) {
      const gp = c.genPerson(300 + s, { body: { type: ['heavy','slight','muscular','lean','athletic','average'][s % 6] } }), bp = b.bodyParams(gp.body.B);
      for (const o of meshes) {
        if (!o.geometry.attributes.skinIndex || !o.geometry._stable) continue;
        const names = o.skeleton.bones.map(x => x.name), ex = c.__shape.shapeAt(o.geometry, names, bp), ap = c.__shape.shaped(o.geometry, names, bp);
        const A = ap.attributes.position.array, AN = ap.attributes.normal?.array;
        for (let i = 0; i < A.length; i += 3) { const d = Math.hypot(A[i]-ex.pos[i], A[i+1]-ex.pos[i+1], A[i+2]-ex.pos[i+2]); if (d > worst) { worst = d; W = { at: [ex.pos[i], ex.pos[i+1], ex.pos[i+2]].map(x => +x.toFixed(3)), bp: Object.fromEntries(Object.entries(bp).filter(([k,v]) => Math.abs(v - c.__shape.P0[k]) > 0.15).map(([k,v]) => [k, +v.toFixed(2)])) }; } sum += d; cnt++; hist[d < 0.001 ? 0 : d < 0.003 ? 1 : d < 0.006 ? 2 : 3]++;
          if (AN) { const dn = Math.acos(Math.min(1, AN[i]*ex.nor[i]+AN[i+1]*ex.nor[i+1]+AN[i+2]*ex.nor[i+2]))*57.3; nh[dn < 2 ? 0 : dn < 5 ? 1 : dn < 10 ? 2 : 3]++; if (1 - Math.cos(dn/57.3) > worstN) { worstN = 1 - Math.cos(dn/57.3); WN = [ex.pos[i], ex.pos[i+1], ex.pos[i+2]].map(x => +x.toFixed(3)); } } }
      }
    }
    return { WN, nh, hist, meshes: meshes.map(o => o.material.name), worst_mm: worst * 1000, mean_mm: sum / cnt * 1000, worstNormal_deg: Math.acos(1 - worstN) * 180 / Math.PI };
  });
  const total = r.nh.reduce((a, b) => a + b, 0), ok = r.worst_mm < 2 && r.nh[0] / total > 0.99;
  console.log(`basis: worst ${r.worst_mm.toFixed(2)} mm, mean ${r.mean_mm.toFixed(4)} mm, normals <2deg ${(100 * r.nh[0] / total).toFixed(2)}%, worst ${r.worstNormal_deg.toFixed(1)}deg over ${r.meshes.length} meshes`);
  console.log(ok ? 'body-basis: PASS' : 'body-basis: FAIL'); await ctx.close(); if (!ok || !r.meshes.length) process.exitCode = 1;
});
