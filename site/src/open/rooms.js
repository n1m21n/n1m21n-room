// Which acoustic space the hero is in (research/open-world/18-room-acoustics.md), for the room bus (src/spatial.js):
//   a kit's declared room he stands in (solid.userData.rooms: the town hall's house, foyer, school rooms, the square
//   in front of it; the smallest box that holds him wins), else the lot interior he went into (its own size, solved
//   by roomFor), else the street outside by its kind, else open ground.
import * as THREE from 'three';
import { roomFor } from '../world/spaces.js';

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
      out.push({ space: r.space, min: bb.min.clone(), max: bb.max.clone(), vol: (x1 - x0) * (y1 - y0) * (z1 - z0) });
    }
  });
  return out;
}

const OPEN = new Set(['country', 'jungle', 'beach', 'sea']);   // open ground; 'city' and 'town' have streets
const STREET = { gali: 'gali', lane: 'lane', local: 'lane', cross: 'lane', main: 'main_street', market: 'main_street', radial: 'main_street', spiral: 'main_street', highway: 'main_street' };
// p: hero position; chunks: the live chunks (c.rooms); inside: main.js's interior (lot, shop, b.FH); street: street kind;
// zone: the plan's zone ('city' / 'town' have streets; country, jungle, beach, sea are open). -> { space } or { key, room }
export function acousticSpace(p, chunks, inside, street, zone) {
  if (inside) {
    const lot = inside.lot, b = lot.b, sh = inside.shop?.sh, H = b?.FH || 3;
    if (sh) { const w = Math.max(2.5, sh.x1 - sh.x0), d = Math.max(3, b?.D || lot.d); return { key: `shop:${w.toFixed(1)}x${d.toFixed(1)}x${H}`, room: roomFor('shop', w, d, H) }; }
    // a flat's floor is several rooms: he is in one of them, about a third of the plate, 3-5 m a side
    const w = Math.min(5, Math.max(3, (b?.W || lot.w) / 3)), d = Math.min(5, Math.max(3, (b?.D || lot.d) / 2));
    return { key: `home:${w.toFixed(1)}x${d.toFixed(1)}x${H}`, room: roomFor('home', w, d, H) };
  }
  let best = null;
  for (const c of chunks) for (const r of c.rooms || []) {
    if (p.x < r.min.x || p.x > r.max.x || p.y < r.min.y - 1 || p.y > r.max.y || p.z < r.min.z || p.z > r.max.z) continue;
    if (!best || r.vol < best.vol) best = r;
  }
  if (best) return { space: best.space };
  if (OPEN.has(zone)) return { space: 'fields' };
  return { space: STREET[street] || 'lane' };
}
