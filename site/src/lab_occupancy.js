// The S5 lab (occupancy.html): the grey box (a post office, world/occupancy_greybox.js) or the town hall kit, with its
// people from world/occupancy.js drawn by world/occupancy_view.js. Time only moves when window.lab says so.
//   lab.run(fromMin, toMin, dt)   step the live building (dt sim-minutes a step, 1 real second = 1 sim-minute)
//   lab.shot(name, eye, look)     render with the compositor and post the PNG to /__still (build-cache/review/stills)
//   lab.stats()                   counts, the house, the walkers, the last frame's cost
import * as THREE from 'three';
import { makeCompositor, shared } from './look.js';
import { loadCrowdBase, genPerson, makePerson } from './crowd.js';
import { makeTownPlan } from './world/townplan.js';
import { makeOccupancy, frameOf } from './world/occupancy.js';
import { makeHouseCrowd, makeWalkers } from './world/occupancy_view.js';
import { greyBox, buildGreyBox } from './world/occupancy_greybox.js';
import { buildTownHall } from './world/kits/townhall.js';

const Q = new URLSearchParams(location.search), B = Q.get('b') || 'grey', W = +(Q.get('w') || 1280), Hh = +(Q.get('h') || 720);
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setSize(W, Hh);
const comp = makeCompositor(renderer, { samples: 4 });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#E6DFCB');
const camera = new THREE.PerspectiveCamera(50, W / Hh, 0.05, 400);
shared.uKeyDir.value.set(-0.45, 0.8, 0.4).normalize();

const base = await loadCrowdBase();
const plan = makeTownPlan(1), occ = makeOccupancy({ plan, seed: 1 });
const root = new THREE.Group(); scene.add(root);
let f, frame;
if (B === 'hall') {
  const T = buildTownHall(7); root.add(T.solid, T.inside);
  f = occ.facs.find(q => q.type === 'town hall'); frame = frameOf(T.solid.userData, { seats: T.seats });
} else {
  const G = greyBox(); root.add(buildGreyBox(G));
  f = occ.facs.find(q => q.type === 'post office'); frame = G.frame;
}
let live = null, t = 0;
const crowd = frame.house.length ? makeHouseCrowd(frame.house, { seed: 1 }) : null; if (crowd) root.add(crowd.group);
const walkers = makeWalkers({ seed: 1, body: (sd, o) => makePerson(base, genPerson(sd, o)) }); root.add(walkers.group);
const eye = new THREE.Vector3();
let last = 0;
function draw(dt = 1 / 60) {
  const t0 = performance.now();
  crowd?.update(live.house.sat);
  walkers.update(live.agents, live.uses, eye, dt);
  last = performance.now() - t0;
}
window.lab = {
  b: B, f, occ,
  start(min) { t = min; live = occ.live(f, frame, { cap: 40, t0: min, seed: 1 }); draw(); return this.stats(); },
  run(to, dt = 0.25) { for (; t < to; t += dt) live.step(dt, t); for (let i = 0; i < 40; i++) draw(); return this.stats(); },   // 40 draws: one body built a frame
  shot(name, e, l, fov = 50) {
    camera.fov = fov; camera.position.set(...e); camera.lookAt(...l); camera.updateProjectionMatrix(); eye.copy(camera.position);
    draw(); comp.render(scene, camera);
    return fetch('/__still?name=' + encodeURIComponent(name), { method: 'POST', body: canvas.toDataURL('image/png') }).then(r => r.ok);
  },
  stats() { const a = live?.agents.filter(q => q.state !== 'out') || []; return { t, open: occ.stateAt(f, t).open, event: occ.stateAt(f, t).event?.name || null, staff: a.filter(q => q.role !== 'visitor' && q.role !== 'audience').length, visitors: a.filter(q => q.role === 'visitor').length, audienceWalking: a.filter(q => q.role === 'audience').length, seated: live?.house.filled || 0, drawnSeats: crowd?.drawn || 0, bodies: walkers.pool.size, viewMs: +last.toFixed(2), stats: live?.stats }; },
};
window.lab.ready = true;
