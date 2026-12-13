// Heap: walk the town the way the tour does (teleport to each facility, let it build, stand at it) and after each stop
// collect garbage and read what the JS heap still holds. The tour saw it climb 0.7 -> 5 GB over 35 buildings; this
// finds who holds it: a sampling heap profile over the walk, live objects only, summed by where they were made.
//   node tests/play/heap.mjs [--stops=16]
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const STOPS = +(arg('stops') || 16);
run(async () => {
  const { page, R, done } = await boot('heap', { hour: 11 });
  const cdp = await page.target().createCDPSession();
  await cdp.send('HeapProfiler.enable');
  const facs = await page.evaluate(() => { const W = window.world, seen = new Set(), L = [];
    for (const f of W.town.plan.facilities) { if (seen.has(f.name)) continue; seen.add(f.name); const F = W.town.footOf?.(f); L.push({ name: f.name, x: F ? F.x : f.x, z: (F ? F.z : f.z) + W.town.dz }); }
    return L; });
  const heap = () => page.evaluate(() => { window.gc?.(); window.gc?.(); const W = window.world, i = W.renderer.info;
    let objs = 0; W.scene.traverse(() => objs++);
    return { mb: Math.round(performance.memory.usedJSHeapSize / 1e6), geo: i.memory.geometries, tex: i.memory.textures, objs, chunks: W.chunks.size, sites: W.interiors.sites.size ?? [...W.interiors.sites].length, live: W.interiors.live().length }; });
  const visit = async f => {
    await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
    await page.evaluate(() => window.world.step(90, 1 / 30, false));
    await page.evaluate(() => window.world.step(6, 1 / 30, true));       // drawn too: the renderer's own caches count
  };
  // first stop warms every shared cache; the profile starts after it
  await visit(facs[0]); const h0 = await heap(); console.log(JSON.stringify({ at: facs[0].name, ...h0 }));
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 65536 });
  const rows = [];
  const plan = [...facs.slice(1, STOPS), ...facs.slice(0, 4)];                  // then back to the first four: a cache stays flat there, a leak keeps climbing
  for (const f of plan) { try { await visit(f); } catch (e) { console.log('visit failed', f.name, String(e.message).slice(0, 120)); } const h = await heap(); rows.push({ at: f.name, ...h }); console.log(JSON.stringify(rows.at(-1))); }
  await page.evaluate(() => { window.gc?.(); window.gc?.(); });
  const { profile } = await cdp.send('HeapProfiler.getSamplingProfile');
  await cdp.send('HeapProfiler.stopSampling');
  // sum live bytes by the frame that allocated them, and by the first three frames of our own code under it
  const bySite = new Map(), byStack = new Map();
  const ours = cf => /\/src\//.test(cf.url);
  const name = cf => `${cf.functionName || '(anon)'} ${cf.url.replace(/^.*\/src\//, 'src/').replace(/\?.*$/, '')}:${cf.lineNumber + 1}`;
  const walk = (n, stack) => { const s = [...stack, n.callFrame];
    if (n.selfSize) { const k = name(n.callFrame); bySite.set(k, (bySite.get(k) || 0) + n.selfSize);
      const mine = s.filter(ours).slice(-3).map(name).join(' < '); if (mine) byStack.set(mine, (byStack.get(mine) || 0) + n.selfSize); }
    for (const c of n.children || []) walk(c, s); };
  walk(profile.head, []);
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([s, b]) => `${(b / 1e6).toFixed(1).padStart(7)} MB  ${s}`);
  console.log('LIVE BY ALLOCATION SITE (allocated after the first stop, still held at the end)'); for (const l of top(bySite, 30)) console.log(l);
  console.log('LIVE BY OUR STACK (last three frames in src/)'); for (const l of top(byStack, 30)) console.log(l);
  const last = rows.at(-1), back = rows.slice(-4);
  const sum = `${rows.length} stops; heap ${h0.mb} -> ${last.mb} MB; geometries ${h0.geo} -> ${last.geo}; scene objects ${h0.objs} -> ${last.objs}; chunks ${h0.chunks} -> ${last.chunks}`; console.log('SUMMARY ' + sum); R.ok('walk', sum);
  // revisiting the first places: a held cache stays put, a leak keeps climbing
  const grow = back.at(-1).mb - back[0].mb;
  (grow < 150 ? R.ok : R.warn)('revisit', `last four stops (revisits) heap ${back.map(b => b.mb).join(' -> ')} MB (${grow >= 0 ? '+' : ''}${grow})`);
  return done();
});
