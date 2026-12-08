// Plan 13 (research/open-world/13-real-light-plan.md): the light baseline and every step after it, on the same spots and hours.
// Each scene x hour: a still, the frame price, and light measures read from the frame itself (look.js uDbg modes through
// world.grab: picture, albedo, sun visibility, normal, distance), so they measure what is drawn, not what the code means to draw.
//   shade spread   up faces in cast shadow: p90 / p10 of (picture / albedo). Flat ambient = ~1; bounce makes it vary (bar >= 1.15)
//   wall spread    the same on walls in shadow
//   lit / shade    median light on lit up faces over shaded ones (how deep shadows are)
//   near wall      shaded ground within 1 m of a wall over shaded ground > 2.5 m from walls (bounce bar >= 1.15)
//   room edge      in a room, floor within 0.3 m of a wall over floor > 1 m from walls (1.0 = no corner darkening; bar < 1)
//   soft           plan 13 step 3: of the shadowed ground pixels within 6 px of sunlit ground, the share in the soft edge, where the caster is
//                  under 1 m away vs over 4 m (the sun ray from the ground pixel); bar: far clearly softer than near
//   ground         plan 13 step 4: median ground albedo within 30 m, and the 98th / 50th percentile of the lit picture on it
//                  (a glossy wet ground throws a few bright highlights); bar: wet darker and higher than dry
//   air            mean colour distance to the horizon sky by depth band (0-20, 20-60, 60-120, 120-250, 250+ m); bar: falls with depth
//   node tests/light-probe.mjs --tag=base [--only=spawn,room] [--hours=8,12] [--q=look=paint]
//   node tests/light-probe.mjs --sheet [--a=base --b=x]   -> build-cache/review/sheets/light-<b>.png (or the one tag when no --b)
import { start, run } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=').slice(1).join('=');
const TAG = arg('tag'), MOTION = process.argv.includes('--motion'),   // --motion: share of the picture the wind moves in 0.5 s (wind clock only)   // --ab=shafts|surf|bloom|motes adds { off, on, cost } ms from world.priceAB
      ONLY = arg('only').split(',').filter(Boolean);
const HOURS = (arg('hours') || '8,12,17.5,21').split(',').map(Number);
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
const SCENES = ['spawn', 'market', 'alley', 'field', 'room'].filter(s => !ONLY.length || ONLY.includes(s));

if (process.argv.includes('--sheet')) {
  const A = arg('a') || 'base', B = arg('b') || '';
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${OUT}stills'; S=${JSON.stringify(SCENES)}; Hs=${JSON.stringify(HOURS)}; tags=[t for t in ('${A}','${B}') if t]
J={t: json.load(open('${OUT}light-'+t+'.json')) for t in tags}
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 13)
w,h=Image.open(f'{d}/light-{tags[0]}-{S[0]}-'+str(Hs[0]).replace('.','')+'.png').size; s=0.32; W,H=int(w*s),int(h*s)
cols=len(Hs)*len(tags); sheet=Image.new('RGB',(cols*(W+8)+10,len(S)*(H+34)+36),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((10,10),'plan 13 light: '+' vs '.join(tags)+'   hours '+' '.join(map(str,Hs)),fill=(240,230,200),font=f)
for r,sc in enumerate(S):
  for c,hh in enumerate(Hs):
    for k,t in enumerate(tags):
      x=10+(c*len(tags)+k)*(W+8); y=36+r*(H+34); m=J[t].get(f'{sc}@{hh}',{})
      p=f'{d}/light-{t}-{sc}-'+str(hh).replace('.','')+'.png'
      if os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((W,H)),(x,y+30))
      dr.text((x,y),f"{sc} {hh}h {t}  {m.get('ms',0):.0f} ms",fill=(246,226,122),font=f)
      dr.text((x,y+15),f"beside wall {m.get('nearWall','-')} room edge {m.get('roomEdge','-')}",fill=(200,200,220),font=f)
os.makedirs('${OUT}sheets',exist_ok=True); o='${OUT}sheets/light-'+(tags[-1])+'.png'; sheet.save(o); print(o, sheet.size)`], { stdio: 'inherit' });
  process.exit(0);
}
if (!TAG) { console.log('usage: --tag=base  or  --sheet'); process.exit(1); }

run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 1100, height: 680, deviceScaleFactor: 1 });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&manual=1&dpr=1&x=0&z=4.2${arg('q') ? '&' + arg('q') : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  await page.evaluate(t => { window.__lpTag = t; }, TAG);
  const file = `${OUT}light-${TAG}.json`, prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}, out = {};
  for (const sc of SCENES) for (const hr of HOURS) {
    const r = await page.evaluate(async (sc, hr, AB, MOTION) => {
      const W = world, T = W.THREE;
      const settle = n => { for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let k = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) k++; if (k >= 9 && i >= n) break; } };
      if (W.inside) W.leave?.();
      W.setDay(190); W.setHour(hr);
      if (sc === 'spawn') { W.teleport(0, 4.2, Math.PI * 0.8); W.cam.want = 6; W.cam.pitch = 0.3; }
      if (sc === 'market') { const p = W.plan(-1, -1); W.teleport(p.x - 6, p.z + p.st.road / 2 + 1, -Math.PI / 2); W.cam.want = 5; W.cam.pitch = 0.28; }
      if (sc === 'alley') { W.teleport(-66.2, 0, -Math.PI / 2); W.cam.want = 4.5; W.cam.pitch = 0.25; }
      if (sc === 'field') {                               // the nearest country chunk, looking along it
        let best = null; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 4; j++) { const p = W.plan(i, j); if (p.zone === 'country' && (!best || Math.hypot(i, j) < Math.hypot(best.i, best.j))) best = p; }
        W.teleport(best.x, best.z, Math.PI * 0.75); W.cam.want = 6; W.cam.pitch = 0.18;
      }
      settle(70);
      if (sc === 'room') {                                // the first home on the street at spawn, ground floor
        W.teleport(0, 4.2); settle(10); let ok = false;
        for (const c of W.chunks.values()) { if (ok || c.lod !== 'full' || c.p.zone !== 'city') continue;
          for (const lot of c.p.st.lots) { const d = W.doorOf(lot); if (!d.core) continue; W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(3, 1 / 30, false); if (W.enter()) { ok = true; break; } } }
        if (!ok) return { skip: 'no room' };
        W.step(60, 1 / 30, false);
      }
      W.flushProbes?.();                                   // plan 13 step 1: the probe grid whole before the price and the grabs
      // the price: GPU-synced frames (a 1-pixel read each), as mat-ab.mjs
      const gl = W.renderer.getContext(), px1 = new Uint8Array(4); let calls = [], t = 0;
      for (let pass = 0; pass < 2; pass++) { calls = []; t = performance.now(); for (let i = 0; i < 16; i++) { W.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); calls.push(W.stats().calls); } }   // the second pass: the first carries shader compiles
      const ms = (performance.now() - t) / 16;
      const ab = AB ? W.priceAB(AB) : null;               // --ab=shafts|surf|bloom|motes: that system's own cost on this frame
      let motion = null;
      if (MOTION) { const a = W.grab(0).px; W.windShift(0.5); const b = W.grab(0).px; W.windShift(-0.5); let n = 0, N = 0;
        for (let i = 0; i < a.length; i += 8) { N++; if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 8) n++; }
        motion = +(n / N).toFixed(4); }
      const G = [0, 1, 2, 3, 4].map(m => W.grab(m)), { w, h } = G[0], P = G.map(g => g.px);
      const lin = v => Math.pow(v / 255, 2.2), lum = (a, i) => 0.3 * lin(a[i]) + 0.59 * lin(a[i + 1]) + 0.11 * lin(a[i + 2]);
      const q = (a, f) => { if (a.length < 50) return null; a.sort((x, y) => x - y); return a[Math.floor(f * (a.length - 1))]; };
      const upAlb = [], upPic = [];                       // plan 13 step 4: ground albedo, and the lit picture on it (highlight spread)
      const soft = { nN: 0, nS: 0, fN: 0, fS: 0 }, key = new T.Vector3(...W.light().key), on = W.light().on;
      const shUp = [], shWall = [], litUp = [], sunUp = [], nearW = [], nearLit = [], openW = [];
      const dist = i => { const c = P[4][i] / 255 * 400, g = P[4][i + 1] / 255 * 4; return 4 * Math.round((c - g) / 4) + g; };
      // camera rays for world positions
      const cam = W.camera; cam.updateMatrixWorld(); const v = new T.Vector3(), o = cam.position.clone();
      const ray = (x, y) => v.set((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1, 0.5).unproject(cam).sub(o).normalize();
      const edge = [], mid = [], bands = [[0, 20], [20, 60], [60, 120], [120, 250], [250, 399]].map(() => ({ n: 0, r: 0, g: 0, b: 0 }));
      let sky = { n: 0, r: 0, g: 0, b: 0, yMin: h }, S3 = W.solids3d, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => new T.Vector3(a, 0, b)), wp = new T.Vector3();
      // the sky dome has its own shader, so it is the same colour in every debug mode; anything lit by look.js is not
      const isSky = i => [0, 1, 2].every(k => Math.abs(P[1][i + k] - P[4][i + k]) < 3 && Math.abs(P[2][i + k] - P[4][i + k]) < 3);
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (isSky(i)) sky.yMin = Math.min(sky.yMin, y); }
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4, a = lum(P[1], i), ny = P[3][i + 1] / 255 * 2 - 1, sun = P[2][i] / 255, far = isSky(i);
        if (far) { if (y <= sky.yMin + 24) { sky.n++; sky.r += lin(P[0][i]); sky.g += lin(P[0][i + 1]); sky.b += lin(P[0][i + 2]); } continue; }
        const d = dist(i); for (let k = 0; k < 5; k++) { const [b0, b1] = [[0, 20], [20, 60], [60, 120], [120, 250], [250, 399]][k]; if (d >= b0 && d < b1) { const B = bands[k]; B.n++; B.r += lin(P[0][i]); B.g += lin(P[0][i + 1]); B.b += lin(P[0][i + 2]); } }
        if (a < 0.03) continue;
        const ratio = lum(P[0], i) / a;
        if (ny > 0.8 && !far && dist(i) < 30) { upAlb.push(a); if (sun > 0.9) upPic.push(lum(P[0], i)); }
        if (ny > 0.8) { sunUp.push(sun); if (sun < 0.5) shUp.push(ratio); else litUp.push(ratio); } else if (sun < 0.5 && Math.abs(ny) < 0.3) shWall.push(ratio);
        if (sc !== 'room' && ny > 0.8 && sun < 0.5 && x % 6 === 0 && y % 6 === 0) {   // ground in shade: beside a wall (< 1 m) or open (> 2.5 m)
          const d0 = dist(i); if (d0 < 40) { wp.copy(o).addScaledVector(ray(x, y), d0); wp.y += 0.3; let near = 9;
            let hn = null, hd = null; for (const dv of dirs) { const hit = S3.ray(wp, dv, 6); if (hit && hit.t < near) { near = hit.t; hn = hit.n; hd = dv; } }
            if (near < 1.0) { nearW.push(ratio);                // plan 13 section 11: the bar is shade beside a *lit* wall
              const sn = W.probes?.stats.sun; if (sn && sn[1] > 0 && hn[0] * sn[0] + hn[1] * sn[1] + hn[2] * sn[2] > 0.1) {
                const hp = wp.clone().addScaledVector(hd, near).add(new T.Vector3(...hn).multiplyScalar(0.03)); if (!S3.ray(hp, new T.Vector3(...sn), 40)) nearLit.push(ratio); } }
            else if (near > 2.5) openW.push(ratio); }
        }
        const litNear = () => { for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && P[2][(yy * w + xx) * 4] / 255 > 0.9) return true; } return false; };
        if (on > 0 && ny > 0.8 && sun < 0.9 && x % 2 === 0 && y % 2 === 0 && litNear()) {     // ground at a cast shadow's edge (sunlit ground within 6 px)
          const d0 = dist(i); if (d0 < 40) { wp.copy(o).addScaledVector(ray(x, y), d0); wp.y += 0.03; const hit = S3.ray(wp, key, 60);
            if (hit) { const pen = sun > 0.1 ? 1 : 0; if (hit.t < 1) { soft.nN++; soft.nS += pen; } else if (hit.t > 4) { soft.fN++; soft.fS += pen; } } }
        }
        if (sc === 'room' && ny > 0.8 && x % 6 === 0 && y % 6 === 0) {        // floor: how far to the nearest wall
          wp.copy(o).addScaledVector(ray(x, y), d); wp.y += 0.3; let near = 9;
          for (const dv of dirs) { const hit = S3.ray(wp, dv, 3); if (hit) near = Math.min(near, hit.t); }
          if (near < 0.3) edge.push(ratio); else if (near > 1.0 && near < 9) mid.push(ratio);
        }
      }
      const r3 = x => x == null ? null : +x.toFixed(3), med = a => q(a.slice(), 0.5);
      const sp = a => { const lo = q(a.slice(), 0.1), hi = q(a.slice(), 0.9); return lo && hi ? r3(hi / lo) : null; };
      const sk = sky.n ? [sky.r / sky.n, sky.g / sky.n, sky.b / sky.n] : null;
      const air = bands.map(B => B.n < 200 || !sk ? null : r3(Math.hypot(B.r / B.n - sk[0], B.g / B.n - sk[1], B.b / B.n - sk[2])));
      const name = `light-${window.__lpTag}-${sc}-${hr}`; await W.still(name);
      return { ms: +ms.toFixed(1), ab, motion, calls: Math.round(calls.reduce((a, b) => a + b, 0) / calls.length), shadeSpread: sp(shUp), wallSpread: sp(shWall),
        litOverShade: med(litUp) && med(shUp) ? r3(med(litUp) / med(shUp)) : null, nearWall: med(nearW) && med(openW) ? r3(med(nearW) / med(openW)) : null, nearLit: nearLit.length >= 20 && med(openW) ? r3(med(nearLit) / med(openW)) : null, roomEdge: med(edge) && med(mid) ? r3(med(edge) / med(mid)) : null,
        sunUp: r3(sunUp.reduce((a, b) => a + b, 0) / Math.max(1, sunUp.length)), ground: { alb: r3(med(upAlb)), hi: (() => { const p50 = q(upPic.slice(), 0.5), p98 = q(upPic.slice(), 0.98); return p50 && p98 ? r3(p98 / p50) : null; })() }, soft: [soft.nN >= 30 ? r3(soft.nS / soft.nN) : null, soft.fN >= 30 ? r3(soft.fS / soft.fN) : null], n: { soft: [soft.nN, soft.fN], shUp: shUp.length, shWall: shWall.length, litUp: litUp.length, edge: edge.length, mid: mid.length, nearW: nearW.length, nearLit: nearLit.length, openW: openW.length }, air };
    }, sc, hr, arg('ab') || null, MOTION).catch(e => ({ error: String(e.message || e).slice(0, 200) }));
    out[`${sc}@${hr}`] = r; console.log(sc, hr, JSON.stringify(r));
  }
  fs.writeFileSync(file, JSON.stringify({ ...prev, ...out }, null, 1));
  console.log('errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
