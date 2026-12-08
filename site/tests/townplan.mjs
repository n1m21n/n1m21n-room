// The spiral town plan (15): build it from the world seed, print what it holds and the catchment check, draw the
// top-down map to build-cache/review/fundamentals/townplan-map.jpg. Exit 1 if a catalogue facility found no room or a
// basic need is out of reach for more than 10% of people.
//   node tests/townplan.mjs
import { makeTownPlan, catchments, FACILITIES, agentsHold } from '../src/world/townplan.js';
import { FOUNDED } from '../src/world/founded.js';
import { toSeed } from '../src/world/seed.js';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const t0 = performance.now(), P = makeTownPlan(toSeed('n1m21n'), { founded: FOUNDED[toSeed('n1m21n')] }), ms = performance.now() - t0;
const people = P.people;
console.log(`plan ${ms.toFixed(0)} ms: ${P.roads.length} roads, ${P.lots.length} lots (${P.lots.filter(L => L.use === 'site').length} building sites), ${P.facilities.length} footprint facilities, ${P.stops.length} bus stops, ${Math.round(people)} people`);
const byBand = {}; for (const L of P.lots) { const b = (byBand[P.bands[L.band].id] ??= { lots: 0, people: 0, area: 0 }); b.lots++; b.people += L.people; b.area += L.w * L.d; }
for (const [k, v] of Object.entries(byBand)) console.log(`  ${k.padEnd(5)} ${String(v.lots).padStart(5)} lots  ${String(Math.round(v.people)).padStart(6)} people  ${(v.people / (v.area / 10000)).toFixed(0).padStart(5)} per ha of lots`);
console.log('wards: ' + P.wards.map(W => `${W.n}:${Math.round(W.people / 100) / 10}k`).join(' '));
const counts = {}; for (const o of [...P.facilities, ...P.lots.filter(L => L.group)]) counts[o.name ?? o.use] = (counts[o.name ?? o.use] || 0) + 1;
console.log('catalogue: ' + FACILITIES.map(f => `${f.name} ${counts[f.name] || 0}`).join(', '));
if (P.missing.length) console.log('NO ROOM: ' + P.missing.join(', '));
const C = catchments(P, 400); let bad = 0;
// a need served by a group the agents hold is theirs to meet (plan 32): reported, not held to a planner's catchment
const THEIRS = { clinic: 'clinic', grocer: 'grocer' };
for (const [need, v] of Object.entries(C)) { const theirs = !!THEIRS[need] && agentsHold(THEIRS[need]), ok = theirs || v.share >= 0.9; if (!ok) bad++; console.log(`${theirs ? 'info' : ok ? 'ok  ' : 'FAIL'} within 400 m of a ${need.padEnd(17)} ${(v.share * 100).toFixed(0).padStart(3)}% of people (${v.n})`); }
const scratch = path.resolve(import.meta.dirname, '../../build-cache/review/fundamentals'); fs.mkdirSync(scratch, { recursive: true });
const J = path.join(scratch, 'townplan.json'); fs.writeFileSync(J, JSON.stringify(P));
execFileSync('python3', [path.resolve(import.meta.dirname, 'townplan-draw.py'), J, path.join(scratch, 'townplan-map.jpg')], { stdio: 'inherit' });
process.exit(P.missing.length || bad ? 1 : 0);
