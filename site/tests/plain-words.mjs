// plan 33 F: the town's defaults are plain. No culture-specific word or script in the code or tests; a culture comes
// back only when the town's people want it. node tests/plain-words.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['src', 'tests'], SKIP = new Set(['tests/plain-words.mjs']);
const ALLOW = new Set(['src/creator.js:temples']);   // the sides of the forehead
const WORDS = ['temple', 'mandir', 'masjid', 'mosque', 'church', 'gurdwara', 'gurudwara', 'mandap', 'darbar', 'langar', 'chapel',
  'garbhagriha', 'mihrab', 'minbar', 'qibla', 'imam', 'palki', 'wudu', 'pangat', 'deepstambh', 'durrie', 'ghat',
  'Diwali', 'Holi', 'Navratri', 'Ganeshotsav', 'Dussehra', 'Christmas', 'Sankranti', 'Gudi Padwa', 'Eid',
  'hindu', 'muslim', 'christian', 'sikh', 'namaste', 'rickshaw', 'tabla', 'harmonium', 'tanpura', 'gaddi', 'bhajan', 'sargam', 'tahsil',
  'Marathi', 'Hindi', 'Devanagari', 'Maharashtra'];
const re = new RegExp(`\\b(${WORDS.join('|')})s?\\b`, 'i'), script = /[ऀ-ॿ]/;
const files = [], walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(m?js)$/.test(f)) files.push(p); } };
ROOTS.forEach(walk);
const hits = [];
for (const p of files) {
  if (SKIP.has(p)) continue;
  readFileSync(p, 'utf8').split('\n').forEach((l, i) => {
    const m = l.match(re); if (m && !/\beid\b/.test(m[0]) && !ALLOW.has(`${p}:${m[0]}`)) hits.push(`${p}:${i + 1} ${m[0]}`);   // eid: an edge id
    else if (script.test(l)) hits.push(`${p}:${i + 1} (script)`);
  });
}
console.log(`plain words: ${files.length} files, ${hits.length} hits`);
for (const h of hits.slice(0, 40)) console.log('  ' + h);
if (hits.length) { console.log('FAIL'); process.exit(1); }
console.log('PASS');
