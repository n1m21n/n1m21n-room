// Society tests (node, no browser): determinism, bounds, the day cache, chaos ordering by vol, plus the philosophy lab:
// the same questions asked of many towns (seeds), answered from what the towns did, not from what we set.
//   node tests/society.mjs          invariants only (~5 s)
//   node tests/society.mjs --lab    invariants + the lab tables (~40 s)
import { makeSociety } from '../src/society/society.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const LAB = process.argv.includes('--lab');
const TODAY = 50;                                     // day 50 after the epoch (Dec 2026)
const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const f2 = x => (Number.isFinite(x) ? x.toFixed(2) : '-');

// run one town from 1966 to today, sampling every day: regime, instability, gini, cohesion, disasters
function run(seed, vol = null) {
  const s = makeSociety({ seed, ...(vol ? { vol } : {}) });
  s.advance(-21900);                                  // 1966 + a little: warm the state machine
  const days = [];
  for (let d = s.day + 1; d <= TODAY; d++) { s.advance(d); const m = s.summary(); days.push({ d, reg: m.politics.regime, psi: m.politics.psi, legit: m.politics.legit, memory: m.politics.memory, gini: m.social.gini, coh: m.social.cohesion, trust: m.social.trust, dis: m.climate.disaster?.kind || null, econ: m.economy.regime, hope: m.mind.hope, inst: m.instability, debt: m.economy.debt, u: m.economy.unemployment }); }
  return { s, days };
}

// ---------- invariants
{ const a = makeSociety({ seed: 'n1m21n' }), b = makeSociety({ seed: 'n1m21n' }), c = makeSociety({ seed: 'other' });
  a.advance(TODAY); b.advance(TODAY); c.advance(TODAY);
  ok(JSON.stringify(a.summary()) === JSON.stringify(b.summary()), 'same seed replays identically');
  ok(JSON.stringify(a.summary()) !== JSON.stringify(c.summary()), 'different seed differs');
  const sm = a.summary(), flat = JSON.stringify(sm);
  ok(!/null,"|NaN|Infinity/.test(flat.replace(/"disaster":null|"festival":null|"hood":null/g, '')), 'summary finite');
  ok(Object.values(sm.instability).every(v => Number.isFinite(v)), 'instability finite');
  ok(sm.economy.debt > 0 && sm.economy.debt < 3, 'debt in a sane band (' + sm.economy.debt + ')');
  ok(sm.social.gini > 0.2 && sm.social.gini < 0.9, 'wealth gini in a sane band (' + sm.social.gini + ')');
  ok(a.people.every(p => p.wealth > 0 && Number.isFinite(p.wealth) && p.hope >= 0 && p.hope <= 1), 'citizens bounded');
  // the day cache: looking back a few days returns the stored day without a replay
  const t = performance.now(); const back = a.at((TODAY - 3) * 1440); ok(performance.now() - t < 20 && back.day === TODAY - 3, 'looking back is a cache hit');
  ok(a.day === TODAY, 'looking back does not rewind the town');
  // a shock lands today and changes today only
  const h0 = a.summary().politics.regime; a.shock('war'); ok(a.summary().politics.regime === 'war' && h0 !== undefined, 'a war shock starts a war today'); }

// chaos ordering: more vol -> more instability, averaged over seeds
{ const lvl = v => mean([1, 2, 3, 4].map(k => { const s = makeSociety({ seed: 'chaos' + k, vol: Object.fromEntries(['climate', 'economy', 'trade', 'social', 'politics', 'fortune', 'mind'].map(p => [p, v])) }); s.advance(TODAY); return mean(s.history.map(h => h.sev)) * s.history.length; }));
  const v0 = lvl(0.2), v1 = lvl(1), v3 = lvl(3);
  ok(v0 < v1 && v1 < v3, `vol orders the turmoil (0.2: ${v0.toFixed(1)}, 1: ${v1.toFixed(1)}, 3: ${v3.toFixed(1)})`); }

console.log(`society: ${pass} passed, ${fail} failed`);
if (!LAB) process.exit(fail ? 1 : 0);

// ---------- the philosophy lab
const SEEDS = Array.from({ length: 10 }, (_, k) => 'lab' + k);
const runs = SEEDS.map(sd => run(sd));
const table = (title, head, rows) => { console.log('\n## ' + title); console.log('| ' + head.join(' | ') + ' |'); console.log('|' + head.map(() => '---').join('|') + '|'); for (const r of rows) console.log('| ' + r.join(' | ') + ' |'); };

// 1. fortune: talent vs luck. Who ends up rich, and why?
{ const rows = runs.map(({ s }, k) => {
    const P = s.people, top = [...P].sort((a, b) => b.wealth - a.wealth).slice(0, Math.ceil(P.length / 10));
    const ws = P.map(p => Math.log(p.wealth));
    return [SEEDS[k], f2(corr(P.map(p => p.talent), ws)), f2(corr(P.map(p => p.lucky - p.unlucky), ws)), f2(mean(top.map(p => p.talent))), f2(mean(P.map(p => p.talent))), f2(Math.max(...P.map(p => p.talent)) === Math.max(...top.map(p => p.talent)) ? 1 : 0)];
  });
  table('Fortune: talent vs luck (correlation with log wealth)', ['town', 'talent r', 'net luck r', 'top-10% talent', 'mean talent', 'most talented is rich'], rows); }

// 2. peace and war: how long peace lasts, and what the town looked like when it broke
{ const peaces = [], starts = [];
  for (const { days } of runs) { let since = null;
    for (let i = 1; i < days.length; i++) { const a = days[i - 1], b = days[i];
      if (b.reg === 'peace' && a.reg !== 'peace') since = b.d;
      if (a.reg === 'peace' && b.reg !== 'peace' && since != null) { peaces.push((b.d - since) / 365); since = null; }
      if (b.reg === 'war' && a.reg !== 'war') starts.push({ ...b, prevMem: days[Math.max(0, i - 365)].memory, gini: b.gini }); } }
  const all = runs.flatMap(r => r.days);
  table('Peace and war across 10 towns, 1966-2026', ['measure', 'value'], [
    ['peace spells', peaces.length], ['median peace (years)', f2(peaces.sort((a, b) => a - b)[peaces.length >> 1])], ['longest peace (years)', f2(Math.max(...peaces))],
    ['wars started', starts.length], ['war memory when war came (0..1)', f2(mean(starts.map(w => w.prevMem)))], ['war memory on an average day', f2(mean(all.map(d => d.memory)))],
    ['legitimacy when war came', f2(mean(starts.map(w => w.legit)))], ['legitimacy on an average day', f2(mean(all.map(d => d.legit)))],
    ['share of days at war', f2(all.filter(d => d.reg === 'war').length / all.length)],
  ]); }

// 3. adversity and growth: citizens who lived through war vs those who did not
{ const P = runs.flatMap(r => r.s.people), w = P.filter(p => p.warSeen), n = P.filter(p => !p.warSeen);
  table('Adversity: lived through war vs not (all towns)', ['group', 'n', 'meaning', 'agency', 'hope', 'allostatic load', 'wellbeing'], [w, n].map((g, k) => [k ? 'no war' : 'saw war', g.length, f2(mean(g.map(p => p.meaning))), f2(mean(g.map(p => p.agency))), f2(mean(g.map(p => p.hope))), f2(mean(g.map(p => p.allo))), f2(mean(g.map(p => p.wellbeing)))])); }

// 4. money and happiness: wellbeing by wealth quintile
{ const P = runs.flatMap(r => r.s.people).sort((a, b) => a.wealth - b.wealth), q = 5, rows = [];
  for (let k = 0; k < q; k++) { const g = P.slice(Math.floor(k * P.length / q), Math.floor((k + 1) * P.length / q)); rows.push([`Q${k + 1}`, f2(mean(g.map(p => p.wealth))), f2(mean(g.map(p => p.wellbeing))), f2(mean(g.map(p => p.hope)))]); }
  table('Money and happiness: wellbeing by wealth fifth', ['fifth', 'wealth', 'wellbeing', 'hope'], rows); }

// 5. inequality and unrest; 6. shared threat and cohesion
{ const all = runs.flatMap(r => r.days);
  const after = [], before = [];
  for (const { days } of runs) for (let i = 30; i < days.length - 60; i++) if (days[i].dis && !days[i - 1].dis && days[i].dis !== 'heatwave') { before.push(days[i - 1].coh); after.push(days[i + 30].coh); }
  table('Inequality, unrest and shared threat', ['measure', 'value'], [
    ['corr(wealth gini, political stress PSI), daily', f2(corr(all.map(d => d.gini), all.map(d => d.psi)))],
    ['corr(unemployment, PSI)', f2(corr(all.map(d => d.u), all.map(d => d.psi)))],
    ['cohesion the day before a flood/cyclone/quake/epidemic', f2(mean(before))], ['cohesion 30 days after', f2(mean(after))], ['disasters counted', before.length],
  ]); }

// 7. chaos: the same towns at vol 0.2 / 1 / 3 (every pillar)
{ const rows = [0.2, 1, 3].map(v => {
    const R = [0, 1, 2, 3].map(k => run('lab' + k, Object.fromEntries(['climate', 'economy', 'trade', 'social', 'politics', 'fortune', 'mind'].map(p => [p, v]))));
    const all = R.flatMap(r => r.days), hist = R.flatMap(r => r.s.history);
    return [v, hist.filter(h => h.kind === 'war').length, hist.filter(h => h.kind === 'crash').length, hist.filter(h => h.pillar === 'climate').length, f2(all.filter(d => d.reg === 'war').length / all.length), f2(mean(all.map(d => d.hope))), f2(mean(R.map(r => r.s.summary().social.gini)))];
  });
  table('Chaos: 4 towns at each vol, 60 years', ['vol', 'wars', 'crashes', 'disasters', 'days at war', 'mean hope', 'gini today'], rows); }
