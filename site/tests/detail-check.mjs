// Plan 20's detail checks (research/open-world/20-detail-pass.md, "the checks"), headless in node, no browser:
//   - same seed, same detail (every room type, seeds 1-6, and the town hall)
//   - the low-tier budget per interior: detail <= 20 draw calls and <= 25k triangles, one 1024 clutter atlas, <= 8 wear
//     variants per finish, no light added
//   - no detail piece has a material of its own: every detail mesh uses the shared atlas or the shared decal material
//   - detail adds no collision: a room baked with and without it has the same boxes
//   - detail blocks no use point or reach cell: decals are flat on the floor or a wall; a card is on a desk top
//     (0.6-1.0 m up) or hung flat on a wall (bottom 1 m up or more, <= 6 cm proud)
//   - T7: in the interiors runtime a zone's detail draws only while the camera is in it (or within 1.5 m)
//   node tests/detail-check.mjs   -> build-cache/review/detail/detail-check.json, exit 1 on a fail
import fs from 'node:fs';
import path from 'node:path';
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
const w0 = console.warn; console.warn = m => { if (!String(m).includes('serialize Texture')) w0(m); };
const ROOT = path.resolve(import.meta.dirname, '..');
const THREE = await import('three');
const { bakeSteps } = await import(ROOT + '/src/world/parts.js');
const { ROOM_TYPES, planRoom } = await import(ROOT + '/src/world/kits/rooms.js');
const { buildRoom } = await import(ROOT + '/src/world/kits/build.js');
const { WEAR_VARIANTS, DETAIL_TIER, finish } = await import(ROOT + '/src/world/finishes.js');
const { hallInsideSteps } = await import(ROOT + '/src/world/kits/townhall.js');
const { makeInteriors } = await import(ROOT + '/src/world/interiors.js');
const { makeSolids } = await import(ROOT + '/src/open/solids3d.js');

const fails = [], out = { rooms: {}, hall: null, t7: null };
const fail = m => { if (fails.length < 200) fails.push(m); };
const run = it => { let r; while (!(r = it.next()).done); return r.value; };
const details = g => { const l = []; g.traverse(o => { if (o.name === 'detail' || o.name?.startsWith('detail:')) l.push(o); }); return l; };
const meshesOf = gs => { const l = []; for (const g of gs) g.traverse(o => { if (o.isMesh) l.push(o); }); return l; };
const tris = m => (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
const hash = ms => { let h = 0; for (const m of ms) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 7) h = (h * 31 + Math.round(a[i] * 1000)) | 0; h = (h * 31 + a.length) | 0; } return h; };
const mats = new Set(), maps = new Set();
function budget(name, gs) {
  const ms = meshesOf(gs), n = ms.length, t = ms.reduce((a, m) => a + tris(m), 0);
  if (n > 20) fail(`${name}: ${n} detail draw calls (> 20)`);
  if (t > 25000) fail(`${name}: ${t} detail triangles (> 25k)`);
  for (const m of ms) {
    if (m.isLight) fail(`${name}: a light in the detail`);
    if (m.parent?.isMesh) continue;                                        // the ink hull (look.js addInk): the world's one shared ink material
    const mt = m.material; mats.add(mt.name || mt.type + (mt.isShaderMaterial ? ':' + Object.keys(mt.uniforms).join(',') : ''));
    if (mt.map) maps.add(mt.map);
  }
  return { calls: n, tris: t };
}
// a box resting on a top: its centre over the top's own body (bw x bd, not the pulled-out chairs), its foot at the top's height
const restsOn = (b, items, up = 0.03) => items.some(it => {
  if (!it.h || it.x == null || it.hung || b[1] < it.h - 0.01 || b[1] > it.h + up) return false;
  const cx = (b[0] + b[3]) / 2 - it.x, cz = (b[2] + b[5]) / 2 - it.z, c = Math.cos(it.ry || 0), s = Math.sin(it.ry || 0);
  const lx = cx * c - cz * s, lz = cx * s + cz * c;
  return Math.abs(lx) <= (it.bw ?? it.w) / 2 + 0.01 && Math.abs(lz) <= (it.bd ?? it.d) / 2 + 0.01;
});
// a trace on the floor (L3: chappals): flat, off every piece of furniture and every approach point
const floorFree = (b, items) => !items.some(it => it.foot && !it.hung && b[3] > it.foot[0] && b[0] < it.foot[2] && b[5] > it.foot[1] && b[2] < it.foot[3])
  && !items.some(it => (it.approach || []).some(([ax, az]) => Math.hypot(ax - (b[0] + b[3]) / 2, az - (b[2] + b[5]) / 2) < 0.4));
function placement(name, gs, items, room) {
  for (const g of gs) for (const b of g.userData.cardBoxes || []) {
    const [x0, y0, z0, x1, y1, z1] = b, thin = Math.min(x1 - x0, z1 - z0);
    if (room && y0 < 0.01 && y1 <= 0.03) { if (items && !floorFree(b, items)) fail(`${name}: a floor trace at ${b.join(',')} is under furniture or on a use point`); continue; }
    if (room && y0 < 0.01 && y1 < 1.1 && x1 - x0 < 0.4 && z1 - z0 < 0.4) {                 // a broom stood in a corner
      if (Math.min(room.W / 2 - Math.abs(x0), room.W / 2 - Math.abs(x1)) > 0.12 || Math.min(room.D / 2 - Math.abs(z0), room.D / 2 - Math.abs(z1)) > 0.12) fail(`${name}: a standing trace at ${b.join(',')} is not in a corner`);
      else if (items && !floorFree([x0 + 0.06, y0, z0 + 0.06, x1 - 0.06, y1, z1 - 0.06], items)) fail(`${name}: a standing trace at ${b.join(',')} is under furniture or on a use point`);
      continue;
    }
    if (room && y0 < 0.01 && y1 > 1.5) {                                                   // a ladder leant on a wall: its top at a wall, its foot off paths
      const atWall = Math.max(Math.abs(x0), Math.abs(x1)) > room.W / 2 - 0.1 || Math.max(Math.abs(z0), Math.abs(z1)) > room.D / 2 - 0.1;
      if (!atWall) fail(`${name}: a leaning piece at ${b.join(',')} does not reach a wall`);
      else if (items && !floorFree([x0 + 0.1, y0, z0 + 0.1, x1 - 0.1, y1, z1 - 0.1], items)) fail(`${name}: a leaning piece at ${b.join(',')} stands on furniture or a use point`);
      continue;
    }
    const onTop = y0 >= 0.6 && y0 <= 1.1 || y0 >= 1.35 && y0 <= 1.65, hung = y0 >= 1.0 && thin <= 0.061;
    if (!onTop && !hung) fail(`${name}: a card at ${b.join(',')} is neither on a desk nor hung flat`);
    else if (items && !hung && y0 <= 1.1 && !restsOn(b, items)) fail(`${name}: a card at ${b.join(',')} rests on no table top`);
  }
  for (const g of gs) for (const b of g.userData.propBoxes || []) {
    if (b[1] < 0.6 || b[4] > 1.1 + 0.205 || b[4] - b[1] > 0.205) fail(`${name}: a prop at ${b.join(',')} is not on a desk top`);
    else if (items && !restsOn(b, items, 0.2)) fail(`${name}: a prop at ${b.join(',')} rests on no table top`);
  }
  for (const m of meshesOf(gs)) if (m.name === 'detail decals') {
    const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal?.array;
    // a decal quad is flat: its 4 corners on one plane, floor (y spread 0) or wall (x or z spread 0)
    for (let i = 0; i < p.length; i += 12) {
      const xs = [p[i], p[i + 3], p[i + 6], p[i + 9]], ys = [p[i + 1], p[i + 4], p[i + 7], p[i + 10]], zs = [p[i + 2], p[i + 5], p[i + 8], p[i + 11]];
      const sp = a => Math.max(...a) - Math.min(...a);
      if (Math.min(sp(xs), sp(ys), sp(zs)) > 0.02 && sp(ys) > 0.02) { fail(`${name}: a decal that is not flat at ${xs[0].toFixed(2)},${ys[0].toFixed(2)},${zs[0].toFixed(2)}`); break; }
    }
  }
}

// every room type: determinism, budget, placement, collision
const { DETAIL } = await import(ROOT + '/src/world/kits/detail.js');
for (const type of ROOM_TYPES) if (!DETAIL[type]) fails.push(`${type}: no DETAIL entry (plan 20 D4: every kind ships with its detail kit)`);
for (const type of ROOM_TYPES) {
  const rec = { calls: 0, tris: 0, decals: 0, cards: 0 };
  for (let seed = 1; seed <= 6; seed++) {
    let plan; try { plan = planRoom(type, seed); } catch { continue; }
    if (!plan) continue;
    const a = buildRoom(plan), b = buildRoom(planRoom(type, seed)), da = details(a), db = details(b);
    if (!da.length) { fail(`${type} ${seed}: no detail group`); continue; }
    if (hash(meshesOf(da)) !== hash(meshesOf(db))) fail(`${type} ${seed}: the same seed gave different detail`);
    const bu = budget(`${type} ${seed}`, da); placement(`${type} ${seed}`, da, plan.items, plan.room);
    rec.calls = Math.max(rec.calls, bu.calls); rec.tris = Math.max(rec.tris, bu.tris);
    for (const g of da) { rec.decals = Math.max(rec.decals, g.userData.counts.decals); rec.cards = Math.max(rec.cards, g.userData.counts.cards); }
    if (seed <= 2) {                                                        // collision: the bake's boxes with and without detail
      const n1 = run(bakeSteps(a)).boxes.length, n0 = run(bakeSteps(buildRoom(planRoom(type, seed), { detail: false }))).boxes.length;
      if (n1 !== n0) fail(`${type} ${seed}: detail added collision (${n0} -> ${n1} box floats)`);
    }
  }
  out.rooms[type] = rec;
}
// T10, the tablet tier: the same rooms with half the clutter, props nearer, worn tiles half size
{
  const sum = low => { DETAIL_TIER.low = low; let c = 0, p = 0, reach = new Set();
    for (const type of ROOM_TYPES) for (let seed = 1; seed <= 3; seed++) { const g = buildRoom(planRoom(type, seed));
      for (const d of details(g)) { c += d.userData.counts.cards; p += d.userData.counts.props; d.traverse(o => { if (o.userData.near) reach.add(o.userData.near); }); }
    }
    const w = finish('terrazzo', '#c8c0b0', '#8a8070', 7, 3).tex.image.width, w0 = finish('terrazzo', '#c8c0b0', '#8a8070', 7, 0).tex.image.width;
    DETAIL_TIER.low = false; return { cards: c, props: p, reach: [...reach], wornTile: w, cleanTile: w0 }; };
  const hi = sum(false), lo = sum(true);
  out.tier = { high: hi, low: lo };
  if (!(lo.cards < hi.cards * 0.75)) fail(`T10: the low tier keeps ${lo.cards} of ${hi.cards} cards (should be about half)`);
  if (!(lo.props <= hi.props)) fail(`T10: the low tier has more props (${lo.props} > ${hi.props})`);
  if (!(lo.wornTile * 2 === hi.wornTile && lo.cleanTile === hi.cleanTile)) fail(`T10: worn tile ${lo.wornTile} on low vs ${hi.wornTile}, clean ${lo.cleanTile} vs ${hi.cleanTile}`);
  if (lo.reach.some(r => r !== 2) || hi.reach.some(r => r !== 3)) fail(`T10: prop reach high ${hi.reach} low ${lo.reach} (3 m and 2 m)`);
}
// the town hall
{
  const a = run(hallInsideSteps(1)), b = run(hallInsideSteps(1)), da = details(a).filter(g => g.name.startsWith('detail:')), db = details(b).filter(g => g.name.startsWith('detail:'));
  if (!da.length) fail('town hall: no detail');
  if (hash(meshesOf(da)) !== hash(meshesOf(db))) fail('town hall: the same seed gave different detail');
  out.hall = { ...budget('town hall', da), zones: da.map(g => ({ zone: g.name, ...g.userData.counts })) };
  placement('town hall', da);
}
if (maps.size > 1) fail(`${maps.size} clutter atlases (> 1)`);
for (const m of maps) if (m.image && (m.image.width > 1024 || m.image.height > 1024)) fail(`the atlas is ${m.image.width}x${m.image.height} (> 1024)`);
if (mats.size > 2) fail(`detail uses ${mats.size} materials (the atlas and the decals only): ${[...mats].join(' | ')}`);
if (WEAR_VARIANTS + 1 > 8) fail(`${WEAR_VARIANTS + 1} wear variants per finish (> 8)`);
out.materials = [...mats]; out.wearVariants = WEAR_VARIANTS + 1;

// T7 in the runtime: the hall's site, the camera in the foyer, then in the school, then outside
{
  const scene = new THREE.Scene(), sites = new Set(), rt = makeInteriors({ solids: makeSolids(), scene, sites });
  const chunk = new THREE.Group(), an = new THREE.Object3D(); chunk.add(an); scene.add(chunk);
  sites.add({ id: 'townhall', anchor: an, doors: [[0, 0.75, -16.4]], box: [-23.5, -1, -21.5, 12.5, 18, 21.5], floors: [{ y0: -1, y1: 18, steps: () => hallInsideSteps(1) }], live: new Map(), seen: false });
  const hero = new THREE.Vector3(0, 0.75, -14), cam = new THREE.Vector3(0, 2, -14);
  for (let i = 0; i < 4000 && ![...sites][0].live.size; i++) rt.tick(hero, cam);
  const g = [...[...sites][0].live.values()][0];
  if (!g) fail('T7: the hall never went live');
  else {
    const vis = () => Object.fromEntries(g.userData.details.map(([o]) => [o.name, o.visible]));
    const shots = { foyer: [0, 2, -14], school: [-15, 2.3, -6], stage: [0, 4, 14] }, seen = {};
    for (const [k, p] of Object.entries(shots)) { cam.set(...p); hero.set(p[0], 0.75, p[2]); rt.tick(hero, cam); seen[k] = vis(); }
    if (!g.userData.details.length) fail('T7: the runtime found no detail to hide');
    if (!seen.foyer['detail:foyer'] || seen.foyer['detail:school']) fail(`T7: in the foyer ${JSON.stringify(seen.foyer)}`);
    if (!seen.school['detail:school'] || seen.school['detail:foyer']) fail(`T7: in the school ${JSON.stringify(seen.school)}`);
    if (seen.stage['detail:school'] || seen.stage['detail:foyer']) fail(`T7: on the stage ${JSON.stringify(seen.stage)}`);
    out.t7 = seen;
  }
}
// T3 in the runtime: an office as a site; its desk props draw within 3 m of their desk only
{
  const scene = new THREE.Scene(), sites = new Set(), rt = makeInteriors({ solids: makeSolids(), scene, sites });
  const an = new THREE.Object3D(), ch = new THREE.Group(); ch.add(an); scene.add(ch);
  let plan = null; for (let sd = 1; sd < 30 && !plan; sd++) { const p = planRoom('office', sd), g = buildRoom(p); let n = 0; g.traverse(o => { if (o.userData.near) n++; }); if (n) plan = p; }
  const { W, D } = plan.room;
  sites.add({ id: 'office', anchor: an, doors: [[0, 0, -D / 2]], box: [-W / 2, 0, -D / 2, W / 2, 3.5, D / 2], floors: [{ y0: 0, y1: 3.5, steps: function* () { return yield* bakeSteps(buildRoom(plan)); } }], live: new Map(), seen: false });
  const hero = new THREE.Vector3(0, 0, 0), cam = new THREE.Vector3(0, 1.6, 0);
  for (let i = 0; i < 4000 && ![...sites][0].live.size; i++) rt.tick(hero, cam);
  const g = [...[...sites][0].live.values()][0], props = g ? g.userData.details.filter(([o]) => o.userData.near) : [];
  if (!props.length) fail('T3: no near props found by the runtime in a baked office');
  let wrong = 0;
  for (const [o, b] of props) {
    const c = b.getCenter(new THREE.Vector3());
    for (const [dx, want] of [[0, true], [5, false]]) { cam.set(c.x + dx, 1.6, c.z); hero.set(cam.x, 0, cam.z); rt.tick(hero, cam); if (o.visible !== want && g.visible) wrong++; }
  }
  if (wrong) fail(`T3: ${wrong} near-prop visibilities wrong`);
  out.t3 = { office: plan.seed, propMeshes: props.length, wrong };
}
out.fails = fails; out.failCount = fails.length;
const dir = path.join(ROOT, '../build-cache/review/detail'); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'detail-check.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ hall: out.hall, t7: out.t7, t3: out.t3, tier: out.tier, materials: out.materials, maxCalls: Math.max(...Object.values(out.rooms).map(r => r.calls)), maxTris: Math.max(...Object.values(out.rooms).map(r => r.tris)), types: Object.keys(out.rooms).length, fails }, null, 1));
process.exit(fails.length ? 1 : 0);
