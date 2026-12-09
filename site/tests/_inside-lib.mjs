// Shared by the founded-shop tests: a body against baked collision boxes, a walk search, and a software raster to PNG
// (no browser, no GPU). Importers stub document first (see founded-inside.mjs).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import { BOX_N } from '../src/world/parts.js';
// a body (radius R, from step height to head) against the boxes: blocked where a box that is not a step reaches into it
export const R = 0.22, STEP = 0.35, HEAD = 1.7;
export function solids(groups) {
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
export const hit = (S, x, z, r = R) => S.some(({ c, ax }) => YS.some(y => ax.every(([ux, uy, uz, l]) => {   // inside the box grown by R across the ground
  const d = (x - c[0]) * ux + (y - c[1]) * uy + (z - c[2]) * uz; return Math.abs(d) <= l + r * Math.hypot(ux, uz) + 0.02;
})));
// breadth-first on a 0.1 m grid over the unit and a strip of street in front: can the body get from the street to the spot?
export function walk(S, x0, x1, z0, z1, from, to) {
  const h = 0.1, nx = Math.ceil((x1 - x0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, cell = (x, z) => [Math.round((x - x0) / h), Math.round((z - z0) / h)];
  const seen = new Uint8Array(nx * nz), [fi, fj] = cell(...from), [ti, tj] = cell(...to), q = [[fi, fj]];
  if (hit(S, ...from)) return 'street spot blocked';
  seen[fj * nx + fi] = 1;
  while (q.length) { const [i, j] = q.shift(); if (Math.abs(i - ti) <= 1 && Math.abs(j - tj) <= 1) return null;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
      seen[b * nx + a] = 1; if (!hit(S, x0 + a * h, z0 + b * h)) q.push([a, b]); } }
  return 'no way from the street to the counter';
}


// a flat-shaded z-buffer raster of a group, three-quarter view from the street
export function render(group, file, label, view) {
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
