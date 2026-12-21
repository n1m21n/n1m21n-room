import { dm } from '../pow.js';
// Getting to work and the household's own vehicles. Nobody here is given a car or a scooter: once a year every
// household weighs, for each of its workers, what each way to work would cost them over the year (the hours on the road
// at what their time is worth to them (timeWorthOf), plus fares or fuel, plus a vehicle's price over its life when
// they would have to buy one) and each takes the cheapest. A vehicle is bought on instalments only while what the home
// earns still covers its floor, rent and instalments (pay(), so the books balance), and kept till it wears out; the dearest model it can carry.
// The day (day.js) rides the way chosen; the road traffic (townlife.js, main.js makeTraffic) drives only these vehicles.
//   travelYear(T, pay, bills)      the yearly choice, from stepYear (town.js)
//   jobKm(T, p)                    km from home to work: a place in town, or a job in the city around
//   commuteOf(T, p)                hours one way, by the way they go
//   ridesUnderway(T, day, hour)    { now, stock }: the vehicles on the road in that hour, and all the town owns
import { rng, childSeed } from '../world/seed.js';
import { MODES, MODELS, WORK_DAYS, JOB_REACH, ACTIVE_W, LIVING, timeWorthOf, wantShareOf } from './kit.js';
import { workplaceOf, walkHours, homeOf, isPlan, WALK } from '../open/agents/reach.js';
import { archetypeOf } from './profile.js';
import { DAY } from './day.js';
import { rainOn } from '../world/sky.js';

// 34 W16 (space -> nature): a trip on foot or by cycle in the rain is felt the worse (weather is the most consistent
// pull on walking and cycling in the travel literature: Bocker, Dijst and Prillwitz 2013, Transport Reviews). The year's
// wet days (sky.js, the town's one sky) weigh the active part of a trip by RAIN_FELT more on those days.
export const RAIN_FELT = 1;
export function wetShare(T) {
  if (T._wet?.year === T.year) return T._wet.s;
  let n = 0; for (let d = 0; d < 365; d++) if (rainOn(T.seed, T.year, d)) n++;
  T._wet = { year: T.year, s: n / 365 }; return T._wet.s;
}

const walkKmh = () => WALK * 3.6;                  // read on use: reach.js loads travel.js before it sets WALK
const chunkOfKey = k => k ? k.split(':')[0].split(',').map(Number) : null;
const normal = r => Math.sqrt(-2 * dm.log(1 - r.f())) * dm.cos(2 * Math.PI * r.f());
// a driver at work is on a fare only part of the shift, the rest is waiting at the rank or at the kerb: a third (a shape)
export const FARE_SHARE = 0.3;
export const RIDES = new Set(['cycle', 'two', 'car']);           // the ways that are a vehicle of one's own

// the share of what a home earns that goes on getting about: urban India spends about 8.5% of its consumption on
// conveyance (MoSPI HCES 2023-24). A car is never the cheapest way to work: a home has one when all its travel, the car
// with it, still fits that share
export const CONVEY = 0.085;
// what a driver by trade is out in (one draw each, a shape): the black-and-yellow taxi, or a private cab of some kind
const CABS = { taxi: 3, hatch: 3, sedan: 3, van: 1, bus: 3 };   // what a driver's employer puts on the road: the town's buses are its drivers' shifts

// who goes out to work each working day
const commutes = (T, p) => { const a = archetypeOf(T, p); return a === 'worker' || a === 'night shift'; };

export function jobKm(T, p) {
  const wp = workplaceOf(T, p); if (wp?.home) return 0;
  if (wp?.chunk) {
    const h = T.hh.get(p.hh), home = isPlan(T) ? homeOf(T, p) : chunkOfKey(h?.home), hrs = walkHours(home, wp.chunk);
    if (hrs != null) return hrs * walkKmh();
  }
  // a job in the city around: where it is is the person's own (one draw per person and trade)
  return JOB_REACH.hours * MODES.bus.kmh * dm.exp(JOB_REACH.spread * normal(rng(childSeed(T.seed, `jobkm/${p.id}/${p.occ}`))));
}
const hoursBy = (mode, km) => mode === 'walk' ? km / walkKmh() : km / MODES[mode].kmh + (MODES[mode].wait || 0) + (MODES[mode].reach || 0) / walkKmh();
export function commuteOf(T, p) { const km = jobKm(T, p); return km ? hoursBy(p.mode || 'walk', km) : 0; }

// the hours a trip feels like: walking, cycling and waiting weigh ACTIVE_W times riding
const feltBy = (mode, km, wet = 0) => { const a = ACTIVE_W * (1 + RAIN_FELT * wet);
  return mode === 'walk' || mode === 'cycle' ? a * hoursBy(mode, km) : km / MODES[mode].kmh + a * ((MODES[mode].wait || 0) + (MODES[mode].reach || 0) / walkKmh()); };
// a year of going to work by `mode`, in tha: the felt hours at what their time is worth, fares or fuel, and the
// vehicle's yearly instalment (its price over its life)
function yearCost(mode, km, hourWorth, price = 0, wet = 0) {
  const trips = 2 * WORK_DAYS, m = MODES[mode] || {};
  return feltBy(mode, km, wet) * trips * hourWorth + km * trips * (m.perKm || 0) + (price ? price / m.life : 0);
}

export function travelYear(T, pay) {
  T.nextVeh ??= 0; const wet = wetShare(T);
  for (const h of T.hh.values()) {
    h.fleet = (h.fleet || []).filter(v => T.year - v.bought < MODES[v.mode].life);       // worn out: gone
    const ms = [...h.members].map(id => T.people[id]).filter(p => p.died == null && p.left == null);
    for (const p of ms) p.mode = null;
    let trav = 0; const out = (to, amt, why) => { trav += pay(T, h, to, amt, why); };   // 35 money r1: the year's travel, kept as next year's bill (h.trav)
    for (const v of h.fleet) out('ext:dealers', v.price / MODES[v.mode].life, 'vehicle');   // this year's instalment
    const free = new Set(h.fleet), earns = ms.reduce((s, p) => s + (p.earn ?? 0), 0);
    const floor = ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0) + (h.owns ? 0 : T.map.byKey.get(h.home)?.rent || 0);
    let spare = h.money < 0 ? 0 : earns - floor - (h.loanPay || 0) - h.fleet.reduce((s, v) => s + v.price / MODES[v.mode].life, 0);   // room for one more instalment (none while in debt: 35 money r1)
    const ws = ms.filter(p => commutes(T, p)).sort((a, b) => (b.earn ?? b.inc ?? 0) - (a.earn ?? a.inc ?? 0));
    let first = true;                                                                    // the home's car goes to its best-paid rider
    for (const p of ws) {
      const km = jobKm(T, p); if (!km) { p.mode = 'walk'; continue; }
      const wageH = timeWorthOf(p) * (p.earn || p.inc || 0) / (WORK_DAYS * (DAY.workLen[0] + DAY.workLen[1]) / 2);
      let best = { mode: 'walk', c: yearCost('walk', km, wageH, 0, wet) };
      const take = o => { if (o.c < best.c) best = o; };
      take({ mode: 'bus', c: yearCost('bus', km, wageH, 0, wet) });
      for (const mode of RIDES) {
        const own = [...free].find(v => v.mode === mode);
        if (own) { take({ mode, own, c: yearCost(mode, km, wageH, 0, wet) }); continue; }
        const ps = Object.entries(MODELS[mode]).sort((a, b) => a[1] - b[1]);
        if (spare >= ps[0][1] / MODES[mode].life) take({ mode, buy: ps, c: yearCost(mode, km, wageH, ps[0][1], wet) });   // judged at the cheapest model
      }
      if (first && best.mode !== 'walk') {
        first = false;
        const own = [...free].find(v => v.mode === 'car');
        if (own) best = { mode: 'car', own };
        else {
          const { life, perKm } = MODES.car, fuel = km * 2 * WORK_DAYS * perKm;
          const uses = floor + wantShareOf(T, ms) * Math.max(0, earns - floor);       // what the home spends in a year
          const room = Math.min(spare, CONVEY * uses - Math.max(trav, h.trav || 0) - fuel);   // last year's travel is still to be met
          const can = Object.entries(MODELS.car).filter(([, pr]) => pr / life <= room);
          if (can.length) best = { mode: 'car', buy: can.sort((a, b) => a[1] - b[1]) };
        }
      }
      p.mode = best.mode;
      let v = best.own;
      if (best.buy) {
        const life = MODES[best.mode].life, can = best.buy.filter(([, pr]) => pr / life <= spare), top = can[can.length - 1][1];
        const [model, price] = rng(childSeed(T.seed, `veh/${T.nextVeh}`)).pick(can.filter(([, pr]) => pr === top));   // the dearest it can carry; between equals, their taste
        v = { id: T.nextVeh++, mode: best.mode, model, price, bought: T.year }; h.fleet.push(v);
        out('ext:dealers', price / life, 'vehicle'); spare -= price / life;
      }
      if (v) { free.delete(v); v.rider = p.id; }
      const m = MODES[best.mode]; if (m?.perKm) out(best.mode === 'bus' ? 'ext:transit' : 'ext:fuel', km * 2 * WORK_DAYS * m.perKm, best.mode === 'bus' ? 'fares' : 'fuel');
    }
    h.trav = trav;
  }
}

// the vehicles out now: each ridden leg of the hour weighs its vehicle by the hours of it in the hour. `stock` is every
// vehicle the town owns (for an hour no one rides)
export function ridesUnderway(T, day, hour, dayOf) {
  const k = `${day}/${Math.round(hour * 4)}`; T._rides ??= new Map(); if (T._rides.has(k)) return T._rides.get(k);
  if (T._rides.size > 400) T._rides.clear();
  const a = hour - 0.5, b = hour + 0.5, now = new Map(), stock = [];
  for (const h of T.hh.values()) for (const v of h.fleet || []) {
    stock.push(v);
    const p = T.people[v.rider]; if (!p || p.died != null || p.left != null || p.mode !== v.mode) continue;
    for (const s of dayOf(T, p, day)) if (s.mode === v.mode) { const w = Math.max(0, Math.min(b, s.t1) - Math.max(a, s.t0)); if (w > 0) now.set(v, (now.get(v) || 0) + w); }
  }
  // a driver's trade is the road: while they are at work they are out in the car of the job (a taxi or a private cab), which is the
  // employer's, not the household's: it is on the road only for those hours and is not part of any kerb's stock
  T._jobCars ??= new Map(); T._drivers ??= { year: -1, list: [] };
  if (T._drivers.year !== T.year) T._drivers = { year: T.year, list: Object.values(T.people).filter(p => p.occ === 'driver') };
  for (const p of T._drivers.list) {
    if (p.died != null || p.left != null) continue;
    for (const s of dayOf(T, p, day)) if (s.act === 'work' || s.act === 'night shift') {
      const w = Math.max(0, Math.min(b, s.t1) - Math.max(a, s.t0)); if (w <= 0) continue;
      if (rng(childSeed(T.seed, `fare/${p.id}/${day}/${Math.round(hour * 4)}`)).f() >= FARE_SHARE) continue;   // waiting for a fare this quarter hour
      let v = T._jobCars.get(p.id); if (!v) T._jobCars.set(p.id, v = { id: `job${p.id}`, mode: 'car', model: rng(childSeed(T.seed, `cab/${p.id}`)).weighted(CABS), price: 0, bought: 0, rider: p.id, job: true });
      now.set(v, (now.get(v) || 0) + w);
    }
  }
  const out = { now: [...now].map(([v, w]) => ({ v, w })), stock };
  T._rides.set(k, out); return out;
}

// every vehicle the town's households own now, [{ v, w: 1 }]: what a kerb or a lot can hold (no clock: the parked
// cars are planned inside the people's own day, so who is out this hour cannot be asked from there)
export function fleetOf(T) {
  if (T._fleet?.year === T.year) return T._fleet.list;
  const list = [...T.hh.values()].flatMap(h => (h.fleet || []).map(v => ({ v, w: 1 })));
  T._fleet = { year: T.year, list }; return list;
}
