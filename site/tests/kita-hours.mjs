// Plan 21 B3: kit A buildings keep their hours, checked in node (no browser, no game).
//   table   every kit A type's state on a weekday at 11:00 and 22:00 and on Sunday at 11:00 (world/hours.js): the clinic
//           shut at 22:00, the police station and the hospital open
//   doors   a real town chunk with a kit A building, built as main.js streams it: its shut doors (hoursfx.js) shown at
//           night and hidden by day; the doorway locked (boxes in the solids) only while shown, and never while he
//           stands inside the building
//   use     a counter in a kit A building refuses him while it is shut and serves him while open (use.js checkUse)
//   node tests/kita-hours.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const THREE = await import('three');
const C = await import('../src/open/citygen.js');
const { makeTownWorld, PUBLIC_SITES } = await import('../src/open/towngen.js');
const { toSeed } = await import('../src/world/seed.js');
const { PUBLIC } = await import('../src/world/kits/public.js');
const { stateAt, simMinOf } = await import('../src/world/hours.js');
const { mountHours, hoursSolids, HOURS_PARTS } = await import('../src/open/hoursfx.js');
const { checkUse, setUseYear } = await import('../src/open/use.js');

const fails = [], fail = m => fails.length < 30 ? fails.push(m) : fails.length++;
const world = toSeed('n1m21n'), T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c });
C.setTownWorld(T);
const YEAR = T.year || 1990;

// 1. the table: a weekday (the post office open at 11:00) and a Sunday (shut)
const st = (name, d, h) => stateAt({ name, type: name, x: 0, z: 0 }, simMinOf(YEAR, d, h), { seed: 'n1m21n' });
let wd = null, sun = null; for (let d = 1; d < 30 && (wd == null || sun == null); d++) { const o = st('post office', d, 11).open; if (o && wd == null && d > 2) wd = d; if (!o && sun == null && st('district office', d, 11).open === false) sun = d; }
const rows = [];
for (const name of Object.keys(PUBLIC)) { const a = st(name, wd, 11), b = st(name, wd, 22), c = st(name, sun, 11); rows.push(`${name.padEnd(26)} 11:00 ${a.open ? 'open' : 'shut'}  22:00 ${b.open ? 'open' : 'shut'}  Sunday ${c.open ? 'open' : 'shut'}  lights at 22:00 ${b.lights}`); }
console.log(`weekday = day ${wd}, Sunday = day ${sun} of ${YEAR}\n` + rows.join('\n'));
for (const n of ['dispensary', 'vet clinic', 'post office'])   // the health centre (a PHC) keeps a 24 h casualty if (st(n, wd, 22).open) fail(`${n} open at 22:00`);
for (const n of ['police station', 'hospital']) if (!st(n, wd, 22).open) fail(`${n} shut at 22:00`);
for (const n of ['post office', 'dispensary', 'library']) if (!st(n, wd, 11).open) fail(`${n} shut at 11:00 on a weekday`);

// 2. a chunk with a kit A building that shuts at night
const scene = new THREE.Scene(), added = new Map(), solids = { add: (k, o) => added.set(k, o), remove: k => added.delete(k) };
let hero = { x: 1e6, z: 1e6 }; hoursSolids(solids, () => hero);
let now = { year: YEAR, day: wd, hour: 11 }; const H = mountHours({ scene, now: () => now, seed: 'n1m21n' });
const want = [...new Set([...T.index.values()].flatMap(e => e.fac.map(q => q.whole || q)))].filter(f => PUBLIC[f.name] && st(f.name, wd, 22).open === false);
let site = null, chunk = null;
for (const f of want) {
  for (let i = T.ci(f.x - f.w); i <= T.ci(f.x + f.w) && !site; i++) for (let j = T.cj(f.z - f.d); j <= T.cj(f.z + f.d) && !site; j++) {
    const e = T.index.get(i + ',' + j); if (!e || !e.fac.some(q => q.whole === f || q === f)) continue;
    const before = PUBLIC_SITES.size, p = C.planChunk(world, i, j), it = T.build(p, 'full'); let r; while (!(r = it.next()).done);
    if (PUBLIC_SITES.size > before) { chunk = r.value; chunk.position.set(p.x, 0, p.z); scene.add(chunk); site = [...PUBLIC_SITES.values()].pop(); }
  }
  if (site) break;
}
if (!site) fail('no chunk built a kit A building that shuts at night');
else {
  scene.updateMatrixWorld(true);
  const shut = [...HOURS_PARTS].filter(o => o.userData.hours.part === 'shut' && o.userData.hours.lock && o.userData.hours.facility === site.f);
  console.log(`\n${site.f.name} at ${site.f.x | 0},${site.f.z | 0}: ${shut.length} shut part, ${shut[0]?.userData.hours.lock.boxes.length / 13} doorway(s) locked by it`);
  if (shut.length !== 1) fail(`${site.f.name}: ${shut.length} shut parts`);
  else {
    const o = shut[0], key = o.userData.hours.lock.key, inside = new THREE.Vector3((site.b.x0 + site.b.x1) / 2, 0, (site.b.z0 + site.b.z1) / 2).applyMatrix4(o.matrixWorld);
    const look = label => { H.apply(); return `${label}: doors ${o.visible ? 'shut' : 'open'}, doorway ${added.has(key) ? 'locked' : 'free'}`; };
    const out = [];
    now = { year: YEAR, day: wd, hour: 11 }; out.push(look('11:00')); if (o.visible || added.has(key)) fail('shut or locked at 11:00');
    now = { year: YEAR, day: wd, hour: 22 }; hero = { x: inside.x, z: inside.z }; out.push(look('22:00, he is inside')); if (!o.visible || added.has(key)) fail('at 22:00 with him inside: the doors should show and the doorway stay free');
    hero = { x: inside.x + 200, z: inside.z }; out.push(look('22:00, he has left')); if (!added.has(key)) fail('at 22:00 with him out: the doorway is not locked');
    const L = added.get(key); if (L) { L.updateMatrixWorld(true); const b = L.boxes, p = new THREE.Vector3(b[0], b[1], b[2]).applyMatrix4(L.matrixWorld), d = Math.hypot(p.x - inside.x, p.z - inside.z);
      out.push(`lock box ${d.toFixed(1)} m from the building's middle`); if (d > Math.hypot(site.b.x1 - site.b.x0, site.b.z1 - site.b.z0) / 2 + 2) fail('the lock box is not at the building'); }
    now = { year: YEAR, day: wd + 1, hour: 10.5 }; out.push(look('next day 10:30')); if (added.has(key) !== o.visible) fail('lock and doors disagree the next morning');
    scene.remove(chunk); H.apply(); out.push(`chunk gone: ${added.has(key) ? 'still locked' : 'lock dropped'}`); if (added.has(key)) fail('the lock stays after its chunk goes');
    console.log('  ' + out.join('\n  '));
  }
}

// 3. a counter in a kit A building (use.js counts minutes from a Monday; world/hours.js its own calendar)
setUseYear(YEAR);
const p = { kind: 'buy', facility: { id: 'x', type: 'post office', name: 'post office' } };
const mon = 0, at = (d, h) => d * 1440 + h * 60;
const day = [...Array(7).keys()].find(d => checkUse(p, { simMin: at(d, 11) }).ok);
const a = checkUse(p, { simMin: at(day, 11) }), b = checkUse(p, { simMin: at(day, 22) });
console.log(`\npost office counter: 11:00 ${a.ok ? 'serves' : a.why}, 22:00 ${b.ok ? 'serves' : b.why + ' ("' + b.say + '")'}`);
if (day == null) fail('the post office counter never serves at 11:00');
if (b.ok || b.why !== 'closed') fail('the post office counter serves at 22:00');
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
