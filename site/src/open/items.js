// Held things for the open world: the five goods the café sells, modelled in the world's toon parts (ink hulls, shared
// materials) at hand scale. One model per good: makeItem(id) -> { group, mouth, eaten(f), tilt(a), empty }.
//   group     origin = where the fingers close, +y up, +z is the end that goes to the mouth (a sandwich tip, a cup's lip side)
//   mouth     local point that touches the lips (moves back as a sandwich is eaten)
//   eaten(f)  0 whole .. 1 gone: bites shrink the sandwich and pastry, drop the level in a glass
//   tilt(a)   drinks: tip the cup toward the lips by a radians about its lip
//   left(f)   what is left to put away once f = 1 (paper wrapper, napkin, empty cup): returns true if something stays
// Sizes are metres: his hand is ~0.19 m, a sandwich half ~0.13 m, a coffee cup ~0.1 m.
import * as THREE from 'three';
import { box, cyl, ball, at, geoPart } from '../world/parts.js';
import { lathe, tube } from '../world/assets/kit.js';

const FOOD = { mat: 'food', ink: 0.0025 }, PAPER = { mat: 'paper', ink: 0.0025 }, GLZ = { mat: 'glaze', ink: 0.003 };
const E = (t, a, b) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);

// what each good is: the sim's eat table comes from GOODS.cafe, this adds the use: how many bites and how it is taken
export const ITEMS = {
  sandwich: { label: 'sandwich', verb: 'eat', bites: 4, hands: 1, blurb: 'filling, hunger' },
  pastry:   { label: 'pastry', verb: 'eat', bites: 3, hands: 1, blurb: 'sweet, a little hunger' },
  coffee:   { label: 'coffee', verb: 'drink', bites: 4, hands: 2, blurb: 'wakes you up' },
  tea:      { label: 'tea', verb: 'drink', bites: 4, hands: 1, blurb: 'warm, calm' },
  juice:    { label: 'juice', verb: 'drink', bites: 3, hands: 1, blurb: 'cool, a little of both' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// ---------------------------------------------------------------------------------------------------- sandwich
// a half sandwich cut corner to corner: a triangle of bread, cheese, tomato and leaf in a paper wrap round the back half
function sandwich() {
  const g = new THREE.Group(), body = new THREE.Group(), R = 0.07, base = -R / 2;          // the tip at +z, the cut base at -z
  let y = 0;
  for (const [h, col, r, o] of [[0.016, '#D9A35C', R, FOOD], [0.004, '#6FB04A', R * 1.04, FOOD], [0.006, '#E8433A', R * 0.97, FOOD], [0.005, '#F4D35E', R * 1.01, FOOD], [0.016, '#E4B26C', R, FOOD]]) {
    const m = geoPart(new THREE.CylinderGeometry(r, r, h, 3), col, o); m.position.y = y + h / 2; body.add(m); y += h;
  }
  const top = geoPart(new THREE.CylinderGeometry(R * 0.96, R * 0.96, 0.002, 3), '#C58A44', { mat: 'food', ink: false }); top.position.y = y + 0.001; body.add(top);
  body.position.z = 0; g.add(body);
  const wrap = new THREE.Group();                                                           // the paper: a band over the back half, a stripe on it
  wrap.add(at(box(0.118, 0.04, 0.05, '#FBF8E8', PAPER), 0, 0.02, base + 0.018));
  wrap.add(at(box(0.12, 0.01, 0.052, '#E0368F', { mat: 'paper', ink: false }), 0, 0.034, base + 0.018));
  g.add(wrap);
  const crumple = at(ball(0.026, '#FBF8E8', PAPER, 1, 0.9, 1.1), 0, 0.02, 0); crumple.visible = false; g.add(crumple);
  g.position.set(0, 0, 0); const it = { group: g, mouth: new THREE.Vector3(0, 0.02, R), left: true };
  const bodyZ0 = base;
  it.eaten = f => {
    const s = 1 - 0.72 * Math.min(f, 1);
    body.scale.set(1, 1, s); body.position.z = bodyZ0 * (1 - s) - 0 * s;                    // shrinks toward the cut base
    it.mouth.set(0, 0.02, bodyZ0 + (R - bodyZ0) * s);
    if (f >= 1) { body.visible = false; wrap.visible = false; crumple.visible = true; it.mouth.set(0, 0.02, 0.02); }
    else { body.visible = true; wrap.visible = true; crumple.visible = false; }
  };
  it.tilt = () => {};
  return it;
}

// ---------------------------------------------------------------------------------------------------- pastry
// a croissant: seven knobbly segments along a crescent, fat in the middle, on a paper napkin; the end at +z is bitten first
function pastry() {
  const g = new THREE.Group(), cres = new THREE.Group(), segs = [], n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * 2.1, k = 1 - Math.abs(i / (n - 1) - 0.5) * 1.5, r = 0.016 * (0.45 + k);
    const m = ball(r, i % 2 ? '#E2A04A' : '#D38D36', FOOD, 1.25, 0.9, 1);
    m.position.set(Math.sin(a) * 0.055, 0.016, Math.cos(a) * 0.05 - 0.035); m.rotation.y = a; segs.push(m); cres.add(m);
  }
  cres.rotation.y = Math.PI / 2; g.add(cres);
  const napkin = at(box(0.07, 0.003, 0.08, '#FBF8E8', PAPER), 0, 0.001, 0); g.add(napkin);
  const crumple = at(ball(0.024, '#FBF8E8', PAPER, 1, 0.9, 1.1), 0, 0.02, 0); crumple.visible = false; g.add(crumple);
  const it = { group: g, mouth: new THREE.Vector3(0, 0.02, 0.045), left: true, tilt() {} };
  it.eaten = f => {
    const gone = f >= 1 ? n : Math.floor(f * n);
    segs.forEach((m, i) => { m.visible = i >= gone; });
    cres.visible = napkin.visible = f < 1; crumple.visible = f >= 1;
    const s = segs[Math.min(n - 1, gone)];
    it.mouth.set(s.position.z, 0.022, -s.position.x + 0.012);
    if (f >= 1) it.mouth.set(0, 0.02, 0.01);
  };
  return it;
}

// ---------------------------------------------------------------------------------------------------- cups
// the tilter: a group that turns about the lip (the mouth point), so a cup rolls toward the mouth and the lip stays put
function tilted(parts, mouth) {
  const g = new THREE.Group(), tilter = new THREE.Group(); tilter.position.copy(mouth);
  for (const p of parts) { p.position.sub(mouth); tilter.add(p); }
  g.add(tilter); return { g, tilter };
}
// coffee: a paper take-away cup with a cardboard sleeve and a lid with a sip hole
function coffee() {
  const parts = [];
  parts.push(cyl(0.04, 0.03, 0.1, '#FBF8E8', { mat: 'paper', ink: 0.0028 }, 18));
  const sleeve = cyl(0.0385, 0.0335, 0.04, '#C8955A', { mat: 'paper', ink: 0.0025 }, 18); sleeve.position.y = -0.005; parts.push(sleeve);
  const band = cyl(0.0392, 0.0342, 0.006, '#1B6B45', { mat: 'paper', ink: false }, 18); band.position.y = 0.045; parts.push(band);
  const lid = cyl(0.0425, 0.041, 0.012, '#2A2A35', { mat: 'plastic', ink: 0.0025 }, 18); lid.position.y = 0.055; parts.push(lid);
  const nub = cyl(0.016, 0.019, 0.006, '#2A2A35', { mat: 'plastic', ink: false }, 12); nub.position.set(0, 0.063, 0.016); parts.push(nub);
  const mouth = new THREE.Vector3(0, 0.062, 0.03);
  const { g, tilter } = tilted(parts, mouth); g.children[0].position.copy(mouth);
  const it = { group: g, mouth: new THREE.Vector3(0, 0.062, 0.03), left: true, eaten() {}, tilt(a) { tilter.rotation.x = -a; } };
  return it;
}
// tea: a small handled cup of tea, the tea showing at the brim
function tea() {
  const parts = [];
  parts.push(lathe([[0, -0.04], [0.026, -0.04], [0.036, -0.03], [0.044, 0.02], [0.046, 0.04], [0.042, 0.04], [0.04, 0.02], [0.032, -0.026], [0, -0.032]], '#F1E9D2', { ...GLZ, seg: 18 }));
  const liq = cyl(0.041, 0.041, 0.002, '#B5733A', { mat: 'glaze', ink: false }, 18); liq.position.y = 0.033; parts.push(liq);
  const band = cyl(0.0455, 0.0415, 0.008, '#2E3BDB', { mat: 'glaze', ink: false }, 18); band.position.y = 0.008; parts.push(band);
  const handle = tube([[-0.043, 0.026, 0], [-0.066, 0.02, 0], [-0.066, -0.01, 0], [-0.04, -0.018, 0]], 0.004, '#F1E9D2', { mat: 'glaze', ink: false }); parts.push(handle);
  const mouth = new THREE.Vector3(0, 0.042, 0.04);
  const { g, tilter } = tilted(parts, mouth);
  const it = { group: g, mouth: new THREE.Vector3(0, 0.042, 0.04), left: true, tilt(a) { tilter.rotation.x = -a; } };
  it.eaten = f => { liq.position.y = 0.033 - 0.06 * Math.min(f, 1) * 0.55; liq.visible = f < 1; };
  return it;
}
// juice: a tumbler of orange juice with a striped straw
function juice() {
  const parts = [];
  parts.push(lathe([[0, -0.05], [0.03, -0.05], [0.036, -0.048], [0.042, 0.05], [0.04, 0.05], [0.034, -0.044], [0, -0.044]], '#DDF1F2', { mat: 'glaze', ink: 0.003, seg: 18 }));
  const liq = cyl(0.039, 0.033, 0.086, '#F58A2E', { mat: 'glaze', ink: false }, 18); liq.position.y = -0.003; parts.push(liq);
  parts.push(tube([[0.008, -0.04, 0.004], [0.01, 0.03, 0.004], [0.016, 0.08, 0.016], [0.022, 0.1, 0.03]], 0.0042, '#E0368F', { mat: 'plastic', ink: 0.002 }));
  const mouth = new THREE.Vector3(0.022, 0.1, 0.034);
  const { g, tilter } = tilted(parts, mouth);
  const it = { group: g, mouth: new THREE.Vector3(0.022, 0.1, 0.034), left: true, tilt(a) { tilter.rotation.x = -a * 0.35; } };
  it.eaten = f => { const k = 1 - 0.8 * Math.min(f, 1); liq.scale.y = Math.max(0.02, k); liq.position.y = -0.046 + 0.043 * k; liq.visible = f < 1; };
  return it;
}

// ---------------------------------------------------------------------------------------------------- documents (S3)
// paper things a counter hands over: they go in the satchel, are shown or used at a use point, never eaten. Sizes are real
// (metres): a postage stamp 0.025 x 0.03, an inland letter folded 0.14 x 0.09, a bus ticket 0.04 x 0.07, a library book
// 0.15 x 0.22 x 0.025, an A5 prescription, a ration card booklet 0.1 x 0.15, a brass queue token 0.035 round, an A4 certificate.
//   use: what the paper is for at a use point (use.js checks `needs` against these ids)
export const DOCS = {
  ticket:       { label: 'ticket', verb: 'show', size: [0.04, 0.0004, 0.07], col: '#F6E27A', band: '#E0368F', blurb: 'a ride or a seat' },
  stamp:        { label: 'stamp', verb: 'stick', size: [0.025, 0.0003, 0.03], col: '#E8263F', band: '#FBF8E8', blurb: 'postage for one letter' },
  letter:       { label: 'letter', verb: 'post', size: [0.14, 0.001, 0.09], col: '#9AD0C2', band: '#2E3BDB', blurb: 'an inland letter to send' },
  paper:        { label: 'morning paper', verb: 'read', size: [0.305, 0.002, 0.578], col: '#ECE9E0', band: '#1E1E1E', blurb: "the town's morning paper" },
  receipt:      { label: 'receipt', verb: 'read', size: [0.058, 0.0003, 0.12], col: '#FBF8E8', band: '#3A3550', blurb: 'proof you paid' },
  book:         { label: 'library book', verb: 'read', size: [0.15, 0.025, 0.22], col: '#2E9E5B', band: '#F1E9D2', blurb: 'due back in two weeks' },
  prescription: { label: 'prescription', verb: 'show', size: [0.148, 0.0003, 0.21], col: '#FBF8E8', band: '#2E3BDB', blurb: 'for the chemist' },
  ration_card:  { label: 'ration card', verb: 'show', size: [0.1, 0.004, 0.15], col: '#F2643A', band: '#FBF8E8', blurb: 'the household\'s monthly ration' },
  token:        { label: 'token', verb: 'show', size: [0.035, 0.002, 0.035], col: '#C8A24A', band: '#6B4A1E', round: true, blurb: 'your number in the line' },
  groceries:    { label: 'groceries', verb: 'put away', size: [0.26, 0.3, 0.16], col: '#C8A27A', band: '#2E9E5B', blurb: 'food for the larder at home' },
  certificate:  { label: 'certificate', verb: 'read', size: [0.21, 0.0004, 0.297], col: '#FBF8E8', band: '#B8B5F0', blurb: 'stamped and signed' },
};
export const DOC_IDS = Object.keys(DOCS);
export const isDoc = id => !!DOCS[id];
export const ALL_IDS = [...ITEM_IDS, ...DOC_IDS];
export const defOf = id => ITEMS[id] || DOCS[id];

// one model for every paper: a sheet (or a coin for a token) with an ink hull, a printed band, pinched in the fingers at its
// near edge (origin), the far edge at +z. Nothing is eaten: eaten() and tilt() do nothing.
function doc(id) {
  const d = DOCS[id], [w, h, l] = d.size, g = new THREE.Group();
  if (d.round) {
    g.add(at(cyl(w / 2, w / 2, h, d.col, { mat: 'metal', ink: 0.002 }, 16), 0, h / 2, w / 2));
    g.add(at(cyl(w / 3.2, w / 3.2, h * 1.1, d.band, { mat: 'metal', ink: false }, 16), 0, h / 2, w / 2));
  } else {
    g.add(at(box(w, Math.max(h, 0.0006), l, d.col, { mat: 'paper', ink: 0.002 }), 0, h / 2, l / 2));
    g.add(at(box(w * 0.92, 0.0004, l * 0.18, d.band, { mat: 'paper', ink: false }), 0, h + 0.0002, l * 0.78));
  }
  return { group: g, mouth: new THREE.Vector3(0, 0, l / 2), left: false, eaten() {}, tilt() {} };
}

const MAKE = { sandwich, pastry, coffee, tea, juice, ...Object.fromEntries(DOC_IDS.map(id => [id, () => doc(id)])) };
export function makeItem(id) {
  const it = MAKE[id](); it.id = id; it.def = defOf(id);
  it.group.traverse(o => { o.castShadow = false; });
  it.eaten(0); it.tilt(0); return it;
}
export { E };
