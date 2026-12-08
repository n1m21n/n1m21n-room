// Plan 26 world audit: every town part scored 0-3 on the 17 pillars (17-quality-pillars.md), strict rule, never rounded up.
// Run from the repo root: node research/open-world/26-audit.mjs  -> writes research/open-world/26-world-audit.md
// '-' = not applicable to that part. Evidence lines name what was measured (code counts, gate JSON, file:needle).
import fs from 'node:fs';

const P = ['Dim', 'Loc', 'Look', 'Use', 'Sound', 'Soc', 'Seed', 'Time', 'Life', 'Sys', 'Coll', 'Perf', 'Read', 'Mean', 'Edge', 'Ref', 'UI'];

// Common caps, measured once:
// Look: no part above 1 until the owner scores Look on a reviewer sheet (plan 23 A1/A3 open; owner rule plan23-signoff).
// Ref: no sheet anywhere shows ours beside a reference (plan 23 A1 open), so 1 at most.
// Perf: no browser frame times on this tree (plan 23 B1, play/frames.mjs not written); node budgets only, so 2 at most.
const parts = [
  ['Streets and ground', 'roads, kerbs, walks, lamps, street trees, signs',
    [2, 2, 1, '-', 2, '-', 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, '-'],
    'road builder per chunk (towngen.js plan 21 A1); street-signs every junction; lamps light at night (A2); ride-walls 10/0; no sloped road (drive-feel warn)'],
  ['Homes (2,364 lots)', 'row houses, bungalows, shophouses, walk-ups, towers',
    [2, 2, 1, 0, 1, 1, 3, 1, 1, 0, 2, 2, 1, 1, 0, 1, '-'],
    'kit buildings on every lot, none enterable; no family lives in one you can see go in and out; no night windows by household'],
  ['Public buildings, outside (27 built)', '18 kit A types + town hall',
    [2, 2, 1, '-', 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, '-'],
    'civic-face 18/18 signed, no two alike; hours 991/991; room-sound 18/18; 27 of 464 facilities built (6 %)'],
  ['Public buildings, inside', 'counter halls, rooms, furniture, staff',
    [2, 2, 1, 1, 2, 2, 3, 2, 1, 2, 2, 2, 2, 2, 2, 1, 2],
    'use kinds in kits: sit 29, lie 9; 11 use clips (use-verbs 76/0) tested on boxes, not town furniture (A5); staff stand, they do not work; no per-building action (check-up, borrow a book)'],
  ['Facilities not yet built (436)', 'schools, health, markets, worship, transport, utilities',
    [1, 2, 0, 0, 0, 1, 2, 1, 1, 1, 1, 2, 0, 2, 0, 0, '-'],
    'plain boxes at plan size (townplan.js 182 facility kinds); register rows blank (17-quality-pillars.md)'],
  ['Far town and skyline', 'horizon massing, far crowd',
    [1, 2, 1, '-', 1, '-', 3, 1, '-', '-', '-', 2, 1, 2, '-', 1, '-'],
    'horizon.js massing at floors x 3.7 m, 17 calls; no windows, roofs or night lights by household'],
  ['Cars and two-wheelers', '8 car styles + taxi, bicycle, scooter, motorbike',
    [2, 2, 1, 2, 1, 1, 3, 1, 2, 1, 3, 2, 2, 1, 2, 1, 2],
    'VEHICLE_KINDS 12; seats 118/0, contact 125/0, damage 52/0, falls 45/0, drive-feel 17/0; one engine sound, no rpm or gears; no autos, buses, trucks (V3)'],
  ['Traffic', 'graph, lights, held cars, parking',
    [2, 2, 1, '-', 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 1, '-'],
    'traffic_graph.js; traffic-view 6/0 (no pop in view); parking fill by hour; no police, ambulance or buses on it'],
  ['People and crowds', 'pedestrians, shop staff, visitors, far crowd',
    [2, 2, 1, 1, 1, 2, 3, 2, 2, 1, 2, 2, 2, 2, 2, 1, '-'],
    'kita-people staff in hours, visitors 65 in / 60 out; life-solids 4/0; no talk, look-at or reply (M3); one gait'],
  ['Hero body and moves', 'walk, run, crawl, swim, jump, climb, vault, sit, ride',
    [2, '-', 1, 2, 1, '-', '-', '-', '-', '-', 2, 2, '-', '-', 2, 1, 2],
    'climb 22/0, falls 45/0, stairs 44 pass 1 fail (feet on steep flight, foot IK); one run speed (M1)'],
  ['Sound and music', 'beds, foley, room sound, jukebox',
    ['-', '-', '-', '-', 2, '-', 2, 1, 1, 1, '-', 2, '-', 1, 1, 1, 1],
    'audio.js beds + room acoustics built 2.50; jukebox.js local-only, not on car radio or in shops; settings: master, ambience, cafe music only (no music/sfx split)'],
  ['Weather, time of day, light', 'sky, sun, wet, wind, night',
    ['-', '-', 1, '-', 1, 1, 2, 1, 1, 1, '-', 1, '-', 1, 1, 1, 1],
    'sky gradient by hour (main.js SKY); WET and WIND follow climate rain (main.js:1682); no rain you can see, no clouds, no puddles, no umbrellas in town'],
  ['Water and nature', 'river, nallas, sea, beach, jungle, trees',
    [2, 2, 1, 1, 2, 1, 3, 1, 0, 0, 2, 1, 2, 1, 1, 1, '-'],
    'nature.js beach and jungle chunks, swim exists; jungle ring 2.0M tris; river is flat water, no flow, no ghats in use, no fishing or boats to take'],
  ['Animals', 'street dogs, cows, goats, crows, pigeons',
    [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, '-', 0, 0, 0, 0, '-'],
    'none in the world (grep: only an errand line about a dog bite and recorded jungle birds); GTA V has 32 animal models (gta.wiki)'],
  ['Rail', 'line, station, goods yard',
    [1, 2, 0, 0, 0, 1, 1, 0, 0, 0, 0, '-', 1, 1, 0, 0, 0],
    'a painted strip on the ground (towngen.js rail line, w 6 m); no track, crossings or trains (V5)'],
  ['HUD, map, menus, settings', 'guide arrow, map, minimap, phone, gear panel',
    ['-', '-', 1, 2, 1, '-', '-', '-', '-', 2, '-', 2, 2, '-', 1, 1, 2],
    'hud 16/0, hud-touch 8/0; settings: quality, look, master, ambience, cafe music (settings.js DEFAULTS); no camera-shake off, no music/sfx sliders'],
  ['Things to do', 'errands, money, phone, odd jobs',
    ['-', '-', '-', 2, 1, 2, 2, 2, 1, 2, '-', '-', 2, 2, 2, 1, 2],
    'errand loop end to end (phone -> way -> till -> satchel -> ledger); no kites, cricket, carrom, fishing, collectibles (TRACKER gaps)'],
  ['Performance and streaming', 'frame time, chunks, LOD, pop-in',
    ['-', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-', 1, '-', '-', 1, '-', 1],
    'lod.js; node triangle and call budgets only; no browser p95 on this tree, phone or laptop (play/frames.mjs not written)'],
];

const avg = s => { const n = s.filter(x => x !== '-'); return n.reduce((a, b) => a + b, 0) / n.length; };
const out = [];
out.push('# 26 · World audit: every town part on the 17 pillars', '');
out.push(`Generated by \`research/open-world/26-audit.mjs\` on ${new Date().toISOString().slice(0, 10)}. Strict rule: 0 missing, 1 present but poor, 2 good, 3 matches the AA+ reference. Pass is every pillar ≥ 2 and average ≥ 2.5. "-" is not applicable. Never rounded up.`, '');
out.push('Caps that hold across the board: Look is at most 1 until the owner scores a reviewer sheet. References are at most 1 because no sheet shows ours beside the reference yet. Performance is at most 2, and 1 where it most matters, because there are no browser frame times on this tree.', '');
out.push('| Part | ' + P.join(' | ') + ' | Avg | Under 2 |');
out.push('|---|' + P.map(() => '---').join('|') + '|---|---|');
const rows = parts.map(([name, what, s, ev]) => ({ name, what, s, ev, a: avg(s), low: s.filter(x => x !== '-' && x < 2).length }));
for (const r of rows) out.push(`| ${r.name} | ${r.s.join(' | ')} | ${r.a.toFixed(2)} | ${r.low} |`);
const all = rows.flatMap(r => r.s.filter(x => x !== '-'));
out.push('', `**Town: ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)} average over ${all.length} scored cells; ${all.filter(x => x < 2).length} cells under 2; 0 parts pass.**`, '');
out.push('Weakest parts first:', '');
for (const r of [...rows].sort((a, b) => a.a - b.a)) out.push(`- **${r.name}** ${r.a.toFixed(2)} (${r.what}). ${r.ev}.`);
out.push('', 'Weakest pillars across parts:', '');
const col = P.map((p, i) => { const v = rows.map(r => r.s[i]).filter(x => x !== '-'); return [p, v.reduce((a, b) => a + b, 0) / v.length]; }).sort((a, b) => a[1] - b[1]);
out.push(col.map(([p, a]) => `${p} ${a.toFixed(2)}`).join(' · '), '');
out.push('References for the reference side (figures only, viewed not downloaded): GTA V has 32 animal models ([gta.wiki](https://gta.wiki/w/Animals_in_GTA_V)); about 40 enterable interiors, clustered around services you use ([sportskeeda](https://www.sportskeeda.com/gta/list-explorable-interiors-gta-online-gta-6)); weather moves through preset states on a timed cycle ([gta.wiki](https://gta.wiki/w/Weather)).');
fs.writeFileSync('research/open-world/26-world-audit.md', out.join('\n') + '\n');
console.log(out.slice(4, 6 + rows.length).join('\n'));
console.log(out.find(l => l.startsWith('**Town')));
console.log(col.map(([p, a]) => `${p} ${a.toFixed(2)}`).join(' · '));
