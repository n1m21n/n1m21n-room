// Writes STATUS.md: every system against the 17 pillars (pillars.json, as scored: never rounded up), and the links between
// systems (data.json: code imports 'edges', the owner's wanted links with whether each is built).
//   node research/open-world/complexity-map/status.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), P = JSON.parse(fs.readFileSync(path.join(HERE, 'pillars.json'), 'utf8')), D = JSON.parse(fs.readFileSync(path.join(HERE, 'data.json'), 'utf8'));
const NAMES = ['Dim', 'Loc', 'Look', 'Inter', 'Sound', 'Soc', 'Seed', 'Time', 'Life', 'Sys', 'Coll', 'Perf', 'Read', 'Mean', 'Edge', 'Ref', 'UI'];
const key = (a, b) => [a, b].sort().join('|');
const ids = D.systems.map(s => s.id), out = [];
const num = v => typeof v === 'number';
out.push('# Status: pillars and links', '', `Built from pillars.json and data.json (${D.date}, ${D.commit}). Pass = every scored pillar 2+ and average 2.5+ (17-quality-pillars.md). A blank cell is not scored: nothing is assumed.`, '');
out.push('## Pillar table', '', `| system | ${NAMES.join(' | ')} | avg | low | passes |`, `|---|${NAMES.map(() => '--').join('|')}|--|--|--|`);
const gaps = []; let pass = 0, scored = 0;
for (const id of ids) {
  const e = P[id], s = e?.scores || [], n = s.filter(num);
  if (!n.length) { out.push(`| ${id} | ${NAMES.map(() => '').join(' | ')} | not scored | | no |`); gaps.push(`${id}: ${e?.card ? "card written, not scored (nothing seen or measured per pillar yet)" : "no card"}`); continue; }
  scored++; const avg = n.reduce((a, b) => a + b, 0) / n.length, low = Math.min(...n), ok = low >= 2 && avg >= 2.5 && n.length >= 16; if (ok) pass++;
  out.push(`| ${id} | ${s.map(v => num(v) ? v : v ?? '').join(' | ')} | ${avg.toFixed(2)} | ${low} | ${ok ? 'yes' : 'no'} |`);
  if (!ok) gaps.push(`${id}: avg ${avg.toFixed(2)}, needs ${Math.max(0, Math.ceil((2.5 * n.length - n.reduce((a, b) => a + b, 0))))} more points; at 2: ${NAMES.filter((_, i) => s[i] === 2 || s[i] === 1 || s[i] === 0).join(', ')}`);
}
out.push('', `${pass} of ${ids.length} systems pass; ${scored} have a card.`, '', '### Gaps', '', ...gaps.map(g => `- ${g}`), '');
// links: the owner's wanted ones
const W = D.wanted, have = W.filter(w => w.have), miss = W.filter(w => !w.have);
out.push('## Wanted links (34-direction.md)', '', `${have.length} built, ${miss.length} not.`, '');
for (const w of miss) out.push(`- NOT BUILT ${w.a} -> ${w.b}: ${w.why}`);
// the cards' own channel tables: "| a → b | what | built ... |" (a cell with 'built' in the last column is built)
const SYS = '../systems', built = new Set(), planned = new Set(); const idset = new Set(ids);
for (const f of fs.readdirSync(path.join(HERE, SYS))) if (f.endsWith('.md')) for (const line of fs.readFileSync(path.join(HERE, SYS, f), 'utf8').split('\n')) {
  const c = line.split('|').map(x => x.trim()); if (c.length < 4 || !c[1].includes('→')) continue;
  const parts = c[1].replace(/\*/g, '').split('→').map(x => x.trim().split(/\s+/)[0].toLowerCase()), ok = /built/i.test(c.slice(3).join(' '));
  for (let i = 0; i + 1 < parts.length; i++) if (idset.has(parts[i]) && idset.has(parts[i + 1])) (ok ? built : planned).add(key(parts[i], parts[i + 1]));
}
out.push('', `Card channel tables: ${built.size} system pairs have a built link; ${[...planned].filter(k => !built.has(k)).length} more are listed but not built.`);
// all pairs: a code import either way, or a wanted link built
const edge = new Map(); for (const e of D.edges) edge.set(key(e.a, e.b), (edge.get(key(e.a, e.b)) || 0) + e.n);
for (const w of have) if (!edge.has(key(w.a, w.b))) edge.set(key(w.a, w.b), 0);
for (const k of built) if (!edge.has(k)) edge.set(k, 0);
const EV = JSON.parse(fs.readFileSync(path.join(HERE, 'links-evidence.json'), 'utf8')); for (const e of EV) if (!edge.has(key(e.a, e.b))) edge.set(key(e.a, e.b), 0);
out.push('', `Links seen working in a node test (links-evidence.json): ${EV.length}.`, '', ...EV.map(e => `- ${e.a} - ${e.b} (${e.test}): ${e.what}`));
out.push('', '## System to system (file imports either way; 0 = a link a card or the wanted list records as built, not seen in imports; . = none)', '', `| | ${ids.join(' | ')} |`, `|--|${ids.map(() => '--').join('|')}|`);
const none = [];
for (const a of ids) { out.push(`| ${a} | ${ids.map(b => { if (a === b) return '-'; const n = edge.get(key(a, b)); if (n == null) { if (a < b) none.push(`${a} - ${b}`); return '.'; } return n; }).join(' | ')} |`); }
out.push('', `${none.length} of ${ids.length * (ids.length - 1) / 2} pairs have no link yet:`, '', none.join('; '), '');
fs.writeFileSync(path.join(HERE, 'STATUS.md'), out.join('\n')); console.log(`pass ${pass}/${ids.length}, wanted not built ${miss.length}, pairs unlinked ${none.length}`);
