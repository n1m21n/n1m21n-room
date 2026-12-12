// Room audit: the stand-in for a blind listen. Every one of the 89 places is rendered offline (70 s, 14:00) and scored on measurable checks.
//   node tests/sound/rooms-audit.mjs [--fresh] [--write] [--only=a,b: re-render only these, the rest from the cache]      (results are cached per recipe in build-cache/sound/rooms/)
// R1 loudness LUFS within 4 LU of the room's target     R2 peak <= -1 dBFS, no clipped sample
// R3 spectral balance within 10 dB (rms over 120 Hz-10 kHz, level removed) of the real recording of a similar place (the legacy bed of that place)
// R4 no tonal spike > 15 dB over its neighbour bands, no dropout or pumping > 15 dB in the 1 s level      R5 no seam or click (<= 3 per minute)
// R6 no loop repeat (< 0.5 over the 66 s kept)          R7 apart from every other room (distance >= 2.6)       R8 CPU >= 4x real time
import fs from 'node:fs';
import path from 'node:path';
import { openLab, RESULTS, SITEDIR } from './lib.mjs';
const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.slice(n.length + 3), flag = n => process.argv.includes('--' + n);
const CACHE = path.join(RESULTS, 'rooms'); fs.mkdirSync(CACHE, { recursive: true });
const { recipeFor, targetFor } = await import(path.join(SITEDIR, 'src/sound/recipes.js'));
const places = Object.entries(JSON.parse(fs.readFileSync(path.join(SITEDIR, 'public/media/amb/places.json'), 'utf8')).beds);
const SAME = new Set(['hall_stage|stage', 'auditorium|hall_house', 'foyer|hall_foyer']);
const TH = { lufs: 4, peak: -1, ref: 10, peaky: 15, drop: 15, pump: 15, clicks: 3, repeat: 0.5, apart: 2.6, rt: 4 };
const keyOf = p => recipeFor(p)?.key || null;
const only = arg('only')?.split(',');
const L = await openLab(); await L.run(() => lab.init());
const byKey = {};   // recipe key -> { places, refs }
for (const [p, spec] of places) { const k = keyOf(p); if (!k) continue; (byKey[k] ||= { places: [], refs: new Set() }); byKey[k].places.push(p); for (const x of spec) for (const n of x.pool) byKey[k].refs.add(`/media/amb/${n}.mp3`); }
// rooms whose character differs from the family recording of their place list the other real recordings that are closer places (a vault is nearer a cell and a relay hum than a hushed library)
const MORE = JSON.parse(fs.readFileSync(path.join(SITEDIR, 'tests/sound/refs.json'), 'utf8'));
for (const [k, ns] of Object.entries(MORE)) if (byKey[k]) for (const n of ns) byKey[k].refs.add(`/media/amb/${n}.mp3`);
const R = {};
for (const [k, v] of Object.entries(byKey)) {
  const f = path.join(CACHE, k + '.json');
  if (!(flag('fresh') && (!only || only.includes(k))) && fs.existsSync(f)) { R[k] = JSON.parse(fs.readFileSync(f, 'utf8')); continue; }
  const refs = [...v.refs].filter(u => fs.existsSync(path.join(SITEDIR, 'public', u)));
  R[k] = await L.run(([k, refs]) => lab.audit(k, { refs }), [k, refs]); fs.writeFileSync(f, JSON.stringify(R[k])); console.log('rendered', k, R[k].lufs.toFixed(1), R[k].rt.toFixed(1) + 'x');
}
const keys = Object.keys(R), rows = [];
const D = await L.run(R => { const ks = Object.keys(R), o = {}; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) o[ks[i] + '|' + ks[j]] = lab.dist(R[ks[i]], R[ks[j]]); return o; }, R);
for (const k of keys) {
  const r = R[k], o = r.bands, lo = 4, hi = 28, mo = o.slice(lo, hi + 1).reduce((a, b) => a + b, 0) / (hi - lo + 1);
  let refDev = 99, refLevel = null; for (const q of r.ref) { const mq = q.bands.slice(lo, hi + 1).reduce((a, b) => a + b, 0) / (hi - lo + 1); let s = 0; for (let b = lo; b <= hi; b++) s += ((o[b] - mo) - (q.bands[b] - mq)) ** 2; const d = Math.sqrt(s / (hi - lo + 1)); if (d < refDev) refDev = d; }
  let near = 1e9, nn = ''; for (const [pair, d] of Object.entries(D)) { const [a, b] = pair.split('|'); if ((a !== k && b !== k) || SAME.has([a, b].sort().join('|'))) continue; if (d < near) { near = d; nn = a === k ? b : a; } }
  const t = targetFor(k), c = {
    R1: Math.abs(r.lufs - t) <= TH.lufs, R2: r.peakDb <= TH.peak && r.clip === 0, R3: r.ref.length === 0 || refDev <= TH.ref,
    R4: r.peaky <= TH.peaky && r.dropDb <= TH.drop && r.pumpDb <= TH.pump, R5: r.clicks <= TH.clicks, R6: r.repeat < TH.repeat, R7: near >= TH.apart, R8: r.rt >= TH.rt };
  rows.push({ key: k, places: byKey[k].places, lufs: r.lufs, target: t, peak: r.peakDb, refDev, peaky: r.peaky, drop: r.dropDb, pump: r.pumpDb, clicks: r.clicks, repeat: r.repeat, near, nn, rt: r.rt, ...c, pass: Object.values(c).every(Boolean) });
}
const fails = rows.filter(r => !r.pass), nPlaces = rows.reduce((a, r) => a + r.places.length, 0), nPass = rows.filter(r => r.pass).reduce((a, r) => a + r.places.length, 0);
for (const r of fails) console.log('FAIL', r.key.padEnd(16), ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'].filter(c => !r[c]).join(','), `lufs ${r.lufs.toFixed(1)}/${r.target} peak ${r.peak.toFixed(1)} ref ${r.refDev.toFixed(1)} peaky ${r.peaky.toFixed(1)} drop ${r.drop.toFixed(1)} pump ${r.pump.toFixed(1)} clicks ${r.clicks} rep ${r.repeat.toFixed(2)} near ${r.near.toFixed(2)}(${r.nn}) rt ${r.rt.toFixed(1)}`);
const worst = (f, dir = 1) => rows.reduce((a, r) => (dir * f(r) > dir * f(a) ? r : a));
console.log(`${nPass}/${nPlaces} places pass (${rows.length - fails.length}/${rows.length} recipes)`);
const sum = `worst per check: loudness ${Math.max(...rows.map(r => Math.abs(r.lufs - r.target))).toFixed(1)} LU, peak ${Math.max(...rows.map(r => r.peak)).toFixed(1)} dBFS, reference ${Math.max(...rows.map(r => r.refDev)).toFixed(1)} dB (${worst(r => r.refDev).key}), spike ${Math.max(...rows.map(r => r.peaky)).toFixed(1)} dB, dropout ${Math.max(...rows.map(r => r.drop)).toFixed(1)} dB, clicks ${Math.max(...rows.map(r => r.clicks))}, repeat ${Math.max(...rows.map(r => r.repeat)).toFixed(2)}, closest pair ${Math.min(...rows.map(r => r.near)).toFixed(2)} (${worst(r => r.near, -1).key}|${worst(r => r.near, -1).nn}), CPU ${Math.min(...rows.map(r => r.rt)).toFixed(1)}x`;
console.log(sum);
fs.writeFileSync(path.join(RESULTS, 'rooms-audit.json'), JSON.stringify({ TH, rows, sum }, null, 1));
if (flag('write')) {
  const f = path.resolve(SITEDIR, '..', 'SOUND_BENCHMARK.md'); let s = fs.readFileSync(f, 'utf8');
  const tab = ['| room (recipe) | places | LUFS / target | peak | vs real | spike | drop | clicks | repeat | nearest room | CPU | |', '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map(r => `| ${r.key} | ${r.places.length} | ${r.lufs.toFixed(1)} / ${r.target} | ${r.peak.toFixed(1)} | ${r.refDev.toFixed(1)} | ${r.peaky.toFixed(1)} | ${r.drop.toFixed(1)} | ${r.clicks} | ${r.repeat.toFixed(2)} | ${r.near.toFixed(1)} ${r.nn} | ${r.rt.toFixed(0)}x | ${r.pass ? 'pass' : 'FAIL ' + ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'].filter(c => !r[c]).join(' ')} |`)].join('\n');
  const block = `<!-- rooms:start -->\n**${nPass}/${nPlaces} places pass all eight checks** (${rows.length} distinct room recipes). ${sum}\n\n${tab}\n<!-- rooms:end -->`;
  s = /<!-- rooms:start -->[\s\S]*<!-- rooms:end -->/.test(s) ? s.replace(/<!-- rooms:start -->[\s\S]*<!-- rooms:end -->/, () => block) : s;
  fs.writeFileSync(f, s);
}
await L.close();
