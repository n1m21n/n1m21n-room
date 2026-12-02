// The new instruments in the music corner: an alto sax and a flute on a two-peg stand by the guitar, and a drum machine
// on a record crate on the record shelf. Each held instrument is built in its own frame and has a PLAY placement in the
// man's frame (he faces +z, his left is +x, floor y = 0), like the guitar's GUITAR_AT; acts.js puts his hands and lips on
// the same numbers. Hand points are exported so the poses and the models can never drift apart.
import * as THREE from 'three';
import { mesh } from '../look.js';
import { PAL } from '../textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BRASS = '#E8B53A', BRASS_D = '#B9812A', SILVER = '#DCDCE8', PAD = ['#E0368F', '#F2643A', '#F6E27A', '#3FC1B0', '#5A22B8', '#2E9E5B', '#7FA6FF', '#FBF8E8'];

// a tube along a curve whose radius goes r(s), s 0..1 along it
function taper(points, r, seg = 48, rad = 14) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const k = r(i / seg);
    for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c); p.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return { g, curve };
}

// ---------- alto sax. Built straight in his playing frame, about its own origin SAX_AT.pos: mouthpiece at his lips,
// the body down in front of his right hip, the bow under it and the bell turned up and forward
export const SAX_AT = { pos: [-0.09, 1.2, 0.24] };
const SAX_PTS = [[0, 1.528, 0.2], [-0.004, 1.5, 0.245], [-0.018, 1.46, 0.27], [-0.034, 1.4, 0.268], [-0.058, 1.22, 0.258], [-0.078, 1.04, 0.244],
  [-0.092, 0.96, 0.228], [-0.13, 0.935, 0.222], [-0.166, 0.972, 0.226], [-0.182, 1.06, 0.236], [-0.188, 1.12, 0.246]];
// hands (his frame): left on the upper stack, right on the lower; palm contact points beside the tube
export const SAX_HANDS = { handL: [-0.02, 1.36, 0.305], handR: [-0.1, 1.15, 0.252] };
export function sax() {
  const g = new THREE.Group(); g.name = 'sax';
  const O = V(...SAX_AT.pos), pts = SAX_PTS.map(p => V(...p).sub(O));
  const body = taper(pts.slice(1), s => 0.011 + 0.035 * s ** 1.3);
  g.add(mesh(body.g, BRASS, { ink: 0.008, mat: 'metal', matAxis: 'y' }));
  const mp = taper([pts[0], pts[1].clone().lerp(pts[0], -0.15)], () => 0.009, 4, 10);   // black mouthpiece
  g.add(mesh(mp.g, PAL.ink, { ink: 0.004 }));
  const end = body.curve.getPointAt(1), dir = body.curve.getTangentAt(1);
  const bell = mesh(new THREE.CylinderGeometry(0.07, 0.044, 0.07, 22, 1, true), BRASS, { ink: 0.008, mat: 'metal' }); bell.material.side = THREE.DoubleSide;
  bell.position.copy(end).addScaledVector(dir, 0.03); bell.quaternion.setFromUnitVectors(V(0, 1, 0), dir); g.add(bell);
  for (let i = 0; i < 7; i++) {                                    // key cups down the front of the body
    const s = 0.12 + i * 0.075, p = body.curve.getPointAt(s), cup = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.006, 12), BRASS_D, { ink: 0.004 });
    cup.position.copy(p).add(V(0, 0, 0.016 + 0.02 * s)); cup.rotation.x = Math.PI / 2; g.add(cup);
  }
  return g;
}

// ---------- flute: along its own -x from the lip plate (origin); FLUTE_AT turns it out to his right, a little forward and down
const FL = 0.66, FL_DIR = V(-0.93, -0.1, 0.36).normalize();
export const FLUTE_AT = { pos: [0.0, 1.512, 0.215], dir: FL_DIR.toArray() };
const along = a => V(...FLUTE_AT.pos).addScaledVector(FL_DIR, a).toArray();
export const FLUTE_HANDS = { handL: along(0.13), handR: along(0.37) };
export function flute() {
  const g = new THREE.Group(); g.name = 'flute';
  const tube = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, FL, 14), SILVER, { ink: 0.006, mat: 'metal', matAxis: 'y' });
  tube.rotation.z = Math.PI / 2; tube.position.x = -(FL / 2 - 0.05); g.add(tube);
  const lip = mesh(new THREE.BoxGeometry(0.03, 0.004, 0.022), SILVER, { ink: 0.003 }); lip.position.set(0, 0.011, 0); g.add(lip);
  for (let i = 0; i < 8; i++) {                                    // keys along the top
    const k = mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 10), '#BFC0D8', { ink: 0.003 });
    k.position.set(-0.17 - i * 0.045 - (i > 3 ? 0.03 : 0), 0.012, 0); g.add(k);
  }
  return g;
}
export function placeFlute(f) {                                    // into his playing frame
  f.position.set(...FLUTE_AT.pos); f.quaternion.setFromUnitVectors(V(-1, 0, 0), FL_DIR); f.updateMatrix();
}

// ---------- the stand: a weighted base, a post with two pegs; the sax sits on the low cradle, the flute on the tall peg
export function windStand() {
  const g = new THREE.Group(); g.name = 'wind stand';
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.03, 20), PAL.ink, { ink: 0.008 }).translateY(0.015));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.92, 8), '#3A3550', { ink: 0.006, mat: 'metal', matAxis: 'y' }).translateY(0.47));
  const cradle = mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 18, Math.PI), '#3A3550', { ink: 0.006 }); cradle.rotation.x = Math.PI; cradle.position.set(0.07, 0.2, 0); g.add(cradle);
  const peg = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), '#3A3550', { ink: 0.005 }); peg.rotation.z = Math.PI / 2; peg.position.set(-0.07, 0.95, 0); g.add(peg);
  return g;
}
// how each sits on the stand (stand frame): the sax upright in its cradle, bell to the front; the flute hung upright on the peg
export const ON_STAND = {
  sax: { pos: [0.11, 0.48, 0.02], rotY: 0 },
  flute: { pos: [-0.07, 0.96, 0.0], rotZ: -Math.PI / 2 },
};

// ---------- drum machine: 8 pads (one per Drum Sequencer lane) in two rows, a little screen and two knobs, on a record crate
// on the shelf. Built directly in his frame at the DRUMS station (the group is placed and turned like him), so DM.pads are
// both the pad centres and where his fingers land
export const DM = {
  top: 1.002,                                                     // pad tops: shelf 0.70 + crate 0.24 + machine 0.05 + pad
  // lanes: kick, snare, closed hat, open hat, clap, low tom, high tom, bell. Near row: kick snare | c-hat o-hat; far row: clap ltom | htom bell
  pads: [[0.105, 0.38], [0.035, 0.38], [-0.035, 0.38], [-0.105, 0.38], [0.105, 0.47], [0.035, 0.47], [-0.035, 0.47], [-0.105, 0.47]],
  left: [0, 1, 4, 5], right: [2, 3, 6, 7],                        // which hand plays which lane
};
export function drumMachine() {
  const g = new THREE.Group(); g.name = 'drum machine';
  g.add(at(mesh(new THREE.BoxGeometry(0.38, 0.24, 0.28), '#B7A88A', { ink: 0.01, mat: 'wood', matAxis: 'x' }), 0, 0.82, 0.47));       // crate
  g.add(at(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.2), '#241c4f', { ink: 0.01, mat: 'plastic' }), 0, 0.965, 0.445));
  DM.pads.forEach(([x, z], i) => g.add(at(mesh(new THREE.BoxGeometry(0.058, 0.012, 0.072), PAD[i], { ink: 0.004, mat: 'plastic' }), x, DM.top - 0.006, z, 'pad' + i)));
  g.add(at(mesh(new THREE.BoxGeometry(0.1, 0.004, 0.035), '#3FC1B0', { ink: 0.003 }), 0.07, 0.992, 0.522));     // screen
  for (const x of [-0.06, -0.1]) g.add(at(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 12), PAL.cream, { ink: 0.003 }), x, 0.998, 0.522));
  g.userData.pads = DM.pads.map((_, i) => g.getObjectByName('pad' + i));
  return g;
}
const at = (o, x, y, z, name) => { o.position.set(x, y, z); if (name) o.name = name; return o; };
