// Eating and drinking: an upper-body layer drawn over whatever the legs are doing (stand, walk, sit), so it works on foot
// and on a chair alike. Phases (research/open-world/17-eat-and-inventory.md):
//   reach (item to the chest) -> beat -> [ raise (head leans to meet the hand) -> bite / sip -> lower -> chew + swallow ] x bites
//   -> exhale -> put the empty wrapper or cup away in the jacket pocket.
// The right hand is placed by the rig's 2-bone IK (R.grip) on a target: the item's mouth point at his lips, checked after the
// IK and corrected twice, so the bite really lands on the mouth whatever the pose under it. Needs move one bite at a time.
import * as THREE from 'three';
import { makeItem, ITEMS } from './items.js';

const T = { reach: 0.6, beat: 0.3, raise: 0.6, bite: 0.5, lower: 0.5, chew: 1.1, exhale: 0.55, pocket: 0.7 };
const sm = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _fw = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3(), _o = new THREE.Vector3(), _m = new THREE.Vector3(), _p = new THREE.Vector3(), _zz = new THREE.Vector3(0, 0, 1), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

export function makeConsumer({ hero, man, R, life, fx = () => {}, say = () => {} }) {
  const bones = man.bones, hand = bones.handR;
  let cur = null;
  // where the hand rests while carrying (chest, in front, right of centre), his lips, and the pocket - all from his own frame
  const local = (x, y, z, out) => hero.localToWorld(out.set(x, y, z));
  function lips(out) {
    bones.head.getWorldPosition(out); hero.getWorldDirection(_fw); _fw.y = 0; _fw.normalize();   // hero faces +z in its own frame
    return out.addScaledVector(_fw, 0.105).add(_b.set(0, 0.03, 0));
  }
  function chest(out) { bones.chest.getWorldPosition(out); hero.getWorldDirection(_fw); _fw.y = 0; _fw.normalize(); return out.addScaledVector(_fw, 0.2).add(_b.set(0, -0.02, 0)).addScaledVector(_c.set(_fw.z, 0, -_fw.x), -0.06); }
  function pocket(out) { bones.hips.getWorldPosition(out); hero.getWorldDirection(_fw); _fw.y = 0; _fw.normalize(); return out.addScaledVector(_fw, 0.04).add(_b.set(0, -0.06, 0)).addScaledVector(_c.set(_fw.z, 0, -_fw.x), -0.2); }

  function start(id, bitesLeft) {
    if (cur) return false;
    const def = ITEMS[id]; if (!def) return false;
    const item = makeItem(id), bites = def.bites, done = bites - (bitesLeft ?? bites);
    hand.add(item.group);
    // the item sits in the palm: origin at the grip, +z along the fingers (set per item by `hold`)
    item.group.position.set(0, 0.05, 0.015); item.group.rotation.set(0, 0, 0);
    cur = { id, def, item, t: 0, bites, bite: done, phase: done ? 'reach' : 'reach', pt: 0, takenSum: done, gaveBites: [], face: false, end: null };
    item.eaten(done / bites);
    return true;
  }
  function drop() {                                              // gave up part way: what is left goes back
    if (!cur) return null; const out = { id: cur.id, left: cur.bites - cur.bite }; finish(); return out;
  }
  function finish() { if (!cur) return; cur.item.group.removeFromParent(); cur = null; man.face('neutral'); }

  // phase machine: returns the 0..1 amount the hand is at the mouth (a), the chew energy, the tilt of a drink
  function advance(dt) {
    const c = cur; c.t += dt; c.pt += dt; const P = c.phase;
    const go = (p, d = 0) => { c.phase = p; c.pt = Math.max(0, d); };
    if (P === 'reach' && c.pt >= T.reach) go('beat');
    else if (P === 'beat' && c.pt >= T.beat) go('raise');
    else if (P === 'raise' && c.pt >= T.raise) go('bite');
    else if (P === 'bite' && c.pt >= T.bite) { c.bite++; c.item.eaten(c.bite / c.bites); fx('bite', c); go('lower'); }
    else if (P === 'lower' && c.pt >= T.lower) go('chew');
    else if (P === 'chew' && c.pt >= T.chew) { fx('swallow', c); c.bite >= c.bites ? go('exhale') : go('raise'); }
    else if (P === 'exhale' && c.pt >= T.exhale) go('pocket');
    else if (P === 'pocket' && c.pt >= T.pocket) { fx('done', c); const id = c.id; finish(); return id; }
    return null;
  }

  // apply after the base pose, every frame. state: { seated, run, free } (run / jump / ride cancel from outside)
  function tick(dt, { seated = false } = {}) {
    if (!cur) return null;
    const done = advance(dt); if (!cur) return done;
    const c = cur, P = c.phase, k = c.pt, item = c.item;
    // a: hand at the mouth 0..1, ch: chewing 0..1, ti: tilt of the cup 0..1, po: 0..1 toward the pocket
    let a = 0, ch = 0, ti = 0, po = 0, ex = 0;
    if (P === 'reach') a = 0;
    else if (P === 'raise') a = sm(k / T.raise);
    else if (P === 'bite') { a = 1; ti = c.def.verb === 'drink' ? sm(Math.min(k / 0.18, 1)) * (1 - sm((k - T.bite + 0.2) / 0.2)) : 0; }
    else if (P === 'lower') a = 1 - sm(k / T.lower);
    else if (P === 'chew') { ch = 1; a = 0; }
    else if (P === 'exhale') { ex = Math.sin(Math.min(1, k / T.exhale) * Math.PI); }
    else if (P === 'pocket') { po = sm(k / T.pocket); }
    const reach = P === 'reach' ? sm(k / T.reach) : 1;                       // 0..1 hand coming up to the chest
    const bite = P === 'bite' ? Math.min(1, k / 0.12) : 0;
    // body: the head comes to meet the hand, a chew bobs it; both only a few degrees
    R.more('neck', 0.12 * a + 0.05 * ch + 0.04 * ex); R.more('head', 0.10 * a - 0.08 * ti - 0.03 * ex + (ch ? Math.sin(c.t * 11) * 0.035 : 0), 0, 0);
    if (ch) { R.more('chest', Math.sin(c.t * 11 + 1) * 0.008); man.face('content'); }
    else if (P === 'exhale') man.face('delighted');
    // left arm: a little bent at the chest (cups are steadied by it)
    const supp = c.def.hands === 2 ? 1 : 0.4;
    R.set('upperarmL', -0.35 * supp - 0.1, 0, 0.12); R.set('forearmL', 0.7 + 0.6 * supp); R.set('handL', -0.2, 0, 0);
    // the right hand, solved in the hero's own frame (+z forward, +y up): the item's pose is chosen first (food points its tip up
    // toward the face as it rises; a cup stays upright and is tilted by the item), then the grip point is whatever puts the
    // item's mouth point on the target (chest while carrying, his lips at the bite). The arm follows by IK, the wrist by that pose.
    item.tilt(ti * 1.05);
    hero.updateWorldMatrix(true, true);
    const food = c.def.verb === 'eat';
    const ph = food ? THREE.MathUtils.lerp(0.9, 1.95, a) : THREE.MathUtils.lerp(0.0, -0.12, a);   // pitch of the item's +z, radians
    _q1.setFromUnitVectors(_zz, _d.set(0, Math.sin(ph), Math.cos(ph)));                         // item frame in hero frame
    const off = _o.copy(item.group.position).add(_m.copy(item.mouth).applyQuaternion(item.group.quaternion)).applyQuaternion(_q1);
    hero.worldToLocal(bones.head.getWorldPosition(_a)); const lipsL = _a.add(_p.set(0, food ? 0.04 : 0.065, food ? 0.10 : 0.115)).clone();
    hero.worldToLocal(bones.chest.getWorldPosition(_a)); const carryL = _a.add(_p.set(-0.07, 0.0, 0.22)).clone();
    hero.worldToLocal(bones.hips.getWorldPosition(_a)); const pocketL = _a.add(_p.set(-0.17, 0.1, 0.05)).clone();
    const sideL = _p.set(-0.24, 0.5, 0.1).clone();
    let mouthL = carryL.clone().lerp(sideL, 1 - reach);
    if (po > 0) mouthL.lerp(pocketL, po);
    mouthL.lerp(lipsL, a);
    const gripW = hero.localToWorld(mouthL.clone().sub(off));
    R.grip(null, gripW);
    hero.updateWorldMatrix(true, true);
    hero.getWorldQuaternion(_q2); _q2.multiply(_q1);                                             // item frame in the world
    hand.parent.getWorldQuaternion(_q3); hand.quaternion.copy(_q3.invert().multiply(_q2));
    hero.updateWorldMatrix(true, true);
    // empty wrapper to the pocket: shrink away as the hand arrives
    item.group.scale.setScalar(po > 0 ? 1 - THREE.MathUtils.smoothstep(po, 0.55, 1) : 1);
    return null;
  }

  return { start, drop, tick, get active() { return cur; }, get id() { return cur?.id; }, finish, T };
}
