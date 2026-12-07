// Plan 26 I0 audit (node, no browser): can he walk every walk-in building, and is there room over his head?
// Each kit A type (public.js) is planned and built as towngen builds it (the hollow shell, then each floor's inside as the
// interiors runtime streams it), put in the collision world (solids3d.js) and sampled on a 25 cm grid per floor:
//   floor    where a body can stand (solids3d down), and its headroom (a ray up from the floor to the first thing)
//   reach    a flood from each street door at his step-up (0.45 m) with his body (bodyFree: r 0.3, head 1.75)
// Reported per type: share of floor with headroom under 2.1 m (cramped) and under 1.8 m (he can't stand), share of
// standable floor he can't reach from a door, and the rooms that are shut off. Bars: no cell under 1.8 m on a reachable
// floor, every room reached.
// Then the town hall (many levels, one grid). Same bars.
//   node tests/insides.mjs [--types=library,hospital] [--seeds=2] [--hall=0] [--map=1]   -> build-cache/review/insides/insides.json
import fs from 'node:fs';
import path from 'node:path';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const w0 = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w0(m); };
const ROOT = path.resolve(import.meta.dirname, '..');
const THREE = await import('three');
const { makeSolids, BODY, bodyFree } = await import(ROOT + '/src/open/solids3d.js');
const { bakeSteps } = await import(ROOT + '/src/world/parts.js');
const { planBuildingSteps, buildBuilding, streetDoors, floorInsideSteps } = await import(ROOT + '/src/world/kits/buildings.js');
const { PUBLIC, PUBLIC_TYPES, publicSize } = await import(ROOT + '/src/world/kits/public.js');
const { publicInsideSteps, floorFrame } = await import(ROOT + '/src/open/towngen.js');

const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const TYPES = arg('types') ? arg('types').split(',') : PUBLIC_TYPES, SEEDS = +(arg('seeds') || 2), G = 0.25;
const run = gen => { let r; while (!(r = gen.next()).done); return r.value; };
const out = { types: {} }, fails = [];

for (const type of TYPES) for (let sd = 1; sd <= SEEDS; sd++) {
  const { W, D } = publicSize(type, 40, 30);
  let b; try { b = run(planBuildingSteps(1000 * sd + 7, { kind: 'public', program: type, unitW: W, D })); } catch (e) { fails.push(`${type} #${sd}: plan threw ${e.message}`); continue; }
  const S = makeSolids(), shell = run(bakeSteps(buildBuilding(b, { interiors: 'none', hollow: true, bake: false })));
  shell.updateMatrixWorld(true); S.add('shell', shell);
  const rooms = [];
  for (let k = 0; k < b.floors; k++) {
    const g = run(publicInsideSteps(b, k, null)); g.updateMatrixWorld(true); S.add('f' + k, g);
    const fr = floorFrame(run(floorInsideSteps(b, k, { detail: false })), b, k);   // the rooms' rects (the same plan, unbaked)
    for (const r of fr.rooms) if (r.kind !== 'stair') rooms.push({ type: r.kind, floor: k, x0: r.box[0], z0: r.box[2], W: r.box[3] - r.box[0], D: r.box[5] - r.box[2] });
  }
  // the grid: per floor, each cell's walkable tops (a floor, a stair tread, a lintel or a shelf over the floor), each with
  // its headroom and whether his body fits standing there. Every top is a spot of its own for the flood.
  const nx = Math.ceil((b.x1 - b.x0) / G), nz = Math.ceil((b.z1 - b.z0) / G), NC = nx * nz, up = new THREE.Vector3(0, 1, 0);
  const cx = c => b.x0 + (Math.floor(c / nz) + 0.5) * G, cz = c => b.z0 + (c % nz + 0.5) * G;
  const tops = [];                                               // tops[k][c] = [{ y, hd, fit }]
  for (let k = 0; k < b.floors; k++) {
    const yTop = (k + 1) * b.FH - 0.3, yBot = k * b.FH - 0.4, T = new Array(NC);
    for (let c = 0; c < NC; c++) {
      const x = cx(c), z = cz(c), list = [];
      for (let y = yTop, h; list.length < 6 && (h = S.down(x, z, y, yBot)); y = h.y - 0.03) if (h.n[1] >= 0.7) {
        const hit = S.ray({ x, y: h.y + BODY.STEP_UP + 0.05, z }, up, 6);   // over what he steps on (a rug, a sill)
        list.push({ y: h.y, hd: hit ? hit.t + BODY.STEP_UP + 0.05 : 6, fit: bodyFree(S, x, z, h.y) });
      }
      T[c] = list;
    }
    tops.push(T);
  }
  // reach: flood from just inside each street door on the ground floor, spot to spot (4-way) where his body fits and the
  // step is one he takes; a stair's treads carry him from one floor's grid into the next
  const id = (k, c, s) => (k * NC + c) * 6 + s, seen = new Uint8Array(b.floors * NC * 6), q = [];
  for (const [dx, , dz] of streetDoors(b)) for (const back of [0.4, 0.8, 1.2]) {
    const i = Math.floor((dx - b.x0) / G), j = Math.floor((dz - b.z0) / G), c = i * nz + Math.min(nz - 1, Math.max(0, j - Math.round(back / G)));
    if (i < 0 || i >= nx) continue;
    tops[0][c].forEach((t, s) => { if (t.fit && t.y < 0.6 && !seen[id(0, c, s)]) { seen[id(0, c, s)] = 1; q.push([0, c, s]); } });
  }
  while (q.length) {
    const [k, c, s] = q.pop(), i = Math.floor(c / nz), j = c % nz, y = tops[k][c][s].y;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, bb = j + dj; if (a < 0 || bb < 0 || a >= nx || bb >= nz) continue;
      const n = a * nz + bb;
      for (const k2 of [k, k + 1, k - 1]) {
        if (k2 < 0 || k2 >= b.floors) continue;
        tops[k2][n].forEach((t, s2) => { if (!t.fit || Math.abs(t.y - y) > BODY.STEP_UP || seen[id(k2, n, s2)]) return; seen[id(k2, n, s2)] = 1; q.push([k2, n, s2]); });
      }
    }
  }
  const reached = (k, c) => tops[k][c].some((t, s) => seen[id(k, c, s)]);
  if (arg('map')) for (let k = 0; k < b.floors; k++) {   // --map=1: '#' no floor, 'x' he doesn't fit, '.' fits not reached, 'o' reached
    const rows = []; for (let j = 0; j < nz; j += 2) { let s = ''; for (let i = 0; i < nx; i++) { const c = i * nz + j, T = tops[k][c]; s += !T.length ? '#' : reached(k, c) ? 'o' : T.some(t => t.fit) ? '.' : 'x'; } rows.push(s); }
    console.log(`${type} floor ${k} (x ${b.x0.toFixed(1)}..${b.x1.toFixed(1)} across, z ${b.z0.toFixed(1)}.. down, 0.5 m rows)\n` + rows.join('\n'));
  }
  // tally: a cell counts once per floor (its lowest top he fits on, or the one he reached)
  let stand = 0, reach = 0, low = 0, cramp = 0; const lowAt = [];
  for (let k = 0; k < b.floors; k++) for (let c = 0; c < NC; c++) {
    const T = tops[k][c]; if (!T.some(t => t.fit)) continue; stand++;
    const r = T.filter((t, s) => seen[id(k, c, s)]); if (!r.length) continue; reach++;
    const hd = Math.max(...r.map(t => t.hd));
    if (hd < 2.1) cramp++; if (hd < 1.85) { low++; if (lowAt.length < 6) lowAt.push([k, +cx(c).toFixed(1), +cz(c).toFixed(1), +hd.toFixed(2)]); }
  }
  const shut = rooms.filter(r => { let any = false; const k = r.floor;
    for (let x = r.x0 + 0.3; x < r.x0 + r.W - 0.3 && !any; x += G) for (let z = r.z0 + 0.3; z < r.z0 + r.D - 0.3 && !any; z += G) { const i = Math.floor((x - b.x0) / G), j = Math.floor((z - b.z0) / G); if (i >= 0 && j >= 0 && i < nx && j < nz && reached(k, i * nz + j)) any = true; }
    return !any; });
  const R = { floors: b.floors, FH: b.FH, rooms: rooms.length, stand, reach, unreached: stand ? +(1 - reach / stand).toFixed(3) : 1, cramped: reach ? +(cramp / reach).toFixed(3) : 0, low, lowAt, shut: shut.map(r => `${r.type}@${r.floor}[${r.x0.toFixed(1)},${r.z0.toFixed(1)} ${r.W.toFixed(1)}x${r.D.toFixed(1)}]`) };
  (out.types[type] ??= []).push(R);
  if (R.low) fails.push(`${type} #${sd}: ${R.low} cells he reaches with under 1.85 m over his feet, e.g. ${JSON.stringify(R.lowAt[0])}`);
  if (shut.length) fails.push(`${type} #${sd}: rooms he can't get into: ${R.shut.join(', ')}`);
  if (!reach) fails.push(`${type} #${sd}: he can't get in at all`);
  console.log(`${type} #${sd}: ${b.floors} floors at ${b.FH} m, ${rooms.length} rooms; reach ${reach}/${stand} cells (${(R.unreached * 100).toFixed(0)} % unreached), cramped ${(R.cramped * 100).toFixed(0)} %, low ${R.low}, shut ${R.shut.length ? R.shut.join(' ') : 'none'}`);
}
// the town hall (towngen addSite): one building on many levels (stairs, galleries), so one grid with up to 10 tops a cell,
// flooded from around its doors at the door's own height
if (arg('hall') !== '0') {
  const { townHallSteps, hallInsideSteps } = await import(ROOT + '/src/world/kits/townhall.js');
  const T = run(townHallSteps(7, { lod: 'full', part: 'shell' })), S = makeSolids();
  const sb = run(bakeSteps(T.solid)); sb.updateMatrixWorld(true); S.add('shell', sb);
  const ins = run(hallInsideSteps(7, () => {})); ins.updateMatrixWorld(true); S.add('in', ins);
  const [X0, Z0, X1, Z1] = [-23.5, -21.5, 12.5, 21.5], nx = Math.ceil((X1 - X0) / G), nz = Math.ceil((Z1 - Z0) / G), NC = nx * nz, up = new THREE.Vector3(0, 1, 0);
  const cx = c => X0 + (Math.floor(c / nz) + 0.5) * G, cz = c => Z0 + (c % nz + 0.5) * G, tops = new Array(NC);
  for (let c = 0; c < NC; c++) { const x = cx(c), z = cz(c), list = [];
    for (let y = 18, h; list.length < 10 && (h = S.down(x, z, y, -1.5)); y = h.y - 0.03) if (h.n[1] >= 0.7) {
      const hit = S.ray({ x, y: h.y + BODY.STEP_UP + 0.05, z }, up, 8);
      list.push({ y: h.y, hd: hit ? hit.t + BODY.STEP_UP + 0.05 : 8, fit: bodyFree(S, x, z, h.y) });
    }
    tops[c] = list; }
  const seen = new Set(), q = [], K = (c, s) => c * 10 + s;
  for (const d of T.solid.userData.doors) { const [dx, dy, dz] = d.at;
    for (let a = -4; a <= 4; a++) for (let e = -4; e <= 4; e++) { const i = Math.floor((dx - X0) / G) + a, j = Math.floor((dz - Z0) / G) + e;
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const c = i * nz + j;
      tops[c].forEach((t, s) => { if (t.fit && Math.abs(t.y - (dy ?? 0)) < 1.2 && !seen.has(K(c, s))) { seen.add(K(c, s)); q.push([c, s]); } }); } }
  while (q.length) { const [c, s] = q.pop(), i = Math.floor(c / nz), j = c % nz, y = tops[c][s].y;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, e = j + dj; if (a < 0 || e < 0 || a >= nx || e >= nz) continue; const n = a * nz + e;
      tops[n].forEach((t, s2) => { if (!t.fit || Math.abs(t.y - y) > BODY.STEP_UP || seen.has(K(n, s2))) return; seen.add(K(n, s2)); q.push([n, s2]); }); } }
  let stand = 0, reach = 0; const lv = {}, low = [];
  for (let c = 0; c < NC; c++) tops[c].forEach((t, s) => { if (!t.fit) return; stand++; if (!seen.has(K(c, s))) return; reach++;
    lv[Math.round(t.y)] = (lv[Math.round(t.y)] || 0) + 1; if (t.hd < 1.85) low.push([+cx(c).toFixed(1), +t.y.toFixed(2), +cz(c).toFixed(1), +t.hd.toFixed(2)]); });
  out.hall = { stand, reach, levels: lv, low: low.length, lowAt: low.slice(0, 6) };
  if (low.length) fails.push(`town hall: ${low.length} spots he reaches with under 1.85 m over his feet, e.g. ${JSON.stringify(low[0])}`);
  if (!reach) fails.push('town hall: he can\'t get in at all');
  console.log(`town hall: reach ${reach}/${stand} spots, by level ${JSON.stringify(lv)}, low ${low.length}`);
}
const dir = path.resolve(ROOT, '../build-cache/review/insides'); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'insides.json'), JSON.stringify({ ...out, fails }, null, 1));
console.log(fails.length ? `insides: ${fails.length} fails\n` + fails.slice(0, 30).join('\n') : 'insides: ALL OK');
process.exit(fails.length ? 1 : 0);
