// The S5 grey box (19-building-programme.md: every system proven in a grey room before a real building): a small post
// office. A counter hall 12 x 8 m (three counter windows, a bench row, a writing desk), a back office 12 x 4 m behind
// the counter (staff only, two desks), a door to the street in the middle of the front. Declared the way kits declare:
// rooms, portals, use points (userData.use shape). greyBox() is plain data; buildGreyBox() draws it with parts.js.
import * as THREE from 'three';
import { box, at } from './parts.js';

export function greyBox() {
  const rooms = [
    { space: 'office_counter', box: [-6, 0, -4, 6, 3.4, 4] },
    { space: 'office_room', box: [-6, 0, 4, 6, 3.4, 8] },
    { space: 'street', box: [-20, -1, -16, 20, 10, -4] },
  ];
  const portals = [{ a: 'office_counter', b: 'street', at: [0, 1.2, -4], w: 1.2 }, { a: 'office_counter', b: 'office_room', at: [5, 1.2, 4], w: 0.9 }];
  const uses = [];
  for (const x of [-3, 0, 3]) {                                      // counter windows: a clerk behind, a customer in front
    uses.push({ kind: 'work', x, y: 0, z: 2.9, face: Math.PI, staffOnly: true, room: 'office_counter' });
    uses.push({ kind: x === -3 ? 'post' : x === 0 ? 'buy' : 'pay', x, y: 0, z: 1.3, face: 0, room: 'office_counter', queue: true });
  }
  for (let i = 0; i < 6; i++) uses.push({ kind: 'sit', x: -5 + i * 0.6, y: 0, z: -2.6, face: 0, room: 'office_counter' });   // the bench (back to the front wall)
  uses.push({ kind: 'read', x: 4.5, y: 0, z: -1.5, face: Math.PI / 2, room: 'office_counter' });      // the writing desk (forms)
  uses.push({ kind: 'work', x: -3, y: 0, z: 6.6, face: 0, staffOnly: true, room: 'office_room' }, { kind: 'work', x: 2, y: 0, z: 6.6, face: 0, staffOnly: true, room: 'office_room' });
  uses.push({ kind: 'work', x: -1, y: 0, z: 7.2, face: Math.PI, staffOnly: true, room: 'office_room' });
  const frame = { rooms, portals, uses, doors: [{ x: 0, y: 0, z: -5.6 }], house: [] };
  return { frame };
}

// grey walls with the door and the counter gap cut, the counter, bench, desks; every use point a small marker
export function buildGreyBox(G = greyBox()) {
  const g = new THREE.Group(), C = '#C9C6BE', D = '#9C978C', W = 0.15, Hh = 3.4;
  const wall = (w, h, d, x, y, z) => g.add(at(box(w, h, d, C, { mat: 'plaster', ink: 0.006 }), x, y, z));
  g.add(at(box(12.3, 0.1, 12.3, '#B8B2A6', { mat: 'concrete', ink: 0.004 }), 0, -0.05, 2));          // floor
  g.add(at(box(40, 0.1, 12, '#A7A194', { mat: 'concrete', ink: 0.004 }), 0, -0.15, -10));            // the street
  wall(5.4, Hh, W, -3.3, Hh / 2, -4); wall(5.4, Hh, W, 3.3, Hh / 2, -4); wall(1.2, Hh - 2.4, W, 0, 2.4 + (Hh - 2.4) / 2, -4);   // front, the door 1.2 m
  wall(W, Hh, 12, -6, Hh / 2, 2); wall(W, Hh, 12, 6, Hh / 2, 2); wall(12, Hh, W, 0, Hh / 2, 8);
  wall(10.1, Hh, W, -0.9, Hh / 2, 4); wall(0.4, Hh - 2.2, W, 5, 2.2 + (Hh - 2.2) / 2, 4);              // the back office wall, its door at x 5
  g.add(at(box(9, 1, 0.6, D, { mat: 'wood', ink: 0.006 }), -0.5, 0.5, 2.1));                         // the counter
  g.add(at(box(3.8, 0.45, 0.45, D, { mat: 'wood', ink: 0.006 }), -3.5, 0.22, -3.0));                 // the bench
  g.add(at(box(0.6, 0.9, 1.2, D, { mat: 'wood', ink: 0.006 }), 5.1, 0.45, -1.5));                    // the writing desk
  for (const [x, z] of [[-3, 7.2], [2, 7.2], [-1, 6.6]]) g.add(at(box(1.2, 0.75, 0.6, D, { mat: 'wood', ink: 0.006 }), x, 0.37, z));
  const mk = { work: '#5577AA', sit: '#88AA66', buy: '#CC8844', pay: '#CC8844', post: '#CC8844', read: '#AA66AA' };
  for (const u of G.frame.uses) g.add(at(box(0.3, 0.02, 0.3, mk[u.kind] || '#888', { ink: false }), u.x, 0.02, u.z));
  g.userData.rooms = G.frame.rooms; g.userData.portals = G.frame.portals;
  return g;
}
