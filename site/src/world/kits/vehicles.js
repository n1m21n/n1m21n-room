// Vehicle kits on the seed standard: chassis kit (bicycle | scooter | motorbike | hatch | sedan | taxi | van) + seed
// (proportions, colours, trim). Local frame: +z forward, y up, origin on the ground midway between the axles.
// Every vehicle returns its live parts (wheels spin, fork / front wheels steer, cranks turn) and its rider points:
// seat (hip point), bars (hands), pegs / pedals (feet), plus the handling numbers the driving code reads.
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, ball, torus, at } from '../parts.js';
import { PAL } from '../../textures.js';
import { CAR_STYLES, planCar, buildCar, loft } from './cars.js';
import { planBike, buildBike, ring, zs, tube, fender, bikeWheel, pw } from './bikes.js';
import { fuse } from '../assets/kit.js';

export const VEHICLE_KINDS = ['bicycle', 'scooter', 'motorbike', ...Object.keys(CAR_STYLES), 'taxi'];
const isCar = k => k === 'taxi' || !!CAR_STYLES[k];
const PAINT = ['#E8263F', '#2E3BDB', '#F4D35E', '#3FC1B0', '#FBF8E8', '#141026', '#E0368F', '#2E9E5B', '#F2643A', '#B8B5F0', '#8C8577', '#5A22B8'];
const BIKE = ['#E8263F', '#2E3BDB', '#141026', '#3FC1B0', '#F4D35E', '#FBF8E8', '#E0368F', '#2E9E5B'];
const TYRE = '#1E1A2E', METAL = '#C9CCD6', DARK = '#2A2A35';

// a rod from a to b (cylinder along its length)
const up = new THREE.Vector3(0, 1, 0);
function rod(a, b, r, c, o = { ink: 0.006, mat: c === METAL ? 'metal' : 'steel' }) {   // bare or painted tube
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = cyl(r, r, d.length(), c, o, 8);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); return m;
}
// a wheel: tyre torus + hub + spokes, in a group that spins about local x
function wheel(R, w, rim, spokes = 0) {
  const g = new THREE.Group();
  const t = torus(R - w / 2, w / 2, TYRE, { mat: 'rubber', ink: 0.008 }); t.rotation.y = Math.PI / 2; g.add(t);
  const hub = cyl(R * 0.18, R * 0.18, w * 1.2, rim, { mat: 'metal', ink: 0.005 }, 10); hub.rotation.z = Math.PI / 2; g.add(hub);
  if (spokes) for (let k = 0; k < spokes; k++) { const s = box(0.008, R * 1.85, 0.008, METAL, { mat: 'metal', ink: false }); s.rotation.x = (k / spokes) * Math.PI; g.add(s); }
  else { const disc = cyl(R * 0.62, R * 0.62, w * 0.9, rim, { mat: 'steel', ink: 0.005 }, 14); disc.rotation.z = Math.PI / 2; g.add(disc); }
  return g;
}
export function planVehicle(seed, opts = {}) {
  const r = rng(childSeed(seed, 'vehicle'));
  const kind = opts.kind || r.weighted({ bicycle: 3, scooter: 3, motorbike: 2, hatch: 3, sedan: 3, wagon: 1, coupe: 1, suv: 2, pickup: 1, kei: 2, taxi: 1, van: 1 });
  if (isCar(kind)) return { ...planCar(seed, { kind }), car: true };
  if (kind === 'motorbike') return planBike(seed);
  const paint = kind === 'taxi' ? r.pick(['#F4D35E', '#F2C230']) : kind === 'bicycle' ? r.pick(BIKE) : r.pick(PAINT);
  return { seed, kind, paint, trim: r.pick([PAL.white, '#FBF8E8', DARK, METAL]), seat: r.pick(['#141026', '#6B4E3A', '#3A2E50', '#8A1F3D']),
    len: kind === 'van' ? r.range(4.6, 5.0) : kind === 'sedan' || kind === 'taxi' ? r.range(4.2, 4.6) : kind === 'hatch' ? r.range(3.6, 3.9) : 0,
    basket: kind === 'bicycle' && r.chance(0.35), crate: kind === 'scooter' && r.chance(0.25), roofSign: kind === 'taxi', stripe: r.chance(0.3) ? r.pick(PAINT) : null };
}

export function buildVehicle(v) {
  const g = new THREE.Group(); g.name = `vehicle:${v.kind}:${v.seed}`;
  const live = { g, kind: v.kind, plan: v, wheels: [], steer: [], crank: null };
  if (v.kind === 'bicycle') bicycle(v, live);
  else if (v.kind === 'scooter') scooter(v, live);
  else if (v.kind === 'motorbike') return Object.assign(buildBike(v), { kind: v.kind, plan: v, crank: null });
  else return Object.assign(buildCar(v), { kind: v.kind, plan: v, crank: null });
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
  for (const sx of [-1, 1]) fork.add(at(cyl(0.022, 0.022, 0.1, '#141026', { mat: 'steel', ink: 0.004 }, 8), sx * 0.26, 0.7, -0.2).rotateZ(Math.PI / 2));
  g.add(rod(ST, [0, 0.95, -0.24], 0.013, METAL));
  g.add(at(box(0.14, 0.05, 0.26, v.seat, { mat: 'plastic', ink: 0.006 }), 0, 0.98, -0.25));
  const crank = new THREE.Group(); crank.position.set(...BB); g.add(crank);
  crank.add(at(cyl(0.09, 0.09, 0.02, METAL, { mat: 'metal', ink: 0.004 }, 14), 0.05, 0, 0).rotateZ(Math.PI / 2));
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.rotation.x = sx > 0 ? 0 : Math.PI; crank.add(arm);
    arm.add(at(box(0.02, 0.17, 0.025, METAL, { mat: 'metal', ink: 0.003 }), sx * 0.08, -0.085, 0));
    arm.add(at(box(0.1, 0.022, 0.06, DARK, { mat: 'steel', ink: 0.003 }), sx * 0.13, -0.17, 0));
  }
  if (v.basket) fork.add(at(box(0.36, 0.22, 0.26, '#E2B07A', { mat: 'wood', ink: 0.006 }), 0, 0.62, 0.02));
  g.add(at(box(0.1, 0.04, 0.3, DARK, { mat: 'steel', ink: 0.004 }), 0, R + 0.38, -wb / 2 - 0.02));   // rear rack
  // the Indian roadster's dress: mudguards over both wheels, a chain guard over the drive side, a kickstand, a bell, a reflector
  const r = rng(childSeed(v.seed, 'cycle')), guard = r.chance(0.7) ? c : r.pick([METAL, DARK]);
  const MG = fuse(), FG = fuse(), CG = fuse();
  fender(MG, R, -wb / 2, R + 0.03, Math.PI * 0.35, Math.PI * 1.08, 0.06);
  fender(FG, 0, 0, R + 0.03, -0.15, Math.PI * 0.62, 0.06);
  for (const sx of [-1, 1]) MG.rod([sx * 0.035, R - 0.02, -wb / 2 - R - 0.02], [sx * 0.03, R, -wb / 2], 0.004, 0.004, 4);   // stays
  CG.add(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 16), [0.07, 0.3, -0.04], [0, 0, Math.PI / 2]);           // guard over the chainwheel
  CG.rod([0.075, 0.38, -0.04], [0.075, R + 0.06, -wb / 2 + 0.04], 0.012, 0.012, 6);                           // and along the chain
  CG.rod([0.075, 0.22, -0.04], [0.075, R - 0.06, -wb / 2 + 0.04], 0.008, 0.008, 6);
  g.add(MG.mesh(guard, { mat: 'steel', ink: 0.004 }), CG.mesh(r.chance(0.5) ? c : DARK, { mat: 'steel', ink: 0.004 }));
  fork.add(FG.mesh(guard, { mat: 'steel', ink: 0.004 }));
  g.add(rod([-0.05, R, -wb / 2 + 0.08], [-0.16, 0.01, -wb / 2 - 0.12], 0.009, METAL));                         // kickstand, down and out
  fork.add(at(ball(0.026, METAL, { mat: 'metal', ink: 0.003 }, 1, 0.7, 1), -0.17, 0.72, -0.2));               // bell
  g.add(at(box(0.05, 0.04, 0.012, '#E8263F', { mat: 'glass', ink: false, unlit: true }), 0, R + 0.2, -wb / 2 - R - 0.04).rotateX(0.4));   // reflector on the guard
  L.wheels.push({ m: rear, R }, { m: front, R }); L.steer.push(fork); L.crank = crank;
  Object.assign(L, { wb, R, seat: [0, 1.0, -0.25], bars: [[-0.26, 1.36, wb / 2 - 0.36], [0.26, 1.36, wb / 2 - 0.36]], pedal: [0, 0.3, -0.04], crankR: 0.17,
    ride: 'bicycle', maxV: 7.5, acc: 2.2, brake: 6, steerMax: 0.55, radius: 0.45, camDist: 4.6, mass: 1, lean: 0.9 });
}

// A step-through scooter from its few numbers: small wheels, a long low floor, a leg shield rising to the bars, and the
// rear body over the engine lofted as one rounded shell under a long seat. The fork, front fender and handlebar cover
// (with the headlamp) hang on the steer group; the leg shield stays with the body, as on the real thing.
function scooter(v, L) {
  const g = L.g, r = rng(childSeed(v.seed, 'scooter')), R = r.range(0.25, 0.28), wb = r.range(1.24, 1.3), c = v.paint, zF = wb / 2, zR = -wb / 2;
  const F = { paint: fuse(), trim: fuse(), dark: fuse(), seat: fuse(), chrome: fuse(), tail: fuse(), amber: fuse(), plate: fuse() };
  const S = { paint: fuse(), dark: fuse(), chrome: fuse(), lamp: fuse(), amber: fuse() };
  const rear = new THREE.Group(), rw = bikeWheel(R, 0.1, 'cast', '#9EA3AE', 0); rear.add(rw); rear.position.set(0, R, zR); g.add(rear);
  const fork = new THREE.Group(); fork.position.set(0, R, zF); g.add(fork);
  const front = bikeWheel(R, 0.09, 'cast', '#9EA3AE', 0.04); fork.add(front);
  // rear body: tail at zT, nose under the seat front at zN; bottom edge rides over the rear wheel, top follows the seat
  const zT = zR - r.range(0.22, 0.3), zN = -0.04, seatY = r.range(0.7, 0.74), wMax = r.range(0.19, 0.22);
  const body = zs(zT, zN, 14).map(z => {
    const u = (z - zT) / (zN - zT), a = wMax * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.12)) ** 0.6);
    const top = seatY - 0.08 * (1 - Math.min(1, u * 3)) ** 2, bot = 0.3 + 0.06 * (1 - Math.min(1, u * 2.4)) ** 2;
    return ring(z, 0, (top + bot) / 2, a, (top - bot) / 2, 2.6, 18);
  });
  F.paint.add(loft(body));
  F.trim.add(loft(zs(zT + 0.12, zN - 0.05, 8).map(z => ring(z, 0, 0.335, wMax * 1.02 + 0.004, 0.018, 2.6, 18))));   // a trim band along the skirt
  // seat: long, rounded, a step for the pillion (u clamped: a float just past 1 gave a NaN seat on 1 scooter in 6)
  const zS0 = zT + 0.12, zS1 = zN + 0.06;
  F.seat.add(loft(zs(zS0, zS1, 12).map(z => { const u = Math.min(1, Math.max(0, (z - zS0) / (zS1 - zS0))), a = 0.155 * Math.max(0.35, (1 - Math.abs(2 * u - 1) ** 6) ** 0.35); return ring(z, 0, seatY + 0.045 + (u < 0.45 ? 0.02 : 0), a, 0.05, 3, 16); })));
  // floorboard and its side skirts
  F.dark.box(0.3, 0.035, 0.44, [0, 0.27, 0.15]);
  F.paint.add(loft(zs(-0.08, 0.38, 6).map(z => ring(z, 0, 0.21, 0.165, 0.055, 3.2, 14))));
  // leg shield: horizontal sections stacked up a curve from the floor's front to under the bars
  const shield = zs(0, 1, 12).map(t => {
    const y = 0.22 + t * 0.74, zc = 0.3 + 0.14 * Math.sin(t * 1.7), a = 0.22 - 0.09 * t ** 1.5 + 0.02 * Math.sin(t * 3.1), b = 0.13 - 0.06 * t, e = 2.4;
    // a shallow U: the sides (wings) sweep back toward the rider's shins
    return Array.from({ length: 16 }, (_, j) => { const q = -(j / 16) * Math.PI * 2, sx = pw(Math.sin(q), 2 / e); return [a * sx, y, zc + b * pw(Math.cos(q), 2 / e) + 0.05 * (1 - t) * sx * sx]; });
  });
  F.paint.add(loft(shield));
  F.dark.box(0.08, 0.1, 0.02, [0, 0.66, 0.565]);                                                              // horn grille
  for (const sx of [-1, 1]) F.amber.box(0.05, 0.03, 0.02, [sx * 0.11, 0.86, 0.53]);                          // front indicators
  // engine / transmission case low on the left, silencer on the right, the rear fender inside the body
  F.dark.ball(1, [-0.1, 0.27, zR + 0.12], [0.08, 0.09, 0.3], 12);
  F.chrome.rod([0.14, 0.24, zR + 0.12], [0.16, 0.3, zR - 0.22], 0.045, 0.05, 12);
  F.dark.rod([0.08, 0.2, zR + 0.32], [0.15, 0.24, zR + 0.14], 0.02, 0.02, 6);
  fender(F.dark, R, zR, R + 0.04, Math.PI * 0.5, Math.PI * 1.05, 0.12);
  // tail: lamp, indicators, plate, grab rail
  const yTail = seatY - 0.04;
  F.tail.ball(1, [0, yTail - 0.05, zT + 0.005], [0.09, 0.035, 0.03], 10);
  for (const sx of [-1, 1]) F.amber.ball(1, [sx * 0.11, yTail - 0.06, zT + 0.02], [0.025, 0.02, 0.02], 8);
  F.plate.box(0.2, 0.11, 0.012, [0, 0.36, zT + 0.04]);
  tube(F.chrome, [[-0.14, seatY + 0.01, zS0 + 0.22], [-0.15, seatY + 0.03, zS0 + 0.02], [0, seatY + 0.04, zS0 - 0.08], [0.15, seatY + 0.03, zS0 + 0.02], [0.14, seatY + 0.01, zS0 + 0.22]], 0.012, 16);
  // fork, front fender, handlebar cover with the headlamp, grips, levers, mirrors (steered)
  S.dark.rod([0, 0, 0], [0, 0.7, -0.17], 0.028, 0.028, 8);
  fender(S.paint, 0, 0, R + 0.05, 0.1, Math.PI * 0.78, 0.14);
  const hy = 0.84, hz = -0.26;
  S.paint.ball(1, [0, hy, hz], [0.29, 0.07, 0.13], 14);
  S.dark.ball(1, [0, hy + 0.05, hz - 0.03], [0.1, 0.025, 0.07], 10);                                         // the speedo pod
  S.lamp.ball(1, [0, hy - 0.005, hz + 0.115], [0.09, 0.045, 0.03], 10);
  for (const sx of [-1, 1]) {
    S.dark.rod([sx * 0.27, hy, hz - 0.01], [sx * 0.37, hy, hz - 0.02], 0.02, 0.02, 8);                         // grips
    S.chrome.rod([sx * 0.22, hy + 0.01, hz + 0.03], [sx * 0.35, hy - 0.01, hz + 0.06], 0.006, 0.006, 4);       // levers
    S.chrome.rod([sx * 0.2, hy + 0.04, hz], [sx * 0.27, hy + 0.3, hz - 0.04], 0.007, 0.007, 4);               // mirror stalks
    S.dark.ball(1, [sx * 0.29, hy + 0.32, hz - 0.04], [0.06, 0.04, 0.012], 10);
    S.amber.ball(1, [sx * 0.26, hy - 0.01, hz + 0.08], [0.025, 0.018, 0.02], 8);
  }
  g.add(F.paint.mesh(c, { mat: 'paint', ink: 0.008 }), F.trim.mesh(v.trim, { mat: 'steel', ink: 0.004 }), F.dark.mesh(DARK, { mat: 'plastic', ink: 0.005 }), F.seat.mesh(v.seat, { mat: 'plastic', ink: 0.006 }),
    F.chrome.mesh(METAL, { mat: 'metal', ink: 0.004 }), F.tail.mesh('#E8263F', { mat: 'glass', ink: 0.003, unlit: true }), F.amber.mesh('#F2A23A', { mat: 'glass', ink: false, unlit: true }), F.plate.mesh('#FBF8E8', { mat: 'paint', ink: 0.003 }));
  fork.add(S.paint.mesh(c, { mat: 'paint', ink: 0.008 }), S.dark.mesh(DARK, { mat: 'plastic', ink: 0.005 }), S.chrome.mesh(METAL, { mat: 'metal', ink: 0.003 }), S.lamp.mesh('#FBF8E8', { mat: 'glass', ink: 0.003, unlit: true }), S.amber.mesh('#F2A23A', { mat: 'glass', ink: false, unlit: true }));
  if (v.crate) {                                                                                              // a delivery crate strapped to a rack behind the seat
    const K = fuse(); K.box(0.3, 0.02, 0.3, [0, seatY + 0.07, zT + 0.1]); for (const sx of [-1, 1]) K.rod([sx * 0.12, seatY + 0.07, zT + 0.1], [sx * 0.12, seatY - 0.05, zT + 0.3], 0.01);
    g.add(K.mesh(DARK, { mat: 'steel', ink: 0.004 }), at(box(0.38, 0.3, 0.36, '#3FC1B0', { mat: 'plastic', ink: 0.006 }), 0, seatY + 0.23, zT + 0.1));
  }
  L.wheels.push({ m: rw, R }, { m: front, R }); L.steer.push(fork);
  Object.assign(L, { wb, R, seat: [0, seatY + 0.08, -0.3], bars: [[-0.3, R + hy + 0.02, zF + hz], [0.3, R + hy + 0.02, zF + hz]], pegs: [0, 0.32, 0.12],
    ride: 'scooter', maxV: 15, acc: 4, brake: 9, steerMax: 0.5, radius: 0.55, camDist: 5.2, mass: 2, lean: 1.1 });
}
