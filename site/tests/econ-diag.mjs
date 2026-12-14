// diagnostics: where labour goes idle, why trades fail, what holds up houses
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear } from '../src/social/econ/econ.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';
const seed = process.argv[2] || 'econ-1';
const T = makeTown({ seed, until: START_YEAR }), E = attachEcon(T, {});
E.diag = {};
while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); }
const d = Object.entries(E.diag).sort((a,b)=>a[0]<b[0]?-1:1);
for (const [k,v] of d) console.log(k.padEnd(28), Math.round(v));
const last = E.rows.at(-1);
console.log('crafts', JSON.stringify(last.crafts)); console.log('occ', JSON.stringify(last.occ)); console.log('acc', JSON.stringify(last.acc));
console.log('media-ish', JSON.stringify(E.rows.slice(-3).map(r=>({deals:r.deals, tries:r.tries}))));
import { GN as GN2, G as G2 } from '../src/social/econ/goods.js';
const Hs=[...E.H.values()], med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
console.log('lvl median', med(Hs.map(H=>H.lvl)).toFixed(2), 'p10', [...Hs.map(H=>H.lvl)].sort((a,b)=>a-b)[Hs.length/10|0].toFixed(2));
console.log('b/cost', GN2.map((n,g)=>n+':'+med(Hs.map(H=>H.b[g]/E.cost[g])).toFixed(2)).join(' '));
console.log('cost', GN2.map((n,g)=>n+':'+E.cost[g].toFixed(2)).join(' '));
console.log('hold vs target brick', med(Hs.map(H=>H.s[GN2.indexOf('brick')])), med(Hs.map(H=>H.t[GN2.indexOf('brick')])), 'kilns', Hs.reduce((s,H)=>s+H.s[GN2.indexOf('kiln')],0), 'projects', Hs.filter(H=>H.proj).length,'/',Hs.length);
