// Vehicle kits on the seed standard: chassis kit (bicycle | scooter | motorbike | hatch | sedan | taxi | van) + seed
// (proportions, colours, trim). Local frame: +z forward, y up, origin on the ground midway between the axles.
// Every vehicle returns its live parts (wheels spin, fork / front wheels steer, cranks turn) and its rider points:
// seat (hip point), bars (hands), pegs / pedals (feet), plus the handling numbers the driving code reads.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, ball, torus, at, canvasTex, tmat } from '../parts.js';
import { PAL } from '../../textures.js';

export const VEHICLE_KINDS = ['bicycle', 'scooter', 'motorbike', 'hatch', 'sedan', 'taxi', 'van'];
const PAINT = ['#E8263F', '#2E3BDB', '#F4D35E', '#3FC1B0', '#FBF8E8', '#141026', '#E0368F', '#2E9E5B', '#F2643A', '#B8B5F0', '#8C8577', '#5A22B8'];
const BIKE = ['#E8263F', '#2E3BDB', '#141026', '#3FC1B0', '#F4D35E', '#FBF8E8', '#E0368F', '#2E9E5B'];
const TYRE = '#1E1A2E', METAL = '#C9CCD6', DARK = '#2A2A35';

// a rod from a to b (cylinder along its length)
const up = new THREE.Vector3(0, 1, 0);
function rod(a, b, r, c, o = { ink: 0.006 }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = cyl(r, r, d.length(), c, o, 8);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); return m;
}
// a wheel: tyre torus + hub + spokes, in a group that spins about local x
function wheel(R, w, rim, spokes = 0) {
  const g = new THREE.Group();
  const t = torus(R - w / 2, w / 2, TYRE, { ink: 0.008 }); t.rotation.y = Math.PI / 2; g.add(t);
  const hub = cyl(R * 0.18, R * 0.18, w * 1.2, rim, { ink: 0.005 }, 10); hub.rotation.z = Math.PI / 2; g.add(hub);
  if (spokes) for (let k = 0; k < spokes; k++) { const s = box(0.008, R * 1.85, 0.008, METAL, { ink: false }); s.rotation.x = (k / spokes) * Math.PI; g.add(s); }
  else { const disc = cyl(R * 0.62, R * 0.62, w * 0.9, rim, { ink: 0.005 }, 14); disc.rotation.z = Math.PI / 2; g.add(disc); }
  return g;
}
// car glass: a dark pane with a light streak (one texture for every car)
let glassTex = null;
const glass = () => glassTex ||= canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#2A3566'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(207,227,247,0.55)'; c.beginPath(); c.moveTo(w * 0.15, h); c.lineTo(w * 0.45, 0); c.lineTo(w * 0.6, 0); c.lineTo(w * 0.3, h); c.fill(); }, false);

export function planVehicle(seed, opts = {}) {
  const r = rng(childSeed(seed, 'vehicle'));
  const kind = opts.kind || r.weighted({ bicycle: 3, scooter: 3, motorbike: 2, hatch: 3, sedan: 3, taxi: 1, van: 1 });
  const paint = kind === 'taxi' ? r.pick(['#F4D35E', '#F2C230']) : kind === 'bicycle' ? r.pick(BIKE) : r.pick(PAINT);
  return { seed, kind, paint, trim: r.pick([PAL.white, '#FBF8E8', DARK, METAL]), seat: r.pick(['#141026', '#6B4E3A', '#3A2E50', '#8A1F3D']),
    len: kind === 'van' ? r.range(4.6, 5.0) : kind === 'sedan' || kind === 'taxi' ? r.range(4.2, 4.6) : kind === 'hatch' ? r.range(3.6, 3.9) : 0,
    basket: kind === 'bicycle' && r.chance(0.35), crate: kind === 'scooter' && r.chance(0.25), roofSign: kind === 'taxi', stripe: r.chance(0.3) ? r.pick(PAINT) : null };
}

export function buildVehicle(v) {
  const g = new THREE.Group(); g.name = `vehicle:${v.kind}:${v.seed}`;
  const live = { g, kind: v.kind, plan: v, wheels: [], steer: [], crank: null };
  if (v.kind === 'bicycle') bicycle(v, live);
  else if (v.kind === 'scooter' || v.kind === 'motorbike') motorbike(v, live);
  else car(v, live);
  return live;
}

function bicycle(v, L) {
  const g = L.g, R = 0.34, wb = 1.04, c = v.paint;
  const rear = wheel(R, 0.045, METAL, 12), front = wheel(R, 0.045, METAL, 12);
  rear.position.set(0, R, -wb / 2); g.add(rear);
  const fork = new THREE.Group(); fork.position.set(0, R, wb / 2); g.add(fork); fork.add(front);
  // diamond frame: bottom bracket, seat cluster, head tube
  const BB = [0, 0.3, -0.04], ST = [0, 0.86, -0.2], HT = [0, 0.84, wb / 2 - 0.12], HB = [0, 0.66, wb / 2 - 0.08];
  g.add(rod(BB, ST, 0.02, c), rod(ST, HT, 0.019, c), rod(BB, HB, 0.022, c), rod(BB, [0, R, -wb / 2], 0.014, c), rod(ST, [0, R, -wb / 2], 0.013, c));
  fork.add(rod([0, 0.48, -0.12], [0, 0, 0], 0.016, METAL), rod([0, 0.48, -0.12], [0, 0.66, -0.16], 0.016, METAL));
  const bar = rod([-0.28, 0.7, -0.2], [0.28, 0.7, -0.2], 0.014, DARK); fork.add(bar);
  for (const sx of [-1, 1]) fork.add(at(cyl(0.022, 0.022, 0.1, '#141026', { ink: 0.004 }, 8), sx * 0.26, 0.7, -0.2).rotateZ(Math.PI / 2));
  g.add(rod(ST, [0, 0.95, -0.24], 0.013, METAL));
  g.add(at(box(0.14, 0.05, 0.26, v.seat, { ink: 0.006 }), 0, 0.98, -0.25));
  const crank = new THREE.Group(); crank.position.set(...BB); g.add(crank);
  crank.add(at(cyl(0.09, 0.09, 0.02, METAL, { ink: 0.004 }, 14), 0.05, 0, 0).rotateZ(Math.PI / 2));
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.rotation.x = sx > 0 ? 0 : Math.PI; crank.add(arm);
    arm.add(at(box(0.02, 0.17, 0.025, METAL, { ink: 0.003 }), sx * 0.08, -0.085, 0));
    arm.add(at(box(0.1, 0.022, 0.06, DARK, { ink: 0.003 }), sx * 0.13, -0.17, 0));
  }
  if (v.basket) fork.add(at(box(0.36, 0.22, 0.26, '#E2B07A', { ink: 0.006 }), 0, 0.62, 0.02));
  g.add(at(box(0.1, 0.04, 0.3, DARK, { ink: 0.004 }), 0, R + 0.38, -wb / 2 - 0.02));   // rear rack
  L.wheels.push({ m: rear, R }, { m: front, R }); L.steer.push(fork); L.crank = crank;
  Object.assign(L, { wb, R, seat: [0, 1.0, -0.25], bars: [[-0.26, 1.36, wb / 2 - 0.36], [0.26, 1.36, wb / 2 - 0.36]], pedal: [0, 0.3, -0.04], crankR: 0.17,
    ride: 'bicycle', maxV: 7.5, acc: 2.2, brake: 6, steerMax: 0.55, radius: 0.45, camDist: 4.6, mass: 1, lean: 0.9 });
}

function motorbike(v, L) {
  const g = L.g, scooter = v.kind === 'scooter', R = scooter ? 0.26 : 0.31, wb = scooter ? 1.28 : 1.42, c = v.paint;
  const rear = wheel(R, scooter ? 0.1 : 0.12, DARK), front = wheel(R, scooter ? 0.09 : 0.1, DARK);
  rear.position.set(0, R, -wb / 2); g.add(rear);
  const fork = new THREE.Group(); fork.position.set(0, R, wb / 2); g.add(fork); fork.add(front);
  if (scooter) {
    g.add(at(box(0.36, 0.34, 0.62, c, { ink: 0.008 }), 0, 0.5, -0.36));                      // rear body over the engine
    g.add(at(box(0.3, 0.07, 0.5, '#2A2A35', { ink: 0.006 }), 0, 0.3, 0.12));                  // floorboard
    g.add(at(box(0.34, 0.62, 0.16, c, { ink: 0.008 }), 0, 0.64, 0.46).rotateX(-0.25));         // leg shield
    g.add(at(box(0.3, 0.09, 0.56, v.seat, { ink: 0.006 }), 0, 0.72, -0.32));
    fork.add(at(box(0.16, 0.2, 0.3, c, { ink: 0.006 }), 0, 0.12, 0.0));                        // front mudguard
    fork.add(rod([0, 0.1, -0.05], [0, 0.82, -0.25], 0.03, METAL));
    fork.add(at(box(0.62, 0.08, 0.12, c, { ink: 0.006 }), 0, 0.84, -0.26));
    fork.add(at(ball(0.07, '#FBF8E8', { ink: 0.004, unlit: true }), 0, 0.82, -0.18));
    if (v.crate) g.add(at(box(0.36, 0.28, 0.36, '#3FC1B0', { ink: 0.006 }), 0, 0.92, -0.82));
  } else {
    g.add(at(box(0.3, 0.26, 0.5, c, { ink: 0.008 }), 0, 0.86, 0.16).rotateX(0.12));            // tank
    g.add(at(box(0.32, 0.32, 0.46, DARK, { ink: 0.008, mat: 'metal' }), 0, 0.46, 0.0));        // engine block
    g.add(rod([0.14, 0.32, -0.1], [0.16, 0.42, -0.9], 0.045, METAL));                         // exhaust
    g.add(at(box(0.28, 0.1, 0.6, v.seat, { ink: 0.006 }), 0, 0.84, -0.38));
    g.add(at(box(0.22, 0.14, 0.42, c, { ink: 0.006 }), 0, 0.82, -0.78).rotateX(-0.2));        // tail
    g.add(rod([0, 0.4, -0.12], [0, R, -wb / 2], 0.03, METAL));
    fork.add(rod([0.09, 0, 0], [0.09, 0.88, -0.28], 0.025, METAL), rod([-0.09, 0, 0], [-0.09, 0.88, -0.28], 0.025, METAL));
    fork.add(rod([-0.36, 0.98, -0.36], [0.36, 0.98, -0.36], 0.018, DARK));
    fork.add(at(ball(0.09, '#FBF8E8', { ink: 0.005, unlit: true }), 0, 0.82, -0.16));
  }
  for (const sx of [-1, 1]) g.add(at(box(0.08, 0.02, 0.06, DARK, { ink: 0.003 }), sx * 0.22, 0.32, -0.02));   // footpegs
  L.wheels.push({ m: rear, R }, { m: front, R }); L.steer.push(fork);
  const sy = scooter ? 0.78 : 0.9;
  Object.assign(L, { wb, R, seat: [0, sy, scooter ? -0.3 : -0.36], bars: [[-0.3, scooter ? 1.12 : 1.26, wb / 2 - 0.26], [0.3, scooter ? 1.12 : 1.26, wb / 2 - 0.26]], pegs: [0, 0.32, scooter ? 0.12 : -0.02],
    ride: scooter ? 'scooter' : 'motorbike', maxV: scooter ? 15 : 24, acc: scooter ? 4 : 7, brake: 9, steerMax: 0.5, radius: 0.55, camDist: 5.2, mass: 2, lean: 1.1 });
}

function car(v, L) {
  const g = L.g, K = v.kind, len = v.len, wid = K === 'van' ? 1.9 : 1.75, R = 0.32, wb = len * 0.62, c = v.paint;
  const body = new THREE.Group(); g.add(body);
  const bh = K === 'van' ? 0.8 : 0.6, by = R + 0.1;
  body.add(at(box(wid, bh, len, c, { ink: 0.012 }), 0, by + bh / 2, 0));
  if (v.stripe) body.add(at(box(wid + 0.01, 0.1, len * 0.9, v.stripe, { ink: false }), 0, by + bh * 0.55, 0));
  // cabin: van = tall box all the way; hatch short tail; sedan / taxi three-box
  const ch = K === 'van' ? 1.0 : 0.62, cl = K === 'van' ? len * 0.8 : K === 'hatch' ? len * 0.6 : len * 0.5, cz = K === 'van' ? -len * 0.06 : K === 'hatch' ? -len * 0.1 : -len * 0.04;
  const cab = at(box(wid * 0.92, ch, cl, c, { ink: 0.01 }), 0, by + bh + ch / 2, cz); body.add(cab);
  const gl = new THREE.MeshBasicMaterial({ map: glass() });
  for (const sx of [-1, 1]) {                                                       // side windows
    const w = new THREE.Mesh(new THREE.PlaneGeometry(cl * 0.86, ch * 0.66), gl); w.rotation.y = sx * Math.PI / 2;
    w.position.set(sx * (wid * 0.46 + 0.006), by + bh + ch * 0.55, cz); body.add(swapToon(w));
  }
  const wsF = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.82, ch * 0.7), gl); wsF.position.set(0, by + bh + ch * 0.55, cz + cl / 2 + 0.006); body.add(swapToon(wsF));
  const wsB = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.82, ch * 0.6), gl); wsB.rotation.y = Math.PI; wsB.position.set(0, by + bh + ch * 0.55, cz - cl / 2 - 0.006); body.add(swapToon(wsB));
  for (const sx of [-1, 1]) {
    body.add(at(box(0.34, 0.14, 0.04, '#FBF8E8', { ink: 0.004, unlit: true }), sx * (wid / 2 - 0.3), by + bh * 0.65, len / 2 + 0.01));   // headlights
    body.add(at(box(0.3, 0.12, 0.04, '#E8263F', { ink: 0.004, unlit: true }), sx * (wid / 2 - 0.28), by + bh * 0.7, -len / 2 - 0.01));   // tail lights
    body.add(at(box(0.06, 0.08, 0.16, c, { ink: 0.004 }), sx * (wid / 2 + 0.05), by + bh + 0.08, cz + cl / 2 - 0.1));                     // mirrors
  }
  body.add(at(box(wid * 0.9, 0.12, 0.08, DARK, { ink: 0.005 }), 0, by + 0.1, len / 2 + 0.02));       // bumpers
  body.add(at(box(wid * 0.9, 0.12, 0.08, DARK, { ink: 0.005 }), 0, by + 0.1, -len / 2 - 0.02));
  body.add(at(box(0.5, 0.12, 0.02, '#FBF8E8', { ink: 0.003 }), 0, by + 0.12, -len / 2 - 0.07));      // plate
  if (v.roofSign) body.add(at(box(0.6, 0.18, 0.24, '#FBF8E8', { ink: 0.006, unlit: true }), 0, by + bh + ch + 0.09, cz));
  // wheels: rear pair fixed, front pair on steer pivots
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
    const w = wheel(R, 0.2, METAL);
    if (sz > 0) { const p = new THREE.Group(); p.position.set(sx * (wid / 2 - 0.12), R, wb / 2); g.add(p); p.add(w); L.steer.push(p); }
    else { w.position.set(sx * (wid / 2 - 0.12), R, -wb / 2); g.add(w); }
    L.wheels.push({ m: w, R });
  }
  // left-hand drive: the driver sits on the car's left (+x when it faces +z)
  const sy = by + bh * 0.55;
  Object.assign(L, { wb, R, len, wid, seat: [0.38, sy + 0.05, cz + 0.05], wheelAt: [0.38, sy + 0.42, cz + cl / 2 - 0.42], door: [wid / 2 + 0.55, 0, cz + 0.2],
    ride: 'car', maxV: K === 'van' ? 18 : 26, acc: K === 'van' ? 4 : 6, brake: 10, steerMax: 0.6, radius: wid / 2, camDist: 7.5, mass: 6, lean: 0, body });
  const sw = new THREE.Group(); sw.position.set(...L.wheelAt); sw.rotation.x = -0.9; g.add(sw);       // steering wheel
  sw.add(torus(0.17, 0.018, DARK, { ink: 0.003 })); L.wheelMesh = sw;
}
// glass panes use the toon look unlit (bake keeps tmat materials; MeshBasic would stay a separate draw)
function swapToon(m) { m.material = tmat('#ffffff', { map: glass(), unlit: true }); return m; }
