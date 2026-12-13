// Plan 26 D3 gate: pop-in. Drive the spiral town and, at every chunk swap (far -> full, full -> far, a relight at
// dusk) and every new chunk (a hole filled), draw the same view just before and just after and count the pixels that
// changed. A swap is visible when more than 2 pixels (at 640x400) change by more than 16/255. Gate: 0 visible swaps.
//   node tests/play/popin.mjs [--frames=900] [--hour=11] [--route=spawn|far]
// -> build-cache/review/tests/play-popin.json, worst swaps as before/after stills in build-cache/review/play/popin/
import fs from 'node:fs';
import path from 'node:path';
import { boot, SPAWN } from './lib.mjs';
import { arg } from '../lib/harness.mjs';

const FRAMES = +arg('frames', 900), HOUR = +arg('hour', 11), W = 640, H = 400, TH = 16, VIS = 2;
const { page, out, R, done } = await boot('popin', { hour: HOUR });
const res = await page.evaluate(async ({ FRAMES, W, H, TH, VIS, SPAWN }) => {
  const Wd = window.world, THREE = Wd.THREE, rr = Wd.renderer;
  const rt = new THREE.WebGLRenderTarget(W, H), A = new Uint8Array(W * H * 4), B = new Uint8Array(W * H * 4);
  const grab = buf => { const cam = Wd.camera, a = cam.aspect; cam.aspect = W / H; cam.updateProjectionMatrix(); rr.setRenderTarget(rt); rr.render(Wd.scene, cam); rr.readRenderTargetPixels(rt, 0, 0, W, H, buf); rr.setRenderTarget(null); cam.aspect = a; cam.updateProjectionMatrix(); };
  const swaps = [], shots = [];
  let live = false, mid = null;
  // a failing swap says where it is: the changed pixels' box, and what stands behind the middle changed pixel after the
  // swap (its world point and colour), so the piece can be found without running the game again
  const where = (p) => {
    const at = []; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > TH) at.push(i / 4);
    const xs = at.map(i => i % W), ys = at.map(i => H - 1 - (i / W | 0)), mid = at[at.length >> 1], cam = Wd.camera, a = cam.aspect;
    const out = { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], was: [...A.slice(mid * 4, mid * 4 + 3)], now: [...B.slice(mid * 4, mid * 4 + 3)], hits: [] };
    try {
      cam.aspect = W / H; cam.updateProjectionMatrix();
      const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((mid % W + 0.5) / W * 2 - 1, ((mid / W | 0) + 0.5) / H * 2 - 1), cam);
      const seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      out.hits = rc.intersectObjects(Wd.scene.children, true).filter(h => h.object.isMesh && seen(h.object)).slice(0, 3)
        .map(h => ({ d: +h.distance.toFixed(2), at: h.point.toArray().map(v => +v.toFixed(2)), mesh: h.object.name || h.object.parent?.name || h.object.type }));
      // which side of the cross-fade it comes from: draw again without the new group, then without the ghost, and list
      // what in either cannot fade (no uCut, or a list of materials)
      const here = Wd.scene.children.filter(o => Math.abs(o.position.x - p.x) < 0.5 && Math.abs(o.position.z - p.z) < 0.5 && o.visible);
      const left = () => { const C = new Uint8Array(A.length); grab(C); return at.filter(i => Math.max(Math.abs(A[i * 4] - C[i * 4]), Math.abs(A[i * 4 + 1] - C[i * 4 + 1]), Math.abs(A[i * 4 + 2] - C[i * 4 + 2])) > TH).length; };
      out.groups = here.map(g => {
        const bare = []; g.traverse(o => { const m = o.material; if (o.isMesh && (Array.isArray(m) || !m?.uniforms?.uCut) && bare.length < 4) bare.push(`${o.name || o.type}:${Array.isArray(m) ? 'list' : m?.type}`); });
        let cutV = null; g.traverse(o => { cutV ??= o.material?.uniforms?.uCut?.value ?? null; });
        g.visible = false; const off = left(); g.visible = true;
        return { uCut: cutV, meshes: g.children.length, stillChanged: off, bare };
      });
      out.again = left();
      // is it the fading copies of the old materials, or the order they are drawn in? put the originals back and draw again
      const F = Wd.fades.filter(F => F.old).at(-1);
      if (F) { for (const [o, m] of F.out) o.material = m; out.originals = left(); for (const [o, , n] of F.out) o.material = n;
        const keys = ['vertexColors', 'fog', 'lights', 'colorWrite', 'visible', 'transparent', 'depthWrite', 'forceSinglePass', 'alphaToCoverage', 'precision', 'glslVersion'];
        out.copy = F.out.map(([o, m, n]) => [o.name || o.type, o.renderOrder, m.id, keys.filter(k => m[k] !== n[k]), Object.keys(m.uniforms).filter(k => k !== 'uCut' && k !== 'uStub' && m.uniforms[k] !== n.uniforms[k])]); }
    } catch (e) { out.err = String(e); }
    cam.aspect = a; cam.updateProjectionMatrix(); return out;
  };
  window.__swapHook = (ph, p, lod, old) => {
    if (!live) return;
    if (ph === 'pre') { grab(A); return; }
    grab(B); let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > TH) n++;
    const d = Math.round(Math.hypot(p.x - Wd.camera.position.x, p.z - Wd.camera.position.z));
    const s = { key: p.key, zone: p.zone, kind: old ? `${old.lod}>${lod}` : `new>${lod}`, px: n, d, f: Wd.frames ?? 0 };
    if (n > VIS) s.where = where(p);
    swaps.push(s); if (s.kind === 'far>full' && !mid) mid = { at: (Wd.frames ?? 0) + 9 };
    if (n > VIS) { const keep = shots.length < 6 || n > Math.min(...shots.map(q => q.px)); if (keep) { shots.push({ px: n, key: p.key, kind: s.kind, a: A.slice(), b: B.slice() }); shots.sort((x, y) => y.px - x.px); shots.length = Math.min(shots.length, 6); } }
  };
  // the route: glide along drivable roads at 12 m/s (a car's pace), the camera behind him looking ahead; at a road's end,
  // the nearest unvisited road starts where this one ended (a teleport of a few metres at a junction)
  const roads = Wd.town.roads.filter(r => !['alley', 'lane'].includes(r.kind) && r.pts.length > 1), used = new Set();
  const nearest = (x, z) => { let b = null; roads.forEach((r, k) => { if (used.has(k)) return; r.pts.forEach(([px, pz], m) => { const d = Math.hypot(px - x, pz - z); if (!b || d < b.d) b = { d, k, m }; }); }); return b; };
  Wd.keys.clear(); Wd.teleport(SPAWN[0], SPAWN[1], 0); Wd.step(30, 1 / 30, false);
  let cur = nearest(SPAWN[0], SPAWN[1]), pts = null, seg = 0, t = 0, dir = 1;
  const pick = (x, z) => { cur = nearest(x, z); if (!cur) return false; used.add(cur.k); pts = roads[cur.k].pts; dir = cur.m < pts.length / 2 ? 1 : -1; seg = cur.m; t = 0; return true; };
  pick(SPAWN[0], SPAWN[1]); Wd.step(60, 1 / 30, false);   // past the spawn teleport's cut
  live = true;
  for (let f = 0; f < FRAMES; f++) {
    let go = 0.4;
    while (go > 0) {
      const n = seg + dir; if (n < 0 || n >= pts.length) { const [x, z] = pts[seg]; if (!pick(x, z)) break; continue; }
      const [ax, az] = pts[seg], [bx, bz] = pts[n], L = Math.hypot(bx - ax, bz - az) || 1e-3, step = Math.min(go, L * (1 - t));
      t += step / L; go -= step; if (t >= 1 - 1e-6) { seg = n; t = 0; }
    }
    const n = Math.max(0, Math.min(pts.length - 1, seg + dir)), [ax, az] = pts[seg], [bx, bz] = pts[n];
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    Wd.glide(x, z, Math.atan2(-(bx - ax), -(bz - az)));
    Wd.step(1, 1 / 30, true);
    if (mid && !mid.png && (Wd.frames ?? 0) >= mid.at) { const M = new Uint8Array(W * H * 4); grab(M); mid.buf = M; mid.png = 1; }
  }
  live = false; window.__swapHook = null; Wd.keys.clear();
  const toPng = buf => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(im, 0, 0); return cv.toDataURL('image/png'); };
  return { mid: mid?.buf ? toPng(mid.buf) : null, swaps, shots: shots.map(s => ({ px: s.px, key: s.key, kind: s.kind, a: toPng(s.a), b: toPng(s.b) })) };
}, { FRAMES, W, H, TH, VIS, SPAWN });

const vis = res.swaps.filter(s => s.px > VIS), byKind = {};
for (const s of res.swaps) { const k = s.kind, e = byKind[k] ??= { n: 0, vis: 0, maxPx: 0 }; e.n++; if (s.px > VIS) e.vis++; e.maxPx = Math.max(e.maxPx, s.px); }
console.log('swaps', res.swaps.length, 'visible', vis.length, JSON.stringify(byKind));
for (const s of [...vis].sort((a, b) => b.px - a.px).slice(0, 12)) console.log(String(s.px).padStart(6), s.kind.padEnd(10), s.key.padEnd(10), s.zone, s.d + ' m', JSON.stringify(s.where));
if (res.mid) fs.writeFileSync(path.join(out, 'mid-fade.png'), Buffer.from(res.mid.split(',')[1], 'base64'));
res.shots.forEach((s, i) => { for (const w of ['a', 'b']) fs.writeFileSync(path.join(out, `${i}-${s.kind.replace('>', '-')}-${w}.png`), Buffer.from(s[w].split(',')[1], 'base64')); });
R.note?.('byKind', byKind);
if (!res.swaps.length) R.fail('swaps', 'no swaps seen on the drive'); else R.ok('swaps', `${res.swaps.length} swaps`);
(vis.length ? R.fail : R.ok)('visible', `${vis.length} swaps change over ${VIS} px (worst ${Math.max(0, ...vis.map(s => s.px))} px)`);
process.exitCode = await done() ? 1 : 0;
