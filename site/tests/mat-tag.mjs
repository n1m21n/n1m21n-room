// Block M: apply tests/mat-map.txt (one material per options object on a line) to the source, so the coverage scan's
// untagged lines get their material without hand edits. Options objects are the `{ ink: ...` / `{ map: ...` /
// `{ u0: ...` literals a part helper takes; an object that already says mat is left alone.
//   node tests/mat-tag.mjs           -> dry run: what would change, and lines whose object count does not match the map
//   node tests/mat-tag.mjs --write   -> edit the files
// Re-runs are safe: an object already tagged counts, and is kept.
import fs from 'node:fs';
import { MAT_IDS } from '../src/world/materials.js';
const WRITE = process.argv.includes('--write'), SRC = new URL('../src/', import.meta.url);
const map = fs.readFileSync(new URL('mat-map.txt', import.meta.url), 'utf8').split('\n').filter(l => l.trim() && !l.startsWith('#'));
const files = new Map(), bad = []; let n = 0;
for (const l of map) {
  const [site, list] = l.trim().split(/\s+/), [file, ln] = site.split(':'), mats = list.split(',');
  for (const m of mats) if (m !== '-' && !MAT_IDS[m]) bad.push(`${site}: unknown material ${m}`);
  if (!files.has(file)) files.set(file, fs.readFileSync(new URL(file, SRC), 'utf8').split('\n'));
  const L = files.get(file), i = +ln - 1, re = /\{ (?=[^{}]*\b(?:mat|ink|map|u0):)/g, hits = [...L[i].matchAll(re)];
  if (mats.length > 1 && hits.length !== mats.length) { bad.push(`${site}: ${hits.length} objects, map gives ${mats.length}`); continue; }
  if (!hits.length) { if (list !== '-') bad.push(`${site}: no options object`); continue; }
  let k = 0;
  L[i] = L[i].replace(re, (s, off) => {
    const m = mats.length > 1 ? mats[k++] : mats[0], rest = L[i].slice(off, off + 200), close = rest.indexOf('}');
    if (m === '-' || rest.slice(0, close).includes('mat:')) return s;
    n++; return `{ mat: '${m}', `;
  });
}
if (WRITE) for (const [f, L] of files) fs.writeFileSync(new URL(f, SRC), L.join('\n'));
console.log(`${WRITE ? 'tagged' : 'would tag'} ${n} objects on ${map.length} lines`); for (const b of bad) console.log('  !', b);
