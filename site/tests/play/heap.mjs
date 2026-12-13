// Heap: walk the town the way the tour does (teleport to each facility, let it build, stand at it) and after each stop
// collect garbage and read what the JS heap still holds. The tour saw it climb 0.7 -> 5 GB over 35 buildings; this
// finds who holds it: a sampling heap profile over the walk, live objects only, summed by where they were made.
//   node tests/play/heap.mjs [--stops=16]
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const STOPS = +(arg('stops') || 16);
run(async () => {
  const { page, R, done, out } = await boot('heap', { hour: 11 });
  const cdp = await page.target().createCDPSession();
  await cdp.send('HeapProfiler.enable');
  const facs = await page.evaluate(() => { const W = window.world, seen = new Set(), L = [];
    for (const f of W.town.plan.facilities) { if (seen.has(f.name)) continue; seen.add(f.name); const F = W.town.footOf?.(f); L.push({ name: f.name, x: F ? F.x : f.x, z: (F ? F.z : f.z) + W.town.dz }); }
    return L; });
  const heap = () => page.evaluate(() => { window.gc?.(); window.gc?.(); const W = window.world, i = W.renderer.info;
    let objs = 0; W.scene.traverse(() => objs++);
    return { mb: Math.round(performance.memory.usedJSHeapSize / 1e6), geo: i.memory.geometries, tex: i.memory.textures, objs, chunks: W.chunks.size, sites: W.interiors.sites.size ?? [...W.interiors.sites].length, live: W.interiors.live().length }; });
  // inside too, as the tour goes: through the first door of the facility's site and into each ground-floor room
  const visit = async f => {
    await page.evaluate((x, z) => window.world.teleport(x, z, 0), f.x, f.z); await settle(page);
    await page.evaluate(() => window.world.step(90, 1 / 30, false));
    await page.evaluate(() => window.world.step(6, 1 / 30, true));       // drawn too: the renderer's own caches count
    const pre = 'fac:' + f.name + ':';
    await page.waitForFunction(p => [...window.world.interiors.sites].some(s => s.id.startsWith(p)), { timeout: 12000, polling: 300 }, pre).catch(() => {});
    const rooms = await page.evaluate(p => { const W = window.world, T = W.THREE; let s = null, bd = Infinity;
      for (const o of W.interiors.sites) if (o.id.startsWith(p)) { o.anchor.updateWorldMatrix(true, false); const v = new T.Vector3().setFromMatrixPosition(o.anchor.matrixWorld), d = Math.hypot(v.x - W.H.pos.x, v.z - W.H.pos.z); if (d < bd) { bd = d; s = o; } }
      if (!s || !s.doors?.length) return [];
      const at = (x, z) => new T.Vector3(x, 0, z).applyMatrix4(s.anchor.matrixWorld), [dx, , dz] = s.doors[0], pts = [at(dx, dz - 3.2)];
      for (const c of s.plan?.cols || []) if (c.type === 'unit' && c.unit0) for (const m of c.unit0.rooms) pts.push(at((m.rect.x0 + m.rect.x1) / 2 + (c.ox || 0), (m.rect.z0 + m.rect.z1) / 2));
      return pts.slice(0, 8).map(v => [v.x, v.z, v.y]); }, pre);
    for (const [x, z, y] of rooms) await page.evaluate((x, z, y) => { const W = window.world; W.teleport(x, z, 0); W.H.pos.y = y + 0.2; W.step(40, 1 / 30, false); W.step(3, 1 / 30, true); }, x, z, y);
    return rooms.length;
  };
  // every geometry made from here on, by the first frame of our code that made it: held ones are summed by bytes at a stop
  await page.evaluate(() => { const W = window.world, G = W.THREE.BufferGeometry.prototype, seen = new WeakSet(), refs = [];
    W.__geos = refs; const mark = g => { if (seen.has(g)) return; seen.add(g); const st = new Error().stack.split('\n').find(l => /\/src\//.test(l) && !/heap/.test(l)) || '?';
      refs.push([new WeakRef(g), st.replace(/^.*\/src\//, 'src/').replace(/\?[^:]*/, '').replace(/\)$/, '')]); };
    const sa = G.setAttribute, si = G.setIndex;
    G.setAttribute = function (n, a) { mark(this); return sa.call(this, n, a); }; G.setIndex = function (i) { mark(this); return si.call(this, i); }; });
  // big typed arrays (64 KB or more) made from here on, by the first frame of our code that made them: the heap's
  // backing store (not JS objects) is what climbs; read back from canvases too
  await page.evaluate(() => { const W = window.world, refs = []; W.__bufs = refs;
    const mark = (a, how) => { if (!a || a.byteLength < 65536) return; const st = new Error().stack.split('\n').slice(2).find(l => /\/src\//.test(l)) || new Error().stack.split('\n')[3] || '?';
      refs.push([new WeakRef(a), how + ' ' + st.replace(/^.*\/(src|node_modules)\//, '$1/').replace(/\?[^:]*/, '').replace(/\)$/, '').trim()]); };
    for (const N of ['Float32Array', 'Float64Array', 'Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Int16Array', 'Uint32Array', 'Int32Array', 'Int8Array', 'ArrayBuffer']) {
      const O = window[N]; if (!O) continue; const P = new Proxy(O, { construct(t, args, nt) { const a = Reflect.construct(t, args, nt === P ? t : nt); mark(a, N); return a; } }); window[N] = P; }
    window.__abufs = []; const BA = BaseAudioContext.prototype, da = BA.decodeAudioData, cb = BA.createBuffer;
    BA.decodeAudioData = function (...a) { return da.apply(this, a).then(b => { window.__abufs.push(new WeakRef(b)); return b; }); };
    BA.createBuffer = function (...a) { const b = cb.apply(this, a); window.__abufs.push(new WeakRef(b)); return b; };
    const C2 = CanvasRenderingContext2D.prototype, gi = C2.getImageData; C2.getImageData = function (...a) { const d = gi.apply(this, a); mark(d.data, 'getImageData'); return d; };
    const ci = C2.createImageData; C2.createImageData = function (...a) { const d = ci.apply(this, a); mark(d.data, 'createImageData'); return d; }; });
  const bufHeld = () => page.evaluate(() => { const W = window.world, by = new Map(), seen = new WeakSet(); let n = 0, bytes = 0; window.gc?.(); window.gc?.();
    W.__bufs = W.__bufs.filter(([r, k]) => { const a = r.deref(); if (!a) return false; const buf = a.buffer || a; if (seen.has(buf)) return true; seen.add(buf); const b = buf.byteLength;
      const e = by.get(k) || [0, 0]; e[0]++; e[1] += b; by.set(k, e); n++; bytes += b; return true; });
    return { n, mb: Math.round(bytes / 1e6), top: [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 30).map(([k, [c, b]]) => `${(b / 1e6).toFixed(1).padStart(7)} MB ${String(c).padStart(6)} arrays  ${k}`) }; });
  const geoHeld = () => page.evaluate(() => { const W = window.world, by = new Map(); let n = 0, bytes = 0; window.gc?.(); window.gc?.();
    W.__geos = W.__geos.filter(([r, k]) => { const g = r.deref(); if (!g) return false; let b = 0; for (const a of Object.values(g.attributes)) b += a.array?.byteLength || 0; if (g.index) b += g.index.array.byteLength;
      const e = by.get(k) || [0, 0]; e[0]++; e[1] += b; by.set(k, e); n++; bytes += b; return true; });
    return { n, mb: Math.round(bytes / 1e6), top: [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 25).map(([k, [c, b]]) => `${(b / 1e6).toFixed(1).padStart(7)} MB ${String(c).padStart(6)} geos  ${k.trim()}`) }; });
  // first stop warms every shared cache; the profile starts after it
  await visit(facs[0]); const h0 = await heap(); console.log(JSON.stringify({ at: facs[0].name, ...h0 }));
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 65536 });
  const rows = [];
  const usage = async () => { const u = await cdp.send('Runtime.getHeapUsage'); return { jsMB: Math.round(u.usedSize / 1e6), backingMB: Math.round((u.backingStorageSize || 0) / 1e6), embedMB: Math.round((u.embedderHeapUsedSize || 0) / 1e6) }; };
  const plan = [...facs.slice(1, STOPS), ...facs.slice(0, 4)];                  // then back to the first four: a cache stays flat there, a leak keeps climbing
  for (const f of plan) { let rooms = 0; try { rooms = await visit(f); } catch (e) { console.log('visit failed', f.name, String(e.message).slice(0, 120)); }
    const h = await heap(), u = await usage(), g = await geoHeld(), b = await bufHeld(); rows.push({ at: f.name, rooms, ...h, ...u, geoHeld: g.n, geoMB: g.mb, bufs: b.n, bufMB: b.mb }); console.log(JSON.stringify(rows.at(-1))); }
  { const b = await bufHeld(); console.log('BIG ARRAYS HELD AT THE END (64 KB or more, made since the walk began), by who made them'); for (const l of b.top) console.log(l); }
  { const g = await geoHeld(); console.log('GEOMETRY HELD AT THE END (made since the walk began), by who made it'); for (const l of g.top) console.log(l); }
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
  // decoded sound held (AudioBuffers are array-buffer backing store too)
  console.log('AUDIO HELD ' + JSON.stringify(await page.evaluate(() => { window.gc?.(); let n = 0, b = 0; for (const r of window.__abufs || []) { const a = r.deref(); if (a) { n++; b += a.length * a.numberOfChannels * 4; } } return { n, mb: Math.round(b / 1e6) }; })));
  // the backing store by who holds it: a heap snapshot, its array-buffer data summed by the chain of objects above it
  try {
    const file = path.join(out, 'heap.heapsnapshot'), ws = fs.createWriteStream(file);
    cdp.on('HeapProfiler.addHeapSnapshotChunk', e => ws.write(e.chunk));
    await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false, captureNumericValue: false });
    await new Promise(r => ws.end(r));
    const size = fs.statSync(file).size; console.log(`snapshot ${(size / 1e6).toFixed(0)} MB`);
    const S = JSON.parse(fs.readFileSync(file, 'utf8')); fs.rmSync(file);
    const M = S.snapshot.meta, NF = M.node_fields.length, EF = M.edge_fields.length, N = S.nodes, E = S.edges, STR = S.strings;
    const nT = M.node_fields.indexOf('type'), nN = M.node_fields.indexOf('name'), nS = M.node_fields.indexOf('self_size'), nE = M.node_fields.indexOf('edge_count');
    const eT = M.edge_fields.indexOf('type'), eN = M.edge_fields.indexOf('name_or_index'), eTo = M.edge_fields.indexOf('to_node');
    const NT = M.node_types[0], ET = M.edge_types[0], count = N.length / NF;
    const first = new Int32Array(count + 1); for (let i = 0, e = 0; i < count; i++) { first[i] = e; e += N[i * NF + nE] * EF; } first[count] = E.length;
    // retainers: for each node, one strong retainer (the first non-weak edge into it) and that edge's name
    const ret = new Int32Array(count).fill(-1), retE = new Int32Array(count).fill(-1);
    for (let i = 0; i < count; i++) for (let e = first[i]; e < first[i + 1]; e += EF) { const t = ET[E[e + eT]]; if (t === 'weak' || t === 'shortcut') continue; const to = E[e + eTo] / NF; if (ret[to] < 0) { ret[to] = i; retE[to] = e; } }
    const label = i => { const t = NT[N[i * NF + nT]], nm = STR[N[i * NF + nN]] || ''; return t === 'object' || t === 'closure' || t === 'native' ? nm.slice(0, 40) : t; };
    const edgeName = e => { const t = ET[E[e + eT]], v = E[e + eN]; return t === 'element' || t === 'hidden' ? `[${v}]` : String(STR[v] ?? v).slice(0, 30); };
    const by = new Map(); let total = 0;
    for (let i = 0; i < count; i++) {
      const nm = STR[N[i * NF + nN]] || '', sz = N[i * NF + nS]; if (sz < 65536 || !/ArrayBufferData|backing|AudioBuffer|ImageData/i.test(nm) && NT[N[i * NF + nT]] !== 'native') continue;
      total += sz; const chain = []; let k = i;
      for (let d = 0; d < 9 && ret[k] >= 0; d++) { chain.push(`${label(ret[k])}.${edgeName(retE[k])}`); k = ret[k]; }
      const key = `${nm.slice(0, 30)} <- ${chain.join(' <- ')}`; const e = by.get(key) || [0, 0]; e[0]++; e[1] += sz; by.set(key, e);
    }
    console.log(`BACKING STORE IN THE SNAPSHOT: ${(total / 1e6).toFixed(0)} MB in pieces of 64 KB or more, by who holds it`);
    for (const [k, [c, b]] of [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 30)) console.log(`${(b / 1e6).toFixed(1).padStart(7)} MB ${String(c).padStart(5)}x  ${k}`);
  } catch (e) { console.log('snapshot failed: ' + String(e.message || e).slice(0, 200)); }
  return done();
});
