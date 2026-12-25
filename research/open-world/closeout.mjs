// Plan 37 E6: group every open/part row of TRACKER.md by the plan it came from and propose where it goes.
// Writes research/open-world/39-closeout.md. Nothing is dropped: the "drop" column is a proposal for the owner.
// Run: node research/open-world/closeout.mjs
import fs from 'node:fs';
const rows = fs.readFileSync('research/open-world/TRACKER.md', 'utf8').split('\n').filter(l => /^\| [^|]+ \|.*\| (⬜ open|🟡 part) \|/.test(l)).map(l => l.split('|').map(c => c.trim()));
const GO = [   // first match wins: [pattern on text + lane, where it goes]
  [/collision|solid|stuck|inside|through|wall|floor|camera|door|stair|sit|phys/i, 'plan 37 A/B (bodies and doors)'],
  [/sound|audio|horn|rain|voice|music|acoust/i, 'plan 37 C (sound)'],
  [/frame|speed|perf|load|ms\b|lod|pop-in|draw/i, 'plan 37 D (speed and loading)'],
  [/look|light|grade|colour|material|riso|shadow|sky|weather/i, 'plan 36 look pass'],
  [/score|pillar|audit|test|gate/i, 'plan 37 E (checks and scores)'],
  [/tree|plant|forest|kit|bake/i, 'plan 37 F to J (plants and kits)'],
];
const by = {};
for (const r of rows) {
  const [, id, what, lane, status, , , cite] = r; const plan = (cite.match(/open-world\/(\d\d)-/) || [])[1] || (/MASTER|memory|pillars|parity|gates|code/i.test(cite) ? 'other' : 'other');
  const to = (GO.find(([p]) => p.test(what + ' ' + lane)) || [, null])[1] || 'proposed drop (owner to see)';
  (by[plan] ||= []).push({ id, what, status, to });
}
let out = '# 39 · Closing the old plans (proposal)\n\nMade by `closeout.mjs` from `TRACKER.md` (last swept 2026-12-10). **Nothing is dropped yet.** "proposed drop" rows need the owner\'s yes. Other rows go into the plan named.\n\n';
const tot = {}; for (const k of Object.keys(by).sort()) { out += `## ${k === 'other' ? 'Other sources' : 'Plan ' + k}: ${by[k].length} rows\n\n| ID | What | Status | Goes to |\n|---|---|---|---|\n`; for (const r of by[k]) { out += `| ${r.id} | ${r.what.slice(0, 140).replace(/\|/g, '/')} | ${r.status} | ${r.to} |\n`; tot[r.to] = (tot[r.to] || 0) + 1; } out += '\n'; }
out = out.replace('## ', '## Totals\n\n' + Object.entries(tot).map(([k, v]) => `- ${k}: ${v}`).join('\n') + '\n\n## ');
fs.writeFileSync('research/open-world/39-closeout.md', out);
console.log(rows.length, 'rows', tot);
