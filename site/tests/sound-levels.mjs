// Plan 37 C1: after the per-take trim (open/level.js), the takes of one sound sit within 2 dB of each other.
// Reads the measured loudest-0.4 s levels in research/open-world/data/sound-loudness.json (tools/sound_loudness.py, Mac).
//   node tests/sound-levels.mjs     exit 1 if a family of takes is over 2 dB apart after the trim
import fs from 'node:fs';
import { trimOf, TARGET, NOMINAL, BED, tableGain } from '../src/open/level.js';
const D = JSON.parse(fs.readFileSync('../research/open-world/data/sound-loudness.json', 'utf8')), fam = new Map();
for (const [k, v] of Object.entries(D)) { const m = /^(sfx\/.*?)_?\d+\.\w+$/.exec(k); if (m) (fam.get(m[1]) || fam.set(m[1], []).get(m[1])).push([k, v[1]]); }
let bad = 0;
for (const [n, l] of fam) { if (l.length < 2) continue; const all = l.map(x => x[1]), after = all.map(x => x + trimOf(x, all)), s = Math.max(...after) - Math.min(...after), before = Math.max(...all) - Math.min(...all);
  console.log(`${n.padEnd(14)} ${l.length} takes  ${before.toFixed(1)} dB apart -> ${s.toFixed(1)} dB`); if (s > 2) bad++; }
// C2: at its nominal gain every table sound, take by take, lands within 2 dB of its target over the bed
for (const [n, t] of Object.entries(TARGET)) { const l = fam.get('sfx/' + n); if (!l) { console.log(n, 'no takes'); bad++; continue; }
  const lv = l.map(([, db]) => db + 20 * Math.log10(tableGain(n, db, NOMINAL[n])) - BED), off = Math.max(...lv.map(x => Math.abs(x - t)));
  console.log(`${n.padEnd(10)} target +${t} dB over the bed; takes at ${lv.map(x => x.toFixed(1)).join(' ')} (${off.toFixed(1)} off)`); if (off > 2) bad++; }
console.log(bad ? `${bad} families over 2 dB` : 'all families within 2 dB'); process.exit(bad ? 1 : 0);
