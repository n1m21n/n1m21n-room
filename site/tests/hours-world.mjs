// S4 in the world, grey box (19 section 5): a box "town hall" with the kit's state parts (shut doors, watchman,
// show bulbs, monsoon wet, night glow) and gated lamps, driven by open/hoursfx.js mountHours on a fake scene and a
// manual clock. Jumps to 03:00, 10:00, 19:00, a show night and a monsoon day; checks what is shown and which lamps
// pickLights keeps. node tests/hours-world.mjs
import * as THREE from 'three';
import { mountHours, registerHours, LIGHT_GATES } from '../src/open/hoursfx.js';
import { lightsOf, pickLights } from '../src/open/lights.js';
import { stateAt, simMinOf } from '../src/world/hours.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

const scene = new THREE.Scene();
const f = { name: 'town hall', group: 'civic', x: 40, z: 60, w: 30, d: 24, band: 1 };
const box = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
const hall = new THREE.Group(); hall.add(box(30, 9, 24)); scene.add(hall);
hall.userData.lights = [
  { kind: 'tube', x: -8, y: 3, z: 0, gate: 'town hall:school' },
  { kind: 'tube', x: 6, y: 3, z: 0, gate: 'town hall:hall' },
  { kind: 'tube', x: 6, y: 3, z: 5, gate: 'town hall:hall' },
];
const part = (name, by, lights) => { const g = new THREE.Group(); g.add(box(1, 1, 1)); g.visible = false; if (lights) g.userData.lights = lights; hall.add(registerHours(g, f, name, by)); return g; };
const shutFoyer = part('shut', ['office', 'show']), shutSchool = part('shut', ['school', 'office']);
const watch = part('watch', null, [{ kind: 'bulbs', x: 2.5, y: 2.4, z: -13, gate: 'town hall:watch' }]);
const show = part('show', ['show'], [{ kind: 'bulbs', x: 0, y: 4, z: -13, gate: 'town hall:show' }]);
const wet = part('wet'), glow = part('glow');

let clock = { year: 2026, day: 190, hour: 10 };
const api = mountHours({ scene, now: () => clock, seed: 'n1m21n' });
const at = (day, hour) => { clock = { year: 2026, day, hour }; glow.visible = true; scene.onBeforeRender(); };   // main sets glow by night first
const kept = () => { const L = lightsOf(hall); return pickLights([L], { x: 0, z: 0 }, 1, 80); };
const st = (day, hour) => stateAt(f, simMinOf(2026, day, hour), { seed: 'n1m21n' });

// 2026 day 190 is a Tuesday in July (monsoon); 193 a Friday (show night). Day 43 is a dry Tuesday in February.
const D = 43;
at(D, 3);
ok(shutFoyer.visible && shutSchool.visible, '03:00 doors shut');
ok(watch.visible, '03:00 watchman');
ok(!show.visible, '03:00 no bulbs');
ok(!glow.visible, '03:00 panes dark');
ok(!wet.visible, 'February dry');
ok(LIGHT_GATES.get('town hall:watch') === true && LIGHT_GATES.get('town hall:hall') === false && LIGHT_GATES.get('town hall:school') === false, '03:00 gates: watch only');
ok(kept() === 1, `03:00 one lamp (the watchman's), got ${kept()}`);

at(D, 10);
ok(!shutFoyer.visible, '10:00 foyer open (office)');
ok(!shutSchool.visible, '10:00 school wing open (office part)');
ok(!watch.visible, '10:00 no watchman');
ok(LIGHT_GATES.get('town hall:hall') === true, '10:00 hall lamps gated on');

at(D, 19);
const s19 = st(D, 19);
ok(shutFoyer.visible === !(s19.parts.office || s19.parts.show), '19:00 foyer matches office/show');
ok(!shutSchool.visible, '19:00 music school open (weekday 16-20)');
ok(LIGHT_GATES.get('town hall:school') === true, '19:00 school lamps on');
ok(!watch.visible, '19:00 no watchman while the school runs');

let fri = 193; while (!st(fri, 20.5).parts.show) fri++;
at(fri, 20.5);
ok(show.visible, `show night day ${fri} 20:30 bulbs`);
ok(!shutFoyer.visible, 'show night foyer open');
ok(glow.visible, 'show night panes lit');
ok(LIGHT_GATES.get('town hall:show') === true, 'show lamps on');
ok(kept() >= 3, `show night lamps kept ${kept()}`);
at(fri, 23.5);
ok(!show.visible && shutFoyer.visible, 'after the show: bulbs off, doors shut');

at(190, 10);
ok(wet.visible, 'July monsoon wet');

// fire alarm: building out, lights on, doors open for the evacuation
const fa = stateAt(f, simMinOf(2026, D, 11), { seed: 'n1m21n', force: { kind: 'fire alarm', t0: 10.5, t1: 11.5 } });
ok(fa.open === false && fa.lights === 'on', 'fire alarm: not open, lights on');

// a part whose chunk was dropped leaves the registry
hall.remove(wet); at(D, 10); at(D, 10);
ok(!api.parts.has(wet), 'removed part unregistered');

console.log(`hours-world ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
