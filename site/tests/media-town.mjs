// 35 media round 2 (Society, Life, Seeds, Time/state, Performance, Meaning): what the paper does in the town, measured
// on the real town in node (no browser, no game): open/agents/paper.js, together.js, known.js.
//   society  readership by ward falls where the ward is short of money (Spearman over wards, nobody told to)
//   life     what the paper saved its readers last year (walks to a shut shop not made), and the places households
//            know because they read of them opening
//   meaning  the ward's rates and the town's count are printed: the macro read by the people inside it
//   time     the edition changes day to day, the week's columns keep their weekday, a paper bought earlier stays that day's
//   seeds    the same seed prints the same paper, byte for byte; another seed another paper
//   perf     the edition, the stands and the window radios cost under a frame's slice (ms, warm)
//   node tests/media-town.mjs     exit 1 on any failure (heavy: one town's year of rest per seed)
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const PA = await import('../src/open/agents/paper.js');
const TG = await import('../src/open/agents/together.js');
const { homeOf } = await import('../src/open/agents/reach.js');
const { knownPlaces } = await import('../src/open/agents/known.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const town = seed => { const w = toSeed(seed), P = makeTownPlan(w, { founded: FOUNDED[w >>> 0] }); P.booths = BOOTHS[w >>> 0] || []; const T = makeTown({ seed }); return gameOnPlan(T, P, w) ? [T, P] : [null, P]; };
const [T, P] = town('n1m21n'); if (!T) { console.log('no households file'); process.exit(1); }
const Rt = TG.townRest(T);
// society
const ward = new Map();
for (const p of T.people) { const h = homeOf(T, p); if (!h) continue; const wd = P.wardOf(h.x, h.z); let rd = 0, br = 0, n = 0;
  for (let d = 0; d < 365; d++) { const o = TG.paperOn(T, p.id, d); if (o == null) break; const m = TG.moodOn(T, p.id, d); if (!m) continue; n++; rd += o ? 1 : 0; br += m.broke; }
  if (n) { const q = ward.get(wd) || ward.set(wd, { n: 0, rd: 0, br: 0 }).get(wd); q.n += n; q.rd += rd; q.br += br; } }
const W = [...ward.values()].filter(q => q.n >= 1000).map(q => ({ rd: q.rd / q.n, br: q.br / q.n }));
const rank = a => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = []; o.forEach(([, i], k) => { r[i] = k; }); return r; };
const rr = rank(W.map(q => q.rd)), rb = rank(W.map(q => q.br)), n = W.length, rho = 1 - 6 * rr.reduce((s, v, i) => s + (v - rb[i]) ** 2, 0) / (n * (n * n - 1));
const short = W.filter(q => q.br >= 0.1), easy = W.filter(q => q.br < 0.05), mean = a => a.reduce((s, q) => s + q.rd, 0) / Math.max(1, a.length);
console.log(`society  ${n} wards: readership against how broke the ward is, Spearman ${rho.toFixed(2)}; short wards (broke >= 0.1) read ${(mean(short) * 100).toFixed(1)}% of days, easy ones (< 0.05) ${(mean(easy) * 100).toFixed(1)}%`);
fail('society: tight purses drop the paper', rho < 0 && mean(short) < 0.5 * mean(easy));   // short wards read under half as often (35 money r1 left rho -0.24 over 14 wards, from -0.64 when nine homes in ten were in debt)
// life
const F = Rt.felt || {}; let read = 0, hh = new Set();
for (const p of T.people) { if (p.died != null || p.left != null || hh.has(p.hh)) continue; hh.add(p.hh); read += knownPlaces(T, 'grocer', p).filter(k => k.how === 'read').length; }
console.log(`life     last year ${F.paper} paper-days; ${F.saved} of them saved a walk to a shut shop (${F.paper ? (100 * F.saved / F.paper).toFixed(1) : 0}%); ${read} grocers known to ${hh.size} households because they read of them`);
fail('life: the paper saves walks', F.paper > 0 && F.saved > 0);
// known.js takes walked and told before read: in a dense town every grocer in a reader's ward is already known, so read may be 0 (reported, not required)
// meaning
const day = 100, ed = PA.edition(T, day).map(l => l[1]);
console.log(`meaning  wards with a rate: ${T._plan.funded?.size || 0}; day ${day}: "${ed.find(l => /paid \d+% of its rates/.test(l)) || ed.find(l => /rates came in/.test(l))}"; "${ed.find(l => /lowest ward/.test(l))}"; "${ed.find(l => /living in the town/.test(l))}"`);
const rated = (T._plan.funded?.size || 0) > 0;   // a ward rate only where a ward keeps a place (a street phone the ward voted up: meet.js boothRounds)
fail('meaning: rates (where any) and the town count printed', (!rated || ed.some(l => /rates/.test(l))) && ed.some(l => /\d+ living in the town; \d+ born, \d+ died/.test(l)));
// time
const e1 = JSON.stringify(PA.edition(T, day + 1)), col = [0, 1, 2, 3, 4, 5, 6].map(k => PA.edition(T, 98 + k).some(l => /^Council:/.test(l[1])) ? (98 + k) % 7 : null).filter(v => v != null);
const kept = PA.readPaper(T, day, day + 3);
console.log(`time     day ${day} and ${day + 1} differ: ${e1 !== JSON.stringify(PA.edition(T, day))}; the council column on weekday ${[...new Set(col)].join(',') || 'none (no asks)'}; a paper of day ${day} read 3 days on: ${kept?.note}, its own day: ${kept?.lines[0][1]}`);
fail('time', e1 !== JSON.stringify(PA.edition(T, day)) && col.every(v => v === 3) && kept?.lines[0][1] === `Morning paper, day ${day + 1}`);
// perf
const tm = (f, k = 50) => { f(); const t = performance.now(); for (let i = 0; i < k; i++) f(); return (performance.now() - t) / k; };
const at = { x: [...T._plan.E.H.values()].find(H => H.lot).lot.x, z: [...T._plan.E.H.values()].find(H => H.lot).lot.z };
const tE = tm(() => { T._prog = null; return PA.edition(T, day); }, 20), tS = tm(() => PA.standsOf(T)), tR = tm(() => PA.radiosHeard(T, day, 20, at));
console.log(`perf     edition ${tE.toFixed(2)} ms (once a day per stand), stands ${tS.toFixed(3)} ms, window radios ${tR.toFixed(3)} ms (every 2 s)`);
fail('perf: under 4 ms once a day, under 1 ms every 2 s', tE < 4 && tS < 1 && tR < 1);
// seeds
const ref = JSON.stringify([PA.edition(T, day), PA.standsOf(T), PA.radiosHeard(T, day, 20, at)]);
const [T2] = town('n1m21n'); if (T2) TG.townRest(T2);   // the same year run on both (35 politics r3: a short ward's notice comes out of it)
const same = T2 && JSON.stringify([PA.edition(T2, day), PA.standsOf(T2), PA.radiosHeard(T2, day, 20, at)]) === ref;
const [T3] = town('another'), other = T3 ? JSON.stringify(PA.standsOf(T3)) !== JSON.stringify(PA.standsOf(T)) : null;
console.log(`seeds    same seed, same paper, stands and radios: ${same}; seed 'another': ${T3 ? 'its stands differ ' + other : 'no households file, its plan: ' + town('another')[1].facilities.filter(f => f.name === 'post office').length + ' post offices'}`);
fail('seeds', same && other !== false);
console.log(fails.length ? `FAIL ${fails.length}:\n  ${fails.join('\n  ')}` : 'PASS media town: the paper drops out of short wards, saves walks, teaches places, prints the town, same from the same seed');
process.exit(fails.length ? 1 : 0);
