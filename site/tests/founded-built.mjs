// Plan 33 A: what the game builds on the lots the agents founded, checked in node (no browser, no GPU).
//   check   every founded shop or clinic lot with a kit building opens its ground floor as that use's shop front
//   render  one grocer lot and one clinic lot, the building and its front software-rasterised to a PNG
//   node tests/founded-built.mjs [--out dir]      exit 1 on any failure
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED } = await import('../src/world/founded.js');
const { toSeed, childSeed } = await import('../src/world/seed.js');
const { lotBuilding, lotShop, LOT_SHOP } = await import('../src/open/towngen.js');
const { buildBuilding } = await import('../src/world/kits/buildings.js');
const { buildShopSteps } = await import('../src/world/kits/shops.js');
const oi = process.argv.indexOf('--out'), OUT = oi > 0 ? process.argv[oi + 1] : '../build-cache/review/plan32';
fs.mkdirSync(OUT, { recursive: true });

const world = toSeed('n1m21n'), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
const fails = [], rows = {}, pick = {};
for (const L of P.lots) {
  if (!L.founded || !LOT_SHOP[L.use]) continue;
  const seed = childSeed(world, `lot${Math.round(L.x)},${Math.round(L.z)}`), b = lotBuilding(L, seed), sh = lotShop(L, b, seed);
  const k = `${L.use} · ${b ? b.kind : 'plain block'} · ${sh ? 'shop front' : 'no front'}`; rows[k] = (rows[k] || 0) + 1;
  if (b && !sh) fails.push(`${L.use} at ${Math.round(L.x)},${Math.round(L.z)}: a ${b.kind} with no front`);
  if (b && sh && !pick[L.use] && b.kind === 'shophouse') pick[L.use] = { L, b, sh };
}
console.table(Object.entries(rows).map(([k, n]) => ({ lot: k, n })));

// a flat-shaded z-buffer raster of a group, three-quarter view from the street
function render(group, file, label) {
  const W = 900, H = 700, img = new Float32Array(W * H * 3).fill(0), zb = new Float32Array(W * H).fill(Infinity);
  for (let i = 0; i < W * H; i++) { const y = Math.floor(i / W) / H; img[i * 3] = 0.78 + 0.1 * y; img[i * 3 + 1] = 0.84 + 0.06 * y; img[i * 3 + 2] = 0.9; }
  group.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(group), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 500), dist = Math.max(sz.x, sz.y) * 1.55;
  cam.position.set(c.x - dist * 0.45, Math.max(1.7, c.y * 0.55), bb.max.z + dist * 0.9); cam.lookAt(c.x, c.y * 0.8, c.z); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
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
  const raw = buildBuilding(q.b, { interiors: 'none', bake: false, shopCols: [q.sh.ci] });
  const it = buildShopSteps(q.sh.plan, q.sh.x1 - q.sh.x0 + 0.1); let r; while (!(r = it.next()).done); const sg = r.value;
  sg.position.set((q.sh.x0 + q.sh.x1) / 2, 0, q.b.z1 + 0.17 + 0.02); raw.add(sg);
  const file = `${OUT}/founded-${use}.png`;
  render(raw, file, `Founded ${use} at ${Math.round(q.L.x)},${Math.round(q.L.z)}: ${q.b.kind}, ${q.b.floors} floors, front "${q.sh.plan.name}" (${q.sh.plan.kind})`);
  console.log('wrote', file);
}
if (fails.length) { console.log('FAIL', fails.length, fails.slice(0, 10)); process.exit(1); }
console.log('PASS: every founded shop and clinic with a kit building has its front');
