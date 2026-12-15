// Plan 21 C1 (research/open-world/21-pillar-lift.md, pillars 13 and 17): the civic face of a kit A building, so a clinic
// reads apart from a bank from across the street. Every type gets four things at its street door:
//   - a name board over the door, in the scripts its owner and year would paint (signs.js scriptsFor), big enough to
//     read at 30 m (the main line's letters at least 0.15 m: about 1/200 of the distance);
//   - a colour band along the front at the parapet and the plinth (the colour the department paints its buildings);
//   - a porch: a portico on columns (courts, hospitals, councils), a flat slab canopy, an arch gate or none;
//   - a mark you see before you read: the red cross lamp, the blue police lamp, the red letter box, the town's flag on a pole,
//     a radio mast, the scales, a green cross.
// No two types share all of (band, porch, mark, board look): the blind test (tests/civic-face.mjs) checks that, and that
// every board sits over a street door and every porch leaves the door clear.
//
//   FACE[type]               { owner, year, name: { en, hi, mr }, band, porch, mark }
//   faceOf(type)             the row, with look and scripts filled in
//   buildFace(type, b)       a THREE.Group in the building's own frame (front +z, as buildings.js), to add before baking
import * as THREE from 'three';
import { box, cyl, at } from './parts.js';
import { board, scriptsFor } from './signs.js';
import { streetDoors, cabinH, frontOpenings } from './kits/buildings.js';
import { rng, childSeed } from './seed.js';
import { skylineTaken } from './landmarks.js';

const N = en => ({ en });
export const FACE = {
  'library':            { owner: 'municipal', year: 1962, name: N('Municipal Library'), band: '#2E6B4F', porch: 'portico', mark: 'lamp' },
  'municipal council':  { owner: 'municipal', year: 1958, name: N('Municipal Council'), band: '#8A5A2B', porch: 'portico', mark: 'flag' },
  'post office':        { owner: 'central', year: 1971, name: N('Post Office'), band: '#B3262B', porch: 'canopy', mark: 'letterbox' },
  'district office':      { owner: 'state', year: 1964, name: N('District Office'), band: '#8A5A2B', porch: 'canopy', mark: 'flag' },
  'utility offices':    { owner: 'state', year: 1979, name: N('Electricity & Water Office'), band: '#6B7480', porch: 'canopy', mark: 'meter' },
  'office block':       { owner: 'private', year: 1988, name: N('Central Complex'), band: '#3B4A5A', porch: 'canopy', mark: 'none' },
  'telephone exchange': { owner: 'central', year: 1975, name: N('Telephone Exchange'), band: '#D8A21E', porch: 'canopy', mark: 'mast' },
  'dispensary':         { owner: 'municipal', year: 1966, name: N('Municipal Dispensary'), band: '#2B5FA8', porch: 'canopy', mark: 'redcross' },
  'health centre':      { owner: 'state', year: 1972, name: N('Primary Health Centre'), band: '#2B5FA8', porch: 'portico', mark: 'redcross' },
  'nursing home':       { owner: 'private', year: 1984, name: N('Town Nursing Home'), band: '#3C8C8C', porch: 'canopy', mark: 'redcross' },
  'hospital':           { owner: 'state', year: 1961, name: N('Rural Hospital'), band: '#2B5FA8', porch: 'drive', mark: 'redcross' },
  'vet clinic':         { owner: 'state', year: 1976, name: N('Veterinary Dispensary'), band: '#4C7A2E', porch: 'canopy', mark: 'greencross' },
  'police outpost':     { owner: 'state', year: 1981, name: N('Police Outpost'), band: '#2A3A7A', porch: 'none', mark: 'bluelamp' },
  'police station':     { owner: 'state', year: 1959, name: N('Police Station'), band: '#2A3A7A', porch: 'portico', mark: 'bluelamp' },
  'court and sub-jail': { owner: 'state', year: 1938, name: N('Civil Court & Sub-Jail'), band: '#6E2430', porch: 'portico', mark: 'scales' },
  'old age home':       { owner: 'private', year: 1983, name: N('Elder Care Home'), band: '#C77A2E', porch: 'arch', mark: 'none' },
  'orphanage':          { owner: 'private', year: 1952, name: N('Children\'s Home'), band: '#D9822B', porch: 'arch', mark: 'flag' },
  "women's hostel":     { owner: 'private', year: 1977, name: N("Working Women's Hostel"), band: '#9A4F7A', porch: 'arch', mark: 'none' },
  // 35: the rest of the corridor buildings (world/kits/public.js): schools behind an arch gate, the flag over the state's
  'ward reading room':  { owner: 'municipal', year: 1968, name: N('Ward Reading Room'), band: '#2E6B4F', porch: 'canopy', mark: 'lamp' },
  'coaching centre':    { owner: 'private', year: 1996, name: N('Bright Future Classes'), band: '#E0A21E', porch: 'canopy', mark: 'none' },
  'childcare':          { owner: 'municipal', year: 1985, name: N('Ward Childcare Centre'), band: '#E07B9A', porch: 'none', mark: 'none' },
  'nursery':            { owner: 'private', year: 1990, name: N('Little Steps Nursery'), band: '#7FB3D5', porch: 'canopy', mark: 'none' },
  'primary school':     { owner: 'municipal', year: 1955, name: N('Municipal Primary School'), band: '#B5452B', porch: 'arch', mark: 'flag' },
  'secondary school':   { owner: 'state', year: 1962, name: N('Government High School'), band: '#7A3B2E', porch: 'arch', mark: 'flag' },
  'college':            { owner: 'private', year: 1971, name: N('Arts, Science & Commerce College'), band: '#5A2E6E', porch: 'portico', mark: 'flag' },
  'ITI':                { owner: 'state', year: 1980, name: N('Industrial Training Institute'), band: '#4A5A2A', porch: 'canopy', mark: 'none' },
  'bank':               { owner: 'private', year: 1974, name: N('Town Co-operative Bank'), band: '#1F5F8B', porch: 'canopy', mark: 'none' },
  'hotel':              { owner: 'private', year: 1987, name: N('Hotel Station View'), band: '#8B2E5A', porch: 'canopy', mark: 'none' },
  // Buildings r1: the facilities that were a shed or a plain block, each its own face (tests/civic-face.mjs: none alike)
  'cinema':             { owner: 'private', year: 1968, name: N('Picture Palace'), band: '#B3122E', porch: 'canopy', mark: 'lamp' },
  'community hall':     { owner: 'municipal', year: 1974, name: N('Ward Community Hall'), band: '#6B8E23', porch: 'arch', mark: 'none' },
  'pool, gym and indoor hall': { owner: 'municipal', year: 1986, name: N('Municipal Sports Complex'), band: '#1E7FA8', porch: 'portico', mark: 'none' },
  'stadium':            { owner: 'state', year: 1979, name: N('District Stadium'), band: '#2E7D32', porch: 'drive', mark: 'flag' },
  'playing field':      { owner: 'municipal', year: 1963, name: N('Ward Ground Pavilion'), band: '#7CB342', porch: 'none', mark: 'none' },
  'common':             { owner: 'municipal', year: 1931, name: N('Town Common'), band: '#8D6E63', porch: 'none', mark: 'lamp' },
  'botanical garden':   { owner: 'state', year: 1948, name: N('Botanical Garden'), band: '#558B2F', porch: 'arch', mark: 'none' },
  'fire station':       { owner: 'municipal', year: 1958, name: N('Fire Station'), band: '#C62828', porch: 'none', mark: 'meter' },
  'railway station':    { owner: 'central', year: 1912, name: N('Railway Station'), band: '#F2B705', porch: 'drive', mark: 'none' },
  'bus stand':          { owner: 'state', year: 1966, name: N('Bus Stand'), band: '#E65100', porch: 'canopy', mark: 'none' },
  'interstate bus stand': { owner: 'state', year: 1989, name: N('Interstate Bus Terminal'), band: '#BF360C', porch: 'drive', mark: 'none' },
  'bus depot':          { owner: 'state', year: 1964, name: N('Bus Depot'), band: '#A1887F', porch: 'none', mark: 'none' },
  'tram depot':         { owner: 'municipal', year: 1927, name: N('Tram Depot'), band: '#455A64', porch: 'none', mark: 'meter' },
  'goods yard':         { owner: 'central', year: 1921, name: N('Goods Shed'), band: '#795548', porch: 'none', mark: 'none' },
  'jetty and boatyard': { owner: 'private', year: 1939, name: N('Jetty & Boatyard'), band: '#00695C', porch: 'canopy', mark: 'none' },
  'industrial estate':  { owner: 'state', year: 1972, name: N('Industrial Estate'), band: '#5D4037', porch: 'canopy', mark: 'meter' },
  'wholesale market and cold storage': { owner: 'municipal', year: 1969, name: N('Wholesale Market'), band: '#F9A825', porch: 'canopy', mark: 'none' },
  'slaughterhouse':     { owner: 'municipal', year: 1946, name: N('Municipal Slaughterhouse'), band: '#8E2B2B', porch: 'none', mark: 'none' },
  'fish landing':       { owner: 'municipal', year: 1953, name: N('Fish Landing'), band: '#0277BD', porch: 'none', mark: 'none' },
  'laundry yard':       { owner: 'municipal', year: 1937, name: N('Laundry Yard'), band: '#4FC3F7', porch: 'none', mark: 'none' },
  'dump and recycling yard': { owner: 'municipal', year: 1981, name: N('Recycling Yard'), band: '#616161', porch: 'none', mark: 'none' },
  'water works':        { owner: 'municipal', year: 1934, name: N('Water Works'), band: '#0288D1', porch: 'portico', mark: 'meter' },
  'sewage treatment plant': { owner: 'municipal', year: 1991, name: N('Sewage Treatment Plant'), band: '#6D6E3A', porch: 'none', mark: 'meter' },
  'sewage pumping station': { owner: 'municipal', year: 1988, name: N('Sewage Pumping Station'), band: '#9A7B2D', porch: 'none', mark: 'meter' },
  'substation':         { owner: 'state', year: 1967, name: N('Electricity Substation'), band: '#FBC02D', porch: 'none', mark: 'meter' },
  'petrol pump':        { owner: 'private', year: 1977, name: N('Filling Station'), band: '#D84315', porch: 'drive', mark: 'none' },
  'cremation ground':   { owner: 'municipal', year: 1929, name: N('Cremation Ground'), band: '#5D5D5D', porch: 'arch', mark: 'none' },
  'cemetery':           { owner: 'private', year: 1908, name: N('Cemetery'), band: '#37474F', porch: 'arch', mark: 'none' },
  'hill shrine':        { owner: 'private', year: 1890, name: N('Hill Shrine'), band: '#E64A19', porch: 'arch', mark: 'lamp' },
};
export const LOOK_OF = { central: 'central', state: 'state', municipal: 'municipal', private: 'private' };
export function faceOf(type) {
  const F = FACE[type]; if (!F) return null;
  return { ...F, look: LOOK_OF[F.owner], scripts: scriptsFor(F) };
}

// What stands on the roof of a works, so it is told from the next shed across the road: the thing that place has to
// raise above its own wall (a water works its tank, a fire station the tower its hoses dry in).
const CROWN = {
  'water works': 'tank', 'sewage treatment plant': 'vents', 'sewage pumping station': 'vents', 'substation': 'insulators',
  'industrial estate': 'chimney', 'cremation ground': 'chimney', 'slaughterhouse': 'louvres', 'wholesale market and cold storage': 'coolers',
  'laundry yard': 'washing', 'fire station': 'hosetower', 'goods yard': 'crane', 'jetty and boatyard': 'crane',
  'bus depot': 'clock', 'tram depot': 'clock', 'fish landing': 'fish', 'dump and recycling yard': 'bales',
};
const RISE = 2.4;   // how far its foot is held above the eaves, to clear a pitched or saw-tooth roof
function crown(kind, r, band) {
  const g = new THREE.Group(); g.name = 'crown:' + kind;
  const B = (w, h, d, c, mat, x, y, z = 0) => { const o = nocol(at(box(w, h, d, c, { mat }), x, y, z)); g.add(o); return o; };
  const C = (r0, r1, h, c, mat, x, y, z = 0) => { const o = nocol(at(cyl(r0, r1, h, c, { mat }), x, y, z)); g.add(o); return o; };
  const legs = (w, d, h) => { for (const a of [-1, 1]) for (const b of [-1, 1]) B(0.16, h, 0.16, '#4A5258', 'steel', a * w / 2, h / 2, b * d / 2); };
  if (kind === 'tank') {
    const R = r.range(1.3, 1.8), H = r.range(1.8, 2.4); legs(R * 1.4, R * 1.4, RISE + 0.6);
    C(R, R, H, r.pick(['#C9C2B4', '#B4C2C8', '#D6D0C2']), 'concrete', 0, RISE + 0.6 + H / 2); C(0.1, R + 0.1, 0.6, band, 'paint', 0, RISE + 0.9 + H);
    C(R + 0.04, R + 0.04, 0.28, band, 'paint', 0, RISE + 0.6 + H * 0.6);
  } else if (kind === 'vents') {
    for (let k = 0, n = r.int(3, 4); k < n; k++) { const x = (k - (n - 1) / 2) * 1.1, H = RISE + r.range(0.6, 2);
      C(0.22, 0.22, H, '#8E969A', 'steel', x, H / 2); C(0.34, 0.34, 0.2, band, 'paint', x, H + 0.1); }
    const run = C(0.18, 0.18, 4.6, band, 'paint', 0, RISE * 0.6); run.rotation.z = Math.PI / 2;
  } else if (kind === 'insulators') {
    for (const a of [-1, 1]) B(0.18, RISE + 2, 0.18, '#6F7478', 'steel', a * 2.2, (RISE + 2) / 2);
    B(4.8, 0.18, 0.18, '#6F7478', 'steel', 0, RISE + 2);
    for (let k = -1; k <= 1; k++) for (let d = 0; d < 4; d++) C(0.2 - d * 0.015, 0.2 - d * 0.015, 0.09, '#8A4B32', 'ceramic', k * 1.5, RISE + 1.75 - d * 0.17);
    for (let k = -1; k <= 1; k++) B(0.04, 0.9, 0.04, '#26282A', 'metal', k * 1.5, RISE + 0.65);
  } else if (kind === 'chimney') {
    const H = RISE + r.range(3.5, 5.5); C(0.42, 0.62, H, r.pick(['#A2573F', '#8C4A38', '#B5A58C']), 'brick', 0, H / 2);
    C(0.5, 0.5, 0.3, '#3A3A3A', 'metal', 0, H + 0.15); C(0.6, 0.62, 0.35, band, 'paint', 0, H * 0.8);
  } else if (kind === 'louvres') {
    B(4.4, 0.9, 1.6, '#C9BFA8', 'plaster', 0, RISE); for (let k = 0; k < 4; k++) B(4.2, 0.08, 0.1, '#3A3F42', 'metal', 0, RISE - 0.3 + k * 0.2, 0.83);
    B(4.8, 0.18, 2, band, 'tin', 0, RISE + 0.55); legs(4, 1.2, RISE - 0.45);
  } else if (kind === 'coolers') {
    for (let k = -1; k <= 1; k++) { B(1.5, 1.2, 1.2, '#D9DDDF', 'metal', k * 1.8, RISE + 0.6); const f = C(0.45, 0.45, 0.08, '#2E3A44', 'metal', k * 1.8, RISE + 0.6, 0.64); f.rotation.x = Math.PI / 2; }
    B(5.4, 0.14, 1.4, '#6F7478', 'steel', 0, RISE - 0.07); legs(5, 1, RISE - 0.14);
  } else if (kind === 'washing') {
    for (const a of [-1, 1]) B(0.1, RISE + 1.4, 0.1, '#7A5A3A', 'wood', a * 3, (RISE + 1.4) / 2);
    B(6, 0.03, 0.03, '#2B2B2B', 'metal', 0, RISE + 1.35);
    for (let x = -2.6; x < 2.5; x += r.range(0.75, 1.1)) { const h = r.range(0.7, 1.3); B(r.range(0.45, 0.8), h, 0.03, r.pick(['#F4F1E6', '#C8553D', '#2F6E9E', '#E0A82E', '#6E4A8E', '#3C8C55']), 'fabric', x, RISE + 1.32 - h / 2); }
  } else if (kind === 'hosetower') {
    const H = RISE + 4; B(1.9, H, 1.9, '#B0392E', 'brick', 0, H / 2); B(2.2, 0.22, 2.2, '#E4DED0', 'concrete', 0, H + 0.11);
    for (const y of [H - 0.8, H - 2.2]) B(0.7, 0.8, 0.06, '#2E3A44', 'glass', 0, y, 0.97); C(0.22, 0.22, 0.28, '#F2C641', 'metal', 0, H + 0.36);
  } else if (kind === 'crane') {
    const H = RISE + 2.6; B(0.35, H, 0.35, '#E0A82E', 'steel', 0, H / 2); B(5, 0.28, 0.28, '#E0A82E', 'steel', 1.6, H);
    B(0.9, 0.55, 0.55, '#3A3F42', 'metal', -1.1, H); B(0.04, 1.8, 0.04, '#26282A', 'metal', 3.7, H - 0.9); B(0.35, 0.35, 0.35, band, 'metal', 3.7, H - 1.95);
  } else if (kind === 'clock') {
    const H = RISE + 2.2; B(1.7, H, 1, '#D9D2C2', 'plaster', 0, H / 2); B(2, 0.35, 1.25, band, 'paint', 0, H + 0.17);
    const f = C(0.62, 0.62, 0.08, '#F6F4EE', 'paint', 0, H - 0.8, 0.55); f.rotation.x = Math.PI / 2;
    B(0.07, 0.46, 0.04, '#1E1E1E', 'metal', 0, H - 0.59, 0.61); B(0.34, 0.07, 0.04, '#1E1E1E', 'metal', 0.13, H - 0.8, 0.61);
  } else if (kind === 'fish') {
    legs(2.4, 0.2, RISE); const body = C(0.75, 0.75, 0.22, band, 'paint', -0.3, RISE + 0.75); body.rotation.x = Math.PI / 2; body.scale.x = 1.8;
    const tail = B(0.8, 0.8, 0.18, band, 'paint', 1.35, RISE + 0.75); tail.rotation.z = Math.PI / 4;
    B(0.18, 0.18, 0.04, '#F6F4EE', 'paint', -1.1, RISE + 0.95, 0.15);
  } else if (kind === 'bales') {
    B(5.4, 0.14, 1.3, '#6F7478', 'steel', 0, RISE - 0.07); legs(5, 1, RISE - 0.14);
    for (let k = -2; k <= 2; k++) for (let h = 0, n = r.int(1, 3); h < n; h++) B(0.95, 0.6, 0.9, r.pick(['#B9A27A', '#7E9AA8', '#A8584A', '#6E8A5A', '#C9C2B4']), 'cardboard', k * 1.02, RISE + 0.3 + h * 0.62);
  }
  return g;
}

// The entry bay: the front's skyline over the street door, in the manner of the year it was built, so two civic fronts
// on one street stop reading as the same box from 30 m. Built before the forties: a cornice all along and a stepped gable
// over the door; the fifties and sixties: the stair bay carried up as a tower with fins; later: the parapet stepped up
// in tiers. All of it stands on the parapet, above the board and the band, so nothing at the door changes.
const ERA = y => y < 1945 ? 'gable' : y < 1970 ? 'tower' : 'tiers';
function entryBay(g, F, b, dx, front, top, W, cx) {
  const eave = top + Math.max(0.9, b.facade?.attic || 0), bw = Math.min(W - 1, 5.2), x = Math.max(cx - W / 2 + bw / 2 + 0.3, Math.min(cx + W / 2 - bw / 2 - 0.3, dx));
  const wall = b.facade?.a || '#D9D2C2', z = front - 0.2, era = ERA(F.year);
  const B = (w, h, d, c, mat, y, zz = z) => g.add(nocol(at(box(w, h, d, c, { mat }), x, y, zz)));
  if (era === 'gable') {
    g.add(nocol(at(box(W + 0.6, 0.22, 0.6, '#E4DED0', { mat: 'concrete' }), cx, eave + 0.11, front + 0.1)));   // the cornice, the whole front
    for (let k = 0, n = 3; k < n; k++) B(bw * (1 - k * 0.28), 0.75, 0.42, k === n - 1 ? F.band : wall, k === n - 1 ? 'paint' : 'plaster', eave + 0.22 + 0.375 + k * 0.75);
    B(0.5, 0.5, 0.1, '#F6F4EE', 'paint', eave + 1.0, z + 0.26);                                                // a roundel with the year
  } else if (era === 'tower') {
    const h = 3.2; B(bw * 0.62, h, 0.6, wall, 'plaster', eave + h / 2);
    for (let k = -1; k <= 1; k++) g.add(nocol(at(box(0.16, h + 0.4, 0.5, '#E8E2D4', { mat: 'concrete' }), x + k * bw * 0.2, eave + (h + 0.4) / 2, z + 0.32)));
    B(bw * 0.62 + 0.3, 0.3, 0.8, F.band, 'paint', eave + h + 0.15);
  } else {
    for (let k = 0; k < 3; k++) B(bw * (1 - k * 0.3), 0.55, 0.36, k === 2 ? F.band : wall, k === 2 ? 'paint' : 'plaster', eave + 0.275 + k * 0.55);
  }
}

// The stair cabin (buildings.js flatRoof builds it, cabinH tall): on a public building its lid is edged in the band, a
// slit over the stair window looks to the street, and the water tank stands on it (when the roof has none of its own)
const TANK = { h: 1.2, of: 0.3 };   // the tank's height (m), its radius as a share of the cabin's narrower side
function stairCabin(g, F, b) {
  const c = b.cols?.find(q => q.type === 'core'); if (!c) return;
  const lobby = Math.min(4.2, b.D * 0.42), x0 = c.x0 - 0.12, x1 = c.x1 + 0.12, z0 = b.z0 - 0.12, z1 = b.z1 - lobby + 0.12;
  const base = b.floors * b.FH, h = cabinH(b), w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rim = 0.25;
  g.add(nocol(at(box(w + 0.3, rim, d + 0.3, F.band, { mat: 'paint' }), cx, base + h + rim / 2, cz)));
  g.add(nocol(at(box(0.35, Math.min(1.2, h - 1.2), 0.05, '#2A3036', { mat: 'glass' }), cx, base + h - 0.9, z1 + 0.03)));   // a slit to the street
  const r = Math.min(w, d) * TANK.of;
  if (r > 0.4 && !b.facade?.tank) g.add(nocol(at(cyl(r, r, TANK.h, '#22262A', { mat: 'plastic' }), cx, base + h + rim + TANK.h / 2, cz)));
}

// The screen over the entrance: from the fifties on a public front carries its stair and entrance bay up as a framed
// concrete grille (jaali) standing off the wall, from over the name board to the parapet: the one part of the front that
// steps forward, so the long box reads as a front with a middle from across the street. The windows behind show through
// its cells. Only where nothing hangs over the board (a cross, a lamp, the scales) and there are two floors or more
const SCREEN = { off: 0.7, cell: 0.42, bar: 0.07, fin: 0.28, min: 2.4 };
function entryScreen(g, F, b, dx, front, top, W, cx, y0) {
  if (F.year < 1945 || b.floors < 2 || ['redcross', 'greencross', 'lamp', 'bluelamp', 'scales'].includes(F.mark)) return;
  const y1 = top + Math.min(0.6, b.facade?.attic || 0.6), h = y1 - y0; if (h < SCREEN.min) return;
  const bw = Math.min(W - 1, 4.6), x = Math.max(cx - W / 2 + bw / 2 + 0.3, Math.min(cx + W / 2 - bw / 2 - 0.3, dx)), z = front + SCREEN.off;
  const frame = '#E4DED0', B = (w, hh, d, c, xx, y, zz = z) => g.add(nocol(at(box(w, hh, d, c, { mat: 'concrete' }), xx, y, zz)));
  for (const s of [-1, 1]) B(SCREEN.fin, h + 0.3, SCREEN.off + 0.25, frame, x + s * (bw / 2 + SCREEN.fin / 2), y0 + (h + 0.3) / 2 - 0.15, front + (SCREEN.off + 0.25) / 2);
  B(bw + 2 * SCREEN.fin, 0.3, SCREEN.off + 0.35, F.band, x, y1 + 0.15, front + (SCREEN.off + 0.35) / 2);   // its lid in the band
  const nx = Math.max(2, Math.round(bw / SCREEN.cell)), ny = Math.max(2, Math.round(h / SCREEN.cell));
  for (let i = 1; i < nx; i++) B(SCREEN.bar, h, 0.12, frame, x - bw / 2 + bw * i / nx, y0 + h / 2);
  for (let j = 0; j <= ny; j++) B(bw, SCREEN.bar, 0.12, frame, x, y0 + h * j / ny);
}

// The street shade (chajja): from the fifties a public front runs a thin concrete sunshade along its whole length over the
// ground floor's windows, its lip in the band, broken only where the porch stands. Its shadow line splits the front into
// a base and the floors over it, which is what reads first from across the street
const SHADE = { d: 0.9, t: 0.12, lip: 0.22 };
function streetShade(g, F, b, front, W, cx, py, gap) {
  if (F.year < 1945 || b.floors < 2) return;
  const x0 = cx - W / 2 - 0.15, x1 = cx + W / 2 + 0.15, segs = gap ? [[x0, gap[0]], [gap[1], x1]] : [[x0, x1]];
  for (const [a, c] of segs) { const w = c - a; if (w < 1.2) continue;
    g.add(nocol(at(box(w, SHADE.t, SHADE.d, '#E4DED0', { mat: 'concrete' }), (a + c) / 2, py, front + SHADE.d / 2)));
    g.add(nocol(at(box(w, SHADE.lip, 0.08, F.band, { mat: 'paint' }), (a + c) / 2, py + SHADE.t / 2 - SHADE.lip / 2 + 0.04, front + SHADE.d))); }
}

const MAIN_H = 0.5, LINE_H = 0.3;                          // the board: its first line, then each other line (m)
const nocol = o => { o.userData.phys = 'none'; o.userData.noCollide = true; return o; };

// The end bays: from the fifties a long public front is told in three, its two end bays carried up past the parapet as
// framed piers (deep fins from the first floor up and a raised attic capped in the band), so from across the street it
// reads as two ends and an entrance, not one long box. A pier stands only on solid wall, never over a window; a side the
// entrance stands in is left to the entry bay.
const ENDS = { min: 16, bay: 3.6, rise: 0.8, fin: 0.3, finD: 0.9, cap: 0.18, share: 0.3 };   // m of front it takes, a bay's wanted width, m the attic rises, fin size, cap depth, most of the front a bay takes
function endBays(g, F, b, dx, front, top, W, py) {
  if (F.year < 1945 || b.floors < 2 || W < ENDS.min) return;
  const eave = top + Math.max(0.9, b.facade?.attic || 0), wall = b.facade?.a || '#D9D2C2', z = front - 0.14, open = frontOpenings(b);
  const clear = x => !open.some(([a, c]) => x > a - ENDS.fin / 2 - 0.1 && x < c + ENDS.fin / 2 + 0.1);
  // the solid wall nearest the wanted width, between 2 m and the share of the front
  const edge = (from, dir) => { for (let k = 0; k <= 40; k++) for (const s of [1, -1]) { const w = ENDS.bay + s * k * 0.1; if (w >= 2 && w <= W * ENDS.share && clear(from + dir * w)) return from + dir * w; } return null; };
  for (const dir of [1, -1]) {
    const o = dir > 0 ? b.x0 : b.x1, e = edge(o, dir); if (e == null) continue;
    const a = Math.min(o, e), c = Math.max(o, e), w = c - a, x = (a + c) / 2; if (dx > a - 1 && dx < c + 1) continue;
    g.add(nocol(at(box(w + 0.2, ENDS.rise, 0.35, wall, { mat: 'plaster' }), x, eave + ENDS.rise / 2, z + 0.12)));
    g.add(nocol(at(box(w + 0.2 + 2 * ENDS.fin, ENDS.cap, ENDS.finD + 0.1, F.band, { mat: 'paint' }), x, eave + ENDS.rise + ENDS.cap / 2, z + ENDS.finD / 2)));
    const y0 = py + 0.2, h = eave + ENDS.rise - y0;
    for (const p of [a - ENDS.fin / 2 + 0.06, c + ENDS.fin / 2 - 0.06]) g.add(nocol(at(box(ENDS.fin, h, ENDS.finD, '#E4DED0', { mat: 'concrete' }), p, y0 + h / 2, z + ENDS.finD / 2)));
  }
}

export function buildFace(type, b, town = 'town') {
  const F = faceOf(type), g = new THREE.Group(); g.name = 'civic:' + type;
  if (!F) return g;
  g.userData.face = { type, band: F.band, porch: F.porch, mark: F.mark, look: F.look, scripts: F.scripts };
  const doors = streetDoors(b), [dx, , dz] = doors[0] || [(b.x0 + b.x1) / 2, 0, b.z1];
  const front = Math.max(dz, b.z1) + 0.14, top = b.floors * b.FH, W = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2;
  // the band: a painted strip at the parapet and one at the plinth, the full front
  g.add(at(box(W + 0.3, 0.45, 0.06, F.band, { mat: 'paint' }), cx, top - 0.35, front + 0.03));
  g.add(nocol(at(box(W + 0.3, 0.35, 0.05, F.band, { mat: 'paint' }), cx, 0.18, front + 0.03)));
  // the porch over the main door
  const pw = 3.4, pd = F.porch === 'drive' ? 5.5 : F.porch === 'portico' ? 3 : 1.6, py = Math.min(b.FH - 0.35, 3.1);
  if (F.porch === 'portico' || F.porch === 'drive') {
    const w = F.porch === 'drive' ? 6.4 : pw;
    g.add(at(box(w, 0.25, pd, '#E8E2D4', { mat: 'concrete' }), dx, py, front + pd / 2));
    g.add(at(box(w + 0.2, 0.4, 0.12, F.band, { mat: 'paint' }), dx, py + 0.3, front + pd));   // the band again on its fascia
    for (const s of [-1, 1]) g.add(at(cyl(0.2, 0.22, py - 0.12, '#EFEAE0', { mat: 'plaster' }), dx + s * (w / 2 - 0.3), (py - 0.12) / 2, front + pd - 0.3));
    for (let k = 0; k < 2; k++) g.add(nocol(at(box(w, 0.15, 0.35, '#B9B2A4', { mat: 'concrete', noStep: false }), dx, 0.075 + k * 0.15 - 0.15, front + pd + 0.2 - k * 0.35)));
  } else if (F.porch === 'canopy') {
    g.add(at(box(pw, 0.12, pd, '#D9D3C6', { mat: 'concrete' }), dx, py, front + pd / 2));
    g.add(nocol(at(box(pw, 0.22, 0.08, F.band, { mat: 'paint' }), dx, py + 0.02, front + pd)));
  } else if (F.porch === 'arch') {
    const gz = front + 2.2;                                // a painted gate arch on the walk
    for (const s of [-1, 1]) g.add(at(box(0.35, 2.7, 0.35, '#E6DDCB', { mat: 'plaster' }), dx + s * 1.6, 1.35, gz));
    g.add(at(box(3.55, 0.45, 0.35, F.band, { mat: 'paint' }), dx, 2.92, gz));
  }
  if (b.roof === 'flat' && b.style === 'brutalist') { const pwd = F.porch === 'drive' ? 6.4 : F.porch === 'portico' || F.porch === 'canopy' ? pw : 0;
    streetShade(g, F, b, front, W, cx, py, pwd ? [dx - pwd / 2 - 0.1, dx + pwd / 2 + 0.1] : null); endBays(g, F, b, dx, front, top, W, py); }
  // the name board over the door (on the porch's fascia for a portico; on the arch for an arch gate)
  const lines = F.scripts.filter(s => F.name[s]).map(s => [s, F.name[s]]);
  const bh = MAIN_H + LINE_H * (lines.length - 1), bw = Math.min(W - 0.4, Math.max(3.2, 1.2 + 0.32 * Math.max(...lines.map(([, t]) => t.length))));
  const nb = nocol(board(lines, { look: F.look, w: bw, h: bh, px: 256 }));
  // never lower than just over the porch: on a one-storey front it stands up past the parapet instead of hiding under the canopy
  const by = F.porch === 'arch' ? 3.15 + bh / 2 : Math.max(py + 0.2 + bh / 2, Math.min(top - 0.7 - bh / 2, py + 0.45 + bh / 2));
  const bz = F.porch === 'arch' ? front + 2.2 + 0.19 : (F.porch === 'portico' || F.porch === 'drive') ? front + pd + 0.08 : front + 0.09;
  nb.position.set(dx, by, bz); nb.name = 'nameboard'; nb.userData.mainH = MAIN_H; nb.userData.lines = lines; g.add(nb);
  // the mark
  const side = dx + (dx > cx ? -2.4 : 2.4);
  if (F.mark === 'redcross' || F.mark === 'greencross') {
    const c = F.mark === 'redcross' ? '#D42A2A' : '#2E8B3E', y = by + bh / 2 + 0.6, z = bz + 0.04;
    g.add(nocol(at(box(0.9, 0.9, 0.05, '#F6F4EE', { mat: 'paint' }), dx, y, z)));
    g.add(nocol(at(box(0.7, 0.22, 0.06, c, { mat: 'paint', glow: 0.4 }), dx, y, z + 0.01)), nocol(at(box(0.22, 0.7, 0.06, c, { mat: 'paint', glow: 0.4 }), dx, y, z + 0.01)));
  } else if (F.mark === 'bluelamp' || F.mark === 'lamp') {
    const c = F.mark === 'bluelamp' ? '#2E5BFF' : '#F4E3A1';
    g.add(at(cyl(0.05, 0.05, 1.0, '#2B2B2B', { mat: 'metal' }), dx, by + bh / 2 + 0.5, bz));
    g.add(nocol(at(box(0.3, 0.38, 0.3, c, { mat: 'glass', glow: 0.8 }), dx, by + bh / 2 + 1.15, bz)));
    if (F.mark === 'bluelamp') g.add(nocol(at(box(0.32, 0.1, 0.32, '#C42020', { mat: 'paint' }), dx, by + bh / 2 + 0.95, bz)));
  } else if (F.mark === 'letterbox') {
    g.add(at(cyl(0.28, 0.3, 1.25, '#C2201F', { mat: 'paint' }), side, 0.62, front + 1.2));
    g.add(at(cyl(0.32, 0.32, 0.12, '#C2201F', { mat: 'paint' }), side, 1.3, front + 1.2));
  } else if (F.mark === 'flag') {
    const fx = cx, fz = front - 1.2, h = 5;                // a pole on the roof, the town's own flag
    const fr = rng(childSeed(town, 'flag')), hue = fr.range(0, 360), cols = [0, 1, 2].map(i => '#' + new THREE.Color().setHSL(((hue + i * fr.range(90, 150)) % 360) / 360, 0.65, i === 1 ? 0.88 : 0.42).getHexString());
    g.add(at(cyl(0.05, 0.06, h, '#D8D8D8', { mat: 'metal' }), fx, top + h / 2, fz));
    cols.forEach((c, i) => g.add(nocol(at(box(1.5, 0.33, 0.02, c, { mat: 'fabric' }), fx + 0.8, top + h - 0.25 - i * 0.33, fz))));
  } else if (F.mark === 'mast') {
    const fx = b.x1 - 1.5, fz = (b.z0 + b.z1) / 2, h = 12;  // the radio mast on the roof, red and white
    for (let k = 0; k < 6; k++) g.add(at(box(0.35, h / 6, 0.35, k % 2 ? '#F2F2F2' : '#C8322A', { mat: 'metal' }), fx, top + h / 12 + k * h / 6, fz));
  } else if (F.mark === 'scales') {
    const y = by + bh / 2 + 0.55;                          // a gilt pediment with the scales
    g.add(nocol(at(box(1.8, 0.7, 0.08, '#6E2430', { mat: 'paint' }), dx, y, bz)));
    g.add(nocol(at(box(1.0, 0.06, 0.1, '#D4AF37', { mat: 'metal' }), dx, y + 0.15, bz + 0.03)));
    for (const s of [-1, 1]) g.add(nocol(at(box(0.3, 0.05, 0.1, '#D4AF37', { mat: 'metal' }), dx + s * 0.45, y - 0.15, bz + 0.03)));
  } else if (F.mark === 'meter') {
    g.add(at(box(0.9, 1.3, 0.3, '#7D8590', { mat: 'metal' }), side, 0.9, front + 0.2));   // a meter cabinet with the board's yellow warning
    g.add(nocol(at(box(0.5, 0.3, 0.02, '#F2C641', { mat: 'paint' }), side, 1.2, front + 0.36)));
  }
  if (!skylineTaken(type) && b.roof !== 'gable') entryBay(g, F, b, dx, front, top, W, cx);
  if (b.roof === 'flat' && b.style === 'brutalist') entryScreen(g, F, b, dx, front, top, W, cx, by + bh / 2 + 0.25);
  if (b.roof === 'flat' && b.style === 'brutalist') stairCabin(g, F, b);
  if (CROWN[type]) {                                       // on the side of the roof away from the name board
    const c = crown(CROWN[type], rng(childSeed(town, 'crown:' + type)), F.band);
    c.position.set(cx + (dx > cx ? -1 : 1) * Math.max(0, W / 2 - 3.4), top, front - 1.4); g.add(c);
  }
  return g;
}
