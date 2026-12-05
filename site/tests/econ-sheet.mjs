// Economy sheets for the owner (plan 08 E1): node tests/econ-sheet.mjs [--seed=econ-1] [--year=2020]
//   goods-flow.png   one year of the town's material flows: land -> goods -> goods -> ends (eaten, burnt, houses,
//                    rotted, waste, air), band width = tonnes
//   weeks.png        five people's 52 weeks: what each did every week, with a few weeks written out
// Written to build-cache/review/econ/.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { makeTown, stepYear, nameOf } from '../src/social/town.js';
import { attachEcon, econYear } from '../src/social/econ/econ.js';
import { G, GN, gid, CRAFTS } from '../src/social/econ/goods.js';
import { START_YEAR } from '../src/social/kit.js';
import { CHROME, OUT, arg } from './lib/harness.mjs';

const SEED = arg('seed', 'econ-1'), YEAR = +arg('year', '2020');
const DIR = path.resolve(OUT, '../econ');
fs.mkdirSync(DIR, { recursive: true });

const T = makeTown({ seed: SEED, until: START_YEAR }), E = attachEcon(T, { logYear: YEAR });
while (T.year < YEAR) { stepYear(T); econYear(E, T); }
const row = E.rows.at(-1);

// ------------------------------------------------------------------------------------------------ goods flow
const ENDS = ['eaten', 'burnt', 'houses', 'rotted', 'waste', 'air'];
const LANDS = ['field', 'grove', 'woods', 'shore', 'beach', 'pit', 'quarry'];
const links = [...E.flows].map(([k, g]) => { const [a, b] = k.split('>'); return { a, b, t: g / 1e6 }; }).filter(l => l.t >= 0.5);
const names = [...new Set(links.flatMap(l => [l.a, l.b]))];
const depth = Object.fromEntries(names.map(n => [n, LANDS.includes(n) ? 0 : 1]));
for (let it = 0; it < 12; it++) for (const l of links) if (!ENDS.includes(l.b) && depth[l.b] < depth[l.a] + 1) depth[l.b] = depth[l.a] + 1;
const maxD = Math.max(...names.filter(n => !ENDS.includes(n)).map(n => depth[n])) + 1;
for (const n of ENDS) depth[n] = maxD;
const size = n => Math.max(links.filter(l => l.a === n).reduce((s, l) => s + l.t, 0), links.filter(l => l.b === n).reduce((s, l) => s + l.t, 0));
const kindCol = n => {
  if (LANDS.includes(n)) return '#8a6a4a';
  if (ENDS.includes(n)) return { eaten: '#c9a227', burnt: '#c0563a', houses: '#3d6e8f', rotted: '#7d8a6a', waste: '#8d8d8d', air: '#b8c4cc' }[n];
  const k = G[gid[n]]?.kind;
  return { food: '#5f9a4a', raw: '#a98b5d', part: '#c07a45', final: '#6a5a9a', waste: '#9a9a9a', capital: '#444' }[k] || '#777';
};
const W = 1500, H = 900, PADX = 60, PADY = 90, NODE_W = 14, GAP = 10;
const cols = Array.from({ length: maxD + 1 }, (_, d) => names.filter(n => depth[n] === d).sort((a, b) => size(b) - size(a)));
const colTot = cols.map(c => c.reduce((s, n) => s + size(n), 0));
const k = Math.min(...cols.map((c, i) => (H - PADY - 40 - GAP * (c.length - 1)) / colTot[i]));
const pos = {};
cols.forEach((c, d) => {
  let y = PADY;
  const x = PADX + (d * (W - 2 * PADX - 160)) / maxD;
  for (const n of c) { const h = Math.max(2, size(n) * k); pos[n] = { x, y, h, outY: y, inY: y }; y += h + GAP; }
});
let svg = '';
for (const l of [...links].sort((a, b) => b.t - a.t)) {
  const A = pos[l.a], B = pos[l.b], w = Math.max(1, l.t * k);
  const y0 = A.outY + w / 2, y1 = B.inY + w / 2; A.outY += w; B.inY += w;
  const x0 = A.x + NODE_W, x1 = B.x, mx = (x0 + x1) / 2;
  svg += `<path d="M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}" stroke="${kindCol(l.a)}" stroke-opacity="0.32" stroke-width="${w.toFixed(1)}" fill="none"/>`;
}
for (const n of names) {
  const p = pos[n], t = size(n);
  svg += `<rect x="${p.x}" y="${p.y}" width="${NODE_W}" height="${p.h}" fill="${kindCol(n)}"/>`;
  svg += `<text x="${p.x + NODE_W + 6}" y="${p.y + Math.max(p.h / 2, 6) + 4}" class="lab">${n.replace('_', ' ')} <tspan class="num">${t >= 10 ? t.toFixed(0) : t.toFixed(1)} t</tspan></text>`;
}
const heads = ['land', ...Array.from({ length: maxD - 1 }, (_, i) => i === 0 ? 'gathered' : 'made'), 'ends'];
cols.forEach((c, d) => { if (c.length) svg += `<text x="${pos[c[0]].x}" y="${PADY - 18}" class="head">${heads[d] || 'made'}</text>`; });
const tonnes = g => (g / 1e6).toFixed(0);
const flowHtml = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#f4f1ea;font:15px/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#222}
.wrap{padding:28px 36px} h1{font-size:28px;margin:0 0 4px} .sub{color:#555;margin-bottom:6px}
.lab{font-size:13px;fill:#222}.num{fill:#777}.head{font-size:13px;fill:#999;text-transform:uppercase;letter-spacing:.08em}
.facts{display:flex;gap:28px;margin-top:4px;color:#333}.facts b{font-size:20px;display:block}
</style><div class="wrap"><h1>One year of the town's goods, ${YEAR}</h1>
<div class="sub">Seed ${SEED}. Everything enters from the land, is worked by people and leaves as food eaten, fuel burnt, houses, rot, waste or air. Band width = tonnes in the year. Flows under 0.5 t are left out.</div>
<div class="facts"><div><b>${row.pop}</b>people</div><div><b>${row.households}</b>households</div><div><b>${row.deals}</b>barter deals</div><div><b>${row.types.length}</b>trade types</div><div><b>${E.builds.filter(b => b.year <= YEAR).length}</b>houses built since 1966</div><div><b>${row.gini.toFixed(2)}</b>wealth Gini</div><div><b>${tonnes(row.mass.heap)} t</b>on the heap</div><div><b>${row.mass.diff === 0 ? 'exact' : row.mass.diff + ' g off'}</b>mass balance</div></div>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg></div>`;

// ------------------------------------------------------------------------------------------------ five people's weeks
const ACT = [
  [/rested/, 'rest', '#dcd6c8'], [/worked for a neighbour/, 'hired out', '#e3a33b'], [/built the/, 'house', '#3d6e8f'],
  [/farm|compost/, 'farm', '#5f9a4a'], [/pick fruit/, 'fruit', '#9cbf4f'], [/cut wood|fell timber|chip fuel/, 'wood', '#7a5a3a'],
  [/fish|salt pan/, 'fish', '#3a8fa0'], [/dig|quarry|burn lime/, 'dig', '#a98b5d'], [/mould|fire|clamp|kiln/, 'brick', '#c0563a'],
  [/weave/, 'cloth', '#9a6aa8'], [/throw pot/, 'pots', '#c9a227'], [/make tool/, 'tools', '#555'],
];
const actOf = d => { const first = d.split('; ').find(s => !/^(bought|sold|hired a hand)/.test(s)) || ''; for (const [re, n, c] of ACT) if (re.test(first)) return [n, c]; return d ? ['trade only', '#ddd'] : ['—', '#eee']; };
const people = E.track.map(id => {
  const p = T.people[id], P = E.P.get(id), log = E.log.filter(e => e.id === id);
  const H0 = T.hh.get(p.hh), wk = Array.from({ length: 52 }, (_, w) => log.find(e => e.w === w) || { w, did: '' });
  const pick = [3, 16, 29, 42].map(w => wk[w]).filter(e => e.did);
  return { name: nameOf(p), age: YEAR - p.born, hh: H0 ? H0.members.size : '?', craft: P ? CRAFTS[P.top[0]] : '', hunger: log.reduce((s, e) => s + (e.hunger || 0), 0) / Math.max(1, log.length), wk, pick };
});
const used = new Map();
let rows = '';
for (const q of people) {
  const cells = q.wk.map(e => { const [n, c] = actOf(e.did); used.set(n, c); return `<i style="background:${c}" title="${n}"></i>`; }).join('');
  const notes = q.pick.map(e => `<div class="note"><span>week ${e.w + 1}</span> ${e.did.replace(/_/g, ' ').split('; ').slice(0, 4).join('; ')}</div>`).join('');
  rows += `<div class="person"><div class="who"><b>${q.name}</b>${q.age}, household of ${q.hh}<br>mostly ${q.craft}${q.hunger > 0.02 ? `, hungry ${(q.hunger * 100) | 0}% of the time` : ''}</div><div class="strip">${cells}</div><div class="notes">${notes}</div></div>`;
}
const legend = [...used].filter(([n]) => n !== '—').map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
const weeksHtml = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#f4f1ea;font:15px/1.35 -apple-system,Helvetica,Arial,sans-serif;color:#222}
.wrap{padding:28px 36px;width:1430px} h1{font-size:28px;margin:0 0 4px} .sub{color:#555;margin-bottom:18px}
.person{display:grid;grid-template-columns:230px 1fr;gap:6px 20px;margin-bottom:22px}
.who{grid-row:span 2;font-size:14px;color:#444}.who b{display:block;font-size:18px;color:#111}
.strip{display:grid;grid-template-columns:repeat(52,1fr);gap:2px}.strip i{height:30px;border-radius:2px}
.notes{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;font-size:12.5px;color:#444}.note span{color:#999;display:block}
.legend{display:flex;flex-wrap:wrap;gap:16px;margin:0 0 20px 250px;font-size:13px}.legend i{display:inline-block;width:14px;height:14px;border-radius:2px;margin-right:6px;vertical-align:-2px}
.months{display:grid;grid-template-columns:repeat(12,1fr);margin:0 0 6px 250px;font-size:12px;color:#999}
</style><div class="wrap"><h1>Five people's weeks, ${YEAR}</h1>
<div class="sub">Seed ${SEED}. Each square is one week: what that person mostly did. Nobody is given a job; each week they pick between their usual crafts, what the household lacks, the family house and rest. Trades are written out below.</div>
<div class="legend">${legend}</div>
<div class="months">${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(m => `<span>${m}</span>`).join('')}</div>
${rows}</div>`;

// ------------------------------------------------------------------------------------------------ render
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
for (const [name, html, w] of [['goods-flow', flowHtml, W + 72], ['weeks', weeksHtml, 1502]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: 800, deviceScaleFactor: 1.5 });
  await page.setContent(html);
  const file = path.join(DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  fs.writeFileSync(path.join(DIR, `${name}.html`), html);
  console.log(file);
}
await browser.close();
