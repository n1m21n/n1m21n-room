// The seed lab (dev only): render seeded rooms in the riso look, one per seed, dollhouse cut on the two near walls.
//   /lab.html?type=living&seed=7            one room, drag to orbit
//   /lab.html?type=living&seeds=1-12&save=1 each seed in turn, saved as stills (tests/lab-stills.mjs drives this)
//   /lab.html?unit=2bhk&seeds=1-8            whole units (flats), every wall cut low
import * as THREE from 'three';
import { makeCompositor, shared } from './look.js';
import { planRoom, ROOM_TYPES } from './world/kits/rooms.js';
import { buildRoom, buildUnit } from './world/kits/build.js';
import { planUnit, UNIT_KINDS } from './world/kits/units.js';
import { materialCount } from './world/parts.js';

const P = new URLSearchParams(location.search);
const W = +(P.get('w') || 900), H = +(P.get('h') || 700);
const canvas = document.getElementById('c'), hud = document.getElementById('hud');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = makeCompositor(renderer, { samples: 4 });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0A0618');
const camera = new THREE.PerspectiveCamera(34, W / H, 0.05, 100);
shared.uKeyDir.value.set(-0.45, 0.8, 0.4).normalize();

let az = +(P.get('az') || 0.72), el = +(P.get('el') || 0.62), room = null;
function frame() {
  const { W: rw, D: rd, H: rh } = room.userData, rad = Math.hypot(rw, rd, rh * 0.6) / 2;
  const dist = rad / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.98;
  camera.position.set(Math.sin(az) * Math.cos(el) * dist, 0.6 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(0, rh * 0.28, 0);
}
function show(type, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const plan = planRoom(type, seed);
  // the corner view whose two near (cut) walls hide the least: tall things standing on a cut wall show only their backs
  const views = [[0, ['S', 'E']], [1, ['N', 'E']], [2, ['N', 'W']], [3, ['S', 'W']]];
  const cost = cut => plan.items.reduce((s, i) => s + (!i.hung && !i.flat && cut.includes(i.wall) ? i.w * i.h * i.h : 0), 0);
  const [k, cut] = P.get('az') ? views[0] : views.reduce((a, v) => (cost(v[1]) < cost(a[1]) - 0.01 ? v : a));
  az = (+(P.get('az') || 0.72)) + k * Math.PI / 2;
  room = buildRoom(plan, { cut });
  scene.add(room); frame(); comp.render(scene, camera);
  hud.textContent = `${type} #${seed}  ${plan.room.W}x${plan.room.D}m  ${plan.items.length} items  ${plan.scheme.style}  floor:${plan.floor.kind} wall:${plan.wall.kind}  mats:${materialCount()}`;
  return plan;
}
function showUnit(kind, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const unit = planUnit(seed, { kind });
  room = buildUnit(unit, { cut: 'all', stub: +(P.get('stub') || 1.0) });
  scene.add(room); frame(); comp.render(scene, camera);
  const n = unit.rooms.reduce((a, m) => a + m.plan.items.length, 0);
  hud.textContent = `${kind} #${seed}  ${unit.W}x${unit.D}m  ${unit.rooms.map(m => m.type).join(' ')}  ${n} items  mats:${materialCount()}`;
  return { room: { W: unit.W, D: unit.D }, items: unit.rooms.flatMap(m => m.plan.items) };
}
const unitKind = P.get('unit');
if (unitKind) { az = +(P.get('az') || 0.5); el = +(P.get('el') || 0.95); }
if (unitKind && !UNIT_KINDS.includes(unitKind)) throw new Error('unit: ' + UNIT_KINDS.join('|'));
const type = unitKind ? 'unit-' + unitKind : P.get('type') || 'living';
if (!unitKind && !ROOM_TYPES.includes(type)) throw new Error('type: ' + ROOM_TYPES.join('|'));
const range = (P.get('seeds') || P.get('seed') || '1').split('-').map(Number), seeds = [];
for (let s = range[0]; s <= (range[1] ?? range[0]); s++) seeds.push(s);

window.lab = { done: false, plans: [] };
(async () => {
  for (const s of seeds) {
    const plan = unitKind ? showUnit(unitKind, s) : show(type, s);
    window.lab.plans.push({ seed: s, W: plan.room.W, D: plan.room.D, items: plan.items.map(i => i.id) });
    if (P.get('save')) await fetch(`/__still?name=lab-${type}-${s}`, { method: 'POST', body: canvas.toDataURL('image/png') });
  }
  window.lab.done = true;
})();
// one-room mode: drag to orbit
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, az, el]; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || !room) return; az = drag[2] - (e.clientX - drag[0]) * 0.01; el = Math.max(0.15, Math.min(1.4, drag[3] + (e.clientY - drag[1]) * 0.01)); frame(); comp.render(scene, camera); });
