// S2/S3 grey-box lab (use-lab.html, dev only): one grey post-office room to prove use points, the queue, the till and the
// satchel before any real building uses them. A counter with a line (the clerk says "next"), a postbox that needs a letter
// and a stamp, a staff-only back door, a bench. Keyboard, mouse and touch (?touch=1), like the open world.
//   ?hour=8     the simulated time (default 11:00 Monday): 8 shows the counter closed
//   ?full=1     the line starts full (the "full" refusal)    ?staff=1  he is staff (the back door lets him work)
//   ?keep=1     keep the lab satchel between loads (default: a fresh satchel and 20 coins each load)
// window.lab is the test handle (tests/use-lab.mjs).
import * as THREE from 'three';
import { loadMan } from '../man.js';
import { rig } from './rig.js';
import { makeUI } from './ui.js';
import { makeTouch } from './touch.js';
import { makeSatchel } from './satchel.js';
import { collectUse, pickUse, checkUse, promptFor, makeUser, mountUse, describeUse } from './use.js';
import { makeQueue, HERO } from './queue.js';
import { makeTill, describeTill } from './till.js';
import { pay } from '../social/town.js';
import { rng } from '../world/seed.js';

const Q = new URLSearchParams(location.search);
const KEY = 'n1m21n.uselab.v1';
if (Q.get('keep') !== '1') try { localStorage.removeItem(KEY); } catch { /* private mode */ }

// ------------------------------------------------------------------------------------------------ the room
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#d9d6cf');
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight('#ffffff', '#8a8680', 2.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.4); sun.position.set(3, 8, 5); scene.add(sun);
const grey = c => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, c, x, y, z, parent = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), grey(c)); m.position.set(x, y, z); parent.add(m); return m; };

const W = 10, D = 12;
box(W, 0.1, D, '#bdbab3', 0, -0.05, 0);
box(W, 3, 0.2, '#cfccc5', 0, 1.5, -D / 2); box(0.2, 3, D, '#c8c5be', -W / 2, 1.5, 0); box(0.2, 3, D, '#c8c5be', W / 2, 1.5, 0);
// the post office: everything with a use point hangs under it, so collectUse finds the facility
const po = new THREE.Group(); po.userData.facility = { id: 'po1', type: 'post office', name: 'Post office (grey box)', since: 1962 }; scene.add(po);
const counter = box(3.2, 1.0, 0.6, '#9e9b95', 0, 0.5, -3, po);
box(3.2, 0.04, 0.7, '#86837d', 0, 1.02, -3, po);
counter.userData.use = [{ kind: 'buy', face: Math.PI, z: 0.75, y: -0.5, h: 0.95, queue: 'po1/c1', room: 'hall', label: 'buy at the counter' }];
const postbox = box(0.45, 1.1, 0.45, '#a2433a', -3.8, 0.55, -1.2, po);
postbox.userData.use = [{ kind: 'post', face: -Math.PI / 2, x: 0.62, y: -0.55, needs: ['letter', 'stamp'], room: 'hall' }];   // on its +x side, facing it
const door = box(1.0, 2.2, 0.08, '#6f6c66', 3.6, 1.1, -5.85, po);
door.userData.use = [{ kind: 'work', face: Math.PI, z: 0.6, y: -1.1, h: 0.75, staffOnly: true, room: 'back', label: 'go in to work' }];
const bench = box(1.6, 0.45, 0.45, '#8f8c86', 3.7, 0.225, 2.2, po);
bench.userData.use = [{ kind: 'sit', face: -Math.PI / 2, y: -0.225, room: 'hall', label: 'sit on the bench' }];
// the clerk behind the counter, a capsule with a nose so you see where he faces
const capsule = (col) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 4, 10), grey(col)); b.position.y = 0.77; g.add(b);
  const n = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.12), grey('#333')); n.position.set(0, 1.4, 0.22); g.add(n); scene.add(g); return g; };
const clerk = capsule('#55606e'); clerk.position.set(0, 0, -3.7);
const CLERK = { name: 'Mr Kale', given: 'Kale' };

const points = collectUse(scene);
const P = Object.fromEntries(points.map(p => [p.kind, p]));
const cp = P.buy;
const queues = { 'po1/c1': makeQueue({ id: 'po1/c1', at: { x: cp.pos.x, z: cp.pos.z }, dir: { x: 0, z: 1 }, cap: 5, serve: 3.5, gap: 0.85, rng: rng(19) }) };
const q = queues['po1/c1'];

// ------------------------------------------------------------------------------------------------ the town's books (a tiny one)
const T = { ext: {}, flow: {}, pool: { money: 0 }, people: [], hh: new Map(), biz: [] };
const H = { money: 20 };
const simMin = Q.has('hour') ? Math.round(+Q.get('hour') * 60) : 11 * 60;   // day 0, a Monday
const staff = Q.get('staff') === '1';

// ------------------------------------------------------------------------------------------------ ui
mountUse();
const css = document.createElement('style');
css.textContent = `.bubble{position:fixed;left:0;top:0;z-index:6;pointer-events:none;font:500 13px 'DM Mono',monospace;background:#fff;border:2px solid var(--ink,#111);border-radius:12px;padding:5px 10px;box-shadow:3px 3px 0 var(--pink,#e0368f);white-space:nowrap;transition:opacity .2s}
.bubble[hidden]{display:block;opacity:0}.card.needs{display:none}.labtag{position:fixed;left:50%;transform:translateX(-50%);top:58px;z-index:5;font:500 11px 'DM Mono',monospace;opacity:.7;pointer-events:none}`;
document.head.append(css);
const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.hidden = true; document.body.append(bubble);
const tag = document.createElement('div'); tag.className = 'labtag'; tag.textContent = 'grey box · post office · S2/S3 lab'; document.body.append(tag);
let bubbleT = 0;
const clerkSays = t => { bubble.textContent = `${CLERK.given}: ${t}`; bubble.hidden = false; bubbleT = 3.2; log.push(['clerk', t]); };
const log = [];

let tpad = null, shopOn = false, shopLine = '';
const ui = makeUI({ onBuy: k => buy(k), onClose: () => closeTill(), mapDraw: () => '', touch: () => !!tpad?.on, onKey: code => onKey(code) });
const say = t => { ui.toast(t); log.push(['say', t]); };
const satchel = makeSatchel({ say, money: { get: () => H.money, set: v => { H.money = v; } }, key: KEY, onDoc: id => say(`${id}: it's in your satchel`) });
const till = makeTill({ T, pay, facility: po.userData.facility, wallet: { get: () => H.money, set: v => { H.money = v; } }, satchel, seed: 7 });

// ------------------------------------------------------------------------------------------------ the hero
const hero = new THREE.Group(); hero.position.set(0, 0, 3.5); hero.rotation.y = Math.PI; scene.add(hero);
let man = null, R = null, user = null;
const cam = { yaw: Math.PI, pitch: 0.42, drag: null, want: 6 };
const keys = new Set();
let walkPh = 0, sitting = null;

// ------------------------------------------------------------------------------------------------ the other customers
const COLS = ['#7d8f69', '#a57f60', '#6d7fa3', '#9a6d8c', '#8a8a5a', '#5f8f8f'];
const npcs = [];
let nid = 0;
const spawn = (place = null) => {
  const id = `npc${++nid}`, g = capsule(COLS[nid % COLS.length]);
  if (place != null) { const s = q.slot(place); g.position.set(s.x, 0, s.z); } else g.position.set(-3 + Math.random() * 1.5, 0, 5.5);
  const n = { id, g, state: 'line' }; npcs.push(n); q.join(id); return n;
};
const startN = Q.get('full') === '1' ? 5 : 2;
for (let i = 0; i < startN; i++) spawn(i);
q.events();
let spawnT = 6;

// ------------------------------------------------------------------------------------------------ input
const inLine = () => q.placeOf(HERO) >= 0;
function nearLine(pos) {
  // the counter's point is "here" anywhere along its line, so he can join at the tail
  const a = q.slot(0), b = q.slot(Math.max(1, q.length));
  const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz, t = Math.max(0, Math.min(1, ((pos.x - a.x) * vx + (pos.z - a.z) * vz) / L2));
  return Math.hypot(pos.x - (a.x + vx * t), pos.z - (a.z + vz * t)) < 1.2;
}
function current() {
  if (inLine() || nearLine(hero.position)) return cp;
  return pickUse(points.filter(p => p !== cp), hero.position, hero.rotation.y, 1.4);
}
const ctx = () => ({ who: HERO, staff, simMin, have: id => satchel.have(id), queues });

function onKey(code) {
  if (shopOn) {
    const n = /^Digit([1-9])$/.exec(code); if (n) { buy(+n[1] - 1); return; }
    if (code === 'KeyE' || code === 'Escape') { closeTill(); return; }
    return;
  }
  if (satchel.key(code)) return;
  if (code === 'KeyE') useHere();
  else if (code === 'KeyQ' && inLine()) { q.leave(HERO); say('You step out of the line.'); stepAside(); }
}
function useHere() {
  if (sitting) { sitting = null; user?.stop(); return; }
  const p = current(); if (!p) return;
  const c = checkUse(p, ctx());
  if (!c.ok) { if (c.why === 'closed' || c.why === 'staff') clerkSays(c.say); else say(c.say); return; }
  if (p === cp) {
    const at = q.placeOf(HERO);
    if (at < 0) { const r = q.join(HERO); if (r.ok) say(r.place ? `You join the line · ${r.place} ahead of you` : 'You walk up to the counter.'); return; }
    if (at > 0 || !atSlot()) return;
    openTill(); return;
  }
  if (p.kind === 'sit') { sitting = p; hero.position.set(p.pos.x, 0, p.pos.z); hero.rotation.y = p.yaw; return; }
  if (p.kind === 'post') { user?.start(p); pendingPost = p; return; }
  if (p.kind === 'work') { say('You go in to work.'); return; }
}
let pendingPost = null;
function openTill() {
  shopOn = true; shopLine = 'Yes? What will it be?';
  if (user) user.start(cp);
  ui.prompt([]); ui.shop(till.card(shopLine, CLERK));
}
function buy(k) {
  const r = till.ring(k);
  shopLine = r.say; if (r.ok) log.push(['bought', r.good.id, r.gave]);
  clerkSays(r.say); ui.shop(till.card(shopLine, CLERK));
}
function closeTill() {
  if (!shopOn) return;
  shopOn = false; ui.shop(null); user?.stop();
  q.done(HERO); stepAside();
}
let aside = null;
const stepAside = () => { aside = { x: hero.position.x + 1.6, z: hero.position.z + 0.6 }; };
const atSlot = () => { const s = q.slot(q.placeOf(HERO)); return Math.hypot(hero.position.x - s.x, hero.position.z - s.z) < 0.12; };

addEventListener('keydown', e => { if (e.repeat) return; keys.add(e.code); onKey(e.code); });
addEventListener('keyup', e => keys.delete(e.code));
// mouse look on a desktop (touch has its own)
let mdrag = null;
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') mdrag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { mdrag = null; });
addEventListener('pointermove', e => { if (!mdrag) return; cam.yaw -= (e.clientX - mdrag[0]) * 0.006; cam.pitch = Math.min(1.2, Math.max(0.1, cam.pitch + (e.clientY - mdrag[1]) * 0.004)); mdrag = [e.clientX, e.clientY]; });
canvas.addEventListener('wheel', e => { cam.want = Math.min(12, Math.max(2.5, cam.want * (1 + e.deltaY * 0.001))); }, { passive: true });
tpad = makeTouch({ canvas, cam, keys, onKey, onTap: () => {}, clamp: THREE.MathUtils.clamp });

// ------------------------------------------------------------------------------------------------ the loop
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = w >= h ? 50 : Math.min(88, 2 * Math.atan(Math.tan(32 * Math.PI / 180) / camera.aspect) * 180 / Math.PI);   // a phone held upright keeps a 64° width
  camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock();
const _p = new THREE.Vector3();
const walkTo = (o, x, z, dt, speed = 1.3) => {
  const dx = x - o.position.x, dz = z - o.position.z, d = Math.hypot(dx, dz);
  if (d < 0.02) { o.position.x = x; o.position.z = z; return 0; }
  const s = Math.min(d, speed * dt); o.position.x += dx / d * s; o.position.z += dz / d * s; o.rotation.y = Math.atan2(dx, dz); return s;
};
function step(dt) {
  // the line: NPCs at the front are served, the clerk says next
  for (const e of q.step(dt)) {
    if (e.type === 'next') clerkSays(e.line);
    if (e.type === 'served') { const n = npcs.find(m => m.id === e.who); if (n) n.state = 'leave'; }
    log.push(['q', e.type, e.who]);
  }
  for (const n of npcs) {
    if (n.state === 'line') { const s = q.slot(q.placeOf(n.id)); if (!walkTo(n.g, s.x, s.z, dt, 1.1)) n.g.rotation.y = s.yaw; }
    else if (n.state === 'leave' && !walkTo(n.g, 3.8, 5.6, dt, 1.4)) { n.state = 'gone'; scene.remove(n.g); }
  }
  for (let i = npcs.length - 1; i >= 0; i--) if (npcs[i].state === 'gone') npcs.splice(i, 1);
  if (Q.get('full') !== '1' && (spawnT -= dt) <= 0) { spawnT = 9; if (!q.full && q.length < 3) spawn(); }

  // the hero: the stick or WASD; in the line he walks his slot by himself
  let mx = 0, mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx += 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx -= 1;
  if (tpad?.on && tpad.stick) { mx -= tpad.stick.x; mz += tpad.stick.y; }
  let moved = 0;
  if (shopOn) { /* at the counter */ }
  else if (mx || mz) {
    if (sitting) { sitting = null; }
    aside = null;
    const L = Math.hypot(mx, mz), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    const wx = (mx * cy + mz * sy) / L, wz = (-mx * sy + mz * cy) / L;
    moved = walkTo(hero, hero.position.x + wx, hero.position.z + wz, dt, 1.6);
    hero.position.x = Math.max(-4.6, Math.min(4.6, hero.position.x)); hero.position.z = Math.max(Math.abs(hero.position.x) < 1.9 ? -2.3 : -5.5, Math.min(5.6, hero.position.z));   // not through the counter
    if (inLine()) { const s = q.slot(q.placeOf(HERO)); if (Math.hypot(hero.position.x - s.x, hero.position.z - s.z) > 1.4) { q.leave(HERO); say('You left the line.'); } }
  } else if (inLine()) { const s = q.slot(q.placeOf(HERO)); moved = walkTo(hero, s.x, s.z, dt, 1.3); if (!moved) hero.rotation.y = s.yaw; }
  else if (aside) { moved = walkTo(hero, aside.x, aside.z, dt, 1.2); if (!moved) aside = null; }

  // the body
  if (R) {
    R.rest();
    if (sitting) R.seated(0.45, () => 0, 1);
    else if (moved) { walkPh += moved * 4.2; R.walk(walkPh, 0.8); }
    const r = user.tick(dt);
    if (r === 'done' && pendingPost) {
      satchel.remove('letter', 1); satchel.remove('stamp', 1); pendingPost = null; say('Posted. It goes out with the evening bag.');
    }
  }

  // the prompt
  if (!shopOn) {
    const p = current();
    if (sitting) ui.prompt([['E', 'get up']]);
    else if (p) { const c = checkUse(p, ctx()); ui.prompt(promptFor(p, c, ctx())); }
    else ui.prompt([]);
  }
  ui.wallet(`${H.money} coins`, satchel.total());
  ui.clock('Mon', simMin / 60, false);
  ui.tick(dt);

  // the camera behind him
  const tx = hero.position.x, tz = hero.position.z, r = cam.want;
  camera.position.set(tx - Math.sin(cam.yaw) * Math.cos(cam.pitch) * r, 1.3 + Math.sin(cam.pitch) * r, tz - Math.cos(cam.yaw) * Math.cos(cam.pitch) * r);
  camera.lookAt(tx, 1.1, tz - 0.6);

  // the clerk's words over his head
  if (bubbleT > 0 && (bubbleT -= dt) <= 0) bubble.hidden = true;
  _p.set(clerk.position.x, 1.95, clerk.position.z).project(camera);
  bubble.style.transform = `translate(${((_p.x + 1) / 2 * innerWidth) | 0}px, ${((1 - _p.y) / 2 * innerHeight) | 0}px) translate(-50%, -100%)`;
}
function frame() { requestAnimationFrame(frame); const dt = Math.min(0.05, clock.getDelta()); step(dt); renderer.render(scene, camera); }

// ------------------------------------------------------------------------------------------------ test handle
window.lab = {
  q, till, satchel, T, H, log, points, queues,
  ready: false,
  press: code => onKey(code),
  state: () => ({ line: q.members, place: q.placeOf(HERO), atSlot: inLine() && atSlot(), shop: shopOn, money: H.money, pool: T.pool.money, flow: { ...T.flow },
    stamp: satchel.have('stamp'), receipt: satchel.have('receipt'), letter: satchel.have('letter'), hero: [hero.position.x, hero.position.z], prompt: document.querySelector('.prompt')?.textContent || '',
    bubble: bubble.hidden ? '' : bubble.textContent, using: user?.active?.p?.kind || null }),
  goto: (x, z, yaw) => { hero.position.set(x, 0, z); if (yaw != null) hero.rotation.y = yaw; aside = null; },
  evidence: () => ({ use: describeUse(points), till: describeTill('post office', 7) }),
  contacts: () => (user && cp ? user.contacts(cp) : null),
  hands: () => man ? ['handL', 'handR'].map(n => man.bones[n]?.getWorldPosition(new THREE.Vector3()).toArray().map(v => +v.toFixed(3))) : null,
};

frame();
loadMan().then(m => {
  man = m; man.root.rotation.y = 0; hero.add(man.root); R = rig(man.bones, man.root, 1);
  user = makeUser({ R, hero, bones: man.bones });
  window.lab.ready = true;
});
