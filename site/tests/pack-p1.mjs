// Room pack P1, public (research/open-world/objects/pack-p1-public.md), node only: every kind over many seeds.
//   - it plans (no throw), the same seed gives the same room, the size is inside the kind's range
//   - the must-haves are there (section 1 of the card), every piece fits and everything is reachable from the door
//   - the counter's staff side is reached only round the end (the gap), never through the counter
//   - it builds: every use point the card names is there (buy with a line, work staff-only, sit, read, ring), queue
//     ids are unique across rooms, and the room stays inside its budget (meshes; pillar 12)
//   - each kind has room tone (roomtone.js) and an acoustic space (spaces.js) of its own name
//   node tests/pack-p1.mjs [--seeds=60]   -> build-cache/review/packs/p1.json, exit 1 on a fail
import fs from 'node:fs';
import path from 'node:path';
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
const ROOT = path.resolve(import.meta.dirname, '..');
const { planRoom, ROOMS } = await import(ROOT + '/src/world/kits/rooms.js');
const { buildRoom } = await import(ROOT + '/src/world/kits/build.js');
const { PUBLIC_TYPES } = await import(ROOT + '/src/world/kits/rooms_public.js');
const { collectUse } = await import(ROOT + '/src/open/use.js');
const { kindOf } = await import(ROOT + '/src/world/roomtone.js');
const { SPACE } = await import(ROOT + '/src/world/spaces.js');
const w = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w(m); };

const N = +(process.argv.find(a => a.startsWith('--seeds='))?.split('=')[1] || 60);
const MUST = {   // card section 1: [furniture id, at least]
  counter_hall: [['counter_grille', 1], ['queue_rail', 2], ['token_board', 1]],
  office: [['office_desk', 2], ['almirah', 1]],
  cabin: [['officer_desk', 1], ['steel_chair', 2]],
  records: [['records_rack', 3]],
  waiting: [['bench_steel', 2], ['water_cooler', 1]],
  toilet: [['wc_stall', 2], ['basin', 2]],
  store: [['store_rack', 1]],
};
const USES = {   // card section 4: verbs each kind must offer
  counter_hall: ['buy', 'work'], office: ['work'], cabin: ['work', 'ring', 'sit'], records: ['work'], waiting: ['sit', 'wash'], toilet: ['sit', 'wash'], store: [],
};
const BUDGET = 1600;   // meshes per room before baking (the bake merges them; the card's draw-call budget is after it)
let fails = 0; const bad = (m) => { fails++; if (fails < 40) console.log('FAIL ' + m); };
const out = {};
const queues = new Set();
for (const type of PUBLIC_TYPES) {
  const kit = ROOMS[type], row = { n: 0, attempts: 0, meshes: [0, 0], uses: {}, items: {} };
  if (!kit) { bad(`${type}: not in ROOMS`); continue; }
  if (!kindOf(type)) bad(`${type}: no room tone`);
  if (!SPACE[type]) bad(`${type}: no acoustic space`);
  for (let s = 1; s <= N; s++) {
    let p;
    try { p = planRoom(type, s); } catch (e) { bad(`${type} ${s}: ${e.message}`); continue; }
    const p2 = planRoom(type, s);
    if (JSON.stringify(p.items.map(i => [i.id, i.x, i.z, i.ry])) !== JSON.stringify(p2.items.map(i => [i.id, i.x, i.z, i.ry]))) bad(`${type} ${s}: not deterministic`);
    const { W, D } = p.room;
    if (W < kit.size.W[0] - 0.05 || W > kit.size.W[1] + 0.05 || D < kit.size.D[0] - 0.05 || D > kit.size.D[1] + 0.05) bad(`${type} ${s}: size ${W} x ${D}`);
    if (p.room.H < 3.0 - 0.01) bad(`${type} ${s}: ceiling ${p.room.H}`);
    for (const [id, k] of MUST[type]) { const c = p.items.filter(i => i.id === id).length; if (c < k) bad(`${type} ${s}: ${c} ${id}, want ${k}`); }
    if (!p.plan.allReachable()) bad(`${type} ${s}: not all reachable`);
    // the counter: the staff side reached, and only round the end (block the gap: it must stop reaching)
    const ct = p.items.find(i => i.id === 'counter_grille');
    if (ct) {
      const seen = p.plan.reach(), k = ct.mustReach.map(([x, z]) => p.plan.cellAt(x, z));
      if (!k.every(c => c >= 0 && seen[c])) bad(`${type} ${s}: staff side not reached`);
      const g = p.plan.g.slice(), { W: RW, D: RD } = p.room;
      // fill the whole band of the counter's depth across the room, then the staff side must be cut off
      const [x0, z0, x1, z1] = ct.foot, horiz = x1 - x0 > z1 - z0;
      const band = horiz ? [-RW / 2, z0, RW / 2, z1] : [x0, -RD / 2, x1, RD / 2];
      for (const c of p.plan.cells(band)) p.plan.g[c] = 1;
      const seen2 = p.plan.reach(); if (k.some(c => seen2[c])) bad(`${type} ${s}: staff side reached through the counter`);
      p.plan.g = g;
    }
    const grp = buildRoom(p);
    let meshes = 0; grp.traverse(o => { if (o.isMesh) meshes++; });
    row.meshes = [Math.max(row.meshes[0], meshes), row.meshes[1] + meshes];
    if (meshes > BUDGET) bad(`${type} ${s}: ${meshes} meshes`);
    const pts = collectUse(grp);
    for (const v of USES[type]) if (!pts.some(u => u.kind === v)) bad(`${type} ${s}: no ${v} point`);
    for (const u of pts) {
      row.uses[u.kind] = (row.uses[u.kind] || 0) + 1;
      if (u.queue) { if (queues.has(u.queue)) bad(`${type} ${s}: queue ${u.queue} twice`); queues.add(u.queue); }
      if (type === 'counter_hall' && u.kind === 'buy' && !u.queue) bad(`${type} ${s}: a window without a line`);
      if (u.kind === 'work' && !u.staffOnly) bad(`${type} ${s}: work point open to all`);
    }
    for (const i of p.items) row.items[i.id] = (row.items[i.id] || 0) + 1;
    row.n++; row.attempts += p.attempt;
  }
  row.meshes[1] = Math.round(row.meshes[1] / Math.max(1, row.n));
  out[type] = row;
  console.log(`${type.padEnd(13)} ${row.n}/${N} planned, re-plans ${row.attempts}, meshes avg ${row.meshes[1]} max ${row.meshes[0]}, uses ${JSON.stringify(row.uses)}`);
}
const OUT = path.resolve(ROOT, '../build-cache/review/packs'); fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'p1.json'), JSON.stringify({ at: new Date().toISOString(), seeds: N, fails, kinds: out }, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL OK');
process.exit(fails ? 1 : 0);
