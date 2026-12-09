// The seed lab (dev only): render seeded rooms in the riso look, one per seed, dollhouse cut on the two near walls.
//   /lab.html?type=living&seed=7            one room, drag to orbit
//   /lab.html?type=living&seeds=1-12&save=1 each seed in turn, saved as stills (tests/lab-stills.mjs drives this)
//   /lab.html?unit=2bhk&seeds=1-8            whole units (flats), every wall cut low
//   /lab.html?building=walkup&seeds=1-8      buildings: facade only, or &interiors=1 to cut at floor 1 (any = seeded kind)
//   /lab.html?people=everyday&seeds=1-4      a lineup of six seeded people per still (everyday | lane)
//   /lab.html?street=main&seeds=1-6          streets: aerial, or &view=eye for a pedestrian's view down the street
import * as THREE from 'three';
import { makeCompositor, shared } from './look.js';
import { planRoom, ROOM_TYPES } from './world/kits/rooms.js';
import { buildRoom, buildUnit } from './world/kits/build.js';
import { planUnit, UNIT_KINDS } from './world/kits/units.js';
import { planBuilding, buildBuilding, BUILDING_KINDS } from './world/kits/buildings.js';
import { materialCount } from './world/parts.js';
import { DETAIL_TIER } from './world/finishes.js';
import { fakeReady } from './world/fakerooms.js';
import { planStreet, buildStreet, STREET_KINDS } from './world/kits/street.js';
import { loadCrowdBase, genPerson, makePerson } from './crowd.js';
import { spawnPeople } from './world/pedestrians.js';

const P = new URLSearchParams(location.search);
DETAIL_TIER.low = P.get('tier') === 'low';            // plan 20 T10: &tier=low shows the tablet tier's detail
const W = +(P.get('w') || 900), H = +(P.get('h') || 700);
const canvas = document.getElementById('c'), hud = document.getElementById('hud');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = makeCompositor(renderer, { samples: 4 });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0A0618');
const camera = new THREE.PerspectiveCamera(34, W / H, 0.05, 400);
shared.uKeyDir.value.set(-0.45, 0.8, 0.4).normalize(); shared.uReal.value = 1;   // the lab shows assets as the open world draws them (Block M materials)

let az = +(P.get('az') || 0.72), el = +(P.get('el') || 0.62), room = null;
function frame() {
  if (room.userData.street) {
    const st = room.userData.street;
    if (P.get('view') === 'eye') { camera.fov = 55; camera.updateProjectionMatrix(); camera.position.set(st.kind === 'alley' ? -st.L / 2 + 3 : -st.L / 2 - 3, 1.7, st.kind === 'alley' ? 0.5 : st.road / 2 + st.walk * 0.4); camera.lookAt(st.L / 4, 3.2, -st.road * 0.15); return; }
    camera.fov = 50; camera.updateProjectionMatrix(); camera.position.set(-st.L / 2 - 6, 18, 3); camera.lookAt(st.L * 0.1, 0, 0); return;
  }
  const { W: rw, D: rd, H: rh } = room.userData, tall = !!room.userData.building, rad = Math.hypot(rw, rd, rh * (tall ? 1 : 0.6)) / 2;
  const dist = rad / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.98;
  camera.position.set(Math.sin(az) * Math.cos(el) * dist, 0.6 + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(0, rh * (tall ? 0.42 : 0.28), 0);
}
function show(type, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const plan = planRoom(type, seed);
  // the corner view whose two near (cut) walls hide the least: tall things standing on a cut wall show only their backs
  const views = [[0, ['S', 'E']], [1, ['N', 'E']], [2, ['N', 'W']], [3, ['S', 'W']]];
  const cost = cut => plan.items.reduce((s, i) => s + (!i.hung && !i.flat && cut.includes(i.wall) ? i.w * i.h * i.h : 0), 0);
  const [k, cut] = P.get('az') ? views[0] : views.reduce((a, v) => (cost(v[1]) < cost(a[1]) - 0.01 ? v : a));
  az = (+(P.get('az') || 0.72)) + k * Math.PI / 2;
  if (P.get('fake')) return fakeView(plan);
  room = buildRoom(plan, { cut, detail: P.get('detail') !== '0' });   // &detail=0: the room before plan 20's detail pass
  scene.add(room); frame();
  if (P.get('close')) {                                              // &close=1: a desk's near props (plan 20 T3) from 1.2 m, as the player sees them
    let pm = null; room.traverse(o => { if (!pm && o.userData.near) pm = o; });
    if (pm) { const c = pm.geometry.boundingBox.getCenter(new THREE.Vector3()); camera.fov = 45; camera.updateProjectionMatrix(); camera.position.set(c.x + Math.sin(az) * 0.9, c.y + 0.75, c.z + Math.cos(az) * 0.9); camera.lookAt(c); }
  }
  comp.render(scene, camera);
  hud.textContent = `${type} #${seed}  ${plan.room.W}x${plan.room.D}m  ${plan.items.length} items  ${plan.scheme.style}  floor:${plan.floor.kind} wall:${plan.wall.kind}  mats:${materialCount()}`;
  return plan;
}
// &fake=1 (plan 20 T8): the room seen straight in through one wall, as from a window: the wall that hides least is cut
// and turned to face the camera; the camera stands ZC outside it, its frame exactly the 4 x 3 m opening round the
// wall's middle (floor to 3 m). world/fakerooms.js maps a window's view ray back into this picture
export const FAKE = { RW: 2, RH: 3, RD: 4, ZC: 2 };
function fakeView(plan) {
  const { room: R } = plan, wallOf = { S: 0, N: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 };
  const cost = w => plan.items.reduce((s, i) => s + (!i.hung && !i.flat && i.wall === w ? i.w * i.h * i.h : 0), 0) + (R.openings.some(o => o.wall === w && o.kind === 'door') ? 0.5 : 0);
  const w = ['S', 'N', 'E', 'W'].reduce((a, b) => (cost(b) < cost(a) - 0.01 ? b : a));
  room = buildRoom(plan, { cut: [w], detail: P.get('detail') !== '0' });
  const half = w === 'S' || w === 'N' ? R.D / 2 : R.W / 2;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#D9D2C0' }));   // a dollhouse room has no ceiling
  ceil.rotation.x = Math.PI / 2; ceil.position.y = Math.min(R.H, 3.4); room.add(ceil);
  const g = new THREE.Group(); g.add(room); room.rotation.y = wallOf[w]; g.position.z = -half; room = g;
  scene.add(room);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(FAKE.RH / 2 / FAKE.ZC)); camera.aspect = FAKE.RW / (FAKE.RH / 2); camera.updateProjectionMatrix();
  camera.position.set(0, FAKE.RH / 2, FAKE.ZC); camera.lookAt(0, FAKE.RH / 2, -1);
  comp.render(scene, camera);
  hud.textContent = '';
  return plan;
}
function showUnit(kind, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const unit = planUnit(seed, { kind });
  room = buildUnit(unit, { cut: 'all', stub: +(P.get('stub') || 1.0) });
  scene.add(room); frame(); shared.uCam.value.copy(camera.position); comp.render(scene, camera);
  const n = unit.rooms.reduce((a, m) => a + m.plan.items.length, 0);
  hud.textContent = `${kind} #${seed}  ${unit.W}x${unit.D}m  ${unit.rooms.map(m => m.type).join(' ')}  ${n} items  mats:${materialCount()}`;
  return { room: { W: unit.W, D: unit.D }, items: unit.rooms.flatMap(m => m.plan.items) };
}
function showBuilding(kind, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const b = planBuilding(seed, kind === 'any' ? {} : { kind });
  const it = P.get('interiors'), interiors = it == null ? 'none' : it === 'all' ? 'all' : Math.min(+it, b.floors - 1);
  const t0 = performance.now();
  room = buildBuilding(b, { interiors, night: !!P.get('night') });
  let meshes = 0; room.traverse(o => { if (o.isMesh) meshes++; });
  scene.add(room); frame(); shared.uCam.value.copy(camera.position); comp.render(scene, camera);
  hud.textContent = `${b.kind} #${seed}  ${b.floors}F  ${b.W.toFixed(1)}x${b.D}m  ${b.cols.map(c => c.type === 'unit' ? c.unit0.kind : 'core').join(' ')}  ${b.facade.kind}  meshes:${meshes} build:${(performance.now() - t0) | 0}ms`;
  return { room: { W: b.W, D: b.D }, items: [], meshes, ms: (performance.now() - t0) | 0, kind: b.kind, floors: b.floors };
}
function showStreet(kind, seed) {
  if (room) { scene.remove(room); room.traverse(o => o.geometry?.dispose()); }
  const st = planStreet(seed, kind === 'any' ? {} : { kind });
  const t0 = performance.now();
  room = buildStreet(st, { night: !!P.get('night') });
  if (P.get('people') !== '0' && peopleBase) { const ppl = spawnPeople(st, peopleBase); for (let k = 0; k < 40; k++) ppl.update(0.1); room.add(ppl.group); room.userData.people = ppl; }
  let meshes = 0; room.traverse(o => { if (o.isMesh) meshes++; });
  scene.add(room); frame(); shared.uCam.value.copy(camera.position); comp.render(scene, camera);
  const ms = (performance.now() - t0) | 0;
  hud.textContent = `${st.kind} street #${seed}  ${st.lots.length} buildings (${st.lots.map(l => l.b.kind[0] + l.b.floors).join(' ')})  ${st.items.length} props  meshes:${meshes} build:${ms}ms`;
  return { room: { W: st.L, D: st.front * 2 }, items: st.items, meshes, ms, kind: st.kind, floors: st.lots.length };
}
async function showPeople(style, seed) {
  if (room) { scene.remove(room); }
  const base = await loadCrowdBase();
  room = new THREE.Group(); const lab = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ color: '#D8D2C4' })); floor.rotation.x = -Math.PI / 2; room.add(floor);
  if (style === 'bodies') {
    // the body sheet: 2 people a still, each standing front / side / back, plain tee so the shape reads
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshBasicMaterial({ color: '#E6E0D2' })); wall.position.set(0, 3, -1.5); room.add(wall);
    for (let i = 0; i < 2; i++) {
      const ps = seed * 100 + i, pin = P.get('body')?.split(',')[i], gp = genPerson(ps, { style: 'everyday', dress: 'tee', carry: 'none', age: (seed + i) % 4 === 3 ? 'mid' : 'young', ...(pin ? { body: { type: pin.replace(/^[fm]-/, '') }, fem: pin.startsWith('f-') } : {}) });
      for (let k = 0; k < 3; k++) {
        const p = makePerson(base, gp); p.walk(0, 0);
        p.g.position.set(-2.35 + i * 2.6 + k * 0.85, 0, 0); p.g.rotation.y = [0, Math.PI / 2, Math.PI][k]; room.add(p.g);
      }
      const B = gp.body.B;
      lab.push(`${gp.fem ? 'f' : 'm'}-${B.type} ${B.cm.stature | 0}cm w${B.cm.waistCirc | 0} h${B.cm.buttockCirc | 0}`);
    }
    room.userData = { W: 11, D: 1.5, H: 1.9, people: true };
    scene.add(room);
    camera.fov = 30; camera.updateProjectionMatrix(); camera.position.set(0, 1.0, 8.2); camera.lookAt(0, 0.86, 0);
    comp.render(scene, camera);
    hud.textContent = `bodies #${seed}  ${lab.join('  ·  ')}`;
    return { room: { W: 11, D: 1 }, items: lab.map(id => ({ id })) };
  }
  for (let i = 0; i < 6; i++) {
    const ps = seed * 100 + i, gp = genPerson(ps, style === 'everyday' ? { style: 'everyday' } : { style: 'lane' }), p = makePerson(base, gp);
    p.walk(i * 1.1, 0.8); p.g.position.set(-2.5 + i, 0, (i % 2) * 0.3); p.g.rotation.y = 0.25; room.add(p.g);
    lab.push(`${gp.fem ? 'f' : 'm'}-${gp.age}-${gp.clothes.dress}-${gp.carry}`);
  }
  room.userData = { W: 6.5, D: 1.5, H: 1.9, people: true };
  scene.add(room);
  camera.fov = 34; camera.updateProjectionMatrix(); camera.position.set(0.3, 1.25, 6.4); camera.lookAt(0, 0.92, 0);
  comp.render(scene, camera);
  hud.textContent = `${style} #${seed}  ${lab.join('  ')}`;
  return { room: { W: 6, D: 1 }, items: lab.map(id => ({ id })) };
}
const pStyle = P.get('street') ? null : P.get('people');
let peopleBase = null;
const sKind = P.get('street');
const bKind = P.get('building');
const unitKind = P.get('unit');
if (unitKind) { az = +(P.get('az') || 0.5); el = +(P.get('el') || 0.95); }
if (unitKind && !UNIT_KINDS.includes(unitKind)) throw new Error('unit: ' + UNIT_KINDS.join('|'));
const type = pStyle ? 'people-' + pStyle : sKind ? 'street-' + sKind + (P.get('view') ? '-' + P.get('view') : '') : bKind ? 'bld-' + bKind + (P.get('interiors') != null ? '-cut' : '') : unitKind ? 'unit-' + unitKind : P.get('type') || 'living';
if (bKind && bKind !== 'any' && !BUILDING_KINDS[bKind]) throw new Error('building: any|' + Object.keys(BUILDING_KINDS).join('|'));
if (bKind) { az = +(P.get('az') || 0.55); el = +(P.get('el') || 0.3); }
if (sKind && sKind !== 'any' && !STREET_KINDS[sKind]) throw new Error('street: any|' + Object.keys(STREET_KINDS).join('|'));
if (!pStyle && !sKind && !unitKind && !bKind && !ROOM_TYPES.includes(type)) throw new Error('type: ' + ROOM_TYPES.join('|'));
const range = (P.get('seeds') || P.get('seed') || '1').split('-').map(Number), seeds = [];
for (let s = range[0]; s <= (range[1] ?? range[0]); s++) seeds.push(s);

window.lab = { done: false, plans: [] };
(async () => {
  if (P.get('street') && P.get('people') !== '0') peopleBase = await loadCrowdBase();
  if (P.get('night')) await fakeReady();                            // plan 20 T8: the fake rooms' picture, before the lit windows draw
  for (const s of seeds) {
    const plan = pStyle ? await showPeople(pStyle, s) : sKind ? showStreet(sKind, s) : bKind ? showBuilding(bKind, s) : unitKind ? showUnit(unitKind, s) : show(type, s);
    window.lab.plans.push({ seed: s, W: plan.room.W, D: plan.room.D, items: plan.items.map(i => i.id), meshes: plan.meshes, ms: plan.ms, kind: plan.kind, floors: plan.floors });
    if (P.get('save')) await fetch(`/__still?name=lab-${type}${P.get('detail') === '0' ? '-plain' : ''}${DETAIL_TIER.low ? '-low' : ''}${P.get('close') ? '-close' : ''}${P.get('fake') ? '-fake' : ''}${P.get('night') ? '-night' : ''}-${s}`, { method: 'POST', body: canvas.toDataURL('image/png') });
  }
  window.lab.done = true;
  if (P.get('live') && room?.userData.people) {                    // &live=1: the street's people keep walking
    let last = performance.now();
    const tick = now => { room.userData.people.update(Math.min(0.05, (now - last) / 1000)); last = now; comp.render(scene, camera); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
})();
// one-room mode: drag to orbit
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, az, el]; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag || !room) return; az = drag[2] - (e.clientX - drag[0]) * 0.01; el = Math.max(0.15, Math.min(1.4, drag[3] + (e.clientY - drag[1]) * 0.01)); frame(); comp.render(scene, camera); });
