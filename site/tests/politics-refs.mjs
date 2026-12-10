// 35 politics r1: the ward rate against what real towns collect, and its edges. Node only, exit 1 on failure.
//   ref    property tax a head a year, smaller municipal corporations FY 2022-23 (City Finance Portal, MoHUA, as tabled
//          by IMPRI, "Measuring Municipal Fiscal Health: FER and Property Tax"): Jaipur 189, Ujjain 344, Agra 404,
//          Varanasi 571 rupees; metros Hyderabad 1,461, Ahmedabad 2,128. Ours is the council office and the kept places
//          over the town's people (council.js wardRates), in rupees (1 tha = Rs 10, kit.js). Nothing is tuned to it.
//   open   the office is open on the share of days the town's rate paid for, and that share follows the slider
//   edges  no plan, a ward with no people, a town that paid nothing
//   node tests/politics-refs.mjs
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { townRest } = await import('../src/open/agents/together.js');
const C = await import('../src/open/agents/council.js');
const fails = [], RS = 10, BAND = [189, 571], seed = 'n1m21n', world = toSeed(seed);
const P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const R = C.wardRates(T); townRest(T);
let keep = 0, town = 0, pop = 0; for (const r of R.values()) { keep += r.keep; town += r.town; pop += r.pop; }
const head = RS * (keep + town) / pop;
console.log(`office   ${Math.round(C.councilKeep(T))} tha a year (rent and ${'15 clerks, 6 officers, 4 peons'})`);
console.log(`rate     Rs ${head.toFixed(0)} a head a year over ${Math.round(pop)} people (places Rs ${(RS * keep / pop).toFixed(0)}, office Rs ${(RS * town / pop).toFixed(0)}); small cities FY 2022-23 Rs ${BAND[0]}-${BAND[1]}, metros 1,461-2,128`);
if (head < BAND[0] || head > BAND[1]) fails.push(`rate a head Rs ${head.toFixed(0)} outside the small-city band ${BAND.join('-')}`);
const f = C.officeFunded(T); let open = 0; for (let d = 0; d < 365; d++) open += C.officeOpen(T, d) ? 1 : 0;
console.log(`office   the town paid ${(100 * f).toFixed(1)}% of its rate; the counter open ${open} of 365 days`);
if (Math.abs(open / 365 - f) > 0.05) fails.push(`open days ${open} do not follow the paid share ${f.toFixed(3)}`);
// collection against demand: Karnal Municipal Corporation collected Rs 11.73 crore of a Rs 25 crore demand in 2024-25
// (The Tribune), 47%. Homes put the rate off unless they mean to pay (council.js willOf), and what the ward and the office
// did last year feeds this year's will: run the year again on last year's shares until it settles
const KARNAL = 11.73 / 25, run = [T._plan.townFunded];
for (let k = 0; k < 3; k++) { delete T._rest; townRest(T); run.push(T._plan.townFunded); }
console.log(`collect  year on year ${run.map(x => (100 * x).toFixed(0) + '%').join(' -> ')} of the rate due; Karnal 2024-25 ${(100 * KARNAL).toFixed(0)}%`);
const last = run[run.length - 1];
if (Math.abs(last - run[run.length - 2]) > 0.05) fails.push(`collection has not settled: ${run.map(x => x.toFixed(2)).join(', ')}`);
if (Math.abs(last - KARNAL) > 0.15) fails.push(`collection ${(100 * last).toFixed(0)}% is not within 15 points of Karnal's 47%`);
console.log(`counter  "${C.officeDay(T, [...R.keys()][0], 0)}"`);
// 35 politics r2: the notice board at the office door
const st = C.councilStands(T), nl = C.noticeLines(T, 0);
console.log(`board    ${st.length} at the office door:\n           ${nl.map(l => l[1]).join('\n           ')}`);
if (!st.length) fails.push('no notice board at the council office');
if (!nl.some(l => /General body/.test(l[1])) || !nl.some(l => /Rate this year/.test(l[1]))) fails.push('the notices miss the rate or the meeting');
// edges
const keepT = T._plan.townFunded; T._plan.townFunded = 0;
let shut = 0; for (let d = 0; d < 365; d++) shut += C.officeOpen(T, d) ? 0 : 1;
if (shut !== 365) fails.push(`a town that paid nothing still opens ${365 - shut} days`);
if (!/Nobody at the window/.test(C.officeDay(T, 1, 3))) fails.push('a shut day does not say why');
// r3 edges: a will is a share of days at any extreme; with nothing paid it bottoms out, it never goes below 0 or above 1
const h0 = [...T.hh.values()].find(h => h.members.size), ms0 = [...h0.members].map(i => T.people[i]);
const lowW = C.willOf(T, h0, ms0.map(q => ({ ...q, traits: { ...q.traits, C: 0 } })));
const keepF = T._plan.funded; T._plan.funded = new Map([...keepF].map(([w]) => [w, 1])); T._plan.townFunded = 1;
const hiW = C.willOf(T, h0, ms0.map(q => ({ ...q, traits: { ...q.traits, C: 1 } })));
T._plan.funded = keepF; T._plan.townFunded = 0;
const zeroW = C.willOf(T, h0, ms0.map(q => ({ ...q, traits: { ...q.traits, C: 0 } })));
console.log(`will     a careless home in a town that paid nothing ${zeroW.toFixed(2)}, careless here ${lowW.toFixed(2)}, dutiful in a town that paid all ${hiW.toFixed(2)}`);
if (!(zeroW >= 0 && hiW <= 1 && zeroW <= lowW && lowW < hiW)) fails.push('will is not a share that rises with duty and with what the town paid');
if (C.willOf(T, h0, []) < 0) fails.push('a home with nobody grown has a negative will');
T._plan.townFunded = keepT;
// nobody let off: no write-off line, nothing on next year's rate; a write-off bigger than the office: the rate carries it all
const keepR = T._plan.relief; T._plan.relief = { year: T.year - 1, sum: 0, homes: 0, wards: new Map() };
if (C.reliefLine(T) !== null) fails.push('a year with nobody let off prints a write-off');
const base = [...C.wardRates(T).values()].reduce((s, r) => s + r.town, 0);
T._plan.relief = { year: T.year - 1, sum: 10 * C.councilKeep(T), homes: 99, wards: new Map([[1, 99]]) };
const big = [...C.wardRates(T).values()].reduce((s, r) => s + r.town, 0);
if (!(Math.abs(big - base - 10 * C.councilKeep(T)) < 1)) fails.push(`a write-off of ten offices' keep is not all on next year's rate (${Math.round(big - base)})`);
T._plan.relief = keepR;
if (C.councilKeep({}) !== 0 || C.wardRates({}).size !== 0) fails.push('off the plan the office still costs');
for (const [w, r] of R) if (!(r.pop > 0) && r.perHead !== 0) fails.push(`ward ${w} with nobody has a rate`);
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS politics refs: the rate a head lands in the small-city band, the office opens on the days its rate paid for');
process.exit(fails.length ? 1 : 0);
