// The playtest bot's report: every shard of a run (bot.mjs) merged into one PLAYTEST_REPORT.md beside its stills.
// Findings of the same kind in the same place (or the same console error) are one row with a count and every shard
// that saw it; worst first. Then the coverage: buildings, walls by surface, rides, edges, keys, hours and the show.
//
//   node tests/playtest/report.mjs [--run=<name>] [--out=<file>]
import fs from 'node:fs';
import path from 'node:path';

const arg = k => { const a = process.argv.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
const RUN = arg('run') || 'latest';
const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../build-cache/review/playtest', RUN);
const OUT = arg('out') ? path.resolve(arg('out')) : path.join(DIR, 'PLAYTEST_REPORT.md');
const shards = fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')));
if (!shards.length) { console.log(`no shards in ${DIR}`); process.exit(1); }

const SEV = { 1: 'blocker', 2: 'major', 3: 'minor', 4: 'bot' };
const rel = p => p ? path.relative(path.dirname(OUT), path.join(DIR, p)).split(path.sep).join('/') : null;

// ---- merge: one row per kind + target (+ key for console errors, so two different errors stay apart) ----
const rows = new Map();
for (const s of shards) for (const f of s.findings) {
  const id = f.kind === 'console-error' ? f.sig : `${f.kind}|${f.target || ''}`;
  let r = rows.get(id);
  if (!r) rows.set(id, r = { ...f, count: 0, keys: new Set(), tags: new Set(), stills: [] });
  r.count += f.count || 1; if (f.key) r.keys.add(f.key); r.tags.add(s.tag);
  if (f.still && r.stills.length < 3) r.stills.push(f.still);
  if ((f.sev || 9) < (r.sev || 9)) Object.assign(r, { sev: f.sev, msg: f.msg, steps: f.steps, cmd: f.cmd, at: f.at });
}
const list = [...rows.values()].sort((a, b) => (a.sev - b.sev) || (b.count - a.count));

// ---- coverage ----
const C = { teleports: [], buildings: [], walls: [], rides: [], edges: [], spam: [], hours: [], show: [], surfaces: {}, errors: 0 };
for (const s of shards) { for (const k of ['teleports', 'buildings', 'walls', 'rides', 'edges', 'spam', 'hours', 'show']) C[k].push(...(s.coverage[k] || []));
  for (const [k, n] of Object.entries(s.coverage.surfaces || {})) C.surfaces[k] = (C.surfaces[k] || 0) + n; C.errors += s.coverage.errors || 0; }

const L = [];
const secs = shards.reduce((a, s) => a + (s.secs || 0), 0);
L.push(`# Playtest report: ${RUN}`, '');
L.push(`${shards.length} shard(s), ${Math.round(secs / 60)} bot-minutes, seed ${[...new Set(shards.map(s => s.seed))].join(', ')}, hours ${[...new Set(shards.map(s => s.hour))].join(', ')}, rain ${[...new Set(shards.map(s => s.rain ? 'on' : 'off'))].join('/')}. GL: ${shards[0].gl}.`, '');
const bySev = n => list.filter(r => r.sev === n).length;
L.push(`**${list.length} problems**: ${bySev(1)} blockers, ${bySev(2)} major, ${bySev(3)} minor${bySev(4) ? `, ${bySev(4)} bot errors` : ''}.`, '');

// the picture review: written by whoever looked at the stills (review.md beside them), against tier A+ open worlds
const REV = path.join(DIR, 'review.md'); if (fs.existsSync(REV)) L.push('## Picture review', '', fs.readFileSync(REV, 'utf8').trim(), '');
L.push('## Problems', '', '| # | severity | kind | where | seen | what |', '|---|---|---|---|---|---|');
list.forEach((r, i) => L.push(`| ${i + 1} | ${SEV[r.sev] || r.sev} | ${r.kind} | ${r.target || ''} | ${r.count}× | ${String(r.msg).replace(/\|/g, '/').slice(0, 160)} |`));
L.push('');
list.forEach((r, i) => {
  L.push(`### ${i + 1}. ${r.kind}${r.target ? ` at ${r.target}` : ''} (${SEV[r.sev] || r.sev}, ${r.count}×)`, '');
  L.push(r.msg, '');
  if (r.keys.size) L.push(`Seen with: ${[...r.keys].join(', ')}.`, '');
  if (r.at) L.push(`At: ${r.at.map(v => +(+v).toFixed(2)).join(', ')}.`, '');
  for (const st of r.stills) L.push(`![${r.kind}](${rel(st)})`);
  if (r.stills.length) L.push('');
  if (r.steps?.length) { L.push('Steps:'); r.steps.forEach((s, k) => L.push(`${k + 1}. ${s}`)); L.push(''); }
  if (r.cmd) L.push('Repro: `' + r.cmd + '`', '');
  L.push(`Shards: ${[...r.tags].join(', ')}`, '');
});

L.push('## Coverage', '');
if (C.teleports.length) L.push('', `**Teleports:** ${C.teleports.filter(t => t.ok).length} of ${C.teleports.length} landings clean (outside the front door, on solid ground, able to walk off).`, '');
if (C.buildings.length) {
  const b = C.buildings, n = k => b.filter(x => x[k]).length;
  L.push(`### Buildings: ${n('entered')} of ${b.length} entered, ${n('out')} walked out again, ${b.reduce((a, x) => a + (x.walls || 0), 0)} wall runs`, '');
  L.push('| building | open | door found | in | how | people (expected) | out | wall runs | through | rooms |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const x of b) L.push(`| ${x.name} | ${x.open ? 'yes' : 'shut'} | ${x.found ? 'yes' : x.note || 'no'} | ${x.entered ? 'yes' : 'no'} | ${x.how || ''} | ${x.people ?? ''}${x.expect ? ` (${(x.expect.staff || 0) + (x.expect.visitors || 0)})` : ''} | ${x.out ? 'yes' : x.entered ? 'no' : ''} | ${x.walls || 0} | ${x.through || 0} | ${(x.rooms || []).join(', ')} |`);
  L.push('');
}
if (C.walls.length) {
  const modes = {}; for (const w of C.walls) modes[w.mode] = (modes[w.mode] || 0) + 1;
  L.push(`### Walls: ${C.walls.length} runs`, '', `By how: ${Object.entries(modes).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '', `By surface: ${Object.entries(C.surfaces).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}.`, '');
}
if (C.rides.length) { L.push('### Rides', '', '| ride | legs | moved m | got off |', '|---|---|---|---|'); for (const r of C.rides) L.push(`| ${r.kind} | ${r.legs} | ${r.moved} | ${r.dismounted ? 'yes' : 'no'} |`); L.push(''); }
if (C.edges.length) { L.push('### Edges of the map', '', '| where | ended at | chunks built |', '|---|---|---|'); for (const e of C.edges) L.push(`| ${e.name} | ${e.end?.join(', ')} | ${e.chunks ?? ''} |`); L.push(''); }
if (C.spam.length) { L.push('### Keys mashed', '', '| riding | key events | paused/resumed | moves after |', '|---|---|---|---|'); for (const s of C.spam) L.push(`| ${s.where} | ${s.keys} | ${s.pause ? `${s.pause.a}/${!s.pause.b}` : ''} | ${s.end?.moved ?? ''} m |`); L.push(''); }
if (C.hours.length) {
  L.push('### Hours and streets', '', '| spot | hour | rain | walkers | cars | kinds |', '|---|---|---|---|---|---|');
  for (const h of C.hours) L.push(`| ${h.spot} | ${h.hour} | ${h.rain ? 'on' : 'off'} | ${h.walkers} | ${h.cars} | ${Object.entries(h.kinds || {}).map(([k, v]) => `${k} ${v}`).join(', ')} |`);
  L.push('');
}
if (C.show.length) { L.push('### Evening show at the town hall', ''); for (const s of C.show) L.push(`People ${s.people} (${s.seated} seated, ${s.seats} seats), expected ${JSON.stringify(s.expect)}; sound outside ${JSON.stringify(s.outside)}, inside ${JSON.stringify(s.inside)}.`, ''); }
L.push(`Console errors seen: ${C.errors}.`, '');
fs.writeFileSync(OUT, L.join('\n'));
console.log(`${list.length} problems from ${shards.length} shards -> ${path.relative(process.cwd(), OUT)}`);
