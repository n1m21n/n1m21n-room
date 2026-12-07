// Plan 21 C4 (research/open-world/21-pillar-lift.md, pillar 5): walking from the street into a kit A building and on
// into a second room changes the sound, checked in node (no browser, no game).
//   For each kit A type: build its entry floor as the interiors runtime does, hand its rooms and doorways to the
//   acoustic solver (src/open/rooms.js acousticSpace, as main.js acousticNow does for a live inside) and walk:
//   the street 3 m out -> the street door -> the entry room -> its doorway to a second room -> that room.
//   A type passes when: the street reads as the street; the door blends the street in; the entry room is its own
//   space solved from its kind (not the home fallback) with a room tone in places.json; a second room, where there
//   is one, gets a different impulse key; and the mid RT60 moves along the walk.
//   node tests/room-sound.mjs        exit 1 on any failure
import fs from 'node:fs';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { planBuildingSteps, floorInsideSteps } = await import('../src/world/kits/buildings.js');
const { PUBLIC, publicSize } = await import('../src/world/kits/public.js');
const { floorFrame } = await import('../src/open/towngen.js');
const { roomsOf, acousticSpace } = await import('../src/open/rooms.js');
const { roomBase, roomFor, SPACE } = await import('../src/world/spaces.js');
const { solveRoom } = await import('../src/world/acoustics.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');

const places = JSON.parse(fs.readFileSync(new URL('../public/media/amb/places.json', import.meta.url)));
const tones = new Set(Object.keys(places.beds || places).concat(JSON.stringify(places).match(/space_[a-z_]+/g) || []));
const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const fails = [], fail = m => fails.push(m), rows = [];
const world = toSeed('n1m21n'), V = (x, y, z) => new THREE.Vector3(x, y, z);
const rt = a => a.room ? solveRoom(a.room).rtMid : solveRoom(SPACE[a.space]?.room || { w: 40, d: 40, h: 20, floor: 'grass', ceiling: 'open' }).rtMid;
const rtOf = a => { try { return a.room || SPACE[a.space]?.room ? rt(a) : null; } catch { return null; } };
const kinds = new Set(), fallback = new Set();

for (const name of Object.keys(PUBLIC)) {
  const { W, D } = publicSize(name, 40, 30);
  const b = run(planBuildingSteps(childSeed(world, 'use:' + name), { kind: 'public', program: name, unitW: W, D }));
  const g = run(floorInsideSteps(b, 0, { detail: false })), fr = floorFrame(g, b, 0);
  const holder = new THREE.Group(); holder.userData.rooms = fr.rooms; holder.userData.portals = fr.portals;
  const chunk = { rooms: roomsOf(holder) }, solve = p => acousticSpace(p, [chunk], null, 'main', 'town');
  for (const r of fr.rooms) { kinds.add(r.kind); if (!roomBase(r.kind)) fallback.add(r.kind); }
  const door = chunk.rooms.find(q => q.portal && (q.a === 'street' || q.b === 'street'));
  if (!door) { fail(`${name}: no street door`); continue; }
  const entry = door.a === 'street' ? door.b : door.a, box = chunk.rooms.find(q => q.space === entry);
  // which way is in: the side of the door the entry room's box is on
  const c = box.min.clone().add(box.max).multiplyScalar(0.5), ax = Math.abs(c.x - door.at.x) > Math.abs(c.z - door.at.z) ? 'x' : 'z';
  const sgn = Math.sign(c[ax] - door.at[ax]) || 1, y = box.min.y + 0.1;
  const at = (t, from = door.at) => { const p = V(from.x, y, from.z); p[ax] += sgn * t; return p; };
  const street = solve(at(-3)), inDoor = solve(at(0.3)), inRoom = solve(V(c.x, y, c.z));
  if (street.space !== 'main_street') fail(`${name}: 3 m out reads ${street.space}, not the street`);
  if (inDoor.space !== entry) fail(`${name}: just inside the door reads ${inDoor.space}, not ${entry}`);
  if (!(inDoor.near?.space === 'main_street' && inDoor.near.k > 0.1)) fail(`${name}: the street does not blend in at the door (${JSON.stringify(inDoor.near)})`);
  if (inRoom.space !== entry || !inRoom.room || !inRoom.key) fail(`${name}: the entry room is not solved (${JSON.stringify({ s: inRoom.space, key: inRoom.key })})`);
  const kind = box.kind, w = box.max.x - box.min.x, d = box.max.z - box.min.z, h = Math.min(8, box.max.y - box.min.y);
  const home = solveRoom(roomFor('home', w, d, h)).rtMid, own = rtOf(inRoom);
  if (roomBase(kind) && Math.abs(own - home) < 0.02) fail(`${name}: ${kind} sounds like a home (${own.toFixed(2)} s)`);
  if (!tones.has('space_' + inRoom.kind)) fail(`${name}: no room tone for ${inRoom.kind}`);
  // on through a doorway to a second room
  const inner = chunk.rooms.find(q => q.portal && q.a !== 'street' && q.b !== 'street' && (q.a === entry || q.b === entry));
  let second = null, nearIn = null;
  if (inner) {
    const other = inner.a === entry ? inner.b : inner.a, ob = chunk.rooms.find(q => q.space === other);
    nearIn = solve(V(inner.at.x, y, inner.at.z).lerp(V(c.x, y, c.z), 0.05));
    const oc = ob.min.clone().add(ob.max).multiplyScalar(0.5); second = solve(V(oc.x, y, oc.z));
    if (second.space !== other) fail(`${name}: the second room reads ${second.space}, not ${other}`);
    else if (second.key === inRoom.key && second.kind === inRoom.kind) fail(`${name}: ${entry} and ${other} share one impulse`);
    if (!nearIn.near || nearIn.near.k < 0.1) fail(`${name}: no blend at the inner doorway`);
  }
  const rts = [rtOf(street), own, second && rtOf(second)].filter(v => v != null);
  if (new Set(rts.map(v => v.toFixed(2))).size < 2) fail(`${name}: the RT60 does not move along the walk (${rts.join(', ')})`);
  rows.push(`${name.padEnd(26)} street (open) -> door (street ${inDoor.near?.k.toFixed(2)}) -> ${entry.padEnd(16)} ${inRoom.kind.padEnd(12)} ${own.toFixed(2)} s (home would be ${home.toFixed(2)})` +
    (second ? ` -> ${second.space.padEnd(16)} ${String(second.kind).padEnd(12)} ${rtOf(second)?.toFixed(2)} s` : ' (one room)'));
}
for (const k of kinds) if (!tones.has('space_' + (await import('../src/world/roomtone.js')).kindOf(k))) fail(`kind ${k}: no room tone`);
console.log(rows.join('\n'));
console.log(`\nkinds ${kinds.size}: ${[...kinds].join(' ')}${fallback.size ? `\nfall back to a home: ${[...fallback].join(' ')}` : ''}`);
if (fallback.size) fail(`kinds with no room of their own: ${[...fallback].join(', ')}`);
console.log(fails.length ? `\nFAIL ${fails.length}\n  ${fails.join('\n  ')}` : '\nPASS: every kit A type sounds different from the street, at the door, and room to room');
process.exit(fails.length ? 1 : 0);
