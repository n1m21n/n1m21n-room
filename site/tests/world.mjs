// The open world (world.html): boots, streams, never black; walk / run / jump / moves; ride a bicycle, motorbike and a
// car; go into a building and up its stairs; beach, sea and jungle; day and night. Saves stills for review sheets:
//   node tests/world.mjs [--url=http://127.0.0.1:5173] [--only=city,moves,vehicles,inside,nature,night]   -> build-cache/review/stills/world-*.png
import { start, reporter, sleep } from './lib/harness.mjs';

const T = reporter('world'), ctx = await start();
const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push('exception: ' + String(e.message || e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
page.on('response', r => { if (r.status() >= 400 && !/sfx/.test(r.url())) errors.push(`http ${r.status()}: ${r.url().slice(0, 120)}`); });
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
const t0 = Date.now();
await page.goto(ctx.url + '/world.html?test=1&hour=10&dpr=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 }).catch(() => {});
T.expect(await page.evaluate(() => !!window.world?.ready), 'boot', `ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`, errors.slice(0, 3).join(' | '));
const W = (fn, ...a) => page.evaluate(fn, ...a);
const shot = async (name, n = 30) => { await W((n) => world.step(n), n); await W(nm => world.still(nm), 'world-' + name); };
// how much of the frame is one flat colour (a black / empty frame is ~all one colour)
// --only=city,moves runs just those sections (tiered testing: quick checks per change, the full run once per block)
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), on = k => !ONLY.length || ONLY.includes(k);
let f, s;
const flat = () => W(() => { const c = document.getElementById('c'), g = document.createElement('canvas'); g.width = 64; g.height = 40; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 40).data, m = new Map(); let dark = 0; for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4); m.set(k, (m.get(k) || 0) + 1); if (d[i] + d[i + 1] + d[i + 2] < 40) dark++; } return { top: Math.max(...m.values()) / 2560, dark: dark / 2560 }; });

if (on('city')) {
T.section('city');
await W(() => { world.teleport(0, 4.2, Math.PI * 0.8); });
await shot('01-street', 60);
f = await flat(); T.expect(f.top < 0.6 && f.dark < 0.3, 'city', `street frame has content (top colour ${(f.top * 100) | 0}%, dark ${(f.dark * 100) | 0}%)`);
s = await W(() => world.stats()); T.expect(s.chunks >= 15 && s.full >= 1, 'stream', `${s.chunks} chunks (${s.full} full), ${s.meshes} meshes, ${s.calls} draw calls`);
await W(() => { world.cam.want = 60; world.cam.pitch = 0.75; });
await shot('02-aerial', 90);
f = await flat(); T.expect(f.dark < 0.2, 'stream', `aerial: never black (dark ${(f.dark * 100) | 0}%)`);
await W(() => { world.cam.want = 5.2; world.cam.pitch = 0.32; });

// collision: walk straight at the nearest building; he must stop at its face
const hit = await W(() => {
  const p = world.plan(0, 0), lot = p.st.lots.find(l => l.ry === 0) || p.st.lots[0], s = lot.ry ? -1 : 1;
  const zf = p.z + lot.z + s * lot.d / 2; world.teleport(p.x + lot.x, zf + s * 3, 0); world.cam.yaw = s > 0 ? 0 : Math.PI;
  world.keys.add('KeyW'); world.step(90); world.keys.delete('KeyW');
  return { z: world.H.pos.z, zf, s };
});
T.expect((hit.z - hit.zf) * hit.s > 0.2, 'collide', `walking into a building stops at its face (${((hit.z - hit.zf) * hit.s).toFixed(2)} m out)`);
}

if (on('moves')) {
T.section('moves');
// an open bit of sidewalk: away from stalls, benches, people's lanes; camera from the road side
await W(() => { const p = world.plan(0, 0), st = p.st, z = st.road / 2 + 1.2; let x = 0;
  for (let k = -24; k <= 24; k += 2) if (!st.items.some(it => Math.hypot(it.x - k, it.z - z) < 4)) { x = k; break; }
  world.teleport(p.x + x, p.z + z, 0.6); world.H.yaw = 0; world.cam.want = 4.5; world.cam.pitch = 0.2; });
for (const m of ['dance', 'dance2', 'box', 'kick', 'wave']) { await W(id => world.move(id), m); await shot('03-move-' + m, 70); }
await W(() => { world.move(null); world.crawl(true); world.keys.add('KeyW'); }); await shot('03-move-crawl', 30); await W(() => { world.keys.delete('KeyW'); world.crawl(false); });
await W(() => { world.keys.add('KeyW'); world.keys.add('ShiftLeft'); }); await shot('03-move-run', 25); await W(() => { world.keys.clear(); });
const acts = await W(() => world.life.ledger.map(e => e.act));
T.expect(['dance', 'boxing'].every(a => acts.includes(a)), 'life', `moves feed the sim: ledger ${[...new Set(acts)].join(', ')}`);
}

if (on('vehicles')) {
T.section('vehicles');
for (const kind of [['bicycle'], ['scooter', 'motorbike'], ['hatch', 'sedan', 'taxi', 'van']]) {
  const r = await W((kinds) => {
    for (let i = -1; i <= 2; i++) for (let j = -1; j <= 1; j++) { const p = world.plan(i, j); for (const v of p.vehicles || []) if (kinds.includes(v.plan.kind)) { world.teleport(v.x + 0.9, v.z + 0.4); world.step(4); const ok = world.mount(); if (ok) return { kind: v.plan.kind, ok: true }; } }
    return { ok: false };
  }, kind);
  if (!T.expect(r.ok, 'ride', `found and got on a ${r.kind || kind.join('/')}`)) continue;
  // start in the near lane heading along the street (parked bikes face the kerb), then ride
  const run = await W(() => { const g = world.ride.live.g, [i, j] = [Math.round(g.position.x / world.K.PX), Math.round(g.position.z / world.K.PZ)], p = world.plan(i, j);
    g.position.z = p.z + p.st.road / 4; world.ride.h = Math.PI / 2; const a = g.position.clone(); world.keys.add('KeyW'); world.step(60); world.keys.add('KeyA'); world.step(15); world.keys.delete('KeyA'); const v = world.ride.v; world.keys.delete('KeyW'); return { d: g.position.distanceTo(a), v }; });
  T.expect(run.d > 3, 'ride', `${r.kind}: moved ${run.d.toFixed(1)} m, ${run.v.toFixed(1)} m/s`);
  await shot('04-ride-' + r.kind, 2);
  await W(() => { world.keys.add('Space'); world.step(90); world.keys.clear(); world.use(); world.step(5); });
}
const rideActs = await W(() => world.life.ledger.map(e => e.act));
T.expect(rideActs.includes('cycle') && rideActs.includes('drive'), 'life', `riding feeds the sim (${[...new Set(rideActs)].join(', ')})`);
}

if (on('inside')) {
T.section('inside');
const ins = await W(() => {
  for (let i = 0; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    const p = world.plan(i, j); if (p.zone !== 'city') continue;
    for (const lot of p.st.lots) { if (!lot.b.cols.some(c => c.type === 'core') || lot.b.floors < 2) continue; const d = world.doorOf(lot); world.teleport(p.x + d.x, p.z + d.z + (lot.ry ? -0.4 : 0.4)); world.step(40); if (world.enter()) return { kind: lot.b.kind, floors: lot.b.floors }; }
  }
  return null;
});
if (T.expect(!!ins, 'inside', `went into a building (${ins?.kind}, ${ins?.floors} floors)`)) {
  await shot('05-inside-ground', 30);
  const up = await W(() => { const I = world.inside; const core = I.lot.b.cols.find(c => c.type === 'core'), s = I.lot.ry ? -1 : 1; world.H.pos.x = I.c.p.x + I.lot.x + s * (core.x0 + core.x1) / 2; world.H.pos.z = I.c.p.z + I.lot.z + s * (I.lot.b.z1 - 1.5); world.use(); world.step(10); return world.inside?.f; });
  T.expect(up === 1, 'inside', `E in the stairwell climbs to floor 1 (now ${up})`);
  await W(() => { world.cam.yaw += 0.9; }); await shot('05-inside-floor1', 30);
  await W(() => { world.stairs(-1); world.teleport(0, 4.2); });
  T.expect(await W(() => !world.inside), 'inside', 'teleport out leaves the building');
}
}

if (on('nature')) {
T.section('nature');
await W(() => { const K = world.K; world.teleport(10, K.BEACH_Z0 + 22, Math.PI * 1.1); world.cam.want = 8; world.cam.pitch = 0.3; });
await shot('06-beach', 60);
await W(() => { const K = world.K; world.teleport(14, K.SHORE_Z + 24, Math.PI); world.keys.add('KeyW'); }); await shot('06-swim', 40); await W(() => world.keys.clear());
T.expect(await W(() => world.H.swim), 'nature', 'out past the shore he swims');
await W(() => { const K = world.K; world.teleport(-4 * K.PX, 0, Math.PI * 0.5); world.cam.want = 7; }); await shot('07-jungle', 60);
f = await flat(); T.expect(f.top < 0.7, 'nature', `jungle frame has content (top colour ${(f.top * 100) | 0}%)`);
}

if (on('night')) {
T.section('night');
await W(() => { world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 9; world.cam.pitch = 0.35; }); await shot('08-night', 40);
await W(() => { world.setHour(18.4); world.teleport(20, 4.2, Math.PI * 0.9); }); await shot('08-dusk', 30);
}

T.section('health');
const perf = await W(() => { world.setHour(10); world.teleport(0, 4.2); const t = performance.now(); world.step(30); return (performance.now() - t) / 30; });
T.ok('perf', `swiftshader ${perf.toFixed(0)} ms / frame (software GL; real GPUs far faster)`);
const uniq = [...new Set(errors)];
T.expect(uniq.length === 0, 'errors', `no console errors (${uniq.length})`, uniq.slice(0, 5).join(' | '));
const nf = T.finish(); await ctx.close(); process.exit(nf ? 1 : 0);
