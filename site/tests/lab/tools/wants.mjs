// Wants census (plan 31, owner directive 2026-12-08): what do the agents want, ranked.
// Every measured drive in one unit: felt cost per person-day = deficit² (L2, deficit capped at 1 = fully deprived), averaged over everyone in the town.
// The top row is what we build next, end to end. Drives no sim measures yet are listed as "not measured".
//   node tests/lab/tools/wants.mjs [seed]
import { makeTown, stepYear } from '../../../src/social/town.js';
import { attachEcon, econYear } from '../../../src/social/econ/econ.js';
import { makeTownPlan } from '../../../src/world/townplan.js';
import { attachSpatial } from '../../../src/social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../../../src/social/econ/city_services.js';
import { foundYear } from '../../../src/open/agents/found.js';
import { NOW_YEAR, START_YEAR, LIVING, LOAN } from '../../../src/social/kit.js';
import { isHere } from '../../../src/social/town.js';
import { restDays } from '../../../src/open/agents/together.js';
import { onPlan } from '../../../src/open/agents/reach.js';
import { meetRounds, boothRounds } from '../../../src/open/agents/meet.js';
import { DRIVE_WEIGHTS } from '../../../src/sim/reward.js';
import { YEAR } from '../../../src/world/events.js';

const seed = process.argv[2] || 'econ-1';
const plan = makeTownPlan(seed);
const T = makeTown({ seed, until: START_YEAR });
const E = attachEcon(T);
attachSpatial(E, T, plan);
attachCityServices(E, plan);
const LAST = 5, acc = { hunger: 0, cold: 0, sick: 0, roof: 0 };
while (T.year < NOW_YEAR) {
  stepYear(T); econYear(E, T); stepCityServices(E, T); if (process.env.FOUND !== "0") foundYear(E, T, plan);
  if (T.year > NOW_YEAR - LAST) {
    const r = E.rows.at(-1), Hs = [...E.H.values()], ppl = Hs.reduce((s, H) => s + H.m, 0) || 1;
    acc.hunger += r.felt.hunger / LAST; acc.cold += r.felt.cold / LAST;
    // a roof is a real door: the home the household lives in (owned, rented or built), not only a house of its own
    const roofed = id => { const h = T.hh.get(id); return !!(h && T.map.byKey.get(h.home)); };
    acc.roof += [...E.H].reduce((s, [id, H]) => s + (roofed(id) || H.house ? 0 : H.m), 0) / ppl / LAST;   // deficit 1 without one
    const W = E.services.wards, pop = W.reduce((s, w) => s + w.pop, 0);
    acc.sick += W.reduce((s, w) => s + w.disease * w.pop, 0) / pop / LAST;            // deficit 1 while sick
  }
}
// money: can the household meet this year's needs (the town's own floor of living, rent, the loan due) from what its
// members earn plus what it holds? deficit = the share it falls short, felt by everyone in it
let mC = 0, mN = 0, mPoor = 0;
for (const h of T.hh.values()) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) continue;
  const need = ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0)
    + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
  const have = ms.reduce((s, p) => s + (p.inc || 0) + Math.max(0, p.money), 0) + Math.max(0, h.money);
  const d = Math.max(0, 1 - have / need); mC += d * d * ms.length; mN += ms.length; mPoor += d > 0 ? ms.length : 0;
}
// the daily agents live on the plan: their homes are their lots, their shops the ones the agents opened (PLAN=0: the old street town)
if (process.env.PLAN !== '0' && process.env.FOUND !== '0' && process.env.MEET !== '0') { meetRounds(E, T, plan); if (process.env.BOOTH !== '0') boothRounds(E, T, plan); }
if (process.env.PLAN !== '0') onPlan(T, E, plan);
const R = restDays(T, { years: 5, from: -4 * YEAR });
const f = R.felt, per = (x, n) => (n ? x / n : 0);
const rows = [
  ['food (enough to eat)', 'econ: kcal short / need', acc.hunger, DRIVE_WEIGHTS.hunger, 1],
  ['food at home (larder)', 'together: stock vs a trip', per(f.larder, f.hd), DRIVE_WEIGHTS.hunger, 1],
  ['warmth (fuel, cloth, rain)', 'econ: cold 0 / .5 / 1 + together: rain on whoever went out (step 17)', acc.cold + (R.felt.pd ? R.felt.chill / R.felt.pd : 0), null, 1],
  ['shelter (a roof)', 'town: household has no home door', acc.roof, null, 1],
  ['health (not sick)', 'services: ward disease', acc.sick, null, 1],
  ['money (meets the year\'s needs)', 'town: earnings + savings vs floor, rent, loan', per(mC, mN), null, 1],
  ['rest (body strain)', 'together: strain / week hours', per(f.energy, f.wd), DRIVE_WEIGHTS.energy, R.workers / R.people],
  ['belonging (friends, kin)', 'together: days since met / 14', per(f.social, f.pd), DRIVE_WEIGHTS.social, 1],
  ['fun (a good time out, or company)', 'together: days since a good time / PLAY.daysToBored', per(f.play, f.pd), DRIVE_WEIGHTS.fun, 1],
].map(([want, from, c, w, share]) => ({ want, from, cost: c * share, w, felt: c * share * (w ?? 1) }));
rows.sort((a, b) => b.felt - a.felt);
const total = rows.reduce((s, r) => s + r.felt, 0);
console.log(`Wants census, seed ${seed}, year ${T.year}: ${R.people} adults, ${R.workers} workers, ${E.H.size} households`);
console.log('rank | want | felt cost/person-day | weight | share of all felt | measured by');
rows.forEach((r, i) => console.log(`${i + 1} | ${r.want} | ${r.cost.toFixed(4)} | ${r.w ?? '- (1)'} | ${(100 * r.felt / total).toFixed(1)}% | ${r.from}`));
console.log(`fully deprived, share of person-days: lonely ${(100*per(f.lonely,f.pd)).toFixed(1)}% of adults, spent (strain ≥ a week) ${(100*per(f.spent,f.wd)).toFixed(1)}% of workers`);
const lt = f.len.reduce((a, b) => a + (b || 0), 0);
console.log(`short of money: ${(100 * per(mPoor, mN)).toFixed(1)}% of people`);
console.log('how long workers chose to work (h: share of worker-days): ' + f.len.map((c, h) => c ? `${h}h ${(100 * c / lt).toFixed(0)}%` : '').filter(Boolean).join(' · '));
console.log('not measured: safety, status/respect, hygiene, bladder, focus/mastery, meaning, autonomy, movement (getting places)');
const fd = plan.founded || [], byUse = {}; for (const q of fd) { const u = q.use ?? 'closed'; byUse[u] = (byUse[u] || 0) + 1; }
if (R.felt.iw) console.log(`ill worker-days: ${R.felt.iw}, worked on ${(100 * R.felt.iwk / R.felt.iw).toFixed(1)}% of them (an ill body pays for work at its limit, clinic.js)`);
if (R.felt.pd) console.log(`visits to a tie's home (step 16): ${(7 * R.felt.vis / R.felt.pd).toFixed(2)} a week per adult, found them in ${(100 * R.felt.visIn / Math.max(1, R.felt.vis)).toFixed(1)}%`);
if (R.felt.pd) { const w = x => (7 * x / R.felt.pd).toFixed(2); console.log(`phone and post (step 16): ${(plan.booths || []).length} booths kept; rings ${w(R.felt.ring)} a week per adult (picked up ${(100 * R.felt.ringUp / Math.max(1, R.felt.ring)).toFixed(0)}%), talks ${w(R.felt.talk)}, letters written ${w(R.felt.wrote)}, read ${w(R.felt.read)}; word of mouth ${w(R.felt.heard)} hearings, notice board ${w(R.felt.board)} reads`); }
if (R.felt.wetN && R.felt.dryN) { const wo = R.felt.wetOut / R.felt.wetN, dz = R.felt.dryOut / R.felt.dryN;
  console.log(`rain (step 17): ${(100 * R.felt.wetN / (R.felt.wetN + R.felt.dryN)).toFixed(0)}% of person-days wet; out to a place ${(100 * wo).toFixed(1)}% on wet days vs ${(100 * dz).toFixed(1)}% on dry (${(100 * (wo / dz - 1)).toFixed(0)}%); under an umbrella ${(100 * R.felt.umbOut / Math.max(1, R.felt.wetAll)).toFixed(0)}% of those out in rain; ${(R.umbrellas || []).length} umbrellas owned, ${R.felt.umbs} bought this year; rain chill ${(R.felt.chill / R.felt.pd).toFixed(4)} a person-day`); }
if (R.felt.sv) console.log(`shop trips that found the shop open: ${(100 * R.felt.op / R.felt.sv).toFixed(1)}% (a shop is open on its keepers' days; a shopper may walk on to another); got what they came for: ${(100 * R.felt.so / R.felt.sv).toFixed(1)}%`);
if (R.H?.length) { const by = {}; for (const h of R.H) by[h.load] = (by[h.load] || 0) + 1; console.log(`what a shopping trip brings home (kg: households): ${Object.entries(by).map(([k, v]) => `${k} kg ${v}`).join(' · ')}`); }
if (R.shelf?.size) { const S = [...R.shelf.values()], sold = S.reduce((t, s) => t + s.sold, 0), asked = S.reduce((t, s) => t + s.asked, 0); console.log(`shop shelves (real stock, step 15): ${S.length} shops, ${(100 * sold / Math.max(1, asked)).toFixed(1)}% of the kg asked for was on the shelf; kg on the shelves at the end: ${Math.round(S.reduce((t, s) => t + s.kg, 0))}`); }
console.log(`founded by the agents: ${fd.length ? Object.entries(byUse).map(([u, n]) => `${u} ${n}`).join(' · ') + ` (first ${fd[0].year}, last ${fd.at(-1).year})` : 'nothing'}`);
const sell = plan.lots.filter(L => L.founded && L.use === 'grocer'), homes = [...E.H.values()].filter(H => H.lot);
const walk = homes.map(H => Math.min(...sell.map(L => Math.hypot(L.x - H.lot.x, L.z - H.lot.z)))).sort((a, b) => a - b);
const trips = R.H.map(h => h.trip).filter(Boolean).sort((a, b) => a - b);
console.log(`daily shopping walk (there and back, by the streets): median ${trips.length ? (60 * trips[trips.length >> 1]).toFixed(1) : '-'} min, worst ${trips.length ? (60 * trips.at(-1)).toFixed(1) : '-'} min, ${R.H.length - trips.length} households with no shop reached`);
console.log(`food sellers standing: ${sell.length} for ${Math.round(plan.lots.filter(L => L.era <= T.year).reduce((s, L) => s + L.people, 0))} people; home to the nearest, straight line: median ${Math.round(walk[walk.length >> 1])} m, worst ${Math.round(walk.at(-1))} m`);
