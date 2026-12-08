// Plan 25 C7 gate (played): a car stands on its wheels. With town life off, on a straight, flat, clear road near spawn:
//   rest      the body level, every wheel's lowest vertex on the road under it (±1.5 cm)
//   launch    full throttle: the nose lifts (squat) 0.4 to 2.5 degrees, wheels stay on the road
//   brake     hard braking from speed: the nose dips 0.8 to 3 degrees, one small rebound at most, level again in 2 s
//   corner    a turn at speed: the body rolls to the outside, 0.5 to 3.5 degrees
//   kerb      parked with one side up the kerb: the roll is the kerb over the track (±0.4 degrees), every wheel on its own
//             ground, no body vertex under the ground
//   slope     on the steepest smooth road in reach: the pitch is the slope (±0.4 degrees), a car and a scooter
//   cost      the pose step, timed (under 0.05 ms a call)
// Every wheel and body vertex is read in the world, not guessed. Stills go to build-cache/review/play/drive-feel/.
//   node tests/play/drive-feel.mjs [--kind=sedan]
import { boot, settle, SPAWN } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';
import fs from 'node:fs';

const KIND = arg('kind') || 'sedan';
const DEG = 180 / Math.PI;

const KIT = () => {
  const W = window.world, THREE = W.THREE, v = new THREE.Vector3();
  // every wheel's lowest vertex against the ground under that vertex (m; + is over it)
  W.__wheels = () => {
    const L = W.ride.live; L.g.updateWorldMatrix(true, true); const out = [];
    for (const w of L.wheels) {
      let lo = null;
      w.m.traverse(m => { if (!m.isMesh || !m.geometry?.attributes.position) return; const P = m.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (!lo || v.y < lo.y) lo = { x: v.x, y: v.y, z: v.z }; } });
      out.push(lo ? lo.y - W.FALLKIT.floorAt(lo.x, lo.z, lo.y + 0.1) : 0);   // the floor: the road, or a pavement's or kerb's top
    }
    return out;
  };
  // the body's lowest vertex over the ground under it (every vertex of every mesh but the wheels)
  W.__bodyGap = () => {
    const L = W.ride.live, wm = new Set(); for (const w of L.wheels) w.m.traverse(m => wm.add(m));
    L.g.updateWorldMatrix(true, true); let gap = 1e9;
    L.g.traverse(m => { if (!m.isMesh || wm.has(m) || !m.visible || m === W.hero || !m.geometry?.attributes.position) return; let p = m; while (p && p !== L.g) { if (p === W.hero) return; p = p.parent; }
      const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); gap = Math.min(gap, v.y - W.FALLKIT.floorAt(v.x, v.z, v.y + 0.3)); } });
    return gap;
  };
  W.__built = () => { for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false); };
  W.__pose = () => { const g = W.ride.live.g; return { p: g.rotation.x, r: g.rotation.z, v: W.ride.v, h: W.ride.h }; };
  // a clear car-wide line: flat ground (centre and both sides) and no wall from 0.3 to 1.6 m over it
  W.__lane = (x, z, h, len, flat = true) => {
    const fx = Math.sin(h), fz = Math.cos(h), o = { x: 0, z: 0 }, y0 = W.groundAt(x, z);
    for (let d = 0; d <= len; d += 1) for (const s of [-1.1, 0, 1.1]) {
      const px = x + fx * d + fz * s, pz = z + fz * d - fx * s, y = W.groundAt(px, pz);
      if (flat && Math.abs(y - y0) > 0.003) return false;
      if (W.FALLKIT.wall(px, pz, y + 0.3, 0.9, o, y + 1.6)) return false;
    }
    return true;
  };
  W.__place = (x, z, h) => { const r = W.ride; r.v = 0; r.steer = 0; r.h = h; r.live.g.position.set(x, W.groundAt(x, z), z); r.live.g.rotation.y = h; if (r.live.gp) r.live.gp.of = null; };
  // a side still: the camera put by hand, 6 m off the car's +x side (or the -x side when that is clearer), 1.3 m up
  W.__still = (side = 1, dist = 6, up = 1.3, back = 0) => {
    const g = W.ride.live.g, h = W.ride.h, rx = Math.cos(h), rz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);
    const cx = g.position.x + rx * dist * side + fx * back, cz = g.position.z + rz * dist * side + fz * back;
    W.preRender = () => { W.camera.position.set(cx, g.position.y + up, cz); W.camera.lookAt(g.position.x, g.position.y + 0.7, g.position.z); };
    W.step(1, 1 / 30, true); const url = W.renderer.domElement.toDataURL('image/png'); W.preRender = null; return url;
  };
};

run(async () => {
  const { page, out, R, done } = await boot('drive-feel', { query: '&life=0' });
  await page.evaluate(([x, z]) => { window.world.teleport(x, z + window.world.town.dz); window.world.step(60, 1 / 30, false); }, SPAWN);
  await settle(page);
  await page.evaluate(KIT);
  const keep = {};

  // a straight run: the longest clear flat 70 m lane near spawn
  const lane = await page.evaluate(() => {
    const W = window.world, H = W.H.pos;
    for (let r = 0; r <= 60; r += 6) for (let a = 0; a < 16; a++) for (let k = 0; k < 16; k++) {
      const x = H.x + Math.sin(a * Math.PI / 8) * r, z = H.z + Math.cos(a * Math.PI / 8) * r, h = k * Math.PI / 8;
      if (W.__lane(x, z, h, 70)) return { x, z, h };
    }
    return null;
  });
  R.expect(!!lane, 'lane', lane ? `a clear flat 70 m run at ${lane.x.toFixed(0)},${lane.z.toFixed(0)}` : 'no clear 70 m run near spawn');
  if (!lane) return await done();

  // rest, launch, brake, corner
  const m = await page.evaluate(([L, kind]) => {
    const W = window.world; W.unride(); W.teleport(L.x, L.z); W.__built(); W.rideHere(kind, L.h); W.__place(L.x, L.z, L.h); W.keys.clear();
    W.step(30, 1 / 30, false);
    const rest = { ...W.__pose(), wheels: W.__wheels(), body: W.__bodyGap() };
    // launch: 2.4 s of throttle
    let squat = 0, worstW = 0, f = 0; W.keys.add('KeyW');
    for (; f < 72; f++) { W.step(1, 1 / 30, false); squat = Math.min(squat, W.ride.live.g.rotation.x); if (f % 4 === 0) for (const g of W.__wheels()) worstW = Math.max(worstW, Math.abs(g)); }
    const vTop = W.ride.v;
    // brake to a stop, then 2 s
    W.keys.clear(); W.keys.add('Space');
    let dive = 0, diveF = -1, still = null, stopF = -1, after = 0, rebound = 0;
    for (f = 0; f < 150; f++) {
      W.step(1, 1 / 30, false); const p = W.ride.live.g.rotation.x;
      if (p > dive) { dive = p; diveF = f; }
      if (diveF >= 0 && f > diveF + 2) rebound = Math.min(rebound, p);
      if (f === diveF + 1 && !still && W.ride.v > 1) still = W.__still(1, 6, 1.2);
      if (stopF < 0 && Math.abs(W.ride.v) < 0.05) stopF = f;
      if (f % 4 === 0) for (const g of W.__wheels()) worstW = Math.max(worstW, Math.abs(g));
    }
    W.keys.clear(); W.step(60, 1 / 30, false); after = W.ride.live.g.rotation.x;
    const settled = { p: after, r: W.ride.live.g.rotation.z };
    return { rest, squat, dive, rebound, stopF, settled, vTop, worstW, still };
  }, [lane, KIND]);
  const w0 = Math.max(...m.rest.wheels.map(Math.abs));
  R.expect(Math.abs(m.rest.p) * DEG < 0.05 && Math.abs(m.rest.r) * DEG < 0.05, 'rest:level', `pitch ${(m.rest.p * DEG).toFixed(2)}°, roll ${(m.rest.r * DEG).toFixed(2)}°`);
  R.expect(w0 <= 0.015, 'rest:wheels', `wheels' lowest points over the road: ${m.rest.wheels.map(g => (g * 100).toFixed(1)).join(', ')} cm`);
  R.expect(m.rest.body > 0.05, 'rest:body', `body's lowest point ${(m.rest.body * 100).toFixed(1)} cm over the road`);
  R.expect(-m.squat * DEG >= 0.4 && -m.squat * DEG <= 2.5, 'launch:squat', `nose up ${(-m.squat * DEG).toFixed(2)}° (to ${m.vTop.toFixed(1)} m/s)`);
  R.expect(m.dive * DEG >= 0.8 && m.dive * DEG <= 3, 'brake:dive', `nose down ${(m.dive * DEG).toFixed(2)}°, stopped at frame ${m.stopF}`);
  R.expect(-m.rebound * DEG <= 1, 'brake:rebound', `rebound ${(-m.rebound * DEG).toFixed(2)}° back past level`);
  R.expect(Math.abs(m.settled.p) * DEG < 0.15 && Math.abs(m.settled.r) * DEG < 0.15, 'brake:settles', `2 s after: pitch ${(m.settled.p * DEG).toFixed(2)}°, roll ${(m.settled.r * DEG).toFixed(2)}°`);
  R.expect(m.worstW <= 0.02, 'drive:wheels', `wheels on the road while launching and braking: worst ${(m.worstW * 100).toFixed(1)} cm`);
  if (m.still) keep['brake-dive'] = m.still;

  // corner: build speed along the lane, then steer for 1.5 s
  const c = await page.evaluate(([L, kind]) => {
    const W = window.world; W.rideHere(kind, L.h); W.__place(L.x, L.z, L.h); W.keys.clear(); W.step(10, 1 / 30, false);
    W.keys.add('KeyW'); W.step(60, 1 / 30, false);
    let peak = 0, sign = 0, worstW = 0, still = null; W.keys.add('KeyA');
    for (let f = 0; f < 45; f++) {
      const h0 = W.ride.h; W.step(1, 1 / 30, false); const yr = Math.atan2(Math.sin(W.ride.h - h0), Math.cos(W.ride.h - h0)), r = W.ride.live.g.rotation.z;
      if (Math.abs(r) > Math.abs(peak)) { peak = r; sign = Math.sign(r) === Math.sign(yr) ? 1 : -1; }
      if (f === 30) still = W.__still(1, 7, 1.2, 3);
      if (f % 4 === 0) for (const g of W.__wheels()) worstW = Math.max(worstW, Math.abs(g));
    }
    W.keys.clear(); return { peak, sign, worstW, v: W.ride.v, still };
  }, [lane, KIND]);
  R.expect(c.sign > 0 && Math.abs(c.peak) * DEG >= 0.5 && Math.abs(c.peak) * DEG <= 3.5, 'corner:roll', `rolled ${(Math.abs(c.peak) * DEG).toFixed(2)}° ${c.sign > 0 ? 'to the outside' : 'INTO the turn'} at ${c.v.toFixed(1)} m/s`);
  R.expect(c.worstW <= 0.02, 'corner:wheels', `wheels on the road in the turn: worst ${(c.worstW * 100).toFixed(1)} cm`);
  if (c.still) keep['corner-roll'] = c.still;

  // kerb: a kerb edge beside a road, the car along it with one side up
  const k = await page.evaluate(([kind, x0, z0]) => {
    const W = window.world;
    // the kerbs: kerb stones read from the box world (a box 0.25 m wide whose top is 15 to 20 cm up and over 4 m long),
    // nearest first; the road is the side of it whose floor is the ground
    const S3 = W.solids3d, F = (x, z) => W.FALLKIT.floorAt(x, z, 0.3), cand = [];
    for (const [key, S] of S3.sets) { if (key.includes(':')) continue; for (let k = 0; k < S.n; k++) {
      const b = S.b, o = k * 16; let up = -1; for (let a = 0; a < 3; a++) if (Math.abs(b[o + 4 + a * 3]) > 0.95) up = a; if (up < 0) continue;
      const top = b[o + 1] + b[o + 12 + up]; if (top < 0.12 || top > 0.21) continue;
      const ax = [0, 1, 2].filter(a => a !== up), long = b[o + 12 + ax[0]] > b[o + 12 + ax[1]] ? ax[0] : ax[1], short = long === ax[0] ? ax[1] : ax[0];
      if (b[o + 12 + long] < 2 || Math.abs(b[o + 12 + short] - 0.125) > 0.03) continue;
      cand.push({ x: b[o], z: b[o + 2], lx: b[o + 3 + long * 3], lz: b[o + 5 + long * 3], d: Math.hypot(b[o] - x0, b[o + 2] - z0) });
    } }
    cand.sort((p, q) => p.d - q.d);
    for (const c of cand.slice(0, 60)) for (const sg of [1, -1]) {
      // facing along the kerb; +x (rx, rz) toward the walk, the edge on the road side of the stone
      const h = Math.atan2(c.lx, c.lz) + (sg < 0 ? Math.PI : 0), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      if (F(c.x - rx * 0.6, c.z - rz * 0.6) > 0.01 || F(c.x + rx * 0.6, c.z + rz * 0.6) < 0.1) continue;
      const x = c.x - rx * 0.125, z = c.z - rz * 0.125, lo = 0, hi = F(c.x + rx * 0.6, c.z + rz * 0.6), dh = hi - lo;
      let ok = true;
      for (let d = -3; d <= 3 && ok; d += 0.5) for (const s of [0.4, 1.2]) {
        if (Math.abs(F(x + fx * d - rx * s, z + fz * d - rz * s) - lo) > 0.003 || Math.abs(F(x + fx * d + rx * s, z + fz * d + rz * s) - hi) > 0.04) ok = false;
      }
      if (!ok) continue;
      const o = { x: 0, z: 0 }; let clear = true;
      for (let d = -3; d <= 3 && clear; d += 1) for (const s of [-1.1, 0, 1.1]) if (W.FALLKIT.wall(x + fx * d + rx * s, z + fz * d + rz * s, hi + 0.3, 0.6, o, hi + 1.6)) clear = false;
      if (!clear) continue;
      W.unride(); W.teleport(x - rx * 2, z - rz * 2); W.__built(); W.rideHere(kind, h); W.__place(x, z, h); W.keys.clear(); W.step(40, 1 / 30, false);
      const g = W.ride.live.g, ws0 = W.ride.live.gp.ws, track = 2 * Math.abs(ws0[0].x), ch = Math.cos(h), sh = Math.sin(h);
      const under = w => F(g.position.x + w.x * ch + w.z * sh, g.position.z - w.x * sh + w.z * ch);   // the floor under each wheel, read
      const side = sgn => { const a = ws0.filter(w => Math.sign(w.x) === sgn); return a.reduce((m, w) => m + under(w), 0) / a.length; };
      const want = Math.atan((side(1) - side(-1)) / track);
      const wheels = W.__wheels(), body = W.__bodyGap(), roll = g.rotation.z;
      W.preRender = () => { W.camera.position.set(x + fx * 7 - rx * 0.5, hi + 1.2, z + fz * 7 - rz * 0.5); W.camera.lookAt(x, hi + 0.5, z); };
      W.step(1, 1 / 30, true); const shot = W.renderer.domElement.toDataURL('image/png'); W.preRender = null;
      // across it: facing the pavement, the kerb between the axles (front up, back on the road)
      const ws = W.ride.live.gp.ws, zF = Math.max(...ws.map(w => w.z)), zR = Math.min(...ws.map(w => w.z)), mid = (zF + zR) / 2;
      W.__place(x - rx * mid, z - rz * mid, h + Math.PI / 2); W.step(40, 1 / 30, false);
      const hh = h + Math.PI / 2, c2 = Math.cos(hh), s2 = Math.sin(hh), G = W.ride.live.g, ax = sgn => { const a = ws.filter(w => Math.sign(w.z - mid) === sgn); return a.reduce((m, w) => m + F(G.position.x + w.x * c2 + w.z * s2, G.position.z - w.x * s2 + w.z * c2), 0) / a.length; };
      const pitch = W.ride.live.g.rotation.x, wantP = -Math.atan((ax(1) - ax(-1)) / (zF - zR)), wheels2 = W.__wheels(), body2 = W.__bodyGap();
      return { at: [+x.toFixed(1), +z.toFixed(1)], dh, track, want, roll, wheels, body, shot, pitch, wantP, wheels2, body2 };
    }
    return null;
  }, [KIND, lane.x, lane.z]);
  if (!k) R.warn('kerb', 'no clean kerb edge within 200 m');
  else {
    R.expect(Math.abs(k.roll - k.want) * DEG <= 0.4, 'kerb:roll', `roll ${(k.roll * DEG).toFixed(2)}°, the kerb says ${(k.want * DEG).toFixed(2)}° (${(k.dh * 100).toFixed(0)} cm over a ${k.track.toFixed(2)} m track) at ${k.at}`);
    R.expect(Math.max(...k.wheels.map(Math.abs)) <= 0.02, 'kerb:wheels', `each wheel on its own ground: ${k.wheels.map(g => (g * 100).toFixed(1)).join(', ')} cm`);
    R.expect(k.body > 0, 'kerb:body', `body's lowest point ${(k.body * 100).toFixed(1)} cm over the ground under it`);
    R.expect(Math.abs(k.pitch - k.wantP) * DEG <= 0.4, 'kerb:pitch', `across it, front wheels up: nose up ${(-k.pitch * DEG).toFixed(2)}°, the kerb says ${(-k.wantP * DEG).toFixed(2)}°`);
    R.expect(Math.max(...k.wheels2.map(Math.abs)) <= 0.02 && k.body2 > 0, 'kerb:across', `wheels ${k.wheels2.map(g => (g * 100).toFixed(1)).join(', ')} cm, body ${(k.body2 * 100).toFixed(1)} cm over`);
    keep['kerb'] = k.shot;
  }

  // slope: the steepest smooth stretch of road in reach (2 % or more over a car length, the same on both sides)
  const s = await page.evaluate(([x0, z0]) => {
    const W = window.world; let best = null;
    for (let r = 0; r <= 240; r += 6) for (let a = 0; a < 32; a++) {
      const x = x0 + Math.sin(a * Math.PI / 16) * r, z = z0 + Math.cos(a * Math.PI / 16) * r, e = 2;
      const gx = (W.groundAt(x + e, z) - W.groundAt(x - e, z)) / (2 * e), gz = (W.groundAt(x, z + e) - W.groundAt(x, z - e)) / (2 * e), gr = Math.hypot(gx, gz);
      if (gr < 0.02 || gr > 0.25 || (best && gr <= best.gr)) continue;
      const h = Math.atan2(gx, gz), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      let smooth = true;   // a plane under the whole car: every point within 5 mm of it
      for (let d = -3; d <= 3 && smooth; d += 0.5) for (const sd of [-1, 0, 1]) { const y = W.groundAt(x + fx * d + rx * sd, z + fz * d + rz * sd), yp = W.groundAt(x, z) + gr * d; if (Math.abs(y - yp) > 0.005) smooth = false; }
      if (!smooth || !W.__lane(x - fx * 3, z - fz * 3, h, 6, false)) continue;
      best = { x, z, h, gr };
    }
    return best;
  }, [lane.x, lane.z]);
  if (!s) R.warn('slope', 'no smooth sloped road within 240 m');
  else for (const kind of [KIND, 'scooter']) {
    const q = await page.evaluate(([S, kind]) => {
      const W = window.world; W.unride(); W.teleport(S.x, S.z); W.__built(); W.rideHere(kind, S.h); W.__place(S.x, S.z, S.h); W.keys.clear(); W.step(40, 1 / 30, false);
      return { p: W.ride.live.g.rotation.x, wheels: W.__wheels() };
    }, [s, kind]);
    const want = -Math.atan(s.gr);
    R.expect(Math.abs(q.p - want) * DEG <= 0.4, `slope:${kind}`, `pitch ${(-q.p * DEG).toFixed(2)}° nose up, the road ${(-want * DEG).toFixed(2)}° (${(s.gr * 100).toFixed(1)} %)`);
    R.expect(Math.max(...q.wheels.map(Math.abs)) <= 0.025, `slope:${kind}:wheels`, `wheels on the road: ${q.wheels.map(g => (g * 100).toFixed(1)).join(', ')} cm`);
  }

  // cost: the pose step alone
  const ms = await page.evaluate(() => {
    const W = window.world, t0 = performance.now(); for (let i = 0; i < 2000; i++) W.groundPose.step(W.ride.live, W.ride, 1 / 60); return (performance.now() - t0) / 2000;
  });
  R.expect(ms < 0.05, 'cost', `${(ms * 1000).toFixed(1)} µs a pose step`);

  for (const [n, d] of Object.entries(keep)) if (d) fs.writeFileSync(`${out}/${n}.png`, Buffer.from(d.split(',')[1], 'base64'));
  return await done();
});
