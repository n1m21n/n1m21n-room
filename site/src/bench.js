// The asset bench (Block 1b): every asset judged the same way, on a light ground next to a 1.75 m person.
//   /bench.html?asset=cafe/chair-steel&mode=hero        front, three-quarter, eye-level and close views of the hero
//   /bench.html?asset=cafe/chair-steel&mode=variants    12 seeds (1-12, or &seeds=a-b), one view each
//   /bench.html?asset=cafe&mode=group                   every hero of a group side by side
// &save=1 posts the sheet to /__still. window.bench = { done, checks: [{ id, size, want, ok, meshes, budget }] }.
import * as THREE from 'three';
import { makeCompositor, shared, INK_LAYER } from './look.js';
import { rng } from './world/seed.js';
import { ASSETS, BUDGET, groupIds } from './world/assets/index.js';
import { loadCrowdBase, genPerson, makePerson } from './crowd.js';
import { FAMILIES } from './world/assets/catalog.js';

const P = new URLSearchParams(location.search), MODE = P.get('mode') || 'hero', ID = P.get('asset') || 'cafe/chair-steel';
const T = +(P.get('tile') || 560);
const canvas = document.getElementById('c'), sheet = document.getElementById('sheet'), sx = sheet.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
const comp = makeCompositor(renderer, { samples: 4 });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#E6DFCB');
const camera = new THREE.PerspectiveCamera(30, 1, 0.02, 200);
shared.uKeyDir.value.set(-0.45, 0.8, 0.4).normalize();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: '#EDE6D3' })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 12), new THREE.MeshBasicMaterial({ color: '#E2D9C2' })); wall.position.y = 6;

let person = null, base = null;
async function figure() {
  base = await loadCrowdBase();
  const p = makePerson(base, genPerson(4, { style: 'everyday', carry: 'none' })); p.walk(0, 0);
  const h = new THREE.Box3().setFromObject(p.g).max.y; p.g.scale.setScalar(1.75 / h);
  return p.g;
}
const isInk = o => o.layers.mask === 1 << INK_LAYER;
function measure(g) {
  const b = new THREE.Box3(); g.updateMatrixWorld(true);
  g.traverse(o => { if (o.isMesh && !isInk(o) && o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  let meshes = 0; g.traverse(o => { if (o.isMesh && !isInk(o)) meshes++; });
  return { b, meshes };
}
function build(id, seed) {
  const a = ASSETS[id]; if (!a) throw new Error('asset: ' + Object.keys(ASSETS).join('|'));
  const r = seed == null ? null : rng(seed), L = a.look(r && r.child('look')), s = a.spec(r && r.child('spec'), L);
  const g = a.make(s, L), { b, meshes } = measure(g), want = a.size(s), size = [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y];
  const ok = size.every((v, i) => Math.abs(v / want[i] - 1) <= 0.1);
  return { g, a, b, meshes, check: { id, seed, size: size.map(v => +v.toFixed(3)), want, ok, meshes, budget: BUDGET[a.cls], overBudget: meshes > BUDGET[a.cls] } };
}
// put the asset and the person in the scene; camera framing the union box from (az, el)
function stage(g, b, { withPerson = true, wallBack = false } = {}) {
  for (const o of scene.children.slice()) if (o !== floor) scene.remove(o);
  scene.add(g);
  const box = b.clone();
  if (withPerson && person) { person.position.set(b.max.x + 0.45, 0, b.min.z + Math.min(0.3, (b.max.z - b.min.z) / 2)); person.rotation.y = -0.3; scene.add(person); box.union(new THREE.Box3().setFromObject(person)); }
  if (wallBack) { wall.position.z = b.min.z - 0.005; scene.add(wall); }
  return box;
}
function shoot(box, az, el, { eye = null, zoom = 1, aim = 0.45 } = {}) {
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  const look = new THREE.Vector3(c.x, box.min.y + (box.max.y - box.min.y) * aim, c.z);
  const dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.02 * zoom;
  camera.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(az) * Math.cos(el) * dist);
  if (eye != null) camera.position.y = eye;
  camera.lookAt(look);
  renderer.setSize(T, T); camera.aspect = 1; camera.updateProjectionMatrix();
  comp.render(scene, camera);
}
function tile(i, cols, label, sub) {
  const x = (i % cols) * T, y = Math.floor(i / cols) * (T + 34);
  sx.drawImage(canvas, x, y, T, T);
  sx.fillStyle = '#141026'; sx.fillRect(x, y + T, T, 34);
  sx.fillStyle = '#F1E9D2'; sx.font = '15px ui-monospace, monospace'; sx.fillText(label, x + 10, y + T + 22);
  if (sub) { sx.fillStyle = sub.startsWith('!') ? '#FF6B7A' : '#B8B5F0'; sx.textAlign = 'right'; sx.fillText(sub, x + T - 10, y + T + 22); sx.textAlign = 'left'; }
}
const sizeTxt = c => `${c.size.map(v => v.toFixed(2)).join('×')} m${c.ok ? '' : ' (want ' + c.want.map(v => v.toFixed(2)).join('×') + ')'} · ${c.meshes}/${c.budget}`;
const flag = c => (c.ok && !c.overBudget ? '' : '!') + sizeTxt(c);

window.bench = { done: false, checks: [] };
window.__bench = { comp, scene, camera, renderer };   // dev handle for debugging a sheet
(async () => {
  person = await figure();
  let name;
  if (MODE === 'catalog') {                                       // every asset of a family (or all families), one tile each
    const fams = (P.get('family') || 'all') === 'all' ? Object.keys(FAMILIES) : P.get('family').split(',');
    for (const f of fams) {
      const F = FAMILIES[f], items = F.items, cols = 4;
      sheet.width = cols * T; sheet.height = Math.ceil(items.length / cols) * (T + 34) + 44;
      sx.fillStyle = '#E6DFCB'; sx.fillRect(0, 0, sheet.width, sheet.height);
      sx.fillStyle = '#141026'; sx.font = 'bold 22px ui-monospace, monospace'; sx.fillText(`${F.label} · ${items.length} assets`, 12, 30);
      sx.save(); sx.translate(0, 44);
      for (const [i, it] of items.entries()) {
        let g, err = null;
        try { g = it.make({ base }); } catch (e) { err = String(e.message || e); g = new THREE.Group(); }
        const { b, meshes } = measure(g); if (b.isEmpty()) b.set(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
        const box = stage(g, b, { withPerson: !it.person }); shoot(box, 0.72, 0.32, { aim: 0.5, zoom: 1.08 });
        const sz = [b.max.x - b.min.x, b.max.z - b.min.z, b.max.y];
        window.bench.checks.push({ family: f, id: it.id, size: sz.map(v => +v.toFixed(2)), meshes, err });
        tile(i, cols, it.label, err ? '!' + err.slice(0, 40) : `${sz.map(v => v.toFixed(2)).join('×')} m · ${meshes}`);
        g.traverse(o => o.geometry?.dispose?.());
      }
      sx.restore();
      if (P.get('save')) await fetch(`/__still?name=bench-catalog-${f}`, { method: 'POST', body: sheet.toDataURL('image/png') });
    }
    name = null;
  } else if (MODE === 'hero') {
    const { g, a, b, check } = build(ID, null); window.bench.checks.push(check);
    sheet.width = 2 * T; sheet.height = 2 * (T + 34);
    const wb = !!a.wall, small = (b.max.y < 0.7);
    const views = [['front', 0, 0.06, {}], ['three-quarter', 0.72, 0.42, {}], ['eye level (1.6 m)', -0.6, 0.2, { eye: 1.6 }], ['close', 0.45, 0.32, { zoom: small ? 0.55 : 0.5, aim: 0.7, solo: true }]];
    views.forEach(([lab, az, el, o], i) => { const box = stage(g, b, { withPerson: !o.solo, wallBack: wb }); shoot(o.solo ? b : box, az, el, o); tile(i, 2, `${a.label} · hero · ${lab}`, i ? '' : flag(check)); });
    name = `bench-${ID.replace('/', '-')}-hero`;
  } else if (MODE === 'variants') {
    const [s0, s1] = (P.get('seeds') || '1-12').split('-').map(Number), n = s1 - s0 + 1, cols = 4;
    sheet.width = cols * T; sheet.height = Math.ceil(n / cols) * (T + 34);
    for (let s = s0; s <= s1; s++) {
      const { g, a, b, check } = build(ID, s); window.bench.checks.push(check);
      const box = stage(g, b, { wallBack: !!a.wall }); shoot(box, 0.72, 0.38, { aim: 0.5, zoom: 1.08 }); tile(s - s0, cols, `${a.name} #${s}`, flag(check));
      g.traverse(o => o.geometry?.dispose());
    }
    name = `bench-${ID.replace('/', '-')}-variants`;
  } else {
    const ids = groupIds(ID).filter(k => ASSETS[k].cls !== 'set'), row = new THREE.Group(); let x = 0;
    for (const id of ids) { const { g, b, check } = build(id, null); window.bench.checks.push(check); const w = b.max.x - b.min.x; g.position.x = x - b.min.x; row.add(g); x += w + 0.35; }
    const { b } = measure(row); sheet.width = 2 * T; sheet.height = T + 34;
    const box = stage(row, b); const W0 = T; renderer.setSize(W0 * 2, W0); camera.aspect = 2; camera.fov = 22; camera.updateProjectionMatrix();
    const c = box.getCenter(new THREE.Vector3()); camera.position.set(c.x + 2, 4.5, c.z + (box.max.x - box.min.x) * 1.45); camera.lookAt(c.x, 0.7, c.z); comp.render(scene, camera);
    sx.drawImage(canvas, 0, 0, 2 * T, T); sx.fillStyle = '#141026'; sx.fillRect(0, T, 2 * T, 34); sx.fillStyle = '#F1E9D2'; sx.font = '15px ui-monospace, monospace';
    sx.fillText(`${ID} · every hero · ${ids.length} assets`, 10, T + 22);
    name = `bench-${ID}-group`;
  }
  if (P.get('save') && name) await fetch(`/__still?name=${name}`, { method: 'POST', body: sheet.toDataURL('image/png') });
  window.bench.done = true;
})().catch(e => { window.bench.error = String(e.stack || e); window.bench.done = true; throw e; });
