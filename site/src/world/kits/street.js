// Street kit: a seeded street = road + kerbs + sidewalks + two rows of seeded buildings + street furniture.
// Rows are terraces: neighbours that touch share a party wall (no windows there); a seeded gap breaks the row.
// Street runs along x, centred at the origin; the north row stands at z < 0 facing +z, the south row is turned round.
// Buildings are baked (facade only); the furniture is baked into one group too. solids = [x0, z0, x1, z1] footprints.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, ball, at, tiledBox, bake, bakeSteps, canvasTex, geoPart, due } from '../parts.js';
import { finish } from '../finishes.js';
import { planBuilding, buildBuilding } from './buildings.js';
import { planShop, buildShopSteps } from './shops.js';
import { PAL } from '../../textures.js';
import { streetAsset, streetAssetSteps } from '../assets/street.js';
import { plant, plantHeight, SPECIES } from './trees.js';
import { itemBox, lotBox, depth, hitsAny } from '../footprint.js';
import { planShape, dispAt, gradeAt, riseAt, fadeZ, mapPt, warpGroup } from './streetshape.js';

const EDGE = 0.17;                                     // wall + skin outside the building's room footprint
export const STREET_KINDS = {
  main: { road: [6.4, 7.4], walk: [2.3, 2.9], kinds: { shophouse: 6, walkup: 1, block: 0.7, house: 0.4, tower: 0.2, slab: 0.1 }, gap: 0.08, trees: 0.7, stalls: 0.25, awnings: 0.15, shops: 0.4 },
  market: { road: [3.8, 4.6], walk: [1.8, 2.4], kinds: { shophouse: 4, house: 2, walkup: 1 }, gap: 0.05, trees: 0.15, stalls: 0.9, awnings: 0.7, shops: 0.85 },
  // a gali: a shared lane (no cars; people walk in the middle), an otla strip and a drain each side, shops on nearly every
  // ground floor, carts in the lane, a chai adda or two, now and then a peepal on its chabutra in a small chowk, and
  // wires, bunting and laundry strung across overhead. [ref] research/open-world/design/refs/streets.md (gali)
  gali: { road: [3.0, 3.9], walk: [0.9, 1.3], kinds: { shophouse: 3, house: 3 }, gap: 0.03, trees: 0, stalls: 0.9, awnings: 0.9, shops: 0.95 },
};
const AWN = ['#E0368F', '#F2643A', '#3FC1B0', '#2E3BDB', '#F4D35E', '#2E9E5B', '#FBF8E8'];

// ---------------------------------------------------------------------------------------------------------- plan
export function planStreet(seed, opts = {}) {
  const r = rng(childSeed(seed, 'street'));
  const kind = opts.kind || r.pick(['main', 'market']), K = STREET_KINDS[kind], gali = kind === 'gali';
  const L = opts.length ?? 60, road = +r.range(...K.road).toFixed(1), walk = +r.range(...K.walk).toFixed(1);
  const front = road / 2 + walk;                       // the nominal building line (real fronts: lot.zf)
  const shape = planShape(seed, { L, road, kind, span: opts.span ?? 26 }), x1 = opts.x1 ?? null, XE = x1 ?? L / 2;
  if (x1 != null) { shape.A = 0; shape.grade = null; shape.rise = null; for (const w of [...shape.wander, ...shape.kerbN, ...shape.kerbS]) w.a *= 0.3; }   // it meets a fixed street: keep it calm
  const lots = [], cr = r.child('chowk');
  // a gali may open into a small chowk on one side: no lot there, a peepal on its chabutra instead
  const chowk = gali && cr.chance(0.6) ? { side: cr.pick(['N', 'S']), x0: cr.range(-L / 2 + 8, L / 2 - 16), w: cr.range(5.5, 7.5) } : null;
  for (const s of ['N', 'S']) {
    // seen along +x: north row's left neighbour is its W side, south row (turned round) its E side
    const leftSide = s === 'N' ? 'W' : 'E', rightSide = s === 'N' ? 'E' : 'W';
    const rr = r.child('row' + s);
    let x = -L / 2 + rr.range(0, 2), gapL = true, i = 0;
    while (x < XE - 4) {
      if (chowk && chowk.side === s && x + 3 > chowk.x0 && x < chowk.x0 + chowk.w) { x = chowk.x0 + chowk.w; gapL = true; continue; }
      const gapR = rr.chance(K.gap), ls = childSeed(seed, `lot${s}${i}`);
      const party = [...(gapL ? [] : [leftSide]), ...(gapR ? [] : [rightSide])];
      const b = planBuilding(ls, { kind: rng(ls).weighted(K.kinds), party });
      const w = b.W + 2 * EDGE;
      if (x + w > XE + (x1 != null ? -0.5 : 2)) break;                    // the row ends; its last wall stays blank, like a cut terrace
      if (chowk && chowk.side === s && x < chowk.x0 && x + w > chowk.x0) { x = chowk.x0 + chowk.w; gapL = true; continue; }
      // the front follows the real kerb: no lot stands on a narrower walk than the street's, some stand further back
      const sz = s === 'N' ? -1 : 1, xs = [0, 0.25, 0.5, 0.75, 1].map(t => x + t * w);
      const kerb = xs.map(xx => sz * road / 2 + dispAt(shape, xx, sz * road / 2));
      const back = rr.chance(gali ? 0.9 : kind === 'market' ? 0.85 : 0.75) ? 0 : +rr.range(0.1, gali ? 0.3 : kind === 'market' ? 0.5 : 0.8).toFixed(2);   // B2: less setback
      const zf = sz < 0 ? Math.min(...kerb) - walk - back : Math.max(...kerb) + walk + back;
      const ys = xs.map(xx => gradeAt(shape, xx) * fadeZ(shape, zf));
      const lotY = Math.max(...ys), lotLow = Math.min(...ys);
      // ground-floor shops: some unit columns open onto the street (not the stair core, which keeps its door)
      const shops = [];
      b.cols.forEach((c, ci) => { if (c.type === 'unit' && c.W > 2.4 && rr.chance(K.shops)) shops.push({ ci, x0: c.x0, x1: c.x1, plan: planShop(childSeed(ls, 'shop' + ci)) }); });
      lots.push({ side: s, i, seed: ls, b, shops, x: x + w / 2, z: zf + sz * (b.z1 + EDGE), zf, back, y: +(lotY + (back > 0.3 && lotY - lotLow < 0.03 ? 0.12 : 0)).toFixed(3), low: +lotLow.toFixed(3), ry: s === 'N' ? 0 : Math.PI, w, d: b.D + 2 * EDGE });
      x += w + (gapR ? rr.range(1.2, 2.6) : 0); gapL = gapR; i++;
    }
  }
  // furniture on the sidewalks: lamps on a rhythm, trees / benches / bins / stalls between, nothing in front of a door
  const fr = r.child('furn'), items = [], lampStep = gali ? fr.range(16, 22) : fr.range(10, 14);
  // one street, one main species (what the council planted), now and then another
  const treeSp = { main: fr.weighted({ broadleaf: 6, palm: 1.5, understory: 1.5, conifer: 0.8 }), other: fr.weighted({ broadleaf: 2, understory: 2, palm: 1 }) };
  for (const s of ['N', 'S']) {
    const sz = s === 'N' ? -1 : 1, kerbZ = sz * (road / 2 + 0.35), midZ = sz * (road / 2 + walk * 0.5);
    for (let x = -L / 2 + fr.range(1, lampStep / 2); x < L / 2; x += lampStep + fr.range(-1.2, 1.2)) items.push({ id: 'lamp', x, z: kerbZ + sz * fr.range(-0.08, 0.12), ry: (s === 'N' ? 0 : Math.PI) + fr.range(-0.06, 0.06), lean: fr.chance(0.2) ? fr.range(-0.04, 0.04) : 0, seed: fr.int(1, 1e6) });
    treeRow(fr.child('trees' + s), items, { L, sz, kerbZ, K, sp: treeSp });
    for (let x = -L / 2 + 2; x < L / 2 - 2; x += fr.range(3.2, 6)) {
      if (items.some(it => (it.id === 'lamp' || it.id === 'tree') && Math.abs(it.x - x) < 1.4 && Math.sign(it.z) === sz)) continue;
      if (chowk && chowk.side === s && x > chowk.x0 - 1 && x < chowk.x0 + chowk.w + 1) continue;
      const roll = fr.f();
      if (roll < K.stalls * 0.5) items.push({ id: 'stall', x, z: walk > 2.5 ? midZ : kerbZ + sz * 0.5, ry: s === 'N' ? 0 : Math.PI, seed: fr.int(1, 1e6) });
      else if (roll < 0.75) items.push({ id: fr.pick(['bench', 'bin', 'bin', 'bollard']), x, z: kerbZ + sz * 0.15, ry: s === 'N' ? Math.PI : 0, seed: fr.int(1, 1e6) });
    }
  }
  if (gali) galiLife(fr.child('gali'), items, { L, road, walk, chowk });
  let crossing = !gali && fr.chance(0.7) ? fr.range(-L / 3, L / 3) : null;
  if (crossing != null && riseAt(shape, crossing) > 0.05) crossing = null;          // no zebra up on the raised carriageway
  const details = surfaceDetails(fr.child('surface'), { L, road, walk, crossing });
  const look = {
    road: fr.pick(['#4A4458', '#5A5466', '#3E3A4C']), walk: fr.pick(['#C9C2B0', '#D8D2C4', '#B9B4A8', '#E8C6A0']), kerb: fr.pick(['#8C8577', '#FBF8E8', '#C9C2B0']),
    lamp: fr.pick([PAL.ink, '#2A1A9E', '#2E9E5B', '#5A4A6E']), awnings: K.awnings, seed: fr.int(1, 1e6),
  };
  if (x1 != null) { for (let k = items.length - 1; k >= 0; k--) if (items[k].x > x1 - 1.5 - (items[k].id === 'chabutra' ? 2 : 0)) items.splice(k, 1); for (const key of ['road', 'walk', 'kerb', 'dash']) details[key] = details[key].filter(q => q.x < x1 - 0.6); }
  if (gali) { details.dash = []; look.road = fr.pick(['#6E6A78', '#7A7366', '#5A5466']); look.walk = fr.pick(['#B9B4A8', '#C9B79A', '#A9A398']); }
  reserve(items, lots, road, gali, shape, L);
  const spans = overhead(fr.child('overhead'), { L, front, kind });   // B3: wires over every street, washing and bunting where it is narrow
  if (x1 != null) { const e = spans.edge; spans.splice(0, spans.length, ...spans.filter(q => q.x < x1 - 1)); spans.edge = e; }
  return { seed, kind, L, road, walk, front, lots, items, crossing, look, shape, details, spans, x1 };
}

// plan 10 C1: every item reserves its footprint in the order planned (lamps, trees, then the rest). One that would
// stand in a building steps out toward the road (as far as the kerb, or into a gali's shared lane); one that still
// meets a building or an earlier item is dropped
function reserve(items, lots, road, gali, shape, L) {
  const walls = lots.map(lotBox), kept = [], ret = [];
  if (shape?.rise) for (let x = -L / 2; x < L / 2; x += 1)                 // the retaining walls of a raised carriageway (as citySolids)
    if (Math.max(riseAt(shape, x), riseAt(shape, x + 1)) > 0.04) for (const sz of [-1, 1]) ret.push({ x: x + 0.5, z: sz * (road / 2 + 0.12), hx: 0.52, hz: 0.16, ry: 0 });
  for (const it of items) {
    let b = itemBox(it);
    for (const w of ret) { const d = depth(b, w, 0.02); if (d > 0.02) { it.z += Math.sign(it.z) * (d + 0.05); b = itemBox(it); } }   // off the wall, onto the walk
    for (const w of walls) { const d = depth(b, w, 0.02); if (d > 0.02) { const s = Math.sign(it.z); it.z -= s * (d + 0.05); b = itemBox(it);
      if (!gali && Math.abs(it.z) - b.hz < road / 2 + 0.05) { b = null; break; } } }
    if (b && (gali && Math.abs(it.z) < road / 2 - 0.6 || hitsAny(b, walls) || hitsAny(b, ret) || hitsAny(b, kept.map(itemBox)))) b = null;
    if (b) kept.push(it);
  }
  items.splice(0, items.length, ...kept);
}

// what makes a gali a place to stay: one or two chai addas (a cart, a bench, stools, people round it) and the chowk's
// peepal on its chabutra. People are planned around these in pedestrians.js (kind 'chat' / 'sit')
function galiLife(r, items, { L, road, walk, chowk }) {
  for (let n = r.chance(0.55) ? 2 : 1, k = 0; k < n; k++) {
    const sz = r.chance(0.5) ? -1 : 1, x = r.range(-L / 2 + 6, L / 2 - 6);
    if (items.some(it => Math.abs(it.x - x) < 3 && Math.sign(it.z) === sz) || (chowk && Math.abs(chowk.x0 + chowk.w / 2 - x) < chowk.w)) continue;
    for (let j = items.length - 1; j >= 0; j--) if (Math.sign(items[j].z) === sz && Math.abs(items[j].x - x) < 2.6 && items[j].id !== 'lamp') items.splice(j, 1);
    // the adda's layout in the cart's frame (+z toward the lane): bench along the wall beside the cart, stools out in the lane
    const side = r.chance(0.5) ? 1 : -1, stools = [];
    for (let j = 0, n = r.int(2, 3); j < n; j++) stools.push([+(-0.7 + j * 0.75 + r.range(-0.15, 0.15)).toFixed(2), +(0.95 + r.range(0, 0.4)).toFixed(2), r.pick(['crate', 'plastic', 'bricks'])]);
    items.push({ id: 'chai', x, z: sz * (road / 2 + walk - 1.05), ry: sz < 0 ? 0 : Math.PI, seed: r.int(1, 1e6), bench: [side * 1.55, -0.75], stools });
  }
  if (chowk) {
    const sz = chowk.side === 'N' ? -1 : 1;
    items.push({ id: 'chabutra', x: chowk.x0 + chowk.w / 2, z: sz * (road / 2 + walk + 1.9), ry: r.range(-0.12, 0.12), seed: r.int(1, 1e6), size: +r.range(2.8, 3.6).toFixed(2) });
  }
}
// things strung across a gali from face to face, every few metres, never at one height: sagging cables, bunting,
// a washing line, a string of bulbs. Pure data (x, kind, heights at each end, sag)
function overhead(r, { L, front, kind: sk = 'gali' }) {
  const out = [], main = sk === 'main', W = main ? { wires: 1 } : sk === 'market' ? { wires: 3, bunting: 1.2, laundry: 0.5, bulbs: 0.8 } : { wires: 3, bunting: 1.6, laundry: 1.2, bulbs: 1 };
  const step = main ? [6, 12] : sk === 'market' ? [3, 7] : [2.2, 5.5], y0 = main ? 5.2 : 3.6, y1 = main ? 7.2 : 6.4;
  for (let x = -L / 2 + r.range(1, 3); x < L / 2 - 1; x += r.range(...step)) {
    const kind = r.weighted(W);
    out.push({ kind, x, dx: r.range(-1.2, 1.2), yN: r.range(y0, y1), yS: r.range(y0, y1), sag: r.range(0.25, 0.8), n: kind === 'wires' ? r.int(2, 5) : 1,
      cols: Array.from({ length: 14 }, () => r.pick(['#E0368F', '#F4D35E', '#3FC1B0', '#F2643A', '#2E3BDB', '#FBF8E8', '#2E9E5B', '#C8203A'])), seed: r.int(1, 1e6) });
  }
  out.edge = front;
  return out;
}

// street trees: a planting rhythm (7-12 m [ref] Vancouver 7 m min), jittered; some died and left an empty pit, some
// were paved over, some are young replacements with a stake and a guard; heights are lognormal per species
function treeRow(r, items, { L, sz, kerbZ, K, sp }) {
  if (K.trees <= 0) return;
  const step = r.range(7, 12);
  for (let x = -L / 2 + r.range(1, step); x < L / 2 - 1; x += step + r.range(-1.6, 1.6)) {
    if (items.some(it => it.id === 'lamp' && Math.abs(it.x - x) < 1.2 && Math.sign(it.z) === sz)) x += 1.4;
    if (!r.chance(K.trees + 0.15)) continue;                                   // a gap in the row: never planted here
    const seed = r.int(1, 1e6), species = r.chance(0.82) ? sp.main : sp.other, roll = r.f();
    const state = roll < 0.12 ? 'empty' : roll < 0.17 ? 'stump' : roll < 0.32 ? 'young' : 'tree';
    const h = state === 'young' ? r.range(2.4, 3.6) : plantHeight(species, seed) * (species === 'broadleaf' ? r.range(0.6, 0.95) : 1);
    const pit = r.weighted({ soil: 4, grate: 2, ring: 1.5, guard: 1.5, paved: 0.6 });
    items.push({ id: 'tree', x, z: kerbZ + sz * r.range(0.05, 0.4), seed, species, h: +h.toFixed(2), state, pit: state === 'young' ? 'guard' : pit, lean: r.range(-0.06, 0.06), leanDir: r.range(0, 6.3), ry: r.range(0, 6.3) });
  }
}

// the wear on the ground: road patches, potholes, manholes; slab patches and cracks on the walks; the kerb as
// separate stones (heights and tones differ, a few gone, dropped at the zebra); faded / missing centre dashes
function surfaceDetails(r, { L, road, walk, crossing }) {
  const out = { road: [], walk: [], kerb: [], dash: [] };
  for (let n = Math.round(r.range(2, 6)), k = 0; k < n; k++) out.road.push({ kind: r.weighted({ patch: 3, pothole: 1.2, manhole: 1.5 }), x: r.range(-L / 2, L / 2), z: r.range(-road / 2 + 0.4, road / 2 - 0.4), w: r.range(0.8, 4), d: r.range(0.6, road / 2), ry: r.range(-0.15, 0.15) });
  for (const sz of [-1, 1]) {
    for (let n = Math.round(r.range(4, 10)), k = 0; k < n; k++) out.walk.push({ kind: r.weighted({ patch: 2, crack: 3, stain: 1.5 }), x: r.range(-L / 2, L / 2), z: sz * r.range(road / 2 + 0.3, road / 2 + walk - 0.2), w: r.range(0.4, 2.4), d: r.range(0.3, Math.min(1.6, walk)), ry: r.range(-0.5, 0.5) });
    for (let x = -L / 2 - 4; x < L / 2 + 4;) {
      const len = r.range(0.85, 1.25), drop = crossing != null && Math.abs(x - crossing) < 1.6;
      if (!r.chance(0.035)) out.kerb.push({ x: x + len / 2, sz, len: len - 0.02, h: drop ? 0.04 : r.range(0.12, 0.2), tone: r.range(-0.08, 0.08), tilt: r.range(-0.03, 0.03) });
      x += len;
    }
  }
  for (let x = -L / 2 - 2; x < L / 2 + 2; x += 3 + r.range(-0.3, 0.3)) if (!r.chance(0.12)) out.dash.push({ x, len: r.range(1.3, 1.7), fade: r.range(0.55, 1) });
  return out;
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
// a street tree as it really stands: the pit (soil, grate, raised brick ring, cage guard or paved over), the tree at
// its own lognormal height and lean, or what is left of it (an empty pit, a stump), or a young replacement on a stake
function tree(r, look, it = {}) {
  const g = new THREE.Group(), pit = it.pit || 'soil', state = it.state || 'tree';
  if (pit === 'soil' || pit === 'guard') { g.add(at(box(1.0, 0.06, 1.0, '#8C8577', { mat: 'concrete', ink: 0.005 }), 0, 0.03, 0)); g.add(at(box(0.84, 0.02, 0.84, '#5E4A3A', { mat: 'soil', ink: false }), 0, 0.065, 0)); }
  if (pit === 'grate') {
    g.add(at(box(1.2, 0.05, 1.2, '#3A3646', { mat: 'steel', ink: 0.005 }), 0, 0.025, 0));
    for (let k = -0.45; k <= 0.46; k += 0.15) g.add(at(box(0.03, 0.012, 1.1, '#24212E', { mat: 'steel', ink: false }), k, 0.056, 0));
  }
  if (pit === 'ring') { g.add(at(cyl(0.62, 0.66, 0.42, r.pick(['#A8543A', '#B5654A', '#C9C2B0']), { mat: 'clay', ink: 0.006 }, 16), 0, 0.21, 0)); g.add(at(cyl(0.54, 0.54, 0.02, '#5E4A3A', { mat: 'soil', ink: false }, 16), 0, 0.418, 0)); }   // soil top 8 mm over the rim top (it was level with it: z-fight)
  if (pit === 'paved') g.add(at(cyl(0.3, 0.3, 0.012, '#4E4838', { mat: 'paving', ink: false }, 12), 0, 0.006, 0));
  const y0 = pit === 'ring' ? 0.42 : 0.06;
  if (state === 'stump') g.add(at(cyl(0.16, 0.2, 0.35, '#6E5640', { mat: 'bark', ink: 0.006 }, 10), 0, y0 + 0.17, 0));
  if (state === 'tree' || state === 'young') {
    const sp = state === 'young' ? (it.species === 'palm' ? 'palm' : 'understory') : (it.species || 'broadleaf');
    const t = plant(sp, it.seed || r.int(1, 1e6), it.h || r.range(4.5, 6.2), { lean: it.lean, leanDir: it.leanDir }).g;
    if (sp !== 'palm' && it.lean) { t.rotation.x = it.lean * Math.cos(it.leanDir || 0); t.rotation.z = it.lean * Math.sin(it.leanDir || 0); }
    t.position.y = y0; g.add(t);
    if (state === 'young') g.add(at(cyl(0.025, 0.025, 1.9, '#B08A5A', { mat: 'wood', ink: 0.004 }, 6), 0.14, y0 + 0.95, 0));
  }
  if (pit === 'guard' && state !== 'empty' && state !== 'stump') {           // a round cage of flat bars, painted, a bit bent
    const c = r.pick(['#2E9E5B', '#2A1A9E', '#C9C2B0', '#3A3646']), n = 10;
    for (let k = 0; k < n; k++) { const a = k / n * 6.28, b = box(0.03, 1.4, 0.012, c, { mat: 'steel', ink: 0.003 }); b.position.set(Math.cos(a) * 0.38, y0 + 0.7, Math.sin(a) * 0.38); b.rotation.y = -a; b.rotation.z = r.range(-0.05, 0.05); g.add(b); }
    for (const y of [0.25, 1.35]) g.add(at(cyl(0.39, 0.39, 0.03, c, { mat: 'steel', ink: 0.003 }, 14), 0, y0 + y, 0));
  }
  return g;
}
function bin(r) {
  const g = new THREE.Group(), c = r.pick(['#2E9E5B', '#2A1A9E', '#F2643A', '#5A4A6E']);
  g.add(at(cyl(0.24, 0.21, 0.85, c, { mat: 'plastic', ink: 0.006 }, 12), 0, 0.425, 0));
  g.add(at(cyl(0.26, 0.26, 0.05, PAL.ink, { mat: 'plastic', ink: 0.004 }, 12), 0, 0.87, 0));
  return g;
}
function bollard(r) {
  const g = new THREE.Group(), c = r.pick([PAL.ink, '#F4D35E', '#FBF8E8']);
  for (const dx of [-0.7, 0, 0.7]) g.add(at(cyl(0.08, 0.09, 0.8, c, { mat: 'concrete', ink: 0.005 }, 10), dx, 0.4, 0));
  return g;
}
// a chai adda: the cart (a stove, a kettle, glasses on a tray, a jar of rusks), a bench along the wall, two or three
// stools (an upturned crate, a plastic stool, a brick pile), seen from the lane
function chai(r, look, it = {}) {
  const g = new THREE.Group(), body = r.pick(['#2E3BDB', '#C8553D', '#2E9E5B', '#5A4A6E']);
  g.add(at(box(1.3, 0.75, 0.7, body, { ink: 0.006, mat: 'paint' }), 0, 0.5, 0));
  g.add(at(box(1.36, 0.04, 0.76, '#B9BCC6', { mat: 'steel', ink: 0.004 }), 0, 0.89, 0));
  for (const x of [-0.55, 0.55]) g.add(at(cyl(0.12, 0.12, 0.05, '#2A2A35', { mat: 'rubber', ink: 0.004 }, 12), x, 0.12, 0.38));
  g.add(at(cyl(0.12, 0.13, 0.1, '#2A2A35', { mat: 'steel', ink: 0.004 }, 12), -0.35, 0.96, 0));                    // the stove
  g.add(at(cyl(0.11, 0.13, 0.16, '#C9CCD6', { mat: 'metal', ink: 0.004 }, 12), -0.35, 1.09, 0));                   // the kettle
  g.add(at(cyl(0.02, 0.02, 0.12, '#C9CCD6', { mat: 'metal', ink: false }, 6), -0.24, 1.12, 0));
  for (let k = 0; k < 6; k++) g.add(at(cyl(0.028, 0.024, 0.08, '#E8E4D8', { mat: 'concrete', ink: 0.002 }, 8), 0.15 + (k % 3) * 0.08, 0.95, -0.05 + Math.floor(k / 3) * 0.08));
  g.add(at(cyl(0.09, 0.09, 0.22, '#F4D35E', { mat: 'glass', ink: 0.003 }, 10), 0.48, 1.02, 0.05));                // rusk jar
  g.add(at(box(0.04, 1.2, 0.04, '#2A2A35', { mat: 'steel', ink: false }), 0.6, 1.5, -0.3));                        // a pole, a tin sign
  g.add(at(box(0.5, 0.3, 0.02, r.pick(['#F4D35E', '#E0368F', '#FBF8E8']), { mat: 'tin', ink: 0.004 }), 0.6, 2.0, -0.28));
  const [bx, bz] = it.bench || [1.55, -0.75];                                                         // bench beside the cart, against the wall
  g.add(at(box(1.4, 0.05, 0.34, '#8A5A3C', { mat: 'wood', ink: 0.004 }), bx, 0.44, bz));
  for (const x of [-0.58, 0.58]) g.add(at(box(0.05, 0.42, 0.3, '#6E4A30', { mat: 'wood', ink: false }), bx + x, 0.21, bz));
  for (const [a, z, kind] of it.stools || [[-0.5, 1.1, 'crate'], [0.4, 1.0, 'plastic']]) {
    if (kind === 'crate') g.add(at(box(0.42, 0.3, 0.32, r.pick(['#E0368F', '#2E3BDB', '#F2643A']), { mat: 'plastic', ink: 0.004 }), a, 0.15, z, r.range(-0.4, 0.4)));
    else if (kind === 'plastic') g.add(at(cyl(0.16, 0.19, 0.42, r.pick(['#C8203A', '#2E9E5B', '#2E3BDB']), { mat: 'plastic', ink: 0.004 }, 10), a, 0.21, z));
    else for (let b = 0; b < 3; b++) g.add(at(box(0.22, 0.07, 0.11, '#A8543A', { mat: 'brick', ink: 0.003 }), a + r.range(-0.02, 0.02), 0.035 + b * 0.07, z, b % 2 ? 1.57 : 0));
  }
  // where people sit: the bench (facing the lane, +z) and each stool (facing the cart)
  g.userData.use = [[-0.35, 0], [0.35, 0]].map(([x]) => ({ kind: 'sit', x: bx + x, z: bz + 0.04, face: 0 }))
    .concat((it.stools || [[-0.5, 1.1, 'crate'], [0.4, 1.0, 'plastic']]).map(([a, z]) => ({ kind: 'sit', x: a, z, face: Math.atan2(-a, -z) })));
  return g;
}
// a peepal on its chabutra: a square plastered platform with a step, the trunk out of the middle tied with red thread,
// a stone under it with marigolds, the edge worn where people sit
function chabutra(r, look, it = {}) {
  const g = new THREE.Group(), s = it.size || 3.2, top = 0.5, col = r.pick(['#E8DCC2', '#D8C8A8', '#C9C2B0', '#E2B9A0']);
  g.add(at(box(s, top, s, col, { mat: 'plaster', ink: 0.006 }), 0, top / 2, 0));
  g.add(at(box(s + 0.08, 0.06, s + 0.08, '#9A958A', { mat: 'concrete', ink: 0.004 }), 0, top + 0.03, 0));
  g.add(at(box(s * 0.6, 0.2, 0.35, col, { mat: 'concrete', ink: 0.005 }), r.range(-0.4, 0.4), 0.1, s / 2 + 0.17));                // a step
  g.add(at(box(s * 0.8, 0.012, 0.25, '#8E8A80', { mat: 'stone', ink: false }), 0, top + 0.067, s / 2 - 0.15));                  // the worn edge
  const t = plant('broadleaf', it.seed || r.int(1, 1e6), r.range(9, 12)).g; t.position.y = top + 0.06; t.scale.setScalar(1.25); g.add(t);
  for (let k = 0; k < 4; k++) g.add(at(cyl(0.3, 0.3, 0.025, '#C8203A', { mat: 'fabric', ink: false }, 14), 0, top + 0.7 + k * 0.08, 0));   // red thread
  g.add(at(box(0.3, 0.4, 0.22, '#E2552C', { mat: 'clay', ink: 0.004 }), 0.55, top + 0.26, 0.4));
  g.userData.use = [-0.6, 0.6].map(x => ({ kind: 'sit', x, z: s / 2 - 0.2, face: 0 }));   // on the worn edge, legs over the step
  for (let k = 0; k < 5; k++) g.add(at(ball(0.04, '#F4A11E', { mat: 'fruit', ink: false }), 0.4 + k * 0.07, top + 0.08, 0.6));
  return g;
}
const MAKE = { lamp: (r, L) => streetAsset('lamp', r, { iron: L.lamp }), tree: (r, L, it) => tree(r, L, it), bench: r => { const g = streetAsset('bench', r); g.userData.use = [-0.42, 0.42].map(x => ({ kind: 'sit', x, z: 0.04, face: 0 })); return g; }, bin, bollard, stall: r => streetAssetSteps('stall', r), chai, chabutra };
// every street prop on its own, for the asset bench's catalog (awning shown 3 m wide)
export const STREET_PROPS = { tree, bin, bollard, awning: r => awning(r, 3), chai, chabutra };

// the overhead spans of a gali, built between the two faces on the real (bent) ground
function* buildSpans(st, ground, lights = []) {
  const sh = st.shape, E = st.spans.edge, P = (x, z, y) => { const m = sh ? mapPt(sh, x, z) : { x, z, y: 0 }; return new THREE.Vector3(m.x, y + m.y + 0.15, m.z); };
  for (const q of st.spans) {
    yield 'span'; const r = rng(q.seed);
    for (let w = 0; w < q.n; w++) {
      if (w) yield 'wire'; const a = P(q.x + w * 0.12, -E, q.yN - w * 0.1), b = P(q.x + q.dx + w * 0.1, E, q.yS - w * 0.12), mid = a.clone().lerp(b, 0.5); mid.y -= q.sag * 2;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      ground.add(geoPart(new THREE.TubeGeometry(curve, 14, q.kind === 'wires' ? 0.012 : 0.008, 5), q.kind === 'wires' ? '#1A1626' : '#3A3646', { mat: 'rubber', ink: false }));
      if (q.kind === 'wires') continue;
      if (q.kind === 'bulbs' && w === 0) { const p = curve.getPoint(0.5); lights.push({ x: p.x, y: p.y - 0.1, z: p.z, kind: 'bulbs' }); }
      const n = q.kind === 'bulbs' ? 12 : q.kind === 'laundry' ? r.int(4, 8) : 14;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n + (q.kind === 'laundry' ? r.range(-0.03, 0.03) : 0), p = curve.getPoint(t), c = q.cols[k % q.cols.length];
        if (q.kind === 'bunting') { const f = box(0.15, 0.18, 0.004, c, { ink: false, mat: 'fabric' }); f.position.set(p.x, p.y - 0.09, p.z); f.rotation.set(0, Math.PI / 2, Math.PI / 4); ground.add(f); }
        else if (q.kind === 'bulbs') ground.add(at(ball(0.045, r.pick(['#FFB347', '#F4D35E', '#F7A39F', '#FBF8E8']), { ink: false, unlit: true }), p.x, p.y - 0.06, p.z));
        else { const cw = r.range(0.28, 0.6), ch = r.range(0.35, 0.8), f = box(0.01, ch, cw, c, { ink: 0.003, mat: 'fabric' }); f.position.set(p.x, p.y - ch / 2, p.z); f.rotation.x = r.range(-0.08, 0.08); ground.add(f); }
      }
    }
  }
}

// an awning over a ground-floor front: a slanted sheet on two brackets
function awning(r, w, top = 2.75) {
  const g = new THREE.Group(), a = r.pick(AWN), b = r.chance(0.5) ? r.pick(AWN.filter(x => x !== a)) : a, n = Math.max(2, Math.round(w / 0.6)), dp = r.range(1.0, 1.6);
  for (let i = 0; i < n; i++) { const s = box(w / n, 0.03, dp, i % 2 ? a : b, { ink: 0.004, mat: 'fabric' }); s.position.set(-w / 2 + (i + 0.5) * w / n, top, dp / 2); s.rotation.x = 0.3; g.add(s); }
  g.add(at(box(w, 0.18, 0.03, a, { mat: 'fabric', ink: 0.004 }), 0, top - Math.sin(0.3) * dp / 2 - 0.08, dp * Math.cos(0.3)));     // valance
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

// built in steps (a generator yielding between pieces), so the open world can spread one street over many frames instead
// of freezing for the whole street; buildStreet runs every step at once
export const runSteps = gen => { let r; while (!(r = gen.next()).done); return r.value; };
export function buildStreet(st, opts = {}) { return runSteps(buildStreetSteps(st, opts)); }
export function* buildStreetSteps(st, opts = {}) {
  const grp = new THREE.Group(); grp.name = `street:${st.kind}:${st.seed}`;
  const { L, road, walk, look } = st, solids = [];
  const ground = new THREE.Group(), E = opts.ext ?? (opts.skyline === false ? 4 : 26), EW = opts.walkExt ?? E;   // how far road (E) and walks (EW) run past the ends
  // road, kerbs, sidewalks (sidewalks run on under the building plinths), drawn straight and segmented, then bent and
  // lifted onto the street's real shape (st.shape): the carriageway also climbs where the street is raised
  const sh = st.shape, X1 = st.x1 ?? L / 2 + E, X1w = st.x1 ?? L / 2 + EW, nx = Math.ceil((X1 + L / 2 + E) / 2);   // a trimmed street (st.x1) stops there
  const rf = finish('concrete', look.road, '#3E3A4C', look.seed), wf = finish('tile', look.walk, '#FBF8E8', look.seed + 1);
  const RG = new THREE.Group(), WG = new THREE.Group(), D = st.details || { road: [], walk: [], kerb: [], dash: [] };
  RG.add(at(tiledBox(X1 + L / 2 + E, 0.1, road, rf.tex, rf.tile, { mat: 'asphalt', ink: 0.01, seg: [nx, 1, 2] }), (X1 - L / 2 - E) / 2, -0.05, 0));
  for (const sz of [-1, 1]) WG.add(at(tiledBox(X1w + L / 2 + EW, 0.15, walk + 4, wf.tex, wf.tile, { mat: 'paving', ink: 0.01, seg: [Math.ceil((X1w + L / 2 + EW) / 2), 1, 4] }), (X1w - L / 2 - EW) / 2, 0.075, sz * (road / 2 + (walk + 4) / 2)));
  const tone = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? '#1A1626' : '#FFFFFF'), Math.abs(k)).getHexString();
  const raised = x => sh && riseAt(sh, x) > 0.04;
  for (const k of D.kerb) {                                             // kerb stones: one by one, worn unevenly
    if (due()) yield 'kerbs';
    if (raised(k.x)) continue;
    const top = k.h < 0.08 ? 0.04 : 0.15 + (k.h - 0.15) * 0.6, s2 = box(k.len, top + 0.04, 0.18, tone(look.kerb, k.tone), { mat: 'stone', ink: 0.005 });
    s2.position.set(k.x, (top - 0.04) / 2, k.sz * (road / 2 + 0.09)); s2.rotation.x = k.tilt; WG.add(s2);
  }
  if (due()) yield 'kerbs';
  if (sh?.rise) for (let x = -L / 2; x < L / 2; x += 1) {                // retaining walls where the carriageway climbs
    const rv = Math.max(riseAt(sh, x), riseAt(sh, x + 1)); if (rv <= 0.04) continue;
    for (const sz of [-1, 1]) { const h = rv + 0.85; WG.add(at(box(1.02, h, 0.24, '#9A958A', { mat: 'concrete', ink: 0.006 }), x + 0.5, 0.05 + h / 2 - 0.05, sz * (road / 2 + 0.12))); WG.add(at(box(1.02, 0.06, 0.3, '#B7B2A6', { mat: 'concrete', ink: 0.004 }), x + 0.5, 0.05 + h - 0.05, sz * (road / 2 + 0.12))); }
  }
  if (st.kind === 'gali') for (const sz of [-1, 1]) {                    // the open drain along each otla, slabbed over in places
    RG.add(at(box(X1 + L / 2 + E, 0.012, 0.34, '#1A1438', { mat: 'asphalt', ink: false, seg: [nx, 1, 1] }), (X1 - L / 2 - E) / 2, 0.007, sz * (road / 2 - 0.2)));
    const dr = rng(childSeed(st.seed, 'drain' + sz));
    for (let x = -L / 2; x < Math.min(L / 2, X1) - 0.6; x += 0.62) if (dr.chance(0.6)) RG.add(at(box(0.56, 0.05, 0.44, tone('#A9A3B0', dr.range(-0.1, 0.1)), { mat: 'stone', ink: 0.004 }), x + 0.3, 0.025, sz * (road / 2 - 0.2)));
  }
  if (due()) yield 'walls';
  for (const d of D.dash) RG.add(at(box(d.len, 0.012, 0.12, tone('#FBF8E8', -(1 - d.fade) * 0.7), { mat: 'paint', ink: false }), d.x, 0.006, 0));   // centre dashes, faded
  if (st.crossing != null) for (let k = -road / 2 + 0.4; k < road / 2 - 0.3; k += 0.8) RG.add(at(box(2.6, 0.014, 0.45, '#FBF8E8', { mat: 'paint', ink: false }), st.crossing, 0.007, k + 0.22));
  for (const q of D.road) {
    if (due()) yield 'roaddetail';
    if (Math.abs(q.z) > road / 2 - 0.3) continue;
    const m = q.kind === 'patch' ? box(q.w, 0.012, q.d, tone(look.road, -0.18), { mat: 'asphalt', ink: false }) : q.kind === 'pothole' ? cyl(q.d * 0.35, q.d * 0.3, 0.012, '#24212E', { mat: 'asphalt', ink: false }, 9) : cyl(0.32, 0.32, 0.016, '#6E6A78', { mat: 'steel', ink: 0.004 }, 14);
    m.position.set(q.x, 0.004, q.kind === 'patch' ? q.z : q.z * 0.7); m.rotation.y = q.ry; if (q.kind === 'pothole') m.scale.set(1.4, 1, 0.8); RG.add(m);
  }
  if (due()) yield 'roaddetail';
  for (const q of D.walk) {
    if (due()) yield 'walkdetail';
    const m = q.kind === 'crack' ? box(q.w, 0.006, 0.025, '#4A4458', { mat: 'paving', ink: false }) : box(q.w, 0.006, q.d, tone(look.walk, q.kind === 'stain' ? -0.22 : (q.w > 1.2 ? 0.12 : -0.1)), { mat: 'paving', ink: false });
    m.position.set(q.x, 0.152, q.z); m.rotation.y = q.ry; WG.add(m);
  }
  yield 'details';
  for (const [G, layer] of [[RG, 'road'], [WG, 'walk']]) { const o = yield* bakeSteps(G, { ground: true }); G.traverse(x => x.geometry?.dispose()); if (sh) warpGroup(sh, o, layer); ground.add(o); }
  yield 'groundbake';
  // plinths: a lot on a slope stands level on its high side; the low side shows a plinth, a set-back lot gets a raised
  // forecourt (an otla) the width of its front, the way shops lift their floor off the street
  for (const lot of st.lots) {
    const sz = lot.side === 'N' ? -1 : 1, drop = (lot.y || 0) - (lot.low || 0), otla = (lot.back || 0) > 0.3 ? Math.min(lot.back, 0.9) : 0;
    if (drop < 0.03 && !otla) continue;
    const top = 0.15 + (lot.y || 0), bot = 0.15 + (lot.low || 0) - 0.15, h = top - bot, dep = lot.d + otla;
    ground.add(at(box(lot.w, h, dep, look.kerb, { mat: 'stone', ink: 0.006 }), lot.x, bot + h / 2, lot.z - sz * otla / 2));
  }
  const fr = rng(childSeed(st.seed, 'make')), lights = ground.userData.lights = [];   // Block N: night light sources, street-local
  for (const it of st.items) {
    if (due()) yield 'items';
    let g = MAKE[it.id](rng(it.seed), look, it); if (typeof g.next === 'function') g = yield* g;   // some items build in steps
    const m = sh ? mapPt(sh, it.x, it.z) : { x: it.x, z: it.z, y: 0, ry: 0 };
    if (['bench', 'bin', 'stall', 'bollard', 'chai'].includes(it.id)) g.userData.noStep = true;   // bumped into, not walked up
    g.position.set(m.x, 0.15 + m.y, m.z); g.rotation.y = (it.ry || 0) + m.ry; if (it.id === 'lamp' && it.lean) g.rotation.z = it.lean; ground.add(g);
    if (it.id === 'lamp') {                                             // the light sits at the lamp's glowing part, if it is on
      g.updateMatrixWorld(true); let q = null;
      g.traverse(o => { if (!q && o.isMesh && o.material?.uniforms?.uUnlit?.value > 0.5) q = o; });
      if (q) { q.geometry.computeBoundingSphere(); const v = q.geometry.boundingSphere.center.clone().applyMatrix4(q.matrixWorld);
        lights.push({ x: v.x, y: v.y, z: v.z, kind: v.y - 0.15 - m.y > 5 ? 'led' : 'sodium' }); }   // tall modern masts carry LED heads
    }
    const rad = { lamp: 0.2, tree: 0.5, bench: 0.9, bin: 0.3, bollard: 0.9, stall: 1.1, chai: 0.8, chabutra: (it.size || 3.2) / 2 }[it.id];
    solids.push([m.x - rad, m.z - Math.min(rad, 0.6), m.x + rad, m.z + Math.min(rad, 0.6)]);
  }
  // awnings on ground-floor fronts
  for (const lot of st.lots) {
    yield 'shops';
    const sz = lot.side === 'N' ? -1 : 1, ry = lot.side === 'N' ? 0 : Math.PI, wx = bx => lot.x + (lot.side === 'N' ? bx : -bx);
    for (const sh of lot.shops) {                                       // shopfronts, each with a chance of an awning under its sign
      if (due()) yield 'shop';
      const w = sh.x1 - sh.x0 + 0.1, g = yield* buildShopSteps(sh.plan, w), cx = wx((sh.x0 + sh.x1) / 2);
      const zf = lot.zf ?? sz * st.front, y = 0.15 + (lot.y || 0);
      g.position.set(cx, y, zf - sz * 0.02); g.rotation.y = ry; ground.add(g);
      sh.front = { x: cx, y, z: zf - sz * 0.02, ry };                 // where the front stands (street frame): tests/parity/opens.mjs
      if (!sh.plan.shut) lights.push({ x: cx, y: y + 2.3, z: zf - sz * 0.7, kind: (lot.i + sh.ci) % 3 ? 'shop' : 'tube' });   // the shop's own light spilling out (none when shut)
      if (fr.chance(0.5)) { const aw = awning(fr.child('saw' + lot.side + lot.i + sh.ci), w - 0.3, 2.4); aw.position.set(cx, y, zf - sz * 0.18); aw.rotation.y = ry; ground.add(aw); }
    }
    if (lot.shops.length || !fr.chance(look.awnings)) continue;
    const aw = awning(fr.child('aw' + lot.side + lot.i), Math.min(lot.w - 0.6, fr.range(2.4, 4.5)));
    aw.position.set(lot.x + fr.range(-0.2, 0.2) * (lot.w - 4), 0.15 + (lot.y || 0), lot.zf ?? sz * st.front); aw.rotation.y = ry; ground.add(aw);
  }
  if (st.spans?.length) yield* buildSpans(st, ground, lights);
  if (opts.skyline !== false) skyline(st, ground, E, !!opts.night);
  yield 'spans';
  grp.add(yield* bakeSteps(ground)); ground.traverse(o => o.geometry?.dispose());
  // buildings, each baked on its own (a far one can be swapped for interiors when someone walks in)
  yield 'streetbake';
  for (const lot of st.lots) {
    const raw = buildBuilding(lot.b, { interiors: 'none', bake: false, night: opts.night, shopCols: lot.shops.map(s => s.ci) });
    yield 'building';
    const bg = yield* bakeSteps(raw); raw.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    bg.position.set(lot.x, 0.15 + (lot.y || 0), lot.z); bg.rotation.y = lot.ry; bg.userData.lot = lot; grp.add(bg);
    solids.push([lot.x - lot.w / 2, lot.z - lot.d / 2, lot.x + lot.w / 2, lot.z + lot.d / 2]);
    yield 'building';
  }
  const H = Math.max(...st.lots.map(l => l.b.height));
  grp.userData = { street: st, solids, W: L, D: 2 * (st.front + 11), H };
  return grp;
}
