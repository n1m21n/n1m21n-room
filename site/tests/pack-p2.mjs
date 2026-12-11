// Room pack P2, learning (research/open-world/objects/pack-p2-learning.md), node only: every kind over many seeds.
//   - it plans (no throw), the same seed gives the same room, the size is inside the kind's range
//   - the must-haves are there (section 1 of the card), every piece fits and everything is reachable from the door
//   - every use point stands within 0.45 m of a floor cell reached from the door (a desk seat, a cot side, a stack face)
//   - it builds: every use point the card names is there (sit, read, work, wash, watch); the staff places (teacher's
//     table, staff table, demo table, issue desk) are staff only and the pupils' benches are not, and the room stays inside its budget (meshes; pillar 12)
//   - each kind has room tone (roomtone.js) and an acoustic space (spaces.js) of its own name
//   node tests/pack-p2.mjs [--seeds=60]   -> build-cache/review/packs/p2.json, exit 1 on a fail
import fs from 'node:fs';
import path from 'node:path';
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
const ROOT = path.resolve(import.meta.dirname, '..');
const { planRoom, ROOMS } = await import(ROOT + '/src/world/kits/rooms.js');
const { buildRoom } = await import(ROOT + '/src/world/kits/build.js');
const { LEARNING_TYPES } = await import(ROOT + '/src/world/kits/rooms_learning.js');
const { collectUse } = await import(ROOT + '/src/open/use.js');
const { kindOf } = await import(ROOT + '/src/world/roomtone.js');
const { SPACE } = await import(ROOT + '/src/world/spaces.js');
const w = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w(m); };

const N = +(process.argv.find(a => a.startsWith('--seeds='))?.split('=')[1] || 60);
const MUST = {   // card section 1: [furniture id, at least]
  classroom: [['blackboard', 1], ['teacher_table', 1], ['desk_bench', 8]],
  staff_room: [['staff_table', 1], ['almirah', 1], ['notice_board', 1]],
  lab: [['lab_bench', 2], ['demo_table', 1], ['glass_cupboard', 1]],
  workshop: [['workbench', 2], ['tool_board', 1]],
  reading_room: [['reading_table', 2], ['paper_stand', 1], ['issue_desk', 1]],
  stacks: [['book_stack', 3], ['bookshelf', 1]],
  creche: [['baby_cot', 2], ['toy_shelf', 1]],
};
const MACHINES = ['lathe', 'drill_press'];   // the workshop: 1-3 of these
const USES = {   // card section 4: verbs each kind must offer
  classroom: ['sit', 'work', 'read'], staff_room: ['sit', 'work'], lab: ['work', 'wash'], workshop: ['work'],
  reading_room: ['sit', 'read', 'work'], stacks: ['read'], creche: ['watch'],
};
const STAFF = new Set(['teacher_table', 'staff_table', 'demo_table', 'issue_desk', 'records_rack']);   // their work points are staff only; nobody else's are
const BUDGET = 1600;   // meshes per room before baking (the bake merges them; the card's draw-call budget is after it)
let fails = 0; const tally = {}; const bad = (m) => { fails++; const k = m.replace(/ \d+:/, ':').replace(/[-\d.,]+/g, '#'); tally[k] = (tally[k] || 0) + 1; if (fails < 0) console.log('FAIL ' + m); };
const out = {};
for (const type of LEARNING_TYPES) {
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
    if (type === 'workshop') { const m = p.items.filter(i => MACHINES.includes(i.id)).length; if (m < 1 || m > 3) bad(`${type} ${s}: ${m} machines`); }
    if (type === 'stacks') {   // aisles between stack rows 0.9 m or more
      const st = p.items.filter(i => i.id === 'book_stack');
      for (const a of st) for (const b of st) if (a !== b) {
        const [ax0, az0, ax1, az1] = a.foot, [bx0, bz0, bx1, bz1] = b.foot;
        const gx = Math.max(bx0 - ax1, ax0 - bx1), gz = Math.max(bz0 - az1, az0 - bz1);
        if (Math.max(gx, gz) < 0.9 - 0.01) bad(`${type} ${s}: stacks ${Math.max(gx, gz).toFixed(2)} m apart`);
      }
    }
    const grp = buildRoom(p);
    let meshes = 0; grp.traverse(o => { if (o.isMesh) meshes++; });
    row.meshes = [Math.max(row.meshes[0], meshes), row.meshes[1] + meshes];
    if (meshes > BUDGET) bad(`${type} ${s}: ${meshes} meshes`);
    const pts = collectUse(grp);
    for (const v of USES[type]) if (!pts.some(u => u.kind === v)) bad(`${type} ${s}: no ${v} point`);
    const seen = p.plan.reach();
    const near = (x, z, R = 0.45) => { for (let dx = -R; dx <= R; dx += 0.05) for (let dz = -R; dz <= R; dz += 0.05) { if (dx * dx + dz * dz > R * R) continue; const k = p.plan.cellAt(x + dx, z + dz); if (k >= 0 && seen[k]) return true; } return false; };
    for (const u of pts) {
      row.uses[u.kind] = (row.uses[u.kind] || 0) + 1;
      if (!near(u.pos.x, u.pos.z, u.kind === 'lie' || u.kind === 'sit' ? 0.6 : 0.45)) bad(`${type} ${s}: ${u.kind} point at ${u.pos.x.toFixed(2)},${u.pos.z.toFixed(2)} out of reach`);
      let o = u.obj; while (o && !o.userData?.plan?.id) o = o.parent;
      const id = o?.userData?.plan?.id;
      if (u.kind === 'work' && STAFF.has(id) && !u.staffOnly) bad(`${type} ${s}: ${id} work point open to all`);
      if (u.kind === 'work' && id && !STAFF.has(id) && u.staffOnly) bad(`${type} ${s}: ${id} work point staff only`);
    }
    for (const i of p.items) row.items[i.id] = (row.items[i.id] || 0) + 1;
    row.n++; row.attempts += p.attempt;
  }
  row.meshes[1] = Math.round(row.meshes[1] / Math.max(1, row.n));
  out[type] = row;
  console.log(`${type.padEnd(13)} ${row.n}/${N} planned, re-plans ${row.attempts}, meshes avg ${row.meshes[1]} max ${row.meshes[0]}, uses ${JSON.stringify(row.uses)}`);
}
const OUT = path.resolve(ROOT, '../build-cache/review/packs'); fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'p2.json'), JSON.stringify({ at: new Date().toISOString(), seeds: N, fails, kinds: out }, null, 1));
for (const [k, n] of Object.entries(tally)) console.log('FAIL x' + n + ' ' + k);
console.log(fails ? `${fails} FAILED` : 'ALL OK');
process.exit(fails ? 1 : 0);
