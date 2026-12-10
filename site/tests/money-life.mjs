// 35 money r3 (Life): the day sim's purse (together.js restDays) aims at the home's wants as well as its floor (town.js
// wantsOf, the same wants the year's incomes work for). Measured on the real town in node, one year of rest:
//   life   the same earners, the same year, run twice: with the wants and without (WANTS=0, the old floor-only purse).
//          The town works more with them, and the more a home wants against its floor, the more its earners' hours
//          rise (Spearman of the rise against want / need). Across homes wants follow a trade's pay, and a low pay
//          needs every day for the floor, so only the paired run says what the wants do
//   floor  the felt shortfall of the floor (bills) is not made worse by the wants (they are felt only above it)
//   spend  what the homes spent above the floor last year, against what they wanted
//   node tests/money-life.mjs [seed]   exit 1 on any failure (heavy: two years of rest)
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const TG = await import('../src/open/agents/together.js');
const seed = process.argv[2] || 'n1m21n', w = toSeed(seed), P = makeTownPlan(w, { founded: FOUNDED[w >>> 0] }); P.booths = BOOTHS[w >>> 0] || [];
const T = makeTown({ seed }); if (!gameOnPlan(T, P, w)) { console.log('no households file'); process.exit(1); }
const run = on => { process.env.WANTS = on ? '1' : '0'; const t0 = performance.now(), R = TG.restDays(T, { years: 5, from: -4 * 365, keep: 365 }); return [R, performance.now() - t0]; };
const [R0] = run(false), [R, ms] = run(true), wk = 5 * 365 / 7;
const off = new Map(R0.A.filter(a => a.work).map(a => [a.p.id, a.worked / wk]));
const rows = R.A.filter(a => a.work && a.purse && off.has(a.p.id)).map(a => ({ r: a.purse.want / a.purse.need, d: a.worked / wk - off.get(a.p.id) }));
const rank = v => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([, i], k) => { r[i] = k; }); return r; };
const ra = rank(rows.map(x => x.r)), rd = rank(rows.map(x => x.d)), n = rows.length;
const rho = 1 - 6 * ra.reduce((s, v, i) => s + (v - rd[i]) ** 2, 0) / (n * (n * n - 1));
const by = [...rows].sort((a, b) => a.r - b.r), q = Math.floor(n / 4), mean = a => a.reduce((s, x) => s + x.d, 0) / Math.max(1, a.length);
const f0 = R0.felt.money / Math.max(1, R0.felt.md), f1 = R.felt.money / Math.max(1, R.felt.md);
const Ps = [...R.purses.values()], want = Ps.reduce((s, p) => s + p.want, 0), spent = Ps.reduce((s, p) => s + p.spent, 0);
console.log(`life   ${n} earners: town ${R0.hoursPerWeek.toFixed(1)} -> ${R.hoursPerWeek.toFixed(1)} h/week with the wants; the rise against want/need, Spearman ${rho.toFixed(2)}; lowest quarter +${mean(by.slice(0, q)).toFixed(1)} h/week, highest +${mean(by.slice(-q)).toFixed(1)}`);
console.log(`floor  felt shortfall of the floor ${f0.toFixed(4)} -> ${f1.toFixed(4)} a person-day`);
console.log(`spend  homes spent ${want ? (100 * spent / want).toFixed(1) : 0}% of what they wanted above the floor last year (${Math.round(spent)} of ${Math.round(want)} tha)`);
console.log(`perf   a year of rest with the wants ${(ms / 1000).toFixed(1)} s`);
const fails = [];
if (!(R.hoursPerWeek > R0.hoursPerWeek)) fails.push('the town does not work more for its wants');
if (!(rho > 0.1)) fails.push(`the rise against want/need, Spearman ${rho.toFixed(2)}, not above 0.1`);
if (!(mean(by.slice(-q)) > mean(by.slice(0, q)))) fails.push('homes that want most do not add the most hours');
if (!(f1 <= f0 * 1.1)) fails.push('the floor is felt more with the wants');
if (!(spent > 0)) fails.push('nothing spent above the floor');
console.log(fails.length ? `FAIL ${fails.join('; ')}` : 'PASS money life: a home that wants more works more days for it');
process.exitCode = fails.length ? 1 : 0;
