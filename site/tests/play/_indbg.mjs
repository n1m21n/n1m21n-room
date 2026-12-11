import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
const NAME = arg('name') || 'college';
run(async () => {
  const { page, R, done } = await boot('indbg', { hour: 11 });
  const f = await page.evaluate(n => { const W = window.world, f = W.town.plan.facilities.find(f => f.name === n); return { x: f.x, z: f.z + W.town.dz }; }, NAME);
  await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
  for (let i = 0; i < 20; i++) {
    const s = await page.evaluate(n => { const W = window.world, I = W.interiors, T = W.THREE, L = [];
      for (const s of I.sites) { s.anchor.updateWorldMatrix(true, false); const v = new T.Vector3().setFromMatrixPosition(s.anchor.matrixWorld); const d = Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z); if (d < 120) L.push([s.id.slice(0, 40), +d.toFixed(0), s.d != null ? +s.d.toFixed(1) : null, s.live.size, s.floors.length, s.doors?.[0]?.map(v => +v.toFixed(1)).join(',')]); }
      const site = [...I.sites].find(s => s.id.startsWith('fac:' + n + ':'));
      if (site && !window._placed) { const d = site.doors[0], p = new T.Vector3(d[0], 0, d[2] + 3).applyMatrix4(site.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = p.y + 0.2; window._placed = [p.x, p.y, p.z].map(v => +v.toFixed(1)); }
      return { placed: window._placed, hero: [W.H.pos.x, W.H.pos.y, W.H.pos.z].map(v => +v.toFixed(1)), stats: JSON.stringify(I.stats).slice(0, 200), L: L.sort((a, b) => a[1] - b[1]).slice(0, 5), live: I.live().map(s => s.id.slice(0, 30)), own: window._own?.(), hc: W.chunkOf ? W.chunkOf(W.H.pos.x, W.H.pos.z) : null }; }, NAME);
    console.log(JSON.stringify(s));
    await new Promise(r => setTimeout(r, 2500));
    if (i === 4) { const o = await page.evaluate(n => { const W = window.world, T = W.THREE, site = [...W.interiors.sites].find(s => s.id.startsWith('fac:' + n + ':')), d = site.doors[0];
        const p = new T.Vector3(d[0], 0, d[2] - 3.2).applyMatrix4(site.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = p.y + 0.2; const a = [W.H.pos.x, W.H.pos.y, W.H.pos.z].map(v => +v.toFixed(1));
        const own = () => { let o = site.anchor; const anc = new Set(); while (o) { anc.add(o); o = o.parent; } for (const [k, c] of W.chunks) if (anc.has(c.g) || [...anc].some(a => a.userData?.chunk === k)) return k + ':' + c.lod; const L = []; for (const [k, c] of W.chunks) L.push(k + ':' + c.lod); return 'none of ' + L.slice(0, 40).join(' '); };
        const before = own(); W.step(60, 1 / 30, false); const owner = own(); window._own = own; return { before, owner,  inAt: a, after: [W.H.pos.x, W.H.pos.y, W.H.pos.z].map(v => +v.toFixed(1)), live: W.interiors.live().map(s => s.id.slice(0, 30)), sd: site.d, fl: site.floor }; }, NAME); console.log('INSIDE', JSON.stringify(o)); }
  }
  return done();
});
