// What a place is, readable from across the street before the name board is (owner 2026-12-11: "a cinema and a cemetery
// looked the same box"). civicface.js paints the board, band, porch and a small mark; this adds the big thing the work
// itself puts outside: what stands on the roof's front edge (seen over the compound wall) and what stands in the strip of
// yard between the front and the wall, to the sides of the door.
//   LANDMARKS[type]                the things, by name
//   landmarks(type, b, seed)       a THREE.Group in the building's own frame (front +z), added before baking
//   waterTower(seed, h)            for a plot that is only a tank
//   playSet(seed)                  swings, a slide and a see-saw (a tot lot, a school yard)
import * as THREE from 'three';
import { box, cyl, ball, at, geoPart } from './parts.js';
import { streetDoors } from './kits/buildings.js';
import { rng, childSeed } from './seed.js';
import { board } from './signs.js';

export const LANDMARKS = {
  'cinema': ['posters', 'marquee', 'bulbs'], 'fire station': ['bays', 'watchtower'], 'hill shrine': ['spire', 'bells'],
  'municipal council': ['clocktower'], 'railway station': ['clocktower'], 'college': ['clocktower'], 'district office': ['dome'],
  'court and sub-jail': ['dome'], 'primary school': ['bell', 'play'], 'secondary school': ['bell', 'hoops'],
  'childcare': ['play'], 'nursery': ['play'], 'orphanage': ['play'], 'old age home': ['benches'], "women's hostel": ['washing', 'cycles'],
  'stadium': ['floodlights'], 'playing field': ['goal'], 'pool, gym and indoor hall': ['dumbbell'], 'community hall': ['bunting'],
  'library': ['book'], 'ward reading room': ['book', 'benches'], 'post office': ['envelope'], 'bank': ['coin'], 'hotel': ['blade'],
  'coaching centre': ['hoarding'], 'office block': ['hoarding'], 'hospital': ['ambulance'], 'health centre': ['ambulance'],
  'nursing home': ['benches'], 'vet clinic': ['paw'], 'police station': ['barrier', 'jeep'], 'police outpost': ['barrier'],
  'petrol pump': ['pumps', 'totem'], 'substation': ['transformer'], 'water works': ['tower'], 'sewage treatment plant': ['pipes'], 'sewage pumping station': ['pipes'],
  'cremation ground': ['chimney', 'woodpile'], 'slaughterhouse': ['chimney'], 'laundry yard': ['washing', 'chimney'],
  'cemetery': ['obelisk', 'headstones'], 'botanical garden': ['glasshouse', 'pots'], 'common': ['pots', 'benches'],
  'bus stand': ['stopsign', 'benches'], 'interstate bus stand': ['stopsign', 'benches'], 'bus depot': ['stopsign', 'tyres'],
  'tram depot': ['tram'], 'goods yard': ['crane', 'sacks'], 'wholesale market and cold storage': ['crates', 'sacks'],
  'fish landing': ['fish', 'crates'], 'jetty and boatyard': ['boat'], 'dump and recycling yard': ['bins', 'tyres'],
  'industrial estate': ['chimney', 'crates'], 'utility offices': ['transformer'], 'ITI': ['hoarding', 'tyres'],
  'dispensary': ['benches'], 'telephone exchange': ['dish'],
};

// how much larger than life a roof piece is built
const ROOF = { marquee: 1.3, clocktower: 1.35, dome: 1.4, spire: 1.4, dumbbell: 1.35, book: 1.5, envelope: 1.5, coin: 1.5, hoarding: 1.3, paw: 1.5, fish: 1.4, dish: 1.4, watchtower: 1.25, chimney: 1.15 };
// whether the front's skyline over the middle is already spoken for: a roof of its own shape, or a roof piece grown over
// the middle of the front (civicface.js raises an entry bay only where neither is)
const ASIDE = new Set(['watchtower', 'chimney', 'dish']);
export const skylineTaken = type => !!ROOFLINE[type] || (LANDMARKS[type] || []).some(id => ROOF[id] && !ASIDE.has(id));
const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };
const M = { mat: 'metal' }, P = { mat: 'paint' }, C = { mat: 'concrete' }, W = { mat: 'wood' }, F = { mat: 'fabric' };
const BRIGHT = ['#D7442E', '#E8A21E', '#2E7DB8', '#3C8C55', '#8E4A9E', '#E06A8A'];
// a flat disc facing the street
const disc = (rad, t, col, o = P) => { const m = cyl(rad, rad, t, col, o, 24); m.rotation.x = Math.PI / 2; return m; };
const bar = (g, w, h, d, col, x, y, z, o = M) => { const m = at(box(w, h, d, col, o), x, y, z); g.add(m); return m; };

function tank(g, x, y, z, rad, h, col) {
  for (const a of [-1, 1]) for (const c of [-1, 1]) bar(g, 0.18, y, 0.18, '#6F7478', x + a * rad * 0.7, y / 2, z + c * rad * 0.7);
  for (let k = 1; k < y / 2.2; k++) for (const c of [-1, 1]) bar(g, rad * 1.5, 0.08, 0.08, '#6F7478', x, k * 2.2, z + c * rad * 0.7);
  g.add(at(cyl(rad, rad, h, col, C, 20), x, y + h / 2, z), at(cyl(0.1, rad * 1.08, 0.5, '#8C8F90', M, 20), x, y + h + 0.25, z));
  g.add(at(cyl(rad * 1.04, rad * 1.04, 0.22, '#2E7DB8', P, 20), x, y + h * 0.55, z));
}
export function waterTower(seed, h = 9) {
  const r = rng(seed), g = new THREE.Group();
  tank(g, 0, h, 0, r.range(2, 2.6), r.range(2.4, 3.2), r.pick(['#D6D0C2', '#C9C2B4', '#B4B9BC']));
  bar(g, 0.14, h, 0.14, '#4E5559', 0, h / 2, 0);                       // the riser pipe
  // a ladder up one side, the pump house at its foot with the main running to it, the valve wheel and the keeper's board
  const side = r.pick([-1, 1]);
  for (const q of [-0.22, 0.22]) bar(g, 0.05, h + 1.6, 0.05, '#C9A22E', q, (h + 1.6) / 2, 2.05);
  for (let y = 0.4; y < h + 1.4; y += 0.35) g.add(nocol(at(box(0.44, 0.04, 0.04, '#C9A22E', M), 0, y, 2.05)));
  const px = side * 4.6, wall = r.pick(['#D9C9A8', '#B9CBB4', '#C9B0A0', '#AFC0CC']), roof = r.pick(['#8A4B3A', '#5E6366', '#46705F']);
  bar(g, 2.6, 2.4, 2.2, wall, px, 1.2, 0, C); bar(g, 2.9, 0.18, 2.5, roof, px, 2.49, 0, P);
  bar(g, 0.9, 1.9, 0.05, r.pick(['#2E7DB8', '#3C8C55', '#7A5230']), px - 0.55, 0.95, 1.12, P);
  bar(g, 0.7, 0.6, 0.05, '#2E3A44', px + 0.65, 1.5, 1.12, P); for (const q of [-0.18, 0, 0.18]) bar(g, 0.03, 0.6, 0.03, '#9AA0A4', px + 0.65 + q, 1.5, 1.16);
  bar(g, 0.9, 0.32, 0.04, '#F1E6C8', px - 0.55, 2.18, 1.13, P);
  bar(g, Math.abs(px) - 1.3, 0.26, 0.26, '#2E7DB8', side * (Math.abs(px) - 1.3) / 2, 0.35, -0.5, P);
  bar(g, 0.12, 0.5, 0.12, '#4E5559', side * 1.7, 0.7, -0.5);
  g.add(nocol(at(disc(0.28, 0.07, '#C0392B'), side * 1.7, 1.0, -0.42)));
  for (let k = 0, n = r.int(1, 3); k < n; k++) g.add(at(cyl(0.3, 0.3, 0.85, r.pick(['#2F6E9E', '#B5442E', '#5E6366']), M, 14), px + side * 1.9, 0.43, -0.7 + k * 0.7));
  g.add(nocol(at(box(13, 0.05, 8, r.pick(['#A9A59B', '#9C968A', '#B1AA9C']), C), side * 0.8, 0.025, 0.6)));
  const sx = -side * 4.4;
  bar(g, 3.2, 0.7, 2.4, '#B7B2A6', sx, 0.35, -0.4, C);
  for (const q of [-0.8, 0.8]) g.add(nocol(at(cyl(0.38, 0.38, 0.08, '#4E5559', M, 16), sx + q, 0.74, -0.4)));
  bar(g, 2.6, 0.3, 0.55, '#8F8A80', sx, 0.15, 3.2, C); bar(g, 2.6, 0.1, 0.1, '#2E7DB8', sx, 0.95, 2.98, P);
  for (const q of [-1.2, 1.2]) bar(g, 0.1, 0.95, 0.1, '#4E5559', sx + q, 0.47, 2.98);
  for (let k = 0, n = r.int(2, 5); k < n; k++) { const x = sx - 0.9 + 1.8 * k / Math.max(1, n - 1); g.add(nocol(at(box(0.07, 0.07, 0.22, '#C9A22E', M), x, 0.9, 3.1)));
    if (r.chance(0.6)) g.add(at(cyl(0.16, 0.13, 0.32, r.pick(BRIGHT), { mat: 'plastic' }, 12), x, 0.46, 3.25)); }
  return g;
}
// the play ground's own size (m): inside the clear ring towngen keeps round it
const PLAYGROUND = { cx: 0, cz: 0.2, w: 12.4, d: 8.6, fence: 0.7, picket: 0.9, way: 2 };
export function playSet(seed) {
  const r = rng(seed), g = new THREE.Group(), c = r.shuffle([...BRIGHT]);
  // swings: an A-frame each end, a top bar, two seats on ropes
  for (const s of [-1, 1]) { for (const q of [-1, 1]) { const leg = bar(g, 0.07, 2.1, 0.07, c[0], -2.2 + s * 1, 1, q * 0.35); leg.rotation.x = -q * 0.3; } }
  bar(g, 2.1, 0.08, 0.08, c[0], -2.2, 2, 0);
  for (const s of [-0.45, 0.45]) { for (const q of [-0.16, 0.16]) g.add(nocol(at(box(0.02, 1.4, 0.02, '#4A4A4A', M), -2.2 + s + q, 1.28, 0))); g.add(nocol(at(box(0.4, 0.05, 0.18, c[1], W), -2.2 + s, 0.58, 0))); }
  // the slide
  bar(g, 0.6, 0.08, 0.6, c[2], 0.3, 1.2, 0);
  for (const a of [-1, 1]) for (const q of [-1, 1]) bar(g, 0.06, 1.2, 0.06, c[2], 0.3 + a * 0.26, 0.6, q * 0.26);
  const chute = bar(g, 1.7, 0.06, 0.5, c[3], 1.35, 0.66, 0, P); chute.rotation.z = -0.62;
  // the see-saw
  bar(g, 0.25, 0.4, 0.4, '#5E5A52', 3.4, 0.2, 0);
  const plank = bar(g, 2.2, 0.08, 0.25, c[4], 3.4, 0.45, 0, W); plank.rotation.z = r.pick([-1, 1]) * 0.18;
  // the sand pit in its kerb, and two benches for whoever is minding them
  g.add(nocol(at(box(2.6, 0.04, 2.2, '#D9C28A', C), 0.4, 0.02, 2.9)));
  for (const q of [-1, 1]) { g.add(nocol(at(box(2.76, 0.16, 0.14, c[5], P), 0.4, 0.08, 2.9 + q * 1.15))); g.add(nocol(at(box(0.14, 0.16, 2.44, c[5], P), 0.4 + q * 1.38, 0.08, 2.9))); }
  for (let k = 0, n = r.int(3, 6); k < n; k++) g.add(nocol(at(ball(r.range(0.09, 0.16), r.pick(BRIGHT), P), 0.4 + r.range(-1, 1), 0.12, 2.9 + r.range(-0.8, 0.8))));
  const wood = r.pick(['#8A6440', '#6B4A2E', '#3C8C55']);
  // the soft floor under it all, in the ward's two colours, and a low fence round it with the way in at the front
  const R = PLAYGROUND, floor = r.pick(['#B4604A', '#4E7E8C', '#6E8A4A', '#8A6A9A']);
  g.add(nocol(at(box(R.w, 0.03, R.d, floor, C), R.cx, 0.015, R.cz)));
  for (let k = 0, n = r.int(5, 9); k < n; k++) g.add(nocol(at(cyl(r.range(0.3, 0.7), 0.7, 0.012, r.pick(BRIGHT), C, 14), R.cx + r.range(-R.w / 2 + 0.8, R.w / 2 - 0.8), 0.036 + k * 0.001, R.cz + r.range(-R.d / 2 + 0.8, R.d / 2 - 0.8))));
  const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / R.picket));
    for (let k = 0; k <= n; k++) bar(g, 0.07, R.fence, 0.07, c[k % 3], x0 + (x1 - x0) * k / n, R.fence / 2, z0 + (z1 - z0) * k / n, P);
    bar(g, x1 === x0 ? 0.06 : L, 0.06, x1 === x0 ? L : 0.06, c[0], (x0 + x1) / 2, R.fence, (z0 + z1) / 2, P); };
  const l = R.cx - R.w / 2, rt = R.cx + R.w / 2, back = R.cz - R.d / 2, fr = R.cz + R.d / 2;
  rail(l, back, rt, back); rail(l, back, l, fr); rail(rt, back, rt, fr); rail(l, fr, R.cx - R.way / 2, fr); rail(R.cx + R.way / 2, fr, rt, fr);
  // its name on an arch over the way in
  for (const q of [-1, 1]) bar(g, 0.1, 2.5, 0.1, c[1], R.cx + q * (R.way / 2 + 0.05), 1.25, fr, P);
  bar(g, R.way + 0.5, 0.5, 0.08, c[2], R.cx, 2.55, fr, P);
  const name = board([['en', 'PLAY GROUND']], { look: 'municipal', w: R.way + 0.3, h: 0.38, px: 128 }); name.position.set(R.cx, 2.55, fr + 0.05); g.add(name);
  // a climbing frame: four uprights, bars across at each rung
  const fx = -4.6, hi = r.range(1.5, 1.9);
  for (const a of [-0.6, 0.6]) for (const q of [-0.6, 0.6]) bar(g, 0.07, hi, 0.07, c[4], fx + a, hi / 2, 2.6 + q, P);
  for (let y = 0.5; y <= hi; y += 0.45) { for (const q of [-0.6, 0.6]) bar(g, 1.2, 0.05, 0.05, c[5], fx, y, 2.6 + q, P); for (const a of [-0.6, 0.6]) bar(g, 0.05, 0.05, 1.2, c[5], fx + a, y, 2.6, P); }
  // a roundabout: a disc on a post with rails to hang on to
  const mx = 4.4;
  g.add(at(cyl(1, 1, 0.1, c[2], P, 18), mx, 0.35, 2.5), at(cyl(0.1, 0.1, 0.9, '#4A4A4A', M, 8), mx, 0.55, 2.5));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; bar(g, 0.05, 0.6, 0.05, c[3], mx + Math.cos(a) * 0.85, 0.7, 2.5 + Math.sin(a) * 0.85, P); }
  for (const x of [-2.4, 2.4]) { bar(g, 1.6, 0.07, 0.42, wood, x, 0.44, -3.2, W); bar(g, 1.6, 0.36, 0.06, wood, x, 0.78, -3.42, W); for (const q of [-0.68, 0.68]) bar(g, 0.07, 0.42, 0.38, '#3A3E42', x + q, 0.21, -3.2); }
  return g;
}

// each: (g, k) -> adds to g. k: { r, cx, door, x0, x1, front, top, side(n) (a clear x beside the door), roofZ }
const MAKE = {
  posters(g, k) {
    for (let n = 0; n < 2; n++) { const x = k.side(n), col = k.r.pick(BRIGHT), alt = k.r.pick(BRIGHT);
      for (const s of [-1, 1]) bar(g, 0.1, 1.2, 0.1, '#33363B', x + s * 0.8, 0.6, k.front + 1.9);
      g.add(at(box(2, 2.6, 0.1, '#F1E6C8', P), x, 2.3, k.front + 1.9));
      g.add(nocol(at(box(1.8, 1.8, 0.02, col, P), x, 2.55, k.front + 1.96)), nocol(at(disc(0.4, 0.03, '#E8B98C'), x - 0.25, 2.75, k.front + 1.98)),
        nocol(at(box(0.9, 0.6, 0.03, alt, P), x + 0.2, 2.05, k.front + 1.99)), nocol(at(box(1.5, 0.28, 0.03, '#1D1D22', P), x, 1.35, k.front + 1.98))); }
  },
  marquee(g, k) {
    g.add(nocol(at(box(5.2, 1.7, 0.16, '#B3122E', P), k.cx, k.top + 1.15, k.roofZ)));          // the roof hoarding
    for (let n = 0; n < 3; n++) g.add(nocol(at(box(1.35, 1.25, 0.05, k.r.pick(BRIGHT), P), k.cx - 1.6 + n * 1.6, k.top + 1.15, k.roofZ + 0.1)));
  },
  bulbs(g, k) { for (let x = k.x0 + 0.3; x < k.x1 - 0.2; x += 0.55) g.add(nocol(at(ball(0.07, '#FFE9A8', { mat: 'glass', glow: 0.9 }), x, k.eave - 0.68, k.front + 0.12))); },
  bays(g, k) {
    for (let n = 0; n < 2; n++) { const x = k.side(n);
      g.add(nocol(at(box(2.7, 2.8, 0.08, '#B91F1F', P), x, 1.4, k.front + 0.08)));
      for (let y = 0.35; y < 2.7; y += 0.35) g.add(nocol(at(box(2.6, 0.04, 0.04, '#8E1414', M), x, y, k.front + 0.14)));
      g.add(nocol(at(box(3, 0.2, 0.14, '#F2EFE6', P), x, 2.9, k.front + 0.1))); }
  },
  watchtower(g, k) {
    const x = k.x1 - 1.3, z = k.roofZ - 0.6;
    bar(g, 1.5, 3.4, 1.5, '#C62828', x, k.top + 1.7, z, P); bar(g, 1.9, 0.16, 1.9, '#F2EFE6', x, k.top + 3.48, z, P);
    g.add(nocol(at(cyl(0.25, 0.4, 0.5, '#E8B21E', { mat: 'metal', glow: 0.3 }), x, k.top + 3.85, z)));
  },
  clocktower(g, k) {
    const x = k.cx, z = k.roofZ - 0.5, wall = k.r.pick(['#E6DDCB', '#C9A98A', '#D8CFB6']), cap = k.r.pick(['#8A3B2E', '#2E5F6B', '#4A5A2A']);
    bar(g, 2.2, 3.2, 2, wall, x, k.top + 1.6, z, { mat: 'plaster' });
    g.add(at(cyl(0.05, 1.7, 1.4, cap, P, 4), x, k.top + 3.9, z));
    g.add(nocol(at(disc(0.75, 0.08, '#F8F4E6'), x, k.top + 2.1, z + 1.04)), nocol(at(box(0.07, 0.55, 0.04, '#1D1D22', M), x, k.top + 2.35, z + 1.1)),
      nocol(at(box(0.4, 0.07, 0.04, '#1D1D22', M), x + 0.18, k.top + 2.1, z + 1.1)));
  },
  dome(g, k) {
    const z = k.roofZ - 0.8;
    bar(g, 3.4, 0.7, 2.4, '#E6DDCB', k.cx, k.top + 0.35, z, { mat: 'plaster' });
    g.add(at(ball(1.35, k.r.pick(['#B9C4C9', '#C9A24A', '#8FA89A']), M, 1, 0.8, 1), k.cx, k.top + 0.9, z), at(cyl(0.04, 0.06, 0.9, '#C9A24A', M), k.cx, k.top + 2.4, z));
  },
  spire(g, k) {
    const z = k.roofZ - 1.4, col = k.r.pick(['#E8A21E', '#E64A19', '#F1E6C8']);
    for (let n = 0; n < 5; n++) { const w = 3.2 - n * 0.5; bar(g, w, 0.8, w * 0.8, n % 2 ? '#B3262B' : col, k.cx, k.top + 0.4 + n * 0.8, z, { mat: 'plaster' }); }
    g.add(at(ball(0.35, '#D4AF37', M), k.cx, k.top + 4.35, z), at(cyl(0.03, 0.03, 1.4, '#D4AF37', M), k.cx, k.top + 5.1, z),
      nocol(at(box(0.9, 0.45, 0.02, '#E8641E', F), k.cx + 0.45, k.top + 5.55, z)));
  },
  bells(g, k) {
    const x = k.side(0), z = k.front + 1.7;
    for (const s of [-1, 1]) bar(g, 0.18, 2.5, 0.18, '#8A3B2E', x + s * 0.8, 1.25, z, P);
    bar(g, 1.9, 0.18, 0.22, '#8A3B2E', x, 2.55, z, P);
    for (const s of [-0.4, 0.4]) g.add(nocol(at(cyl(0.09, 0.24, 0.34, '#C9A24A', M), x + s, 2.15, z)));
  },
  bell(g, k) {
    const x = k.side(1), z = k.front + 1.4;
    for (const s of [-1, 1]) bar(g, 0.12, 2.3, 0.12, '#4E3B2A', x + s * 0.45, 1.15, z, W);
    bar(g, 1.1, 0.12, 0.14, '#4E3B2A', x, 2.34, z, W);
    g.add(nocol(at(cyl(0.12, 0.3, 0.42, '#C9A24A', M), x, 1.95, z)));
  },
  play(g, k) { const p = playSet(k.r.int(1, 1e6)); p.scale.setScalar(0.62); p.position.set(k.side(0) - 0.3, 0, k.front + 1.5); g.add(p); },
  hoops(g, k) {
    const x = k.side(0), z = k.front + 1.2;
    bar(g, 0.14, 3, 0.14, '#33363B', x, 1.5, z);
    g.add(nocol(at(box(1.2, 0.8, 0.07, '#F2EFE6', P), x, 3.1, z + 0.1)));
    g.add(nocol(at(cyl(0.25, 0.25, 0.05, '#E65100', M, 18), x, 2.85, z + 0.4)));
  },
  floodlights(g, k) {
    for (const x of [k.x0 + 0.8, k.x1 - 0.8]) { bar(g, 0.22, k.top + 7, 0.22, '#9AA0A4', x, (k.top + 7) / 2, k.roofZ - 0.3);
      bar(g, 2, 1.1, 0.2, '#33363B', x, k.top + 7.4, k.roofZ - 0.3);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) g.add(nocol(at(box(0.34, 0.34, 0.06, '#FFF6D0', { mat: 'glass', glow: 0.7 }), x - 0.68 + a * 0.45, k.top + 7.15 + b * 0.48, k.roofZ - 0.17))); }
  },
  goal(g, k) {
    const x = k.side(0), z = k.front + 1.6;
    for (const s of [-1, 1]) bar(g, 0.1, 2, 0.1, '#F2EFE6', x + s * 1.2, 1, z, P);
    bar(g, 2.5, 0.1, 0.1, '#F2EFE6', x, 2.04, z, P);
    g.add(at(ball(0.16, '#E8641E', { mat: 'rubber' }), k.side(1), 0.16, z));
  },
  dumbbell(g, k) {
    const y = k.top + 1.1;
    bar(g, 3.4, 0.28, 0.28, '#9AA0A4', k.cx, y, k.roofZ);
    for (const s of [-1, 1]) for (const [o, rad] of [[1.5, 0.95], [1.85, 0.7]]) { const m = disc(rad, 0.28, '#1E5F8B', M); m.rotation.set(0, 0, Math.PI / 2); g.add(nocol(at(m, k.cx + s * o, y, k.roofZ))); }
    for (const s of [-1, 1]) bar(g, 0.12, 0.9, 0.12, '#5E6366', k.cx + s * 0.8, k.top + 0.45, k.roofZ);
  },
  bunting(g, k) {
    for (let n = 0, x = k.x0 + 0.2; x < k.x1 - 0.2; x += 0.42, n++) g.add(nocol(at(box(0.3, 0.34, 0.02, BRIGHT[n % BRIGHT.length], F), x, k.eave - 0.75 - 0.18 * Math.abs(Math.sin(x * 1.3)), k.front + 0.2)));
  },
  book(g, k) {
    const y = k.top + 1.1, cover = k.r.pick(['#2E6B4F', '#7A2E3A', '#2B4A8A']);
    for (const s of [-1, 1]) { const page = at(box(1.4, 1.6, 0.14, '#F6F1E2', P), k.cx + s * 0.7, y, k.roofZ); page.rotation.y = -s * 0.32; g.add(nocol(page));
      const back = at(box(1.52, 1.74, 0.08, cover, P), k.cx + s * 0.72, y, k.roofZ - 0.14); back.rotation.y = -s * 0.32; g.add(nocol(back));
      for (let n = 0; n < 4; n++) { const line = at(box(1, 0.07, 0.03, '#6F6A62', P), k.cx + s * 0.72, y + 0.45 - n * 0.28, k.roofZ + 0.1); line.rotation.y = -s * 0.32; g.add(nocol(line)); } }
  },
  envelope(g, k) {
    const y = k.top + 1.05;
    g.add(nocol(at(box(2.7, 1.65, 0.16, '#F6F1E2', P), k.cx, y, k.roofZ)));
    for (const s of [-1, 1]) { const fold = at(box(1.65, 0.1, 0.04, '#B3262B', P), k.cx + s * 0.66, y + 0.32, k.roofZ + 0.11); fold.rotation.z = s * 0.52; g.add(nocol(fold)); }
    g.add(nocol(at(box(0.4, 0.4, 0.05, '#B3262B', P), k.cx + 0.95, y - 0.4, k.roofZ + 0.11)));
  },
  coin(g, k) {
    const y = k.top + 1.3;
    g.add(nocol(at(disc(1.15, 0.22, '#D4AF37', M), k.cx, y, k.roofZ)), nocol(at(disc(0.85, 0.26, '#E8C75A', M), k.cx, y, k.roofZ)),
      nocol(at(box(0.18, 1.15, 0.05, '#7A5A12', M), k.cx, y, k.roofZ + 0.16)), nocol(at(box(0.85, 0.18, 0.05, '#7A5A12', M), k.cx, y + 0.45, k.roofZ + 0.16)));
  },
  blade(g, k) {
    const x = k.x0 + 0.5, col = k.r.pick(['#E0356A', '#2EC4C4', '#E8A21E']);
    g.add(nocol(at(box(0.7, 3.6, 0.2, '#22222A', P), x, k.eave - 0.5, k.front + 0.55)));
    for (let n = 0; n < 5; n++) g.add(nocol(at(box(0.45, 0.45, 0.26, col, { mat: 'glass', glow: 0.8 }), x, k.eave + 0.9 - n * 0.68, k.front + 0.55)));
  },
  hoarding(g, k) {
    const col = k.r.pick(BRIGHT);
    g.add(nocol(at(box(4.4, 1.7, 0.12, col, P), k.cx, k.top + 1.25, k.roofZ)));
    for (let n = 0; n < 3; n++) g.add(nocol(at(box(3.6 - n * k.r.range(0.3, 0.8), 0.24, 0.03, '#F6F1E2', P), k.cx - 0.2, k.top + 1.75 - n * 0.48, k.roofZ + 0.08)));
    for (const s of [-1.7, 1.7]) bar(g, 0.1, 0.5, 0.1, '#33363B', k.cx + s, k.top + 0.22, k.roofZ);
  },
  ambulance(g, k) { vehicle(g, k.side(0), k.front + 1.7, '#F6F4EE', '#D42A2A', true); },
  jeep(g, k) { vehicle(g, k.side(0), k.front + 1.7, '#2A3A5A', '#F2C641', true); },
  barrier(g, k) {
    const x = k.side(1), z = k.front + 2;
    bar(g, 0.3, 1.1, 0.3, '#F2C641', x - 1.2, 0.55, z, P);
    for (let n = 0; n < 6; n++) bar(g, 0.4, 0.14, 0.12, n % 2 ? '#F2EFE6' : '#C8322A', x - 0.9 + n * 0.4, 1, z, P);
  },
  pumps(g, k) {
    for (let n = 0; n < 2; n++) { const x = k.side(n), z = k.front + 1.8;
      bar(g, 1.3, 0.18, 0.8, '#B9B4AA', x, 0.09, z, C); bar(g, 0.65, 1.5, 0.45, n ? '#2E7D32' : '#D84315', x, 0.93, z, P);
      g.add(nocol(at(box(0.45, 0.35, 0.02, '#CFE8F4', { mat: 'glass', glow: 0.4 }), x, 1.35, z + 0.24)), nocol(at(box(0.07, 0.9, 0.07, '#1D1D22', { mat: 'rubber' }), x + 0.4, 0.95, z))); }
  },
  totem(g, k) {
    const x = k.x1 + 0.2, z = k.front + 2;
    bar(g, 0.25, 6, 0.25, '#9AA0A4', x, 3, z); bar(g, 1.2, 2.2, 0.25, '#D84315', x, 6.2, z, P);
    for (let n = 0; n < 3; n++) g.add(nocol(at(box(0.9, 0.35, 0.03, '#F6F1E2', { mat: 'paint', glow: 0.3 }), x, 6.8 - n * 0.55, z + 0.15)));
  },
  transformer(g, k) {
    const x = k.side(0), z = k.front + 1.6;
    bar(g, 1.6, 1.3, 1, '#7E8A70', x, 0.85, z); bar(g, 1.9, 0.2, 1.3, '#B9B4AA', x, 0.1, z, C);
    for (let n = 0; n < 6; n++) bar(g, 0.06, 1.1, 1.1, '#5E6A52', x - 0.75 + n * 0.3, 0.85, z);
    for (const s of [-0.5, 0, 0.5]) for (let n = 0; n < 3; n++) g.add(nocol(at(cyl(0.13 - n * 0.02, 0.13 - n * 0.02, 0.07, '#8A4A2A', { mat: 'ceramic' }), x + s, 1.62 + n * 0.14, z)));
  },
  tower(g, k) { const t = new THREE.Group(); tank(t, 0, k.top + 3, 0, 1.8, 2.4, '#D6D0C2'); t.position.set(k.x1 - 2.2, 0, k.roofZ - 2); g.add(t); },
  pipes(g, k) {
    const z = k.front + 1.5, x = k.side(0);
    for (let n = 0; n < 2; n++) { const p = cyl(0.28, 0.28, 3.2, n ? '#2E7D32' : '#2E6B9E', M, 14); p.rotation.z = Math.PI / 2; g.add(at(p, x, 0.45 + n * 0.75, z)); }
    for (const s of [-1.2, 1.2]) bar(g, 0.2, 1.5, 0.75, '#6F7478', x + s, 0.75, z);
    g.add(nocol(at(disc(0.35, 0.08, '#C8322A', M), x, 1.2, z + 0.4)));
  },
  chimney(g, k) {
    const x = k.x0 + 1.3, z = k.roofZ - 2.2, h = k.r.range(5.5, 7.5);
    g.add(at(cyl(0.45, 0.7, h, '#9E4A32', { mat: 'brick' }, 14), x, k.top + h / 2, z), at(cyl(0.55, 0.55, 0.3, '#33363B', M, 14), x, k.top + h, z));
    for (let n = 0; n < 3; n++) g.add(nocol(at(ball(0.4 + n * 0.22, '#C9C6C0', { mat: 'fabric', ink: false }), x + n * 0.45, k.top + h + 0.7 + n * 0.75, z)));
  },
  woodpile(g, k) {
    const x = k.side(0), z = k.front + 1.7;
    for (let row = 0; row < 4; row++) for (let n = 0; n < 6 - row; n++) { const l = cyl(0.14, 0.14, 1.3, k.r.pick(['#8C6A4A', '#7A5A3A', '#A9845E']), W, 8); l.rotation.x = Math.PI / 2; g.add(at(l, x - 0.75 + n * 0.3 + row * 0.15, 0.15 + row * 0.25, z)); }
  },
  obelisk(g, k) {
    const x = k.side(0), z = k.front + 1.7;
    bar(g, 1.1, 0.4, 1.1, '#BDB8AE', x, 0.2, z, C); g.add(at(cyl(0.18, 0.42, 3.2, '#D8D4CC', { mat: 'stone' }, 4), x, 2, z), at(cyl(0.01, 0.26, 0.4, '#D8D4CC', { mat: 'stone' }, 4), x, 3.8, z));
  },
  headstones(g, k) {
    const x = k.side(1);
    for (let n = 0; n < 4; n++) { const h = k.r.range(0.5, 0.9), q = x - 1.2 + n * 0.8, z = k.front + k.r.range(1.2, 1.9), col = k.r.pick(['#D8D4CC', '#BDB8AE', '#E8E4DA']);
      bar(g, 0.5, h, 0.14, col, q, h / 2, z, { mat: 'stone' }); g.add(at(disc(0.25, 0.14, col, { mat: 'stone' }), q, h, z)); }
  },
  glasshouse(g, k) {
    const z = k.roofZ - 1.2;
    for (let n = 0; n < 3; n++) { const x = k.cx - 2.4 + n * 2.4; g.add(nocol(at(ball(1.15, '#BFE0D8', { mat: 'glass' }, 1, 0.85, 1), x, k.top + 0.2, z)), nocol(at(ball(0.55, '#3C8C45', F, 1, 0.8, 1), x, k.top + 0.35, z + 0.75))); }
  },
  pots(g, k) {
    for (let n = 0; n < 2; n++) for (let i = 0; i < 4; i++) { const x = k.side(n) - 0.9 + i * 0.6, z = k.front + 0.9 + (i % 2) * 0.5, s = k.r.range(0.2, 0.36);
      g.add(at(cyl(0.2, 0.14, 0.35, '#B5653A', { mat: 'ceramic' }), x, 0.18, z), nocol(at(ball(s, k.r.pick(['#3C8C45', '#5A9E3E', '#2F7A52']), F), x, 0.35 + s * 0.8, z)),
        nocol(at(ball(0.08, k.r.pick(BRIGHT), F), x + s * 0.5, 0.35 + s * 1.4, z + s * 0.4))); }
  },
  benches(g, k) {
    for (let n = 0; n < 2; n++) { const x = k.side(n), z = k.front + 0.75, col = k.r.pick(['#8C6A4A', '#2E6B4F', '#2E5F86']);
      bar(g, 1.7, 0.08, 0.45, col, x, 0.45, z, W); const back = bar(g, 1.7, 0.45, 0.07, col, x, 0.8, z - 0.24, W); back.rotation.x = -0.12;
      for (const s of [-0.75, 0.75]) bar(g, 0.08, 0.45, 0.4, '#33363B', x + s, 0.22, z);
      const seat = new THREE.Object3D(); seat.position.set(x, 0.49, z); seat.userData.use = [{ kind: 'sit', face: 0 }]; g.add(seat); }
  },
  washing(g, k) {
    const x = k.side(0), z = k.front + 1.5;
    for (const s of [-1.5, 1.5]) bar(g, 0.08, 2, 0.08, '#6F7478', x + s, 1, z);
    g.add(nocol(at(box(3, 0.03, 0.03, '#33363B', M), x, 1.95, z)));
    for (let n = 0; n < 5; n++) { const h = k.r.range(0.55, 1.1); g.add(nocol(at(box(0.46, h, 0.04, k.r.pick([...BRIGHT, '#F2EFE6', '#F2EFE6']), F), x - 1.15 + n * 0.57, 1.92 - h / 2, z))); }
  },
  cycles(g, k) {
    const x = k.side(1), z = k.front + 1.5;
    for (let n = 0; n < 3; n++) { const q = x - 0.9 + n * 0.8, col = k.r.pick(BRIGHT);
      for (const s of [-0.5, 0.5]) { const w = disc(0.33, 0.05, '#22222A', { mat: 'rubber' }); w.rotation.set(0, 0, Math.PI / 2); g.add(at(w, q, 0.33, z + s)); }
      bar(g, 0.05, 0.05, 0.95, col, q, 0.55, z); bar(g, 0.05, 0.4, 0.05, col, q, 0.72, z - 0.25); bar(g, 0.4, 0.04, 0.04, '#33363B', q, 0.98, z + 0.42); }
  },
  paw(g, k) {
    const y = k.top + 0.9;
    g.add(nocol(at(disc(0.7, 0.2, '#4C7A2E'), k.cx, y, k.roofZ)));
    for (const [x, h] of [[-0.85, 0.6], [-0.35, 1.05], [0.35, 1.05], [0.85, 0.6]]) g.add(nocol(at(disc(0.27, 0.2, '#4C7A2E'), k.cx + x, y + h, k.roofZ)));
  },
  stopsign(g, k) {
    const x = k.side(1), z = k.front + 2.1;
    bar(g, 0.12, 3.2, 0.12, '#9AA0A4', x, 1.6, z); g.add(nocol(at(disc(0.55, 0.1, '#E65100'), x, 3.4, z)), nocol(at(box(0.7, 0.24, 0.04, '#F6F1E2', P), x, 3.4, z + 0.08)));
  },
  tyres(g, k) {
    const x = k.side(0), z = k.front + 1.5;
    for (let n = 0; n < 3; n++) for (let i = 0; i < 4 - n; i++) g.add(at(cyl(0.45, 0.45, 0.28, '#22222A', { mat: 'rubber' }, 16), x - 1 + i * 0.95 + n * 0.4, 0.14 + n * 0.29, z));
  },
  tram(g, k) {
    const x = k.side(0), z = k.front + 1.7;
    for (const s of [-0.5, 0.5]) bar(g, 4.2, 0.08, 0.1, '#6F7478', x, 0.04, z + s);
    bar(g, 3.4, 1.9, 1.3, '#C8553D', x, 1.45, z); bar(g, 3.5, 0.2, 1.4, '#F2EFE6', x, 2.5, z, P);
    for (let n = 0; n < 4; n++) g.add(nocol(at(box(0.6, 0.7, 0.04, '#CFE8F4', { mat: 'glass' }), x - 1.2 + n * 0.8, 1.75, z + 0.67)));
    for (const s of [-1.2, 1.2]) g.add(at(disc(0.3, 1.2, '#22222A', M), x + s, 0.38, z));
  },
  crane(g, k) {
    const x = k.x1 - 0.6, z = k.front + 1.8, h = k.top + 3;
    bar(g, 0.4, h, 0.4, '#E8A21E', x, h / 2, z); bar(g, 5, 0.32, 0.32, '#E8A21E', x - 2, h, z);
    g.add(nocol(at(box(0.04, 1.8, 0.04, '#33363B', M), x - 4, h - 1, z)), nocol(at(box(1.2, 0.8, 0.8, '#8C6A4A', W), x - 4, h - 2.3, z)));
  },
  sacks(g, k) {
    const x = k.side(1), z = k.front + 1.4;
    for (let n = 0; n < 3; n++) for (let i = 0; i < 4 - n; i++) g.add(at(ball(0.34, k.r.pick(['#C9B48A', '#B99A6A', '#D8C9A2']), F, 1.15, 0.75, 1), x - 0.9 + i * 0.7 + n * 0.35, 0.26 + n * 0.38, z));
  },
  crates(g, k) {
    const x = k.side(0), z = k.front + 1.5;
    for (let n = 0; n < 3; n++) for (let i = 0; i < 4 - n; i++) { const c = at(box(0.6, 0.45, 0.6, k.r.pick(['#A9784E', '#8C6A4A', '#2E7DB8', '#3C8C55']), W), x - 0.95 + i * 0.66 + n * 0.33, 0.23 + n * 0.47, z); c.rotation.y = k.r.jitter(0.15); g.add(c); }
  },
  fish(g, k) {
    const y = k.top + 1.05;
    g.add(nocol(at(ball(1.25, '#3E8FC4', M, 1.35, 0.7, 0.2), k.cx, y, k.roofZ)));
    const tail = at(cyl(0.02, 0.75, 1.1, '#2E6F9E', M, 4), k.cx + 2.1, y, k.roofZ); tail.rotation.z = Math.PI / 2; g.add(nocol(tail), nocol(at(ball(0.13, '#1D1D22', P), k.cx - 1.1, y + 0.25, k.roofZ + 0.28)));
  },
  boat(g, k) {
    const x = k.side(0), z = k.front + 1.6, col = k.r.pick(['#00695C', '#2E5F86', '#B0473A']);
    for (const s of [-0.9, 0.9]) bar(g, 0.2, 0.6, 0.9, '#5E5A52', x + s, 0.3, z, W);
    g.add(at(ball(0.75, col, W, 2.2, 0.55, 0.8), x, 0.9, z), at(box(2.8, 0.07, 0.9, '#C9A87A', W), x, 1.2, z));
    bar(g, 0.08, 2, 0.08, '#8C6A4A', x, 2.2, z, W); g.add(nocol(at(box(0.8, 1.2, 0.03, '#F2EFE6', F), x + 0.45, 2.5, z)));
  },
  bins(g, k) {
    for (let n = 0; n < 3; n++) { const x = k.side(1) - 0.9 + n * 0.9, c = ['#2E7D32', '#2E6B9E', '#E0A82E'][n];
      bar(g, 0.7, 1.1, 0.65, c, x, 0.6, k.front + 1.3, { mat: 'plastic' }); bar(g, 0.78, 0.1, 0.73, '#33363B', x, 1.2, k.front + 1.3, { mat: 'plastic' }); }
  },
  dish(g, k) {
    const x = k.x0 + 1.8, y = k.top + 1.5, z = k.roofZ - 0.8;
    bar(g, 0.18, 1.5, 0.18, '#6F7478', x, k.top + 0.75, z);
    const d = at(ball(1.1, '#E8E4DA', M, 1, 1, 0.22), x, y + 0.3, z + 0.1); d.rotation.x = -0.45; g.add(nocol(d), nocol(at(cyl(0.04, 0.04, 0.9, '#33363B', M), x, y + 0.55, z + 0.55)));
  },
};
function vehicle(g, x, z, body, stripe, lamp) {
  bar(g, 2.7, 1.2, 1.5, body, x - 0.35, 1.05, z); bar(g, 1, 0.85, 1.5, body, x + 1.5, 0.88, z);
  g.add(nocol(at(box(2.72, 0.2, 1.52, stripe, P), x - 0.35, 0.95, z)), nocol(at(box(0.55, 0.4, 0.04, '#CFE8F4', { mat: 'glass' }), x + 1.5, 1.05, z + 0.76)));
  for (const s of [-1.15, 1.35]) { g.add(at(disc(0.36, 1.62, '#22222A', { mat: 'rubber' }), x + s, 0.36, z)); }
  if (lamp) g.add(nocol(at(box(0.5, 0.16, 0.3, '#2E5BFF', { mat: 'glass', glow: 0.8 }), x + 0.3, 1.74, z)));
}

// The roof's own shape, so a depot, a school and a court do not share one skyline: what the building has to cover
// (a shed's span, a classroom range) or to say about itself (a court's front). A type not listed keeps its flat roof
export const ROOFLINE = {
  'goods yard': 'barrel', 'bus depot': 'barrel', 'tram depot': 'barrel', 'wholesale market and cold storage': 'barrel', 'fish landing': 'barrel',
  'industrial estate': 'saw', 'laundry yard': 'saw', 'ITI': 'saw', 'dump and recycling yard': 'saw', 'slaughterhouse': 'saw',
  'primary school': 'tiles', 'old age home': 'tiles', 'common': 'tiles', 'playing field': 'tiles', 'cemetery': 'tiles', 'vet clinic': 'tiles', 'dispensary': 'tiles',
  'community hall': 'gables', 'orphanage': 'gables', "women's hostel": 'gables', 'nursery': 'gables', 'childcare': 'gables', 'hotel': 'gables', 'jetty and boatyard': 'gables',
  'library': 'pediment', 'court and sub-jail': 'pediment', 'bank': 'pediment', 'district office': 'pediment', 'post office': 'pediment', 'pool, gym and indoor hall': 'barrel', 'botanical garden': 'gables',
};
const SHEET = ['#8FA6B4', '#B9BDB8', '#9E5A48', '#6F8F7C', '#C2A36A'], TILE = ['#C25A3E', '#A8463A', '#C9743E', '#8E4650'], STONE = ['#E6DCC4', '#D9CBB0', '#EFE7D6', '#C9BBA6'];
// a flat outline in x and y, given depth along z from z0
function prism(pts, z0, depth, col, o) {
  const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
  const m = geoPart(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), col, o); m.position.z = z0; return nocol(m);
}
export function roofline(type, b, seed = 1) {
  const g = new THREE.Group(), kind = ROOFLINE[type]; g.name = 'roofline:' + type;
  if (!kind || b.roof === 'gable') return g;
  const r = rng(childSeed(seed, 'roofline:' + type)), W = b.x1 - b.x0, D = b.z1 - b.z0, y = b.floors * b.FH + (b.facade?.attic || 0.2) - 0.05;
  const zBack = b.z0 + 0.2, run = D - 0.9, sheet = r.pick(SHEET), tile = r.pick(TILE), stone = r.pick(STONE);
  if (kind === 'barrel' || kind === 'saw' || kind === 'gables') {
    const span = kind === 'gables' ? r.range(3.2, 4.4) : r.range(4.4, 7), n = Math.max(1, Math.round((W - 0.4) / span)), bw = (W - 0.4) / n;
    const rise = Math.min(kind === 'gables' ? 1.9 : 2.1, bw * (kind === 'barrel' ? r.range(0.26, 0.36) : kind === 'saw' ? r.range(0.3, 0.4) : r.range(0.38, 0.5)));
    for (let i = 0; i < n; i++) {
      const a = b.x0 + 0.2 + i * bw, mid = a + bw / 2;
      if (kind === 'barrel') {
        const arc = k => Array.from({ length: 13 }, (_, j) => [mid - Math.cos(j / 12 * Math.PI) * bw / 2 * k, y + Math.sin(j / 12 * Math.PI) * rise * k]);
        g.add(prism(arc(1), zBack, run, sheet, M), prism(arc(0.8), zBack + run, 0.06, stone, P));           // the end wall under the vault
        for (const q of [-0.25, 0, 0.25]) g.add(nocol(at(box(0.1, rise * 0.72, 0.05, '#4E5559', M), mid + q * bw, y + rise * 0.36, zBack + run + 0.08)));
      } else if (kind === 'saw') {
        g.add(prism([[a, y], [a, y + rise], [a + bw, y]], zBack, run, sheet, M));
        g.add(nocol(at(box(0.06, rise * 0.7, run - 0.8, '#BFE0EC', { mat: 'glass' }), a - 0.03, y + rise * 0.48, zBack + run / 2)));   // the north lights
        g.add(prism([[a, y], [a, y + rise], [a + bw, y]], zBack + run, 0.06, stone, P));
      } else {
        g.add(prism([[a, y], [mid, y + rise], [a + bw, y]], zBack, run, tile, { mat: 'clay' }), prism([[a + 0.28, y], [mid, y + rise - 0.22], [a + bw - 0.28, y]], zBack + run, 0.06, stone, P));
        g.add(nocol(at(disc(Math.min(0.3, rise * 0.18), 0.05, '#2E3A44'), mid, y + rise * 0.38, zBack + run + 0.08)));
      }
    }
  } else if (kind === 'tiles') {                                          // a tiled roof, its ridge along the front
    const rise = Math.min(3.6, run * r.range(0.32, 0.42)), over = 0.3, half = run / 2 + over, zc = zBack + run / 2;
    const m = prism([[-half, y], [0, y + rise], [half, y]], 0, W + 0.5, tile, { mat: 'clay' });
    m.rotation.y = Math.PI / 2; m.position.set(b.x0 - 0.25, 0, zc); g.add(m);
    g.add(nocol(at(box(W + 0.6, 0.14, 0.16, stone, P), (b.x0 + b.x1) / 2, y + rise + 0.02, zc)));
    for (let k = 0, n = r.int(1, 3); k < n; k++) g.add(nocol(at(box(0.4, 1.1, 0.4, tile, { mat: 'brick' }), b.x0 + W * (k + 0.7) / (n + 0.6), y + rise * 0.75, zc - run * 0.2)));
  } else {                                                                // a stone front: a wide triangle over the middle, finials at its ends
    const half = Math.min(W * r.range(0.28, 0.4), 6.5), rise = half * r.range(0.32, 0.42), cx = (b.x0 + b.x1) / 2, z = b.z1 - 0.2;
    g.add(prism([[cx - half, y], [cx, y + rise], [cx + half, y]], z, 0.3, stone, C), prism([[cx - half * 0.72, y + 0.18], [cx, y + rise * 0.76], [cx + half * 0.72, y + 0.18]], z + 0.31, 0.05, tile, P));
    g.add(nocol(at(box(half * 2 + 0.4, 0.2, 0.46, stone, C), cx, y + 0.02, z + 0.16)));
    for (const s of [-1, 0, 1]) g.add(nocol(at(ball(0.22, stone, C), cx + s * half, y + (s ? 0.28 : rise + 0.2), z + 0.15)));
  }
  return g;
}

export function landmarks(type, b, seed = 1) {
  const g = new THREE.Group(), list = LANDMARKS[type]; g.name = 'landmarks:' + type;
  g.add(roofline(type, b, seed));
  if (!list) return g;
  const r = rng(childSeed(seed, 'landmarks:' + type)), doors = streetDoors(b), [dx, , dz] = doors[0] || [(b.x0 + b.x1) / 2, 0, b.z1];
  const front = Math.max(dz, b.z1) + 0.14, cx = (b.x0 + b.x1) / 2;
  // clear places along the front: the wider side of the door first, then the other; never across a door
  const mid = (a, c) => (a + c) / 2, left = [b.x0, dx - 2.4], right = [dx + 2.4, b.x1];
  const sides = (left[1] - left[0] >= right[1] - right[0] ? [left, right] : [right, left]);
  const side = n => { const [a, c] = sides[n % 2]; return c - a >= 3 ? mid(a, c) : mid(...sides[0]) + (n % 2 ? 1 : 0) * (sides[0][1] - sides[0][0]) / 3; };
  // a roof piece stands clear of the parapet (flat roof) or just over the eaves (a pitched one), at the front edge
  const eave = b.floors * b.FH, top = eave + ((b.roof || 'flat') === 'gable' ? 0.35 : Math.max(0.9, b.facade?.attic || 0));
  const k = { r, cx, door: dx, x0: b.x0, x1: b.x1, front, eave, top, roofZ: b.z1 - 0.15, side };
  for (const id of list) {
    const big = ROOF[id];
    if (!big) { MAKE[id](g, k); continue; }
    const sub = new THREE.Group(); MAKE[id](sub, k);                  // grown about its own foot, so it reads from the far kerb
    sub.scale.setScalar(big); sub.position.set((1 - big) * (id === 'watchtower' ? b.x1 - 1.3 : ASIDE.has(id) ? b.x0 + 1.3 : cx), (1 - big) * top, (1 - big) * k.roofZ); g.add(sub);
  }
  g.userData.landmarks = list;
  return g;
}
