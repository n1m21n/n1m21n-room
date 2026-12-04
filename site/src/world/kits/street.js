// Street kit: a seeded street = road + kerbs + sidewalks + two rows of seeded buildings + street furniture.
// Rows are terraces: neighbours that touch share a party wall (no windows there); a seeded gap breaks the row.
// Street runs along x, centred at the origin; the north row stands at z < 0 facing +z, the south row is turned round.
// Buildings are baked (facade only); the furniture is baked into one group too. solids = [x0, z0, x1, z1] footprints.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, ball, at, tiledBox, bake, canvasTex } from '../parts.js';
import { finish } from '../finishes.js';
import { planBuilding, buildBuilding } from './buildings.js';
import { planShop, buildShop } from './shops.js';
import { PAL } from '../../textures.js';

const EDGE = 0.17;                                     // wall + skin outside the building's room footprint
export const STREET_KINDS = {
  main: { road: [7.0, 8.4], walk: [2.8, 3.4], kinds: { walkup: 3, block: 2, house: 1 }, gap: 0.25, trees: 0.7, stalls: 0, awnings: 0.15, shops: 0.4 },
  market: { road: [4.2, 5.2], walk: [2.2, 2.8], kinds: { house: 3, walkup: 3, bungalow: 1 }, gap: 0.12, trees: 0.15, stalls: 0.75, awnings: 0.7, shops: 0.85 },
};
const AWN = ['#E0368F', '#F2643A', '#3FC1B0', '#2E3BDB', '#F4D35E', '#2E9E5B', '#FBF8E8'];

// ---------------------------------------------------------------------------------------------------------- plan
export function planStreet(seed, opts = {}) {
  const r = rng(childSeed(seed, 'street'));
  const kind = opts.kind || r.pick(Object.keys(STREET_KINDS)), K = STREET_KINDS[kind];
  const L = opts.length ?? 60, road = +r.range(...K.road).toFixed(1), walk = +r.range(...K.walk).toFixed(1);
  const front = road / 2 + walk;                       // building faces stand on z = +-front
  const lots = [];
  for (const s of ['N', 'S']) {
    // seen along +x: north row's left neighbour is its W side, south row (turned round) its E side
    const leftSide = s === 'N' ? 'W' : 'E', rightSide = s === 'N' ? 'E' : 'W';
    const rr = r.child('row' + s);
    let x = -L / 2 + rr.range(0, 2), gapL = true, i = 0;
    while (x < L / 2 - 4) {
      const gapR = rr.chance(K.gap), ls = childSeed(seed, `lot${s}${i}`);
      const party = [...(gapL ? [] : [leftSide]), ...(gapR ? [] : [rightSide])];
      const b = planBuilding(ls, { kind: rng(ls).weighted(K.kinds), party });
      const w = b.W + 2 * EDGE;
      if (x + w > L / 2 + 2) break;                    // the row ends; its last wall stays blank, like a cut terrace
      // ground-floor shops: some unit columns open onto the street (not the stair core, which keeps its door)
      const shops = [];
      b.cols.forEach((c, ci) => { if (c.type === 'unit' && c.W > 2.4 && rr.chance(K.shops)) shops.push({ ci, x0: c.x0, x1: c.x1, plan: planShop(childSeed(ls, 'shop' + ci)) }); });
      lots.push({ side: s, i, seed: ls, b, shops, x: x + w / 2, z: s === 'N' ? -front - b.z1 - EDGE : front + b.z1 + EDGE, ry: s === 'N' ? 0 : Math.PI, w, d: b.D + 2 * EDGE });
      x += w + (gapR ? rr.range(1.6, 4.5) : 0); gapL = gapR; i++;
    }
  }
  // furniture on the sidewalks: lamps on a rhythm, trees / benches / bins / stalls between, nothing in front of a door
  const fr = r.child('furn'), items = [], lampStep = fr.range(10, 14);
  for (const s of ['N', 'S']) {
    const sz = s === 'N' ? -1 : 1, kerbZ = sz * (road / 2 + 0.35), midZ = sz * (road / 2 + walk * 0.5);
    for (let x = -L / 2 + fr.range(1, lampStep / 2); x < L / 2; x += lampStep) items.push({ id: 'lamp', x, z: kerbZ, ry: s === 'N' ? 0 : Math.PI, seed: fr.int(1, 1e6) });
    for (let x = -L / 2 + 2; x < L / 2 - 2; x += fr.range(3.2, 6)) {
      if (items.some(it => it.id === 'lamp' && Math.abs(it.x - x) < 1.4 && Math.sign(it.z) === sz)) continue;
      const roll = fr.f();
      if (roll < K.trees * 0.45) items.push({ id: 'tree', x, z: kerbZ, seed: fr.int(1, 1e6) });
      else if (roll < K.trees * 0.45 + K.stalls * 0.5) items.push({ id: 'stall', x, z: walk > 2.5 ? midZ : kerbZ + sz * 0.5, ry: s === 'N' ? 0 : Math.PI, seed: fr.int(1, 1e6) });
      else if (roll < 0.75) items.push({ id: fr.pick(['bench', 'bin', 'bin', 'bollard']), x, z: kerbZ + sz * 0.15, ry: s === 'N' ? Math.PI : 0, seed: fr.int(1, 1e6) });
    }
  }
  const crossing = fr.chance(0.7) ? fr.range(-L / 3, L / 3) : null;
  const look = {
    road: fr.pick(['#4A4458', '#5A5466', '#3E3A4C']), walk: fr.pick(['#C9C2B0', '#D8D2C4', '#B9B4A8', '#E8C6A0']), kerb: fr.pick(['#8C8577', '#FBF8E8', '#C9C2B0']),
    lamp: fr.pick([PAL.ink, '#2A1A9E', '#2E9E5B', '#5A4A6E']), awnings: K.awnings, seed: fr.int(1, 1e6),
  };
  return { seed, kind, L, road, walk, front, lots, items, crossing, look };
}

// an outskirts lane: a narrow road with earth verges and a row of plots each side. Plots are land first; the town
// decides what stands on each (opts.built(key) -> { use, shopKind } or nothing), opts.building makes the same
// building the town planned. Built plots become ordinary lots, so doors, interiors and collisions work as on a street.
export function planLane(seed, opts = {}) {
  const r = rng(childSeed(seed, 'lane')), L = opts.length ?? 60;
  const road = +r.range(4.6, 5.4).toFixed(1), walk = +r.range(1.4, 1.9).toFixed(1), front = road / 2 + walk;
  const plots = [], lots = [];
  for (const s of ['N', 'S']) {
    const rr = r.child('plots' + s);
    let x = -L / 2 + rr.range(0.5, 2), i = 0;
    while (x < L / 2 - 10) {
      const w = Math.min(+rr.range(13, 19).toFixed(1), L / 2 - x - 0.5), d = +rr.range(14, 17).toFixed(1), setback = +rr.range(1.5, 3.5).toFixed(1);
      if (w < 11) break;
      const pl = { key: `${opts.key}:${s}${i}`, side: s, i, seed: childSeed(seed, `plot${s}${i}`), x: x + w / 2, w, d, setback, zc: (s === 'N' ? -1 : 1) * (front + setback + d / 2) };
      plots.push(pl);
      const st = opts.built?.(pl.key);
      if (st && opts.building) {
        const { b, shops } = opts.building({ ...pl, shopKind: st.shopKind }, st.use);
        const zl = (s === 'N' ? -1 : 1) * (front + (st.use === 'shop' ? 0 : setback) + b.z1 + EDGE);
        pl.lot = lots.length;
        lots.push({ side: s, i, seed: pl.seed, b, shops, x: pl.x, z: zl, ry: s === 'N' ? 0 : Math.PI, w: b.W + 2 * EDGE, d: b.D + 2 * EDGE, plot: pl.key, use: st.use, built: st.built });
      }
      x += w + rr.range(0.4, 1.2); i++;
    }
  }
  const fr = r.child('furn'), items = [];
  for (const s of ['N', 'S']) {
    const sz = s === 'N' ? -1 : 1, kerbZ = sz * (road / 2 + 0.35);
    for (let x = -L / 2 + fr.range(3, 10); x < L / 2; x += fr.range(18, 26)) items.push({ id: 'lamp', x, z: kerbZ, ry: s === 'N' ? 0 : Math.PI, seed: fr.int(1, 1e6) });
  }
  const look = { road: fr.pick(['#5A5466', '#6E6A78', '#4A4458']), walk: fr.pick(['#C8B48A', '#BFA77E', '#D2BE94']), kerb: fr.pick(['#8C8577', '#A39E93']), lamp: fr.pick([PAL.ink, '#2E9E5B', '#5A4A6E']), awnings: 0, seed: fr.int(1, 1e6) };
  return { seed, kind: 'lane', L, road, walk, front, lots, items, plots, crossing: null, look };
}

// ---------------------------------------------------------------------------------------------------------- furniture
function lamp(r, c) {
  const g = new THREE.Group(), h = r.range(4.2, 5.2);
  g.add(at(cyl(0.06, 0.08, h, c, { ink: 0.006 }, 8), 0, h / 2, 0));
  g.add(at(cyl(0.14, 0.16, 0.3, c, { ink: 0.006 }, 8), 0, 0.15, 0));
  const arm = r.range(0.6, 1.0);
  g.add(at(box(0.05, 0.05, arm, c, { ink: 0.005 }), 0, h - 0.05, arm / 2));
  g.add(at(box(0.22, 0.1, 0.4, c, { ink: 0.006 }), 0, h - 0.1, arm));
  g.add(at(box(0.18, 0.02, 0.34, '#F6E27A', { ink: false, unlit: true }), 0, h - 0.16, arm));
  return g;
}
function tree(r) {
  const g = new THREE.Group(), h = r.range(2.2, 3.4);
  g.add(at(box(1.0, 0.06, 1.0, '#8C8577', { ink: 0.005 }), 0, 0.03, 0));                         // the pit
  g.add(at(cyl(0.07, 0.11, h, '#8A4A2E', { ink: 0.006 }, 8), 0, h / 2, 0));
  const leaf = r.pick([PAL.green, PAL.greenD, '#5FBF7A', '#3FC1B0']);
  for (let i = 0; i < 6; i++) { const a = r.f() * 6.3, rr = r.range(0.2, 0.7); g.add(at(ball(r.range(0.5, 0.85), r.pick([leaf, PAL.greenD]), { ink: 0.008, mat: 'leaf' }), Math.cos(a) * rr, h + r.range(-0.1, 0.8), Math.sin(a) * rr)); }
  return g;
}
function bench(r) {
  const g = new THREE.Group(), w = r.range(1.4, 1.9), c = r.pick(['#C8553D', '#2A1A9E', '#2E9E5B', PAL.ink]);
  g.add(at(box(w, 0.06, 0.42, c, { ink: 0.005 }), 0, 0.45, 0));
  g.add(at(box(w, 0.36, 0.05, c, { ink: 0.005 }), 0, 0.72, -0.2));
  for (const sx of [-1, 1]) g.add(at(box(0.06, 0.45, 0.4, PAL.ink, { ink: 0.004 }), sx * (w / 2 - 0.1), 0.225, 0));
  return g;
}
function bin(r) {
  const g = new THREE.Group(), c = r.pick(['#2E9E5B', '#2A1A9E', '#F2643A', '#5A4A6E']);
  g.add(at(cyl(0.24, 0.21, 0.85, c, { ink: 0.006 }, 12), 0, 0.425, 0));
  g.add(at(cyl(0.26, 0.26, 0.05, PAL.ink, { ink: 0.004 }, 12), 0, 0.87, 0));
  return g;
}
function bollard(r) {
  const g = new THREE.Group(), c = r.pick([PAL.ink, '#F4D35E', '#FBF8E8']);
  for (const dx of [-0.7, 0, 0.7]) g.add(at(cyl(0.08, 0.09, 0.8, c, { ink: 0.005 }, 10), dx, 0.4, 0));
  return g;
}
function stall(r) {                                                     // a cart with a striped canopy and heaps of goods
  const g = new THREE.Group(), w = r.range(1.6, 2.2), d = r.range(0.9, 1.2), a = r.pick(AWN), b = r.pick(AWN.filter(x => x !== a));
  g.add(at(box(w, 0.08, d, '#C8553D', { ink: 0.006 }), 0, 0.85, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(box(0.05, 0.85, 0.05, PAL.ink, { ink: 0.004 }), sx * (w / 2 - 0.05), 0.425, sz * (d / 2 - 0.05)));
  for (const sx of [-1, 1]) { const wh = at(cyl(0.22, 0.22, 0.06, PAL.ink, { ink: 0.004 }, 14), sx * w * 0.3, 0.22, d / 2 + 0.04); wh.rotation.x = Math.PI / 2; g.add(wh); }
  const n = 5;                                                            // canopy: alternating stripes, tilted to the front
  for (let i = 0; i < n; i++) { const s = box(w / n, 0.03, d + 0.4, i % 2 ? a : b, { ink: 0.004, mat: 'fabric' }); s.position.set(-w / 2 + (i + 0.5) * w / n, 2.05, 0.1); s.rotation.x = 0.18; g.add(s); }
  for (const sx of [-1, 1]) g.add(at(box(0.04, 1.2, 0.04, PAL.ink, { ink: 0.004 }), sx * (w / 2 - 0.05), 1.5, -d / 2 + 0.05));
  const goods = r.pick([['#F2643A', '#F4D35E'], ['#2E9E5B', '#5FBF7A'], ['#E0368F', '#FF2E4A'], ['#F6E27A', '#2E9E5B']]);
  for (let i = 0; i < 18; i++) g.add(at(ball(r.range(0.06, 0.1), r.pick(goods), { ink: 0.003 }), r.range(-w / 2 + 0.15, w / 2 - 0.15), 0.95 + r.range(0, 0.12), r.range(-d / 2 + 0.15, d / 2 - 0.15)));
  return g;
}
const MAKE = { lamp: (r, L) => lamp(r, L.lamp), tree, bench, bin, bollard, stall };
// every street prop on its own, for the asset bench's catalog (awning shown 3 m wide)
export const STREET_PROPS = { lamp: r => lamp(r, r.pick([PAL.ink, '#2E9E5B', '#5A4A6E'])), tree, bench, bin, bollard, stall, awning: r => awning(r, 3) };

// an awning over a ground-floor front: a slanted sheet on two brackets
function awning(r, w, top = 2.75) {
  const g = new THREE.Group(), a = r.pick(AWN), b = r.chance(0.5) ? r.pick(AWN.filter(x => x !== a)) : a, n = Math.max(2, Math.round(w / 0.6)), dp = r.range(1.0, 1.6);
  for (let i = 0; i < n; i++) { const s = box(w / n, 0.03, dp, i % 2 ? a : b, { ink: 0.004, mat: 'fabric' }); s.position.set(-w / 2 + (i + 0.5) * w / n, top, dp / 2); s.rotation.x = 0.3; g.add(s); }
  g.add(at(box(w, 0.18, 0.03, a, { ink: 0.004 }), 0, top - Math.sin(0.3) * dp / 2 - 0.08, dp * Math.cos(0.3)));     // valance
  return g;
}

// ---------------------------------------------------------------------------------------------------------- build
// the city beyond the street: rows carry on past both ends, a cross row closes each vista, taller blocks stand behind.
// Unlit window-grid boxes in three tiers that darken toward the sky (atmospheric value shift), so the street never
// ends in a void. Seeded from the street seed; cheap (three materials, all baked with the ground).
const TIERS = [['#4A4166', 0.5], ['#342D52', 0.42], ['#221D3C', 0.34]];
const tierTex = new Map();
function tierMat(i, night) {
  const k = i + (night ? 'n' : 'd');
  if (!tierTex.has(k)) {
    const [wall, lit] = TIERS[i], r = rng(77 + i);
    tierTex.set(k, canvasTex(128, 128, (c, w, h) => {                  // one tile = 4 m x 4 m: two floors, two bays
      c.fillStyle = wall; c.fillRect(0, 0, w, h);
      for (let fy = 0; fy < 2; fy++) for (let bx = 0; bx < 2; bx++) {
        c.fillStyle = r.chance(night ? lit : lit * 0.3) ? r.pick(['#F4D35E', '#FBF8E8', '#F7A39F', '#F4D35E']) : 'rgba(0,0,0,0.28)';
        c.fillRect(bx * 64 + 16, fy * 64 + 18, 32, 30);
      }
    }));
  }
  return tierTex.get(k);
}
function skyline(st, ground, E, night) {
  const r = rng(childSeed(st.seed, 'skyline')), { L, front } = st, dmax = Math.max(...st.lots.map(l => l.d));
  const block = (tier, x, z, w, d, h) => ground.add(at(tiledBox(w, h, d, tierMat(tier, night), 4, { unlit: true, ink: 0.02 }), x, h / 2 + 0.15, z));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) for (let x = L / 2 + 0.5; x < L / 2 + E - 8;) {          // the rows carry on past the end
      const w = r.range(5, 11), d = r.range(7, 11), h = r.range(7, 22);
      block(0, sx * (x + w / 2), sz * (front + d / 2), w, d, h); x += w + (r.chance(0.2) ? r.range(1, 3) : 0.05);
    }
    for (let z = -front - 30; z < front + 30;) {                                     // a cross row closes the vista
      const w = r.range(6, 12), h = r.range(10, 28);
      block(1, sx * (L / 2 + E - 2), z + w / 2, 8, w, h); z += w + 0.05;
    }
  }
  for (const sz of [-1, 1]) for (const [tier, off, hmin, hmax] of [[1, 6, 12, 30], [2, 22, 18, 52]]) // taller blocks behind the rows
    for (let x = -L / 2 - E + 4; x < L / 2 + E - 4;) {
      const w = r.range(7, 14), d = r.range(8, 14), h = r.range(hmin, hmax);
      block(tier, x + w / 2, sz * (front + dmax + off + d / 2), w, d, h); x += w + r.range(0.5, 4);
    }
}

export function buildStreet(st, opts = {}) {
  const grp = new THREE.Group(); grp.name = `street:${st.kind}:${st.seed}`;
  const { L, road, walk, look } = st, solids = [];
  const ground = new THREE.Group(), E = opts.ext ?? (opts.skyline === false ? 4 : 26), EW = opts.walkExt ?? E;   // how far road (E) and walks (EW) run past the ends
  // road, kerbs, sidewalks (sidewalks run on under the building plinths)
  const rf = finish('concrete', look.road, '#3E3A4C', look.seed), wf = finish('tile', look.walk, '#FBF8E8', look.seed + 1);
  ground.add(at(tiledBox(L + 2 * E, 0.1, road, rf.tex, rf.tile, { ink: 0.01 }), 0, -0.05, 0));
  for (const sz of [-1, 1]) {
    ground.add(at(tiledBox(L + 2 * EW, 0.15, walk + 4, wf.tex, wf.tile, { ink: 0.01 }), 0, 0.075, sz * (road / 2 + (walk + 4) / 2)));
    ground.add(at(box(L + 2 * EW, 0.18, 0.18, look.kerb, { ink: 0.006 }), 0, 0.06, sz * (road / 2 + 0.09)));
  }
  for (let x = -L / 2 - E + 2; x < L / 2 + E - 2; x += 3) ground.add(at(box(1.6, 0.012, 0.12, '#FBF8E8', { ink: false }), x, 0.006, 0));   // centre dashes
  if (st.crossing != null) for (let k = -road / 2 + 0.4; k < road / 2 - 0.3; k += 0.8) ground.add(at(box(2.6, 0.014, 0.45, '#FBF8E8', { ink: false }), st.crossing, 0.007, k + 0.22));
  const fr = rng(childSeed(st.seed, 'make'));
  for (const it of st.items) {
    const g = MAKE[it.id](rng(it.seed), look); g.position.set(it.x, 0.15, it.z); g.rotation.y = it.ry || 0; ground.add(g);
    const rad = { lamp: 0.2, tree: 0.5, bench: 0.9, bin: 0.3, bollard: 0.9, stall: 1.1 }[it.id];
    solids.push([it.x - rad, it.z - Math.min(rad, 0.6), it.x + rad, it.z + Math.min(rad, 0.6)]);
  }
  // awnings on ground-floor fronts
  for (const lot of st.lots) {
    const sz = lot.side === 'N' ? -1 : 1, ry = lot.side === 'N' ? 0 : Math.PI, wx = bx => lot.x + (lot.side === 'N' ? bx : -bx);
    for (const sh of lot.shops) {                                       // shopfronts, each with a chance of an awning under its sign
      const w = sh.x1 - sh.x0 + 0.1, g = buildShop(sh.plan, w), cx = wx((sh.x0 + sh.x1) / 2);
      g.position.set(cx, 0.15, sz * (st.front - 0.02)); g.rotation.y = ry; ground.add(g);
      if (fr.chance(0.5)) { const aw = awning(fr.child('saw' + lot.side + lot.i + sh.ci), w - 0.3, 2.4); aw.position.set(cx, 0.15, sz * (st.front - 0.18)); aw.rotation.y = ry; ground.add(aw); }
    }
    if (lot.shops.length || !fr.chance(look.awnings)) continue;
    const aw = awning(fr.child('aw' + lot.side + lot.i), Math.min(lot.w - 0.6, fr.range(2.4, 4.5)));
    aw.position.set(lot.x + fr.range(-0.2, 0.2) * (lot.w - 4), 0.15, sz * st.front); aw.rotation.y = ry; ground.add(aw);
  }
  if (opts.skyline !== false) skyline(st, ground, E, !!opts.night);
  grp.add(bake(ground)); ground.traverse(o => o.geometry?.dispose());
  // buildings, each baked on its own (a far one can be swapped for interiors when someone walks in)
  for (const lot of st.lots) {
    const bg = buildBuilding(lot.b, { interiors: 'none', night: opts.night, shopCols: lot.shops.map(s => s.ci) });
    bg.position.set(lot.x, 0.15, lot.z); bg.rotation.y = lot.ry; bg.userData.lot = lot; grp.add(bg);
    solids.push([lot.x - lot.w / 2, lot.z - lot.d / 2, lot.x + lot.w / 2, lot.z + lot.d / 2]);
  }
  const H = Math.max(...st.lots.map(l => l.b.height));
  grp.userData = { street: st, solids, W: L, D: 2 * (st.front + 11), H };
  return grp;
}
