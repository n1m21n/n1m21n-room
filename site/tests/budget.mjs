// Library budget and provenance: keyframe data stays small, lazy, and every clip says where it came from.
//   node tests/budget.mjs
// Budget (stated, enforced): gzip of src/clips/data <= 20 MB (that is what git stores and a host serves), raw <= 80 MB,
// one clip <= 400 KB raw, the always-loaded index <= 300 KB, and the production bundle must not inline clip frames.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
const dir = new URL('../src/clips/', import.meta.url).pathname, dataDir = path.join(dir, 'data');
const LIC = ['own', 'CC0', 'CC-BY-3.0', 'CC-BY-4.0', 'CMU-free', 'MIT'];
let fail = 0; const ok = (m, c, d = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} [budget] ${m}${d ? ' - ' + d : ''}`); if (!c) fail++; };
const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json'));
let raw = 0, gz = 0, biggest = ['', 0]; const bad = [], takes = new Set();
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const byName = new Map(Object.entries(idx));
for (const f of files) {
  const b = fs.readFileSync(path.join(dataDir, f)); raw += b.length; gz += zlib.gzipSync(b, { level: 6 }).length;
  if (b.length > biggest[1]) biggest = [f, b.length];
  const c = JSON.parse(b), s = c.source || {};
  if (!LIC.includes(s.license) || !s.title || !(s.url || s.license === 'own')) bad.push(f + ': source');
  if (!byName.has(c.name)) bad.push(f + ': not in index');
  if (c.name + '.json' !== f) bad.push(f + ': name mismatch');
  takes.add(`${s.title}|${c.name}`);
}
const MB = n => (n / 1048576).toFixed(1) + ' MB';
ok(`${files.length} clips, each with an allowed licence, source title/url, a unique name, and an index entry`, !bad.length && files.length === byName.size, bad.slice(0, 3).join('; '));
ok('at least 300 distinct actions', files.length >= 300, String(files.length));
ok('gzip of the keyframe data <= 20 MB (what git stores)', gz <= 20 * 1048576, MB(gz));
ok('raw keyframe data <= 80 MB', raw <= 80 * 1048576, MB(raw));
ok('no single clip > 400 KB raw', biggest[1] <= 400 * 1024, `${biggest[0]} ${(biggest[1] / 1024).toFixed(0)} KB`);
const ix = fs.statSync(path.join(dir, 'index.json')).size;
ok('the always-loaded index <= 300 KB (no frames inside)', ix <= 300 * 1024, (ix / 1024).toFixed(0) + ' KB');
const dist = new URL('../dist/assets/', import.meta.url).pathname;
if (fs.existsSync(dist)) {
  const js = fs.readdirSync(dist).filter(f => f.endsWith('.js')), big = js.filter(f => fs.statSync(path.join(dist, f)).size > 3 * 1048576);
  ok('production bundle: no chunk over 3 MB (clips load on demand)', !big.length, big.join(', '));
  const eager = js.filter(f => /^index-/.test(f)).reduce((s, f) => s + fs.statSync(path.join(dist, f)).size, 0);
  ok('entry chunk does not carry clip frames', !js.some(f => /^index-/.test(f) && fs.readFileSync(path.join(dist, f), 'utf8').includes('"bones":{"hips":[')), MB(eager));
} else console.log('skip  [budget] dist/ missing: run vite build to check the bundle');
console.log(`\nbudget: ${fail} fail`); process.exit(fail ? 1 : 0);
