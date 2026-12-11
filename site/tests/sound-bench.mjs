// The sound benchmark runner (SOUND_BENCHMARK.md). Runs every criterion in tests/sound/criteria.mjs in headless Chromium against
// the real engine, prints the scoreboard, writes build-cache/sound/scoreboard.json, and with --write refreshes the table in
// SOUND_BENCHMARK.md.
//   node tests/sound-bench.mjs [--only=A1,B2] [--full] [--write] [--fresh]
import fs from 'node:fs';
import path from 'node:path';
import { openLab, RESULTS, SITEDIR } from './sound/lib.mjs';
import { CRITERIA } from './sound/criteria.mjs';

const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.split('=')[1], flag = n => process.argv.includes('--' + n);
const only = arg('only')?.split(','), full = flag('full'), write = flag('write');
fs.mkdirSync(RESULTS, { recursive: true });
const L = await openLab(); await L.run(() => lab.init());
const surveyFile = path.join(RESULTS, 'survey.json'); let surveyCache = null;
// every place rendered once at 14:00 (seed 3, 24 s): shared by the room criteria
async function survey() {
  if (surveyCache) return surveyCache;
  if (!flag('fresh') && fs.existsSync(surveyFile)) { const j = JSON.parse(fs.readFileSync(surveyFile, 'utf8')); if (j.stamp === stamp()) return (surveyCache = j.S); }
  const names = await L.run(() => Object.keys(lab.RECIPES)), S = {};
  for (const k of names) S[k] = await L.run(async k => { const m = await lab.render({ place: k, seconds: 24, hour: 14, skip: 4, seed: 3 }); return { bands: m.bands, onsets: m.onsets, modMean: m.modMean, lufs: m.lufs, rmsDb: m.rmsDb, centroid: m.centroid, peakDb: m.peakDb }; }, k);
  fs.writeFileSync(surveyFile, JSON.stringify({ stamp: stamp(), S })); return (surveyCache = S);
}
const stamp = () => ['src/sound/recipes.js', 'src/sound/levels.js', 'src/sound/beds.js', 'public/media/slices/index.json'].map(f => fs.statSync(path.join(SITEDIR, f)).mtimeMs).join('|');
const out = [];
for (const c of CRITERIA) {
  if (only && !only.includes(c.id)) continue;
  const t0 = Date.now(); let r;
  try { r = await c.run({ L, survey, full }); } catch (e) { r = { pass: false, value: 'error', detail: String(e.stack || e).split('\n').slice(0, 3).join(' | ') }; }
  out.push({ id: c.id, group: c.group, title: c.title, measure: c.measure, threshold: c.threshold, ...r, s: (Date.now() - t0) / 1000 });
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${c.id.padEnd(3)} ${c.title.padEnd(48)} ${String(r.value).padEnd(34)} ${r.detail}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
if (L.errs.length) console.log('page errors:', L.errs.slice(0, 3));
fs.writeFileSync(path.join(RESULTS, 'scoreboard.json'), JSON.stringify({ at: new Date().toISOString(), results: out }, null, 1));
const passed = out.filter(o => o.pass).length; console.log(`\n${passed}/${out.length} criteria pass`);
if (write) {
  const f = path.resolve(SITEDIR, '..', 'SOUND_BENCHMARK.md'); let md = fs.readFileSync(f, 'utf8');
  const prev = (() => { try { return JSON.parse(fs.readFileSync(path.join(RESULTS, 'scoreboard.all.json'), 'utf8')); } catch { return {}; } })();
  for (const o of out) prev[o.id] = o; fs.writeFileSync(path.join(RESULTS, 'scoreboard.all.json'), JSON.stringify(prev, null, 1));
  const rows = CRITERIA.map(c => { const o = prev[c.id]; return `| ${c.id} | ${c.title} | ${c.threshold.replace(/\|/g, '/')} | ${o ? o.value : 'not run'} | ${o ? (o.pass ? 'PASS' : 'FAIL') : '-'} |`; });
  const all = CRITERIA.filter(c => prev[c.id]?.pass).length;
  md = md.replace(/<!-- scoreboard:start -->[\s\S]*<!-- scoreboard:end -->/, `<!-- scoreboard:start -->\n**${all} / ${CRITERIA.length} criteria pass** (last run ${new Date().toISOString().slice(0, 16)}Z)\n\n| ID | Criterion | Threshold | Measured | Status |\n|---|---|---|---|---|\n${rows.join('\n')}\n<!-- scoreboard:end -->`);
  fs.writeFileSync(f, md);
}
await L.close();
process.exit(passed === out.length ? 0 : 1);
