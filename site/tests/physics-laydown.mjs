// 35 physics round 2 (Persistence, Interaction): knock.js in node with three.js and stub solids (no browser).
//   lay      a bin the save says lies here is laid down as it was (place, heading, fall direction): fallen, settled,
//            out of its chunk's standing bake, onSettle not asked to file it again as new
//   right    standing it back up takes it out of the live bodies and the knocked set; its chunk rebakes it standing
//   carry    a fallen bin lifts (a two-wheeler is too heavy), is held upright at his hands, set down standing where he
//            put it (back in the chunk's bake there) or thrown: it flies, tips, lands, settles and is filed as lying
//   node tests/physics-laydown.mjs     exit 1 on any failure
import * as THREE from 'three';
const { makeKnock, KNOCK, CARRY, draw } = await import('../src/open/knock.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const keys = new Set(), S3 = { add: k => keys.add(k), remove: k => keys.delete(k), push: () => false, each() {} };
const settled = [];
const KN = makeKnock({ scene: new THREE.Group(), S3, bake: g => { const o = new THREE.Group(); o.add(...g.children.map(m => m.clone())); return o; }, floorAt: () => 0,
  car: () => null, makeTwo: () => new THREE.Group(), onSettle: b => settled.push(b.id) });
const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.9), new THREE.MeshBasicMaterial()); bin.position.set(2, 0.45, 3); bin.userData.knock = { kind: 'bin', id: 'bin0' };
const g = new THREE.Group(); g.position.set(100, 0, 200); g.userData.knock = [bin];
const c = { p: { key: '1,2' }, g }; KN.chunkIn(c, []);
const it = c.kn.items[0], m = { x: 103, z: 204, ry: 0.5, dx: 0.6, dz: 0.8 };
const b = KN.layDown(c, it, m); KN.step(0.016);                    // the frame after: the chunk rebakes without it
const o = b.obj.position;
console.log(`lay      ${it.id} laid at (${o.x.toFixed(2)}, ${o.y.toFixed(2)}, ${o.z.toFixed(2)}) ang ${b.ang.toFixed(2)} (fall ${KNOCK.bin.fall.toFixed(2)}), settled ${!!b.settled}, knocked ${KN.knocked.has(it.id)}, standing bake ${c.kn.baked ? 'has it' : 'empty'}, solid ${keys.has('knock:' + it.id)}`);
fail('lay: where and how it lay', Math.abs(o.x - 103) < 1e-6 && Math.abs(o.z - 204) < 1e-6 && Math.abs(b.ang - KNOCK.bin.fall) < 1e-9 && b.dx === 0.6 && b.settled && KN.knocked.has(it.id));
fail('lay: rests on the floor, out of the standing bake, not filed again', o.y > -0.01 && o.y < 0.5 && !c.kn.baked && keys.has('knock:' + it.id) && !settled.length);
const ok = KN.right(b); KN.step(0.016);
console.log(`right    stood up: ${ok}; live ${KN.live.length}, knocked ${KN.knocked.has(it.id)}, solid ${keys.has('knock:' + it.id)}, standing bake ${c.kn.baked ? c.kn.baked.children.length + ' bin' : 'empty'}; again: ${KN.right(b)}`);
fail('right', ok && !KN.live.length && !KN.knocked.has(it.id) && !keys.has('knock:' + it.id) && c.kn.baked?.children.length === 1 && !KN.right(b));
// carry
KN.step(0.016); const b2 = KN.layDown(c, it, m); KN.step(0.016);
const up = KN.lift(b2); KN.hold(b2, 110, 1.2, 210, 0.3); KN.step(0.5);
const held = b2.obj.position.clone();
const r1 = KN.toss(b2, 0, 0); KN.step(0.016);
console.log(`carry    lifted ${up}, held at (${held.x}, ${held.y}, ${held.z}) still through a step: ${held.x === 110 && held.y === 1.2}; set down: ${r1}; stands in the bake at (${it.x}, ${it.z}): ${c.kn.baked?.children.length === 1}, knocked ${KN.knocked.has(it.id)}`);
fail('carry: lift, hold, set down standing', up && held.x === 110 && held.y === 1.2 && r1 === 'down' && it.x === 110 && it.z === 210 && c.kn.baked?.children.length === 1 && !KN.knocked.has(it.id) && !KN.live.length);
const b3 = KN.layDown(c, it, { x: 110, z: 210, ry: 0, dx: 1, dz: 0 }); KN.step(0.016); KN.lift(b3); KN.hold(b3, 110, 1.2, 210, 0);
settled.length = 0; const r2 = KN.toss(b3, 0, CARRY.throw, CARRY.lob); let t = 0; while (!b3.settled && t < 10) { KN.step(1 / 60); t += 1 / 60; }
console.log(`         thrown: ${r2} at ${CARRY.throw} m/s; lands ${(b3.obj.position.z - 210).toFixed(2)} m on, lying (ang ${b3.ang.toFixed(2)}), settled after ${t.toFixed(2)} s; filed lying: ${settled.join()}`);
fail('carry: a throw flies, tips and settles', r2 === 'thrown' && b3.settled && b3.obj.position.z - 210 > 1 && b3.ang >= KNOCK.bin.fall - 1e-6 && settled.includes(it.id));
const heavy = { type: 'two', carried: false }; fail('carry: a two-wheeler is too heavy', !KN.lift(heavy) && KNOCK.two.m > CARRY.most);
// seeds: the same knock spins the same way; another thing or another blow differently
const d = [draw('1,2:bin0', 6, 1), draw('1,2:bin0', 6, 1), draw('1,2:bin1', 6, 1), draw('1,2:bin0', 6.5, 1)];
console.log(`seeds    a knock's spin draw: same knock ${d[0].toFixed(4)} = ${d[1].toFixed(4)}; another bin ${d[2].toFixed(4)}; a harder blow ${d[3].toFixed(4)}`);
fail('seeds: spin from the thing and the blow', d[0] === d[1] && d[0] !== d[2] && d[0] !== d[3] && d.every(v => v >= 0 && v < 1));
console.log(fails.length ? `FAIL ${fails.length}:\n  ` + fails.join('\n  ') : 'PASS physics laydown: a saved fallen bin lies as it was, stands back up, is carried, set down and thrown');
process.exit(fails.length ? 1 : 0);
