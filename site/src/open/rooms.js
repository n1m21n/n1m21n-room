// Which acoustic space the hero is in (research/open-world/18-room-acoustics.md), for the room bus (src/spatial.js):
//   a kit's declared room he stands in (solid.userData.rooms: the town hall's house, foyer, school rooms, the square
//   in front of it; the smallest box that holds him wins), else the lot interior he went into (its own size, solved
//   by roomFor), else the street outside by its kind, else open ground.
import * as THREE from 'three';
import { roomFor, SPACE } from '../world/spaces.js';
import { kindOf, SHOP_KINDS } from '../world/roomtone.js';

// every declared room under root, as world boxes (root must already sit where it stays; turns are 0 / 180 degrees or
// the box is taken around its turned corners)
export function roomsOf(root) {
  const out = [], v = new THREE.Vector3(), bb = new THREE.Box3();
  if (!root) return out;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    for (const r of o.userData.rooms || []) {
      const [x0, y0, z0, x1, y1, z1] = r.box; bb.makeEmpty();
      for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) bb.expandByPoint(v.set(x, y, z).applyMatrix4(o.matrixWorld));
      out.push({ space: r.space, kind: r.kind, min: bb.min.clone(), max: bb.max.clone(), vol: (x1 - x0) * (y1 - y0) * (z1 - z0) });
    }
    for (const q of o.userData.portals || []) out.push({ portal: true, a: q.a, b: q.b, at: new THREE.Vector3(...q.at).applyMatrix4(o.matrixWorld), w: q.w });
  });
  return out;
}

function solveBox(r, sp) {
  if (!r) return null;
  const w = r.max.x - r.min.x, d = r.max.z - r.min.z, h = Math.min(8, r.max.y - r.min.y), kind = SHOP_KINDS.has(r.kind) ? 'shop' : r.kind || 'home';
  return { space: sp, key: `room:${kind}:${w.toFixed(1)}x${d.toFixed(1)}x${h.toFixed(1)}`, room: roomFor(kind, w, d, h) };
}
const OPEN = new Set(['country', 'jungle', 'beach', 'sea']);   // open ground; 'city' and 'town' have streets
const STREET = { alley: 'alley', lane: 'lane', local: 'lane', cross: 'lane', main: 'main_street', market: 'main_street', radial: 'main_street', spiral: 'main_street', highway: 'main_street' };
// spaces the sky reaches: streets and open ground, and the roofs with no walls, where the rain is still seen falling
const NO_WALLS = new Set(['alley', 'lane', 'main_street', 'square', 'fields', 'street', 'platform', 'bandstand', 'pavilion', 'shed', 'stall', 'washing_pens', 'pyre_shelter']);
export function underRoof(p, chunks) {
  for (const c of chunks) for (const r of c.rooms || []) {
    if (r.portal || NO_WALLS.has(r.space.split('/').pop().split(':')[0])) continue;   // a site's rooms are named site/space:n (main.js liveRooms)
    if (p.x >= r.min.x && p.x <= r.max.x && p.y >= r.min.y - 1 && p.y <= r.max.y && p.z >= r.min.z && p.z <= r.max.z) return true;
  }
  return false;
}
// p: hero position; chunks: the live chunks (c.rooms); inside: main.js's interior (lot, shop, b.FH); street: street kind;
// zone: the plan's zone ('city' / 'town' have streets; country, jungle, beach, sea are open). -> { space } or { key, room }
export function acousticSpace(p, chunks, inside, street, zone) {
  if (inside) {
    const lot = inside.lot, b = lot.b, sh = inside.shop?.sh, H = b?.FH || 3;
    if (sh) { const w = Math.max(2.5, sh.x1 - sh.x0), d = Math.max(3, b?.D || lot.d); return { key: `shop:${w.toFixed(1)}x${d.toFixed(1)}x${(+H).toFixed(1)}`, room: roomFor('shop', w, d, H) }; }
    // a flat's floor is several rooms: he is in one of them, about a third of the plate, 3-5 m a side
    const w = Math.min(5, Math.max(3, (b?.W || lot.w) / 3)), d = Math.min(5, Math.max(3, (b?.D || lot.d) / 2));
    return { key: `home:${w.toFixed(1)}x${d.toFixed(1)}x${(+H).toFixed(1)}`, room: roomFor('home', w, d, H) };
  }
  let best = null; const portals = [], rooms = new Map();
  for (const c of chunks) for (const r of c.rooms || []) {
    if (r.portal) { portals.push(r); continue; }
    rooms.set(r.space, r);
    if (p.x < r.min.x || p.x > r.max.x || p.y < r.min.y - 1 || p.y > r.max.y || p.z < r.min.z || p.z > r.max.z) continue;
    if (!best || r.vol < best.vol) best = r;
  }
  if (best) {
    // a room whose space has no entry in spaces.js (a kit's rooms, plan 21 C4): solved from its own box by its kind
    // (roomFor: the kind's own room scaled to the box), keyed by kind and size so like rooms share one impulse
    const byName = sp => sp === 'street' ? { space: STREET[street] || 'lane' } : SPACE[sp] ? { space: sp } : solveBox(rooms.get(sp), sp);
    // the nearest doorway out of this room: within 1.5 x its reach the room through it blends in, half and half in the door
    let near = null;
    for (const q of portals) {
      if (q.a !== best.space && q.b !== best.space) continue;
      const d = Math.hypot(p.x - q.at.x, (p.y + 1.2 - q.at.y) * 0.5, p.z - q.at.z), R = q.w * 1.5, k = 0.5 * Math.max(0, 1 - d / R);
      if (k > (near?.k ?? 0.01)) near = { space: q.a === best.space ? q.b : q.a, k };
    }
    if (near) { const o = byName(near.space); near = o ? { ...o, k: near.k } : null; }
    const base = byName(best.space);
    if (best.kind) base.kind = kindOf(best.kind) || best.kind;
    return near ? { ...base, near } : base;
  }
  if (OPEN.has(zone)) return { space: 'fields' };
  return { space: STREET[street] || 'lane' };
}
