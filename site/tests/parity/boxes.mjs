import { start } from '../lib/harness.mjs';
import fs from 'node:fs';
const ctx = await start(); const page = await ctx.browser.newPage();
await page.setViewport({ width: 1100, height: 700 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2&boxes=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
const big = await page.evaluate(() => { const { THREE, scene, solids3d: S } = world, pos = [], col = [], out = [];
  for (const [k, s] of S.sets) for (let i = 0; i < s.n; i++) { const b = s.b, o = i * 16, c = new THREE.Vector3(b[o], b[o+1], b[o+2]);
    const ax = [0,1,2].map(a => new THREE.Vector3(b[o+3+a*3], b[o+4+a*3], b[o+5+a*3]).multiplyScalar(b[o+12+a]));
    const vol = 8 * b[o+12] * b[o+13] * b[o+14]; const hs=[b[o+12],b[o+13],b[o+14]].sort((a,b)=>a-b); if (vol > 6 || hs[2] > 3) out.push({ k, i, nm: s.names?.[i], lo: +(b[o+1]-Math.abs(ax[1].y)-Math.abs(ax[0].y)-Math.abs(ax[2].y)).toFixed(2), c: [c.x, c.y, c.z].map(v => +v.toFixed(1)), h: [b[o+12], b[o+13], b[o+14]].map(v => +v.toFixed(2)), f: b[o+15] });
    const cn = []; for (let m = 0; m < 8; m++) cn.push(c.clone().addScaledVector(ax[0], m & 1 ? 1 : -1).addScaledVector(ax[1], m & 2 ? 1 : -1).addScaledVector(ax[2], m & 4 ? 1 : -1));
    const E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]], rgb = b[o+15] === 1 ? [1, 0.2, 0.6] : vol > 6 ? [1, 0.1, 0] : [0, 0.9, 1];
    for (const [a, z] of E) { pos.push(cn[a].x, cn[a].y, cn[a].z, cn[z].x, cn[z].y, cn[z].z); col.push(...rgb, ...rgb); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const L = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false })); L.renderOrder = 999; L.frustumCulled = false; scene.add(L);
  return out.sort((a, b) => b.h[0]*b.h[1]*b.h[2] - a.h[0]*a.h[1]*a.h[2]).slice(0, 400); });
const rects = await page.evaluate(() => world.solidsNear(0, 4.2).filter(r => !r.o).map(r => [r[0], r[1], r[2], r[3]]));
const inLot = (x, z) => rects.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const free = big.filter(x => !inLot(x.c[0], x.c[2]) && x.lo < 1.9); console.log('free low long/big', free.length); for (const x of free.slice(0, 40)) console.log(JSON.stringify(x));
const agg={}; for (const x of big) { const key=(x.nm||'?').replace(/:\d+/g,'')+(x.h[0]*x.h[1]*x.h[2]>0.75?' BIG':' LONG'); (agg[key] ||= []).push(x.lo); } for (const [k,v] of Object.entries(agg).sort((a,b)=>b[1].length-a[1].length)) console.log(v.length, k, 'lo', Math.min(...v), Math.max(...v));
for (const [name, yaw, pitch, want] of [['boxes-street', Math.PI, 0.3, 7], ['boxes-top', Math.PI, 1.3, 26]]) {
  await page.evaluate((yaw, pitch, want) => { world.cam.yaw = yaw; world.cam.pitch = pitch; world.cam.want = want; world.cam.dist = want; world.step(20); }, yaw, pitch, want);
  await page.evaluate(n => world.still(n), name);
}
await ctx.close(); process.exit(0);
