// Pose sheet (plan 12 step 5, owner 2026-12-06: "you never fixed the pose ... there would be more such problems"):
// every body pose he has, seen from the side, with the contacts measured, so a wrong pose shows up here and not in play.
//   on foot   stand, walk, run, crawl, dance, side step, shadow box, kick, wave: lowest sole to the ground (no float, no
//             sink) and how deep any joint is inside the drawn world
//   rides     bicycle, scooter, motorbike: each hand to its grip, each sole to its pedal / peg, joints inside the vehicle
// One tile per pose into build-cache/review/fundamentals/poses-sheet.jpg (labels carry the numbers), a table on stdout,
// exit 1 if any pose is out of bounds.
//   node tests/parity/poses.mjs [--q=oldgrip]   (q: extra query, for the before picture)
import { start } from '../lib/harness.mjs';
import { installParity } from './probe.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const Q = process.argv.find(a => a.startsWith('--q='))?.slice(4) || '';
const TAG = Q ? '-' + Q.replace(/[^a-z0-9]/gi, '') : '';
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/fundamentals/poses' + TAG); fs.mkdirSync(DIR, { recursive: true });
const LIM = { hand: 0.06, foot: 0.06, pen: 0.03, float: 0.04, sink: 0.03 };
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 520, height: 420, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2' + (Q ? '&' + Q : ''), { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(installParity);
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; }
  // a dry, flat, open spot near the start (the town moves under fixed coordinates: (0, 4.2) became a canal), away from
  // water, roads and walls, with room for the side camera
  window.SPOT = null; const T0 = W.town;
  search: for (let r = 0; r < 160; r += 4) for (let a = 0; a < 6.283; a += r ? 4 / r : 7) { const x = Math.cos(a) * r, z = 4.2 + Math.sin(a) * r;
    if ((T0?.waterAt?.(x, z) ?? Infinity) < 6 || T0?.streetAt?.(x, z)) continue;
    W.teleport(x, z, 0); W.step(4, 1 / 30, false); const gy = W.groundAt(x, z);
    if (W.inside || Math.abs(W.H.pos.y - gy) > 0.02 || !W.bodyFreeHere() || [0.9, -0.9].some(d => Math.abs(W.groundAt(x + d, z + d) - gy) > 0.05)) continue;
    window.SPOT = { x, z }; break search; }
  const S0 = window.SPOT || { x: 0, z: 4.2 };
  W.teleport(S0.x, S0.z, 0); W.step(60, 1 / 30, false); P.calibrate();
  // the side camera: 3.2 m off his right (or the vehicle's), chest high, looking at him
  const T = W.THREE, at = new T.Vector3();
  // on whichever side is open (a parked bike stands by a wall): the side whose ray from his chest runs further
  const st = document.createElement('style'); st.textContent = 'body * { visibility: hidden !important } canvas { visibility: visible !important }'; document.head.appendChild(st);
  window.side = on => { if (!on) { W.preRender = null; return; }
    const wp = new T.Vector3(), yaw = W.ride ? W.ride.h : W.H.yaw, c = W.ride ? W.ride.live.g.getWorldPosition(wp) : W.H.pos, y = W.ride ? c.y + 0.9 : W.H.pos.y + 0.75;
    // try both sides, a few angles off square and three distances; cast from the would-be lens back to him so wall
    // backs count too (a ray from inside a room passes out through single-sided walls; the bicycle tile was a wall)
    const rc = new T.Raycaster(), me = W.ride ? W.ride.live.g : W.hero, mine = o => { for (let p = o; p; p = p.parent) if (p === me || p === W.hero) return true; return false; };
    const at0 = new T.Vector3(c.x, y, c.z), clear = (a, D) => { const cp = new T.Vector3(c.x - Math.cos(a) * D, y + D * 0.08, c.z + Math.sin(a) * D), dir = at0.clone().sub(cp); const L = dir.length(); dir.normalize();
      rc.set(cp, dir); rc.far = L - 0.25; return !rc.intersectObjects(W.scene.children, true).some(i => i.object.isMesh && i.object.visible && !mine(i.object)) && !W.solids3d.ray({ x: at0.x, y: at0.y, z: at0.z }, { x: -dir.x, y: -dir.y, z: -dir.z }, L); };
    let best = 0, D = 1.2; search: for (const d of [3.2, 2.4, 1.6, 1.2]) for (const s of [1, -1]) for (const o of [0, 0.35, -0.35, 0.7, -0.7]) { const a = yaw + (s < 0 ? Math.PI : 0) + o; if (clear(a, d)) { best = a - yaw; D = d; break search; } }
    W.preRender = () => { const c = W.ride ? W.ride.live.g.getWorldPosition(wp) : W.H.pos, yaw = W.ride ? W.ride.h : W.H.yaw, a = yaw + best;
      at.set(c.x, (W.ride ? c.y + 0.9 : W.H.pos.y + 0.75), c.z); W.camera.position.set(at.x - Math.cos(a) * D, at.y + D * 0.08, at.z + Math.sin(a) * D); W.camera.lookAt(at); }; };
});
const CASES = [
  ['stand', null], ['walk', 'walk'], ['run', 'run'], ['crawl', 'crawl'], ['dance', 'dance'], ['side step', 'dance2'], ['shadow box', 'box'], ['kick', 'kick'], ['wave', 'wave'],
  ['bicycle', 'bicycle'], ['scooter', 'scooter'], ['motorbike', 'motorbike'],
];
const rows = [];
for (const [name, k] of CASES) {
  const r = await page.evaluate(async (name, k) => {
    const A = await import('/src/acts.js'), W = world, T = W.THREE; W.keys.clear(); if (W.ride) W.teleport(W.H.pos.x, W.H.pos.z); W.crawl(false); W.move(null);
    const out = { name };
    if (['bicycle', 'scooter', 'motorbike'].includes(k)) {
      // each parked one of this kind in turn, until a ride ends out in the open (one rode into a shop and the tile was a wall)
      const list0 = []; for (const c of W.chunks.values()) for (const x of c.p.vehicles || []) if (x.plan.kind === k) list0.push(x);
      const rc = new T.Raycaster(), open = () => { const g = W.ride.live.g, o = g.getWorldPosition(new T.Vector3()); o.y += 0.9; let m = 0;
        for (let a = 0; a < 6.28; a += 0.785) { rc.set(o, new T.Vector3(Math.cos(a), 0, Math.sin(a))); rc.far = 4; const h = rc.intersectObjects(W.scene.children, true).find(i => i.object.isMesh && i.object.visible && !(function m(p) { return p && (p === g || p === W.hero || m(p.parent)); })(i.object)); m = Math.max(m, h ? h.distance : 4); } return m; };
      let ok = false; for (const v of list0.slice(0, 24)) { if (W.ride) W.teleport(W.H.pos.x, W.H.pos.z);
        W.teleport(v.x + 0.9, v.z + 0.4); W.step(3, 1 / 30, false); if (!W.mount() || W.ride?.live.ride !== k) continue;
        W.keys.add('KeyW'); W.step(45, 1 / 30, false); W.keys.clear(); W.step(10, 1 / 30, false); if (!W.inside && open() >= 3) { ok = true; break; } }
      // none parked near: one put under him on the open spot (world.rideHere), ridden a little way
      if (!ok && SPOT) { if (W.ride) W.teleport(W.H.pos.x, W.H.pos.z); W.teleport(SPOT.x, SPOT.z, 0); W.step(3, 1 / 30, false); W.rideHere(k);
        W.keys.add('KeyW'); W.step(30, 1 / 30, false); W.keys.clear(); W.step(10, 1 / 30, false); ok = !!W.ride && !W.inside; }
      if (!ok) return { name, missing: true };
      const L0 = W.ride.live, g = L0.g, st = L0.steer?.[0] || g, ps = P.points(); W.scene.updateMatrixWorld();
      // the hand is laid palm-on (acts.js palmTo puts the palm's surface on the grip, the wrist 13 cm back): measure that point
      const palm = h => { const f = A.palmFrame(W.man, h); return W.man.root.localToWorld(f.pos.clone().addScaledVector(f.N, f.PALM_T)); };
      if (L0.grips) { const gl = st.localToWorld(L0.grips[0].clone()), gr = st.localToWorld(L0.grips[1].clone()); out.hand = Math.max(palm('handL').distanceTo(gl), palm('handR').distanceTo(gr)); }
      else out.hand = 9;
      let fl = null, fr = null;
      if (L0.crank) { const arms = L0.crank.children.filter(o => o.isGroup); fl = arms[1].localToWorld(new T.Vector3(0.13, -0.17, 0)); fr = arms[0].localToWorld(new T.Vector3(-0.13, -0.17, 0)); }
      else if (L0.pegs) { const [, py, pz] = L0.pegs, w = k === 'scooter' ? 0.12 : 0.2; fl = g.localToWorld(new T.Vector3(w, py, pz)); fr = g.localToWorld(new T.Vector3(-w, py, pz)); }
      out.foot = fl ? Math.max(ps.soleL.distanceTo(fl), ps.soleR.distanceTo(fr)) : 9;
      const list = P.meshes(ps.hips, 2.5); let pen = 0, at = ''; for (const j of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips', 'handL', 'handR']) { const d = P.depth(ps[j], list); if (d > pen) { pen = d; at = j; } }
      out.pen = pen; out.at = at;
    } else {
      W.teleport(SPOT ? SPOT.x : 2, SPOT ? SPOT.z : 6.5, Math.PI / 2); W.step(10, 1 / 30, false);
      if (k === 'crawl') W.crawl(true); else if (k && k !== 'walk' && k !== 'run') W.move(k);
      if (k === 'walk' || k === 'run' || k === 'crawl') { W.cam.yaw = W.H.yaw + Math.PI; if (k === 'run') W.keys.add('ShiftLeft'); W.keys.add('KeyW'); }
      W.step(k ? 40 : 10, 1 / 30, false);
      const ps = P.points(), gy = W.groundAt(W.H.pos.x, W.H.pos.z), low = Math.min(ps.soleL.y, ps.soleR.y) - gy;
      out.float = Math.max(0, low); out.sink = Math.max(0, -low);
      const list = P.meshes(ps.hips, 2.5); let pen = 0, at = ''; for (const j of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips', 'handL', 'handR']) { const d = P.depth(ps[j], list); if (d > pen) { pen = d; at = j; } }
      out.pen = pen; out.at = at;
    }
    side(true); return out;
  }, name, k);
  if (!r.missing) { await page.evaluate(() => world.step(2, 1 / 30, true)); await page.screenshot({ path: path.join(DIR, `${String(rows.length).padStart(2, '0')}.png`) }); }
  await page.evaluate(() => { side(false); world.keys.clear(); });
  const bad = [];
  if (r.missing) bad.push('not found');
  for (const m of ['hand', 'foot', 'pen', 'float', 'sink']) if (r[m] != null && r[m] > LIM[m]) bad.push(`${m} ${r[m].toFixed(2)} m${m === 'pen' ? ' (' + r.at + ')' : ''}`);
  r.ok = !bad.length; r.bad = bad; rows.push(r);
  console.log(`${r.ok ? "ok  " : "FAIL"} ${name.padEnd(11)} ${['hand', 'foot', 'pen', 'float', 'sink'].filter(m => r[m] != null).map(m => `${m} ${r[m].toFixed(2)}`).join('  ')}${bad.length ? '   ' + bad.join(', ') : ''}`);
}
await ctx.close();
const labels = rows.filter(r => !r.missing).map(r => `${r.ok ? 'OK' : 'BAD'} ${r.name}${r.bad.length ? ': ' + r.bad.join(', ') : ''}`);
fs.writeFileSync(path.join(DIR, 'labels.json'), JSON.stringify(labels));
execFileSync('python3', ['-c', `
import sys, json, glob
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; L = json.load(open(d + '/labels.json')); fs = sorted(glob.glob(d + '/[0-9][0-9].png'))
w, h = Image.open(fs[0]).size; cols = 4; rows = (len(fs) + cols - 1) // cols
s = Image.new('RGB', (cols * w + (cols - 1) * 6, rows * h + (rows - 1) * 6), 'white'); g = ImageDraw.Draw(s)
f = next((ImageFont.truetype(p, 22) for p in ['/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'] if __import__('os').path.exists(p)), None) or ImageFont.load_default()
for i, p in enumerate(fs):
    x, y = (i % cols) * (w + 6), (i // cols) * (h + 6); s.paste(Image.open(p).convert('RGB'), (x, y))
    t = L[i]; tw = g.textlength(t, font=f); g.rectangle([x, y + h - 36, x + tw + 20, y + h], fill='#0a7a2a' if t.startswith('OK') else '#b00020'); g.text((x + 10, y + h - 31), t, fill='white', font=f)
s.save(d + '-sheet.jpg', quality=85)`, DIR]);
const fail = rows.filter(r => !r.ok).length;
console.log(`poses: ${rows.length - fail}/${rows.length} ok; errors ${errors.length}${errors[0] ? ': ' + errors[0] : ''}`);
console.log(DIR + '-sheet.jpg');
process.exit(fail || errors.length ? 1 : 0);
