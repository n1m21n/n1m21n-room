// Plan 22 R4 pre-check (node): the way-finder's road network. Every drivable road is one network (no island he can't be
// routed off), and routes between 40 random walk-in places all come back, on the roads, no longer than 3x the air line + 120 m.
//   node tests/route-net.mjs
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeRouter } = await import('../src/open/route.js');
const { PUBLIC } = await import('../src/world/kits/public.js');
const { toSeed } = await import('../src/world/seed.js');
const T = makeTownWorld(toSeed('n1m21n'), { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
const R = makeRouter(T), fails = [];
let t = performance.now(); const links = R.linkCount(), tLinks = performance.now() - t;
const n = R.drivable(), k0 = T.roads.findIndex(q => q.kind === 'spiral'), reach = R.reach(k0);
console.log(`network: ${n} drivable roads, ${links} links (${tLinks.toFixed(0)} ms), ${reach} reachable from the spiral`);
// a road off the network is a plan fault (it floats clear of the rest); listed, and a warning past 10% of the roads
const lost = T.roads.map((q, k) => k).filter(k => !R.inMain(k));
if (lost.length) console.log(`WARN ${lost.length} roads float clear of the network (the way walks to the nearest road that goes somewhere): ${lost.slice(0, 8).map(k => `${k} ${T.roads[k].kind} (${T.roads[k].pts[0].map(v => v | 0)})`).join(', ')}`);
if (lost.length > n * 0.1) fails.push(`${lost.length} of ${n} roads off the network`);
const F = T.plan.facilities.filter(f => PUBLIC[f.name]).map(f => ({ name: f.name, x: f.x, z: f.z + T.dz }));
let worst = 0, ms = 0, done = 0;
for (let i = 0; i < 40; i++) {
  const a = F[(i * 7) % F.length], b = F[(i * 13 + 5) % F.length]; if (a === b) continue;
  t = performance.now(); const r = R.route(a.x, a.z, b.x, b.z); ms = Math.max(ms, performance.now() - t);
  if (!r) { fails.push(`no route ${a.name} -> ${b.name}`); continue; }
  const air = Math.hypot(a.x - b.x, a.z - b.z), ratio = r.len / Math.max(air, 50); worst = Math.max(worst, ratio); done++;
  const off = r.pts.slice(1, -1).filter(([x, z]) => R.nearest(x, z).d > 1.5).length; if (off) fails.push(`${a.name} -> ${b.name}: ${off} points off the roads`);
  if (r.len > 3 * air + 120) fails.push(`${a.name} -> ${b.name}: ${r.len | 0} m against ${air | 0} m by air`);
}
console.log(`routes: ${done} found, longest search ${ms.toFixed(1)} ms, worst way / air ${worst.toFixed(2)}`);
if (fails.length) { console.log('FAIL\n' + fails.slice(0, 12).join('\n')); process.exit(1); }
console.log('PASS route network');
