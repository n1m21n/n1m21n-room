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
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/plan32';
fs.mkdirSync(OUT, { recursive: true });
const run = it => { let r; while (!(r = it.next()).done); return r.value; };

// a body (radius R, from step height to head) against the boxes: blocked where a box that is not a step reaches into it
const R = 0.22, STEP = 0.35, HEAD = 1.7;
function solids(groups) {
  const out = [];
  for (const g of groups) { const b = g.boxes || []; for (let i = 0; i < b.length; i += BOX_N) {
    const c = [b[i], b[i + 1], b[i + 2]], ax = [[b[i + 3], b[i + 4], b[i + 5]], [b[i + 6], b[i + 7], b[i + 8]], [b[i + 9], b[i + 10], b[i + 11]]];
    const ey = ax.reduce((s, a) => s + Math.abs(a[1]), 0); if (c[1] + ey < STEP || c[1] - ey > HEAD) continue;   // floor, a step, or overhead
    const u = ax.map(a => { const l = Math.hypot(...a); return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l, l] : null; });
    for (let k = 0; k < 3; k++) if (!u[k]) {                                       // a flat part: its thin axis is across the other two
      const [p, q] = [u[(k + 1) % 3], u[(k + 2) % 3]]; if (!p || !q) { u[k] = null; continue; }
      const x = p[1] * q[2] - p[2] * q[1], y = p[2] * q[0] - p[0] * q[2], z = p[0] * q[1] - p[1] * q[0], l = Math.hypot(x, y, z) || 1; u[k] = [x / l, y / l, z / l, 0];
    }
    if (u.some(v => !v)) continue; out.push({ c, ax: u });
  } }
  return out;
}
const YS = Array.from({ length: 10 }, (_, k) => STEP + (HEAD - STEP) * k / 9);   // the body's column, sampled up its height
const hit = (S, x, z, r = R) => S.some(({ c, ax }) => YS.some(y => ax.every(([ux, uy, uz, l]) => {   // inside the box grown by R across the ground
  const d = (x - c[0]) * ux + (y - c[1]) * uy + (z - c[2]) * uz; return Math.abs(d) <= l + r * Math.hypot(ux, uz) + 0.02;
})));
// breadth-first on a 0.1 m grid over the unit and a strip of street in front: can the body get from the street to the spot?
function walk(S, x0, x1, z0, z1, from, to) {
  const h = 0.1, nx = Math.ceil((x1 - x0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, cell = (x, z) => [Math.round((x - x0) / h), Math.round((z - z0) / h)];
  const seen = new Uint8Array(nx * nz), [fi, fj] = cell(...from), [ti, tj] = cell(...to), q = [[fi, fj]];
  if (hit(S, ...from)) return 'street spot blocked';
  seen[fj * nx + fi] = 1;
  while (q.length) { const [i, j] = q.shift(); if (Math.abs(i - ti) <= 1 && Math.abs(j - tj) <= 1) return null;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
      seen[b * nx + a] = 1; if (!hit(S, x0 + a * h, z0 + b * h)) q.push([a, b]); } }
  return 'no way from the street to the counter';
}

const world = toSeed('n1m21n'), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
const fails = [], rows = [], pick = {};
for (const L of P.lots) {
  if (!L.founded || !LOT_SHOP[L.use]) continue;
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
// a flat-shaded z-buffer raster of a group, three-quarter view from the street
function render(group, file, label, view) {
  const W = 900, H = 700, img = new Float32Array(W * H * 3).fill(0), zb = new Float32Array(W * H).fill(Infinity);
  for (let i = 0; i < W * H; i++) { const y = Math.floor(i / W) / H; img[i * 3] = 0.78 + 0.1 * y; img[i * 3 + 1] = 0.84 + 0.06 * y; img[i * 3 + 2] = 0.9; }
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 500), dist = Math.max(sz.x, sz.y) * 1.55;
  if (view) { cam.fov = 62; cam.position.set(...view.from); cam.lookAt(...view.to); } else { cam.position.set(c.x - dist * 0.45, Math.max(1.7, c.y * 0.55), bb.max.z + dist * 0.9); cam.lookAt(c.x, c.y * 0.8, c.z); } cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const sun = new THREE.Vector3(-0.4, 0.8, 0.6).normalize(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], p = [0, 0, 0].map(() => new THREE.Vector3());
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  group.traverse(o => {
    if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
    const mt = Array.isArray(o.material) ? o.material[0] : o.material, col = mt?.uniforms?.uColor?.value || mt?.color || { r: 0.6, g: 0.6, b: 0.6 };
    if (mt?.transparent && (mt.opacity ?? 1) < 0.35) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, nt = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) { const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k; v[k].fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld); p[k].copy(v[k]).project(cam); }
      if (p.some(q => q.z < -1 || q.z > 1)) continue;
      n.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0])).normalize();
      const sh = 0.45 + 0.55 * Math.abs(n.dot(sun));
      const X = p.map(q => (q.x + 1) / 2 * W), Y = p.map(q => (1 - q.y) / 2 * H);
      const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(W - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(H - 1, Math.ceil(Math.max(...Y)));
      const d = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(d) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const a = ((X[1] - x - 0.5 + 0.5) * (Y[2] - y - 0.5) - (X[2] - x - 0.5) * (Y[1] - y - 0.5)) / d, b = ((X[2] - x - 0.5) * (Y[0] - y - 0.5) - (X[0] - x - 0.5) * (Y[2] - y - 0.5)) / d, g = 1 - a - b;
        if (a < 0 || b < 0 || g < 0) continue;
        const z = a * p[0].z + b * p[1].z + g * p[2].z, i = y * W + x; if (z >= zb[i]) continue; zb[i] = z;
        img[i * 3] = col.r * sh; img[i * 3 + 1] = col.g * sh; img[i * 3 + 2] = col.b * sh;
      }
    }
  });
  const raw = Buffer.alloc(W * H * 3); for (let i = 0; i < raw.length; i++) raw[i] = Math.max(0, Math.min(255, Math.round(Math.pow(Math.min(1, img[i]), 1 / 1.1) * 255)));
  fs.writeFileSync(file + '.rgb', raw);
  execFileSync('python3', ['-c', `import sys\nfrom PIL import Image, ImageDraw, ImageFont\nim=Image.frombytes('RGB',(${W},${H}),open(sys.argv[1],'rb').read())\nd=ImageDraw.Draw(im)\ntry: f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',22)\nexcept Exception: f=None\nd.rectangle([0,0,${W},40],fill='#F4F1EA')\nd.text((14,9),sys.argv[3],fill='#222',font=f)\nim.save(sys.argv[2])`, file + '.rgb', file, label]);
  fs.unlinkSync(file + '.rgb');
}
for (const use of Object.keys(LOT_SHOP)) {
  const q = pick[use]; if (!q) { fails.push(`no ${use} shophouse lot to render`); continue; }
  const g = new THREE.Group(); g.add(q.ib);
  const man = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.65, 12), new THREE.MeshBasicMaterial({ color: '#C0392B' }));   // a stand-in for the keeper (no crowd rig in node)
  man.position.set(q.F.keeper.x, 0.83, q.F.keeper.z); g.add(man);
  const file = `${OUT}/founded-${use}-inside.png`;
  render(g, file, `Inside the founded ${use} at ${Math.round(q.L.x)},${Math.round(q.L.z)}: "${q.sh.plan.name}" (${q.sh.plan.kind}), red: the keeper's spot behind the counter · seen from the door`,
    { from: [q.dr.x, 1.55, q.b.z1 - 0.2], to: [q.F.counter.x * 0.6 + q.dr.x * 0.4, 1.0, q.F.counter.z - 0.8] });
  console.log('wrote', file);
}
if (fails.length) { console.log('FAIL', fails.length, fails.slice(0, 12)); process.exit(1); }
console.log('PASS: every founded grocer and clinic with a kit building has a door, an inside, a keeper spot and a clear walk to the counter');
