// Runner for INFINITE_SOUND_BENCHMARK.md. node tests/infinite-sound-bench.mjs [--only=I1,I2] [--write]
import fs from 'node:fs';
import path from 'node:path';
import { openLab, RESULTS, SITEDIR } from './sound/lib.mjs';
import { CRITERIA } from './sound/inf-criteria.mjs';

const arg = n => process.argv.find(a => a.startsWith('--' + n + '='))?.split('=')[1], flag = n => process.argv.includes('--' + n);
const only = arg('only')?.split(','); fs.mkdirSync(RESULTS, { recursive: true });
const L = await openLab(); await L.run(() => lab.init());
let S = null;
const survey = async () => { const f = path.join(RESULTS, 'survey.json'); if (!S) S = JSON.parse(fs.readFileSync(f, 'utf8')).S; return S; };
const out = [];
for (const c of CRITERIA) {
  if (only && !only.includes(c.id)) continue;
  const t0 = Date.now(); let r;
  try { r = await c.run({ L, survey }); } catch (e) { r = { pass: false, value: 'error', detail: String(e.stack || e).split('\n').slice(0, 3).join(' | ') }; }
  out.push({ id: c.id, group: c.group, title: c.title, measure: c.measure, threshold: c.threshold, ...r });
  console.log(`${r.pass ? 'PASS' : 'FAIL'} ${c.id.padEnd(3)} ${c.title.padEnd(52)} ${String(r.value).padEnd(30)} ${r.detail}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
if (L.errs.length) console.log('page errors:', L.errs.slice(0, 3));
fs.writeFileSync(path.join(RESULTS, 'inf-scoreboard.json'), JSON.stringify({ at: new Date().toISOString(), results: out }, null, 1));
const passed = out.filter(o => o.pass).length; console.log(`\n${passed}/${out.length} criteria pass`);
if (flag('write')) {
  const f = path.resolve(SITEDIR, '..', 'INFINITE_SOUND_BENCHMARK.md'); let md = fs.readFileSync(f, 'utf8');
  const prevF = path.join(RESULTS, 'inf-scoreboard.all.json'), prev = fs.existsSync(prevF) ? JSON.parse(fs.readFileSync(prevF, 'utf8')) : {};
  for (const o of out) prev[o.id] = o; fs.writeFileSync(prevF, JSON.stringify(prev, null, 1));
  const rows = CRITERIA.map(c => { const o = prev[c.id]; return `| ${c.id} | ${c.title} | ${c.threshold.replace(/\|/g, '/')} | ${o ? String(o.value).replace(/\|/g, '/') : 'not run'} | ${o ? (o.pass ? 'PASS' : 'FAIL') : '-'} |`; });
  const all = CRITERIA.filter(c => prev[c.id]?.pass).length;
  md = md.replace(/<!-- scoreboard:start -->[\s\S]*<!-- scoreboard:end -->/, `<!-- scoreboard:start -->\n**${all} / ${CRITERIA.length} criteria pass** (last run ${new Date().toISOString().slice(0, 16)}Z)\n\n| ID | Criterion | Threshold | Measured | Status |\n|---|---|---|---|---|\n${rows.join('\n')}\n<!-- scoreboard:end -->`);
  fs.writeFileSync(f, md);
}
await L.close(); process.exit(passed === out.length ? 0 : 1);
