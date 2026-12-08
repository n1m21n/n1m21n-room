// The lab runner (plan 27): instant cases in node, no browser. Each case is { id, lane, row, what, run() -> checks },
// a check is { name, value, bar, unit, ok, note }. Results go to build-cache/review/lab/results.json, which the tracker
// sweep reads: a tracker row's test is its case.
//   node tests/lab/run.mjs                 every case
//   node tests/lab/run.mjs traffic         cases whose id, lane or row has "traffic"
//   node tests/lab/run.mjs --watch         rerun on every save, only the cases that use the saved file
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const HERE = import.meta.dirname, SITE = path.resolve(HERE, '../..'), OUT = path.resolve(SITE, '../build-cache/review/lab');
const args = process.argv.slice(2), WATCH = args.includes('--watch'), only = args.filter(a => !a.startsWith('--'));
const files = () => fs.readdirSync(path.join(HERE, 'cases')).filter(f => f.endsWith('.mjs') && !f.startsWith('_')).sort();

async function runAll(filter, onlyFiles = null) {
  const t0 = performance.now(), rows = [];
  for (const f of files()) {
    if (onlyFiles && !onlyFiles.includes(f)) continue;
    const mod = await import(path.join(HERE, 'cases', f));
    for (const c of mod.cases) {
      if (filter.length && !filter.some(q => [c.id, c.lane, c.row].join(' ').includes(q))) continue;
      const t = performance.now(); let checks;
      try { checks = await c.run(); } catch (e) { checks = [{ name: 'runs', ok: false, value: 0, bar: 0, unit: '', note: String(e?.stack || e).split('\n').slice(0, 3).join(' | ') }]; }
      rows.push({ file: f, id: c.id, lane: c.lane, row: c.row, what: c.what, ms: Math.round(performance.now() - t), ok: checks.every(k => k.ok), checks });
    }
  }
  const fmt = v => typeof v === 'number' ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2)) : String(v);
  for (const r of rows) {
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(22)} ${String(r.ms).padStart(5)} ms  ` + r.checks.map(k => `${k.ok ? '' : '✗ '}${k.name} ${fmt(k.value)}${k.unit || ''}${k.ok ? '' : ` (bar ${k.bar})`}`).join(' · '));
    for (const k of r.checks) if (!k.ok && k.note) console.log(`      ${k.name}: ${k.note}`);
  }
  const fail = rows.filter(r => !r.ok).length;
  console.log(`lab: ${rows.length} cases · ${fail} fail · ${Math.round(performance.now() - t0)} ms`);
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, 'results.json'), old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { cases: {} };
  for (const r of rows) old.cases[r.id] = { ...r, when: new Date().toISOString() };
  fs.writeFileSync(file, JSON.stringify(old, null, 1));
  return fail;
}

const FILES = (args.find(a => a.startsWith('--files=')) || '').slice(8).split(',').filter(Boolean);
if (!WATCH) process.exit(await runAll(only, FILES.length ? FILES : null) ? 1 : 0);

// watch: a fresh node per run (ES modules cache their first import), only the case files that use the saved file
const usesOf = {};
for (const f of files()) { const src = fs.readFileSync(path.join(HERE, 'cases', f), 'utf8'), m = src.match(/export const uses = \[([^\]]*)\]/); usesOf[f] = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : null; }
let busy = false, queued = null, timer = null;
const go = changed => {
  const pick = files().filter(f => !changed || changed.startsWith('tests/lab/') ? true : !usesOf[f] || usesOf[f].some(u => changed === u));
  if (!pick.length) { console.log(`· ${changed}: no case uses it`); return; }
  if (busy) { queued = changed; return; } busy = true;
  console.log(`\n── ${changed || 'start'} → ${pick.join(', ')}`);
  const p = spawn(process.execPath, [path.join(HERE, 'run.mjs'), ...only, `--files=${pick.join(',')}`], { stdio: 'inherit', cwd: SITE });
  p.on('exit', () => { busy = false; if (queued !== null) { const q = queued; queued = null; go(q); } });
};
for (const dir of ['src', 'tests/lab']) fs.watch(path.join(SITE, dir), { recursive: true }, (e, f) => { if (!f || !/\.(m?js|json)$/.test(f)) return; clearTimeout(timer); timer = setTimeout(() => go(path.join(dir, f)), 120); });
go(null);
