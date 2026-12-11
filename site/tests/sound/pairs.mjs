// Prints the closest pairs of places from the last survey (build-cache/sound/survey.json): where recipes still sound alike.
//   node tests/sound/pairs.mjs [n]
import fs from 'node:fs';
import path from 'node:path';
import { RESULTS } from './lib.mjs';
const { S } = JSON.parse(fs.readFileSync(path.join(RESULTS, 'survey.json'), 'utf8')), ks = Object.keys(S), out = [];
const dist = (a, b) => { let s = 0; for (let i = 0; i < 32; i++) s += (a.bands[i] - b.bands[i]) ** 2; return Math.sqrt(s / 32) + 5 * Math.abs(Math.log2(1 + a.onsets) - Math.log2(1 + b.onsets)) + 6 * Math.abs(a.modMean - b.modMean) / 4; };
for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) out.push([dist(S[ks[i]], S[ks[j]]), ks[i], ks[j]]);
out.sort((a, b) => a[0] - b[0]); console.log(out.slice(0, +process.argv[2] || 25).map(([d, a, b]) => `${d.toFixed(2)} ${a} | ${b}`).join('\n'));
