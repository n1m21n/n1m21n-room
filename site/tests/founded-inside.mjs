// START_HERE step 3: walk into a founded shop, checked in node (no browser, no GPU).
//   check   every founded grocer and clinic with a kit building has a door on its front, a fitted inside (shopfit.js)
//           built from its own plan, a keeper spot behind the counter, and a clear walk from the street through the
//           door to the customer's spot at the counter (a body against the baked collision boxes of shell and inside)
//   render  the inside of one grocer and one clinic, from the door, software-rasterised to a PNG
//   node tests/founded-inside.mjs [--out dir]      exit 1 on any failure
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED } = await import('../src/world/founded.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');
const { lotBuilding, lotShop, LOT_SHOP, lotShopDoor, lotShopFit, lotShopInsideSteps } = await import('../src/open/towngen.js');
const { buildBuilding } = await import('../src/world/kits/buildings.js');
const { bake, BOX_N } = await import('../src/world/parts.js');
const { solids, hit, walk, render, R } = await import('./_inside-lib.mjs');
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/plan32';
fs.mkdirSync(OUT, { recursive: true });
const run = it => { let r; while (!(r = it.next()).done); return r.value; };

const world = toSeed('n1m21n'), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
const fails = [], rows = [], pick = {};
for (const L of P.lots) {
  if (!L.founded || !LOT_SHOP[L.use] || (process.env.ONLY && L.use !== process.env.ONLY)) continue;   // ONLY="game room": just that kind (the whole run is slow)
  const seed = childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`), b = lotBuilding(L, seed), sh = b && lotShop(L, b, seed), at = `${L.use} at ${Math.round(L.x)},${Math.round(L.z)}`;
  if (!b) { rows.push({ lot: at, kind: 'plain block', door: '-', inside: '-', keeper: '-', walk: '-' }); continue; }
  if (!sh) { fails.push(`${at}: no front`); continue; }
  const dr = lotShopDoor(b, sh), F = lotShopFit(b, sh), shell = bake(buildBuilding(b, { interiors: 'none', bake: false, shopCols: [sh.ci], hollowCols: [sh.ci] })), ib = run(lotShopInsideSteps(b, sh));
  const inX = x => x > sh.x0 && x < sh.x1, inZ = z => z > b.z0 && z < b.z1;
  const door = dr && inX(dr.x - dr.w / 2) && inX(dr.x + dr.w / 2) && Math.abs(dr.z - b.z1 - 0.17) < 1e-6;
  const keeper = inX(F.keeper.x) && inZ(F.keeper.z) && ib.userData.keeper?.x === F.keeper.x && ib.userData.keeper?.z === F.keeper.z;
  const inside = (ib.boxes?.length || 0) / BOX_N;
  const S = solids([shell, ib]), bad = walk(S, sh.x0 - 0.5, sh.x1 + 0.5, b.z0, b.z1 + 1.5, [dr.x, b.z1 + 1.2], [F.talk.x, F.talk.z]);
  const kHit = hit(S, F.keeper.x, F.keeper.z, 0.1) ?   // the keeper stands in the gap behind the counter, side-on
    'in a box' : 'clear';
  rows.push({ lot: at, kind: `${b.kind} ${sh.plan.kind}`, door: door ? `x ${dr.x.toFixed(2)} w ${dr.w.toFixed(2)}` : 'NONE', inside: `${inside} boxes`, keeper: keeper ? kHit : 'NONE', walk: bad || 'clear' });
  if (!door) fails.push(`${at}: no door on the front`);
  if (!inside) fails.push(`${at}: the inside built nothing`);
  if (!keeper) fails.push(`${at}: no keeper spot inside`);
  if (kHit !== 'clear') fails.push(`${at}: the keeper's spot is inside a fixture`);
  if (bad) fails.push(`${at}: ${bad}`);
  if (!pick[L.use] && b.kind === 'shophouse') pick[L.use] = { L, b, sh, dr, F, shell, ib };
}
console.table(rows);
for (const use of Object.keys(LOT_SHOP)) {
  if (process.env.ONLY && use !== process.env.ONLY) continue;
  const q = pick[use]; if (!q) { fails.push(`no ${use} shophouse lot to render`); continue; }
  const g = new THREE.Group(); g.add(q.ib);
  const man = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.65, 12), new THREE.MeshBasicMaterial({ color: '#C0392B' }));   // a stand-in for the keeper (no crowd rig in node)
  man.position.set(q.F.keeper.x, 0.83, q.F.keeper.z); g.add(man);
  const file = `${OUT}/founded-${use}-inside.png`;
  render(g, file, `Inside the founded ${use} at ${Math.round(q.L.x)},${Math.round(q.L.z)}: "${q.sh.plan.name}" (${q.sh.plan.kind}), red: the keeper's spot behind the counter · seen from the door`,
    { from: [q.dr.x, 1.55, q.b.z1 - 0.2], to: use === 'clinic'   // the clinic's fittings run round the room (bench, cabinet, couch at the back): look at the back
      ? [(q.sh.x0 + q.sh.x1) / 2, 0.8, q.b.z0 + 1.5] : [q.F.counter.x * 0.6 + q.dr.x * 0.4, 1.0, q.F.counter.z - 0.8] });
  console.log('wrote', file);
}
if (fails.length) { console.log('FAIL', fails.length, fails.slice(0, 12)); process.exit(1); }
console.log('PASS: every founded grocer and clinic with a kit building has a door, an inside, a keeper spot and a clear walk to the counter');
