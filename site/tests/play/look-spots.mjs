// Plan 23 A0: the 10 look review spots, shot day and night from fixed cameras on the fixed seed, so every look change
// is judged before/after at the same frames. Outdoor spots use the player's own third-person camera (he stands on the
// spot, the camera behind him); the two indoor spots step into a kit A building like kita-browser does.
//   node tests/play/look-spots.mjs [--spots=junction,bus] [--tag=base] [--hours=11,21]
// -> build-cache/review/p23/look/<tag>-<spot>-<day|night>.png + report.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, PLAY_OUT } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const TAG = arg('tag') || 'base', ONLY = (arg('spots') || '').split(',').filter(Boolean);
// plan 36: --ab=place,focus,operator,water shoots each still with those blocks held off, then on (-off / -on files), and
// reports how far the picture moved (mean abs. channel difference, 0..255). --tier=high turns on shafts, bloom and motes
const AB = (arg('ab') || '').split(',').filter(Boolean), TIER = arg('tier') || 'low';
// --price=focus,water: each system's own frame cost at each spot's first hour (world.priceAB, GPU-synced medians, ms;
// plan 36 caps: lens 1.2 ms, water light 0.5 ms on a laptop). Real only on a GPU; in software it is reported, not judged
const PRICE = (arg('price') || '').split(',').filter(Boolean), CAP = { focus: 1.2, water: 0.5 };
// plan 26 D2: five hours by default (dawn, noon, golden, dusk, night); --hours=11,21 gives the old day / night pair
const HOURS = (arg('hours') || '6.5,12,17,18.8,22').split(',').map(Number);
const NAME = h => HOURS.length === 2 ? (h >= 6 && h < 18.5 ? 'day' : 'night') : h < 8 ? 'dawn' : h < 16 ? 'noon' : h < 18.4 ? 'golden' : h < 20 ? 'dusk' : 'night';
// D2 histogram limits: no crushed blacks (luma <= 3/255), no blown highlights (luma >= 250/255, where detail is gone), night still
// readable. chan (any channel at 254+) is reported, not judged: a lamp on a yellow kerb rightly peaks its red
const LIM = { crushed: 0.04, clipped: 0.015, nightMean: 0.06 };
const histOf = (page, buf) => page.evaluate(async b64 => {
  const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const bm = await createImageBitmap(new Blob([u], { type: 'image/png' }));
  const cv = new OffscreenCanvas(bm.width, bm.height), g = cv.getContext('2d'); g.drawImage(bm, 0, 0);
  const d = g.getImageData(0, 0, bm.width, bm.height).data; let n = 0, crushed = 0, clipped = 0, chan = 0, sum = 0; const bins = new Array(8).fill(0);
  for (let i = 0; i < d.length; i += 16) { const R = d[i], G = d[i + 1], B = d[i + 2], l = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
    n++; sum += l; bins[Math.min(7, l * 8 | 0)]++; if (l <= 3 / 255) crushed++; if (l >= 250 / 255) clipped++; if (Math.max(R, G, B) >= 254) chan++; }
  // a hole: 32 px cells that are all but pure black (no shade of night is that flat), the box round them, the centre in NDC
  const C = 32, cw = Math.floor(bm.width / C), ch = Math.floor(bm.height / C); let hx0 = 1e9, hy0 = 1e9, hx1 = -1, hy1 = -1, cells = 0;
  for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) { let blk = 0, m = 0;
    for (let y = cy * C; y < cy * C + C; y += 4) for (let x = cx * C; x < cx * C + C; x += 4) { const i = (y * bm.width + x) * 4; m++; if (d[i] <= 2 && d[i + 1] <= 2 && d[i + 2] <= 2) blk++; }
    if (blk >= m * 0.97) { cells++; hx0 = Math.min(hx0, cx); hy0 = Math.min(hy0, cy); hx1 = Math.max(hx1, cx); hy1 = Math.max(hy1, cy); } }
  const hole = cells >= 6 ? { cells, ndc: [((hx0 + hx1 + 1) / 2 * C / bm.width) * 2 - 1, 1 - ((hy0 + hy1 + 1) / 2 * C / bm.height) * 2] } : null;
  return { mean: +(sum / n).toFixed(3), crushed: +(crushed / n).toFixed(4), clipped: +(clipped / n).toFixed(4), chan: +(chan / n).toFixed(4), bins: bins.map(b => +(b / n).toFixed(3)), hole };
}, Buffer.from(buf).toString('base64'));
// what a hole is: the first things a ray from the camera through it meets (name, mesh kind, material, its parents' keys)
const holeAt = (page, ndc) => page.evaluate(([x, y]) => { const W = window.world, T = W.THREE, rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(x, y), W.camera);
  return rc.intersectObjects(W.scene.children, true).filter(h => h.object.visible).slice(0, 4).map(h => { const o = h.object, up = []; for (let p = o.parent; p && up.length < 4; p = p.parent) up.push(p.name || Object.keys(p.userData || {}).slice(0, 3).join('/') || p.type);
    return { d: +h.distance.toFixed(1), name: o.name, type: o.type, mat: o.material?.type + ':' + (o.material?.name || ''), ud: Object.keys(o.userData || {}).slice(0, 5).join(','), up: up.join(' < ') }; }); }, ndc);

// plan 36 A/B: mean abs. difference of two stills, and the ink edge share (dark pixels next to a much lighter one: the
// riso key plate) in the whole frame and in its top third (the far background in a street shot)
const diffOf = (page, a, b) => page.evaluate(async (a64, b64) => {
  const load = async b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const bm = await createImageBitmap(new Blob([u], { type: 'image/png' })), cv = new OffscreenCanvas(bm.width, bm.height), g = cv.getContext('2d'); g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
  const A = await load(a64), B = await load(b64), w = A.width, h = A.height; let s = 0, mx = 0, n = 0;
  for (let i = 0; i < A.data.length; i += 4) for (let c = 0; c < 3; c++) { const d = Math.abs(A.data[i + c] - B.data[i + c]); s += d; mx = Math.max(mx, d); n++; }
  const L = (D, i) => 0.2126 * D[i] + 0.7152 * D[i + 1] + 0.0722 * D[i + 2];
  const edges = (D, y0, y1) => { let e = 0, k = 0; for (let y = y0; y < y1 - 1; y += 2) for (let x = 0; x < w - 1; x += 2) { const i = (y * w + x) * 4; const g = Math.abs(L(D, i) - L(D, i + 4)) + Math.abs(L(D, i) - L(D, i + w * 4)); if (g > 40) e++; k++; } return +(e / k).toFixed(4); };
  return { mean: +(s / n).toFixed(2), max: mx, edgeOff: edges(A.data, 0, h), edgeOn: edges(B.data, 0, h), farOff: edges(A.data, 0, h / 3 | 0), farOn: edges(B.data, 0, h / 3 | 0) };
}, Buffer.from(a).toString('base64'), Buffer.from(b).toString('base64'));

// each spot: how to find it in the plan (in the page) and where the camera goes
const SPOTS = [
  { id: 'junction', how: 'junction' },
  { id: 'market', how: 'pad', fac: ['covered market', 'weekly market', 'wholesale market and cold storage'], part: 'canopy' },   // under the stall roofs, not the road outside its wall
  { id: 'bus', how: 'fac', fac: 'bus stand', side: 0 },
  { id: 'hostel', how: 'fac', fac: "women's hostel", side: 0 },
  { id: 'containers', how: 'pad', fac: 'goods yard', part: 'container' },
  { id: 'wall', how: 'pad', fac: 'industrial estate', part: 'wall' },
  { id: 'counter', how: 'inside', fac: 'post office', depth: 3.2, hours: [12] },   // shut after 17: no night shot inside
  { id: 'corridor', how: 'inside', fac: ['hospital', 'health centre', 'district office', 'office block', 'college'], hall: true },    // the ground-floor corridor, from its end, looking down it
  { id: 'river', how: 'river' },
  { id: 'edge', how: 'edge' },
];

run(async () => {
  const { page, R, done } = await boot('look-spots', { w: 1280, h: 800, keepCards: false, tier: TIER });
  const out = path.resolve(PLAY_OUT, '../p23/look'); fs.mkdirSync(out, { recursive: true });   // kept across runs: base vs after
  const spots = SPOTS.filter(s => !ONLY.length || ONLY.includes(s.id));
  const report = { tag: TAG, spots: {} };
  for (const S of spots) {
    // a list of uses: the first this town has (what is built follows what the agents founded)
    if (Array.isArray(S.fac)) S.fac = await page.evaluate(L => L.find(n => window.world.town.plan.facilities.some(f => f.name === n)) || L[0], S.fac);
    // 1. where he stands, which way the camera looks (in the page: the plan, the roads, the river)
    const at = await page.evaluate(S => {
      const W = window.world, T = W.town, P = T.plan, dz = T.dz;
      const near = (x, z, skip = []) => {            // nearest point on a drivable road to (x, z)
        let b = null;
        for (const Rd of T.roads) { if (skip.includes(Rd.kind)) continue; const p = Rd.pts;
          for (let m = 1; m < p.length; m++) { const [ax, az] = p[m - 1], [bx, bz] = p[m], dx = bx - ax, dzz = bz - az, l2 = dx * dx + dzz * dzz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dzz) / l2)), qx = ax + dx * t, qz = az + dzz * t, d = Math.hypot(x - qx, z - qz);
            if (!b || d < b.d) b = { d, x: qx, z: qz, w: Rd.w, kind: Rd.kind, tx: dx / Math.sqrt(l2), tz: dzz / Math.sqrt(l2) }; } }
        return b;
      };
      const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
      if (S.how === 'fac' || S.how === 'inside') {
        const f = [].concat(S.fac).map(n => P.facilities.find(f => f.name === n)).find(Boolean); if (!f) return null;   // the first of these kinds the agents built
        const fx = f.x, fz = f.z + dz;
        if (S.how === 'inside') return { fac: [f.x, f.z], cx: fx, cz: fz, name: f.name };
        const r = near(fx, fz, ['alley']);
        // stand on the facility's side of the road, at its edge; S.side slides along the road to look at the wall obliquely
        const nx = (fx - r.x) / (r.d || 1), nz = (fz - r.z) / (r.d || 1), off = r.w / 2 + 1.5, sl = S.side ? 18 : 0;
        const x = r.x + nx * off + r.tx * sl, z = r.z + nz * off + r.tz * sl;
        const tx = S.in ? x + (fx - x) * S.in : fx, tz = S.in ? z + (fz - z) * S.in : fz;
        return { x, z, yaw: yawTo(x, z, tx, tz), want: S.side ? 6 : 8, pitch: 0.22, what: `${S.fac}, ${r.d.toFixed(0)} m from a ${r.kind}` };
      }
      if (S.how === 'pad') {                  // a pad part (pads.js) of the facility: the outermost container, or a wall run
        let best = null;
        for (const name of [].concat(S.fac)) { if (best) break; const pieces = []; for (const e of T.index.values()) for (const q of e.fac) if (q.name === name && !pieces.includes(q)) pieces.push(q);
        for (const pc of pieces) { const PD = T.padOf(pc); if (!PD) continue; const cx = pc.x, cz = pc.z;
          for (const q of PD.parts) {
            const isC = q.t === 'container' || (q.t === 'box' && Math.abs(q.h - 2.55) < 0.01), isW = !!q.wall && q.h > 2;
            const isK = q.t === 'box' && q.mat === 'tin' && Math.abs(q.h - 0.25) < 0.01;
            if (S.part === 'canopy' ? !isK : S.part === 'container' ? !isC || q.y > 1.5 : !isW) continue;
            const [x, z] = T.toWorld(pc, q.u, q.v), d = Math.hypot(x - cx, z - cz), len = Math.max(q.w, q.d);
            const score = S.part === 'canopy' ? d : S.part === 'wall' ? len - Math.hypot(x - W.H.pos.x, z - W.H.pos.z) * 0.001 : d;
            if (!best || score > best.score) best = { score, x, z, cx, cz, q, a: pc.a };
          } } }
        if (!best) return null;
        const ox = best.x - best.cx, oz = best.z - best.cz, ol = Math.hypot(ox, oz) || 1;
        if (S.part === 'canopy') { const x = best.x - ox / ol * 7, z = best.z - oz / ol * 7; return { x, z, yaw: yawTo(x, z, best.x, best.z), want: 3.2, pitch: 0.0, what: 'market canopy' }; }
        if (S.part === 'container') { const x = best.x + ox / ol * 6, z = best.z + oz / ol * 6; return { x, z, yaw: yawTo(x, z, best.x, best.z), want: 7, pitch: 0.3, what: 'outer container' }; }
        // the wall: stand 3 m outside it, look along it at 35 degrees
        const along = best.q.w > best.q.d, ca = Math.cos(best.a), sa = Math.sin(best.a);
        const tu = along ? [ca, sa] : [-sa, ca];                       // the wall's run direction in world (approx.)
        const x = best.x + ox / ol * 3, z = best.z + oz / ol * 3;
        return { x, z, yaw: yawTo(x, z, best.x + tu[0] * 14, best.z + tu[1] * 14), want: 5, pitch: 0.18, what: 'compound wall run' };
      }
      if (S.how === 'junction') {             // the first through junction of two drivable roads nearest the spawn
        const h = W.H.pos; let best = null;
        T.roads.forEach((Rd, k) => { if (['alley', 'lane'].includes(Rd.kind)) return; for (const q of T.junctions(k)) { if (q.end !== 0) continue;
          const c = Rd.cum || []; let m = 1; while (m < Rd.pts.length - 1 && c[m] < q.s) m++; const [ax, az] = Rd.pts[m - 1], [bx, bz] = Rd.pts[m], L = Math.hypot(bx - ax, bz - az) || 1, t = Math.max(0, Math.min(1, (q.s - (c[m - 1] || 0)) / L));
          const x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = Math.hypot(x - h.x, z - h.z); if (!best || d < best.d) best = { d, x, z, tx: (bx - ax) / L, tz: (bz - az) / L, w: Rd.w, k }; } });
        if (!best) return null;
        const back = 14, side = best.w / 2 + 1.2, x = best.x - best.tx * back - best.tz * side, z = best.z - best.tz * back + best.tx * side;
        return { x, z, yaw: yawTo(x, z, best.x, best.z), want: 6, pitch: 0.2, what: 'junction ' + best.k };
      }
      if (S.how === 'river') {                // the river point nearest the town centre, on the bank, looking downstream
        const L = P.land.river.map(([x, z]) => [x, z + dz]); let b = null;
        for (let m = 1; m < L.length; m++) for (let s = 0; s <= 20; s++) { const x = L[m - 1][0] + (L[m][0] - L[m - 1][0]) * s / 20, z = L[m - 1][1] + (L[m][1] - L[m - 1][1]) * s / 20, d = Math.hypot(x, z - dz);
          if (!b || d < b.d) { const l = Math.hypot(L[m][0] - L[m - 1][0], L[m][1] - L[m - 1][1]); b = { d, x, z, tx: (L[m][0] - L[m - 1][0]) / l, tz: (L[m][1] - L[m - 1][1]) / l }; } }
        const off = P.land.riverW / 2 + 5, x = b.x - b.tz * off, z = b.z + b.tx * off;
        return { x, z, yaw: yawTo(x, z, x + b.tx * 30 + b.tz * off * 0.6, z + b.tz * 30 - b.tx * off * 0.6), want: 7, pitch: 0.2, what: 'river bank' };
      }
      if (S.how === 'edge') {                 // on the spiral's outer end, looking back at the town, camera high
        const r = P.spiral.R_OUT + 40, a = -0.6, x = Math.cos(a) * r, z = Math.sin(a) * r + dz, n = near(x, z, ['alley']);
        // on the walk beside the road, not its centre line (the median hedge; owner 12-08)
        const off = n.w / 2 + 1.5, ex = n.x - n.tz * off, ez = n.z + n.tx * off;
        return { x: ex, z: ez, yaw: yawTo(ex, ez, 0, dz), want: 26, pitch: 0.38, what: 'town edge' };
      }
      return null;
    }, S);
    if (!at) { R.fail(S.id, 'no place found'); continue; }
    report.spots[S.id] = { ...at, shots: [] };
    if (S.how === 'inside') {
      // like kita-browser: go to the facility, let its site build, stand S.depth m in from the main door looking in
      await page.evaluate((x, z) => { const W = window.world; W.teleport(x, z); }, at.cx, at.cz); await settle(page, 600);
      const site = await page.evaluate(t => { const s = [...window.world.interiors.sites].find(s => s.id.startsWith('fac:' + t + ':')); return s && { id: s.id, door: s.doors[0] }; }, at.name);
      if (!site) { R.fail(S.id, 'no site'); continue; }
      const place = (d, side = 0) => page.evaluate((id, dx, dzz) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === id), THREE = W.THREE;
        const p = new THREE.Vector3(dx, 0, dzz).applyMatrix4(s.anchor.matrixWorld); W.teleport(p.x, p.z, 0); W.H.pos.y = 0.2;
        const f = new THREE.Vector3(0, 0, -1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-f.x, -f.z); W.H.yaw = Math.atan2(f.x, f.z); W.cam.want = 3.4; W.cam.pitch = 0.12; }, site.id, site.door[0] + side, site.door[2] + d);
      await place(4);
      await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 40000, polling: 100 }, site.id).catch(() => {});
      if (S.hall) {                          // stand in the plan's corridor band (public.js cells: 'hall'), 1.4 m from one end
        const ok = await page.evaluate(id => { const W = window.world, P = W.publicSites.get(id), THREE = W.THREE; if (!P) return false;
          const c = P.b.cols.find(c => c.unit0?.rooms?.some(r => r.band === 'hall')) || P.b.cols.find(c => c.unit0); if (!c) return false;
          const R = c.unit0.rooms.find(r => r.band === 'hall'); if (!R) return false;
          const s = [...W.interiors.sites].find(s => s.id === id), xc = (R.rect.x0 + R.rect.x1) / 2 + c.ox, zc = (R.rect.z0 + R.rect.z1) / 2 + c.oz;
          // look down the corridor's longest clear run: from its middle, walk each of the four ways (0.3 m a step) while a body
          // fits, take the axis with the longest run, stand a third of it in from the back end and look to the far one.
          // (Taking the long side of the plan rect alone faced a notice board: a door, a desk or a turn can cut the band.)
          const m = new THREE.Vector3(xc, 0, zc).applyMatrix4(s.anchor.matrixWorld); W.teleport(m.x, m.z, 0); W.step(10, 1 / 30, false);
          const feet = W.H.pos.y, run = (dx, dz) => { const d = new THREE.Vector3(dx, 0, dz).transformDirection(s.anchor.matrixWorld); let r = 0;
            while (r < 30 && W.bodyFreeAt(m.x + d.x * (r + 0.3), m.z + d.z * (r + 0.3), feet)) r += 0.3; return { r, d }; };
          const axes = [[run(1, 0), run(-1, 0)], [run(0, 1), run(0, -1)]].map(([f, k]) => f.r >= k.r ? { far: f, back: k } : { far: k, back: f });
          const A = axes[0].far.r + axes[0].back.r >= axes[1].far.r + axes[1].back.r ? axes[0] : axes[1], len = A.far.r + A.back.r;
          const from = A.back.r - Math.min(len / 3, 3.2);
          W.teleport(m.x + A.back.d.x * from, m.z + A.back.d.z * from, 0); W.H.pos.y = feet;
          W.cam.yaw = Math.atan2(-A.far.d.x, -A.far.d.z); W.H.yaw = Math.atan2(A.far.d.x, A.far.d.z);   // he faces the run too: going in, the lens swings to behind him W.cam.want = Math.min(2.4, Math.max(1.2, len / 3 - 0.4)); W.cam.pitch = 0.1;
          window.__hallRun = +len.toFixed(1); return true; }, site.id);
        if (!ok) R.warn(S.id, 'no corridor in the plan: straight in instead');
        else { const len = await page.evaluate(() => window.__hallRun); (len >= 6 ? R.ok : R.warn)(`${S.id}:run`, `clear run down the corridor ${len} m`); }
        if (!ok) await place(-6);
        await page.waitForFunction(id => window.world.interiors.live().some(s => s.id === id), { timeout: 40000, polling: 100 }, site.id).catch(() => {});
        await settle(page, 300);
      } else {   // S.depth m in; if that is inside the furniture (a counter), the nearest clear place round it
        await place(-S.depth); await settle(page, 200);
        for (const [dd, sd] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.8], [0, -0.8], [-1.2, 0], [0.6, 0.8], [0.6, -0.8], [-1.2, 0.8], [-1.2, -0.8]]) {
          if (dd || sd) { await place(-S.depth + dd, sd); await page.evaluate(() => window.world.step(4, 1 / 30, false)); }
          if (await page.evaluate(() => window.world.bodyFreeHere())) break; }
      }
      report.spots[S.id].site = site.id;
    } else {
      await page.evaluate(a => { const W = window.world; W.teleport(a.x, a.z, a.yaw); W.cam.want = a.want; W.cam.pitch = a.pitch; }, at);
      await settle(page, 600);
      // owner 12-08: a still with the lens pulled into a stall or a wall shows nothing. Like a player would, turn until the
      // camera has room (at least 70% of its distance), keeping the planned look when it already does
      const turn = await page.evaluate(a => { const W = window.world, H = W.H, c = W.camera.position; let best = null;
        for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, Math.PI]) { W.cam.yaw = a.yaw + d; W.step(40, 1 / 30, false);
          const r = Math.hypot(c.x - H.pos.x, c.z - H.pos.z); if (!best || r > best.r + 0.05) best = { d, r }; if (r >= a.want * 0.7) break; }
        W.cam.yaw = a.yaw + best.d; W.step(40, 1 / 30, false); return { d: +best.d.toFixed(2), r: +best.r.toFixed(1) }; }, at);
      if (turn.r < at.want * 0.5) R.fail(`${S.id}:lens`, `camera has only ${turn.r} m of its ${at.want} m`); else R.ok(`${S.id}:lens`, `camera ${turn.r} m back, turned ${turn.d}`);
    }
    // owner 12-08: he never stands inside a thing in a still (a hedge, a post, a wall)
    const body = await page.evaluate(() => { const W = window.world; return { free: W.bodyFreeHere(), at: [W.H.pos.x, W.H.pos.z].map(v => +v.toFixed(1)) }; });
    if (body.free) R.ok(`${S.id}:body`, `he stands clear at ${body.at}`); else R.fail(`${S.id}:body`, `he is inside a solid at ${body.at}`);
    for (const hr of (S.hours || HOURS).filter(h => HOURS.includes(h))) {
      await page.evaluate(hr => { const W = window.world; W.setHour(hr); W.step(45, 1 / 30, false); W.step(6); }, hr);
      let file = `${TAG}-${S.id}-${NAME(hr)}.png`, bufOff = null;
      if (AB.length) {
        await page.evaluate(ab => { const W = window.world; ab.forEach(k => W.lookOff.add(k)); W.placeLook.snap(); W.step(1, 1e-4); }, AB);
        bufOff = await page.screenshot({ path: `${out}/${file.replace('.png', '-off.png')}` });
        await page.evaluate(ab => { const W = window.world; ab.forEach(k => W.lookOff.delete(k)); W.placeLook.snap(); W.step(1, 1e-4); }, AB);
        file = file.replace('.png', '-on.png');
      }
      const buf = await page.screenshot({ path: `${out}/${file}` }), H = await histOf(page, buf);
      if (bufOff) { const d = await diffOf(page, bufOff, buf); report.spots[S.id]['ab_' + NAME(hr)] = { ...d, look: await page.evaluate(() => window.world.placeLook.look) }; R.ok(`${S.id}@${NAME(hr)}:ab`, `moved ${d.mean} levels (max channel ${d.max}), edges ${d.edgeOff}->${d.edgeOn}, far edges ${d.farOff}->${d.farOn}`); }
      report.spots[S.id]['hist_' + NAME(hr)] = H;
      const bad = [H.crushed > LIM.crushed && `crushed ${(H.crushed * 100).toFixed(1)}%`, H.clipped > LIM.clipped && `blown ${(H.clipped * 100).toFixed(1)}%`,
        NAME(hr) === 'night' && H.mean < LIM.nightMean && `night mean ${H.mean}`, H.hole && `a black hole of ${H.hole.cells} cells: ${JSON.stringify(await holeAt(page, H.hole.ndc))}`].filter(Boolean);
      if (bad.length) R.fail(`${S.id}@${NAME(hr)}`, bad.join(', ') + ` (mean ${H.mean})`); else R.ok(`${S.id}@${NAME(hr)}`, `mean ${H.mean}, crushed ${(H.crushed * 100).toFixed(1)}%, blown ${(H.clipped * 100).toFixed(1)}%, chan ${(H.chan * 100).toFixed(1)}%`);
      report.spots[S.id].shots.push(file); report.spots[S.id]['lamps_' + NAME(hr)] = await page.evaluate(() => window.world.stats().lamps);
    }
    for (const k of PRICE) {
      // a shared runner's slow spells only ever add to a cost, so one over the cap is taken again (up to 3 times) and the
      // lowest share stands
      let p = null;
      for (let t = 0; t < 3; t++) { const q = await page.evaluate(k => window.world.priceAB(k, 15, 6), k);
        if (q && (!p || q.cost / q.off < p.cost / p.off)) p = q; if (!p || p.cost / p.off <= CAP[k] / 16.7) break; }
      report.spots[S.id]['price_' + k] = p;
      const msg = p ? `${k}: ${p.cost} ms (off ${p.off}, on ${p.on})` : `${k}: no price`;
      // judged as a share of the frame measured in the same run (runner speed varies a lot): the cap's share of the 16.7 ms budget
      const share = p && p.off > 0 ? p.cost / p.off : 0, capShare = CAP[k] / 16.7;
      // a cost over the cap counts only when it stands clear of the rounds' own spread: two standard errors of the median
      // difference (1.4826 x the median absolute deviation estimates one standard deviation of normal noise)
      const mid = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
      const noise = p?.d?.length ? 2 * 1.4826 * mid(p.d.map(x => Math.abs(x - p.cost))) / Math.sqrt(p.d.length) : 0;
      const clear = p ? p.cost - capShare * p.off > noise : false;
      if (p && share > capShare && !clear) R.ok(`${S.id}:price:${k}`, msg + ` (${(share * 100).toFixed(1)}%, within the noise of ${noise.toFixed(2)} ms)`);
      else if (p && process.platform === 'darwin' && !process.env.CI && share > capShare) R.fail(`${S.id}:price:${k}`, msg + `: ${(share * 100).toFixed(1)}% of the frame, over ${(capShare * 100).toFixed(1)}% (${CAP[k]} of 16.7 ms)`); else R.ok(`${S.id}:price:${k}`, msg + ` (${(share * 100).toFixed(1)}%)`); }
    R.ok(S.id, at.what || S.fac);
  }
  fs.writeFileSync(`${out}/${TAG}-report.json`, JSON.stringify(report, null, 1));
  return done();
});
