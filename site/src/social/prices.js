import { pw } from '../pow.js';
// The town's price book. No price here is copied from a country or a survey: each one is the work it takes to make the
// thing (econ/goods.js: what the recipes cost in labour), paid at the town's day pay, with the town's own soil, woods,
// land and bank drawn from its seed. What a household does with money (how much it keeps back, hands in, spends on
// wants or pays off its debt) is its own people's temper.
//   openBook(seed)          set every price below for this town (town.js: makeTown, stepYear)
//   wantShareOf(T, ms)      the share of its pay a home would spend above the floor
//   bufferOf(T, ms)         the part of a year's bills it keeps in hand
//   repayShareOf(T, ms)     how much of what it has left over its floor it puts to a debt
//   contribOf(p)            the share of a wage an earner hands to the home
//   timeWorthOf(p)          what an hour on the road is worth to them, as a share of their wage
import { rng, childSeed } from '../world/seed.js';
import { G, gid, HOUSE, KCAL, labourCost } from './econ/goods.js';

export const PAY_DAY = 75;                                             // the coin's size: a day of plain work is 75 tha
// a six-day week less the town's thirteen holidays
export const CALENDAR = { days: 365, restDays: 52, holidays: 13 };
export const WORK_DAYS = CALENDAR.days - CALENDAR.restDays - CALENDAR.holidays;
const YEAR_PAY = PAY_DAY * WORK_DAYS;
const days = d => Math.round(d * PAY_DAY);                             // tha for d days of plain work
export const tha = days;
const COST = labourCost();                                             // tenth-days of work in a unit of each good
const daysOf = (name, units) => COST[gid[name]] * units / 10;

// what a head eats and burns in a year. The town's diet by energy is the one its households stock (econ.js targets):
// grain, a fifth fish, a tenth fruit. The floor is the cheapest way to be fed (grain), a share of a hearth's wood
// (10 kg a week), cloth that lasts two years (two held) and its share of pots
const DIET = { grain: 0.7, fish: 0.2, fruit: 0.1 };
const BARE = { grain: 1 };
const HEARTH = 3;                                                      // heads round one fire
const weeksLife = n => G[gid[n]].life;
const dietDays = mix => Object.entries(mix).reduce((s, [n, share]) => s + daysOf(n, share * KCAL.adult * 52 / G[gid[n]].kcal), 0);

// building: the work in the one-room house of goods.js HOUSE (about 12 m2 by its brick count), so a floor of any size
// costs its share; a home stands about fifty years
const HOUSE_M2 = 12, BUILT_YEARS = 50;
const HOUSE_DAYS = HOUSE.reduce((s, p) => s + p.L + p.inL.reduce((t, [g, q]) => t + COST[g] * q, 0), 0) / 10;
const buildPrice = m2 => days(HOUSE_DAYS * m2 / HOUSE_M2);

// trades: years of learning past fifteen, and how far one worker's pay sits from another's in it. A trade pays plain
// work plus what it takes to make the years of learning it worth while: each year not earning has to pay back at the
// bank's rate, plus the risk that the year is wasted (one learner in thirty drops out)
const DROPOUT = 1 / 30;
const TRADES = {
  labourer: { edu: 0, share: 0.9, learn: 0, spread: 0.18, formal: false },
  domestic: { edu: 0, share: 0.5, learn: 0, spread: 0.2, formal: false },
  vendor: { edu: 0, share: 0.7, learn: 0, spread: 0.3, formal: false },
  driver: { edu: 0, share: 0.9, learn: 1, spread: 0.2, formal: false },
  guard: { edu: 0, share: 0.5, learn: 1, spread: 0.15, formal: false },
  cook: { edu: 0, share: 0.6, learn: 1, spread: 0.2, formal: false },
  tailor: { edu: 1, share: 0.35, learn: 4, spread: 0.2, formal: false },
  mechanic: { edu: 1, share: 0.6, learn: 5, spread: 0.22, formal: false },
  staff: { edu: 1, share: 1, learn: 3, spread: 0.18, formal: false },                   // works in a shop in town
  factory: { edu: 1, share: 1.6, learn: 4, spread: 0.17, formal: true, until: 1995 },   // the old works, gone by the mid 90s
  clerk: { edu: 1, share: 0.6, learn: 5, spread: 0.2, formal: true },
  electrician: { edu: 1, share: 0.4, learn: 5, spread: 0.2, formal: false },
  sales: { edu: 1, share: 0.6, learn: 3, spread: 0.23, formal: false },
  police: { edu: 1, share: 0.25, learn: 6, spread: 0.18, formal: true },
  teacher: { edu: 2, share: 0.6, learn: 8, spread: 0.22, formal: true },
  nurse: { edu: 2, share: 0.55, learn: 8, spread: 0.2, formal: true },
  accountant: { edu: 2, share: 0.5, learn: 10, spread: 0.25, formal: true },
  artist: { edu: 2, share: 0.3, learn: 7, spread: 0.6, formal: false },                 // musicians, designers, film crew: wide spread
  engineer: { edu: 3, share: 0.6, learn: 12, spread: 0.3, formal: true },
  software: { edu: 2, share: 0.7, learn: 11, spread: 0.4, formal: true, from: 1995 },
  doctor: { edu: 3, share: 0.25, learn: 15, spread: 0.4, formal: false },
  lawyer: { edu: 3, share: 0.2, learn: 14, spread: 0.4, formal: false },
};
// occupations: edu needed (0 none, 1 school, 2 college, 3 professional), income range a year, formal = pension,
// from = first year it exists here, share = how many such jobs the city offers
export const OCCUPATIONS = Object.fromEntries(Object.entries(TRADES).map(([k, t]) => [k, { ...t, inc: [0, 0] }]));

// shops sit in a street shop site, home kinds run from the flat. A trade is only taken up if it can keep its keeper:
// its takings, at its margin, pay the rent and the keeper's year (a home trade is half a year's work). fit = days of
// work to fit it out; it also starts with eight weeks of stock. perK = how many 1000 people keep busy
const SHOPS = {
  grocery: { site: true, margin: 0.2, perK: 10, fit: 400 },
  kiosk: { site: true, margin: 0.24, perK: 8, fit: 100 },
  clothes: { site: true, margin: 0.26, perK: 5, fit: 500 },
  cafe: { site: true, margin: 0.26, perK: 7, fit: 700 },
  records: { site: true, margin: 0.3, perK: 2, fit: 250 },
  kitchen: { site: false, margin: 0.35, perK: 5, fit: 40 },
  tuition: { site: false, margin: 0.7, edu: 2, perK: 6, fit: 10 },
  tailoring: { site: false, margin: 0.45, occ: 'tailor', perK: 4, fit: 40 },
};
const STOCK_WEEKS = 8;
export const BUSINESSES = Object.fromEntries(Object.entries(SHOPS).map(([k, s]) => [k, { ...s, capital: 0, rev: 0 }]));

// homes by kind: floor area; the price is the building plus its share of a plot, the rent what the bank would have paid
// on that money plus the building wearing out
const FLATS = { study: { cap: 2, m2: 25 }, '1bhk': { cap: 4, m2: 40 }, '2bhk': { cap: 6, m2: 60 }, '3bhk': { cap: 8, m2: 90 } };
const PLOT_M2 = 60;                                                    // the floor one plot's land is shared by
export const HOME = Object.fromEntries(Object.entries(FLATS).map(([k, f]) => [k, { cap: f.cap, rent: 0, price: 0 }]));
export const PLOT = { price: 0, house: 0, shop: 0, years: 1 };
const HOUSE_FLOOR = 70, SHOP_FLOOR = 45;                               // m2 of an outskirts house and of a shop
export const LOAN = { down: 0.2, rate: 0, years: 20 };

// the floor a head cannot live under; child = what a child eats against a grown person
export const LIVING = { floor: 0, child: KCAL.child / KCAL.adult };
export let FOOD = 0;                                                   // a head's food for a year, on the town's diet
export let FOOD_SHARE = 0;                                             // the food part of the floor: cut that far and a home goes hungry
export let SITE_RENT = 0;                                              // a street shop's rent a year
export let PENSION = 0;                                                // the share of the last wage a formal job's pension pays

// vehicles: a vehicle costs the work in its weight of made metal (goods.js tool), fuel the work in the wood of the same
// heat, with a half again for refining; a bus's fuel and driver are split among its riders
const KG = { bicycle: 15, scooter: 110, motorbike: 130, kei: 750, hatch: 950, van: 1200, sedan: 1300, suv: 1600 };
const FUEL = { mjPerLitre: 34, mjPerKgWood: 16, refine: 1.5, two: 0.022, car: 0.065, bus: 0.35, riders: 25, kmDay: 150 };
export const MODELS = { cycle: { bicycle: 0 }, two: { scooter: 0, motorbike: 0 }, car: { kei: 0, hatch: 0, van: 0, sedan: 0, suv: 0 } };
// getting to work (travel.js). kmh: door to door in the town's traffic; wait: hours at the stop; reach: km walked to
// the stop and from it; life: years a vehicle lasts; load: kg of shopping one trip brings home
export const MODES = {
  bus: { kmh: 14, wait: 0.15, reach: 0.9, perKm: 0 },
  cycle: { kmh: 11, perKm: 0, life: 8, load: 25 },
  two: { kmh: 22, perKm: 0, life: 10, load: 30 },
  car: { kmh: 18, perKm: 0, life: 12, load: 100 },
};

// the housing market. vacancy: a home stands empty about two months between tenancies of about three years; a free home
// is looked at about once a month. origin: what a newcomer made where they came from, as a share of town pay (the town's
// own countryside, drawn from its seed)
const EMPTY_MONTHS = 2, STAY_MONTHS = 36;
export const HOUSING = { vacancy: EMPTY_MONTHS / STAY_MONTHS, adjust: 0.8, origin: 0, tries: 12 };

// a formal job holds a part of each wage back over the working years and pays it out over the years left
const OLD = { held: 0.25, workYears: 38, restYears: 17 };

let opened = null;
export function openBook(seed) {
  if (opened === seed) return;
  opened = seed;
  const r = rng(childSeed(seed, 'prices'));
  const soil = r.range(0.85, 1.15), woods = r.range(0.85, 1.15);       // work a kilo of food, of wood, takes here
  LOAN.rate = +r.range(0.05, 0.07).toFixed(3);
  PLOT.price = days(r.range(500, 800));                                // a plot of the town's land
  HOUSING.origin = +r.range(0.45, 0.65).toFixed(2);

  const bare = dietDays(BARE) * soil;
  const warm = daysOf('firewood', 52) * woods / HEARTH + daysOf('cloth', 52 / weeksLife('cloth') * 2)
    + daysOf('pot', (2 + Math.floor(HEARTH / 3)) * 52 / weeksLife('pot')) / HEARTH;
  FOOD = days(dietDays(DIET) * soil);
  LIVING.floor = days(bare + warm);
  FOOD_SHARE = bare / (bare + warm);

  for (const [k, t] of Object.entries(TRADES)) {
    const mid = YEAR_PAY * pw(1 + LOAN.rate + DROPOUT, t.learn);
    OCCUPATIONS[k].inc = [Math.round(mid * (1 - t.spread)), Math.round(mid * (1 + t.spread))];
  }
  const worn = 1 / BUILT_YEARS;
  for (const [k, f] of Object.entries(FLATS)) {
    HOME[k].price = buildPrice(f.m2) + Math.round(PLOT.price * f.m2 / PLOT_M2);
    HOME[k].rent = Math.round(HOME[k].price * (LOAN.rate + worn));
  }
  PLOT.house = buildPrice(HOUSE_FLOOR); PLOT.shop = buildPrice(SHOP_FLOOR);
  SITE_RENT = Math.round((PLOT.shop + PLOT.price) * (LOAN.rate + worn));

  const keeper = YEAR_PAY * pw(1 + LOAN.rate + DROPOUT, TRADES.staff.learn);
  for (const [k, s] of Object.entries(SHOPS)) {
    const rev = (s.site ? SITE_RENT + keeper : keeper / 2) / s.margin;
    BUSINESSES[k].rev = Math.round(rev);
    BUSINESSES[k].capital = days(s.fit) + Math.round(rev * (1 - s.margin) * STOCK_WEEKS / 52);
  }

  const kgMetal = daysOf('tool', 1) / (G[gid.tool].g / 1000);          // days of work in a kilo of made metal
  for (const kinds of Object.values(MODELS)) for (const m of Object.keys(kinds)) kinds[m] = days(KG[m] * kgMetal);
  const wood = daysOf('firewood', 1) * woods / (G[gid.firewood].g / 1000);
  const litre = PAY_DAY * wood * FUEL.mjPerLitre / FUEL.mjPerKgWood * FUEL.refine;
  MODES.two.perKm = +(FUEL.two * litre).toFixed(3);
  MODES.car.perKm = +(FUEL.car * litre).toFixed(3);
  MODES.bus.perKm = +((FUEL.bus * litre + PAY_DAY / FUEL.kmDay) / FUEL.riders).toFixed(3);

  PENSION = +(OLD.held * OLD.workYears / OLD.restYears).toFixed(2);
}
openBook(0);                                                           // a book to read before any town is made

// ------------------------------------------------------------------------------------------------ a home's own temper
// a trait over the grown people of a home (0.5 where there are none to ask)
const grown = (T, ms, k) => { let s = 0, n = 0; for (const p of ms) if (p.traits && T.year - p.born >= 18) { s += p.traits[k]; n++; } return n ? s / n : 0.5; };
// what temper does to money: each runs from `least` (the trait at 0) over `span` more (at 1)
export const TEMPER = {
  wants: { least: 0.2, span: 0.4 },                                    // ambition: wants more above the floor
  buffer: { least: 2, span: 4 },                                       // worry: weeks of bills kept in hand
  repay: { least: 0.5, span: 0.5 },                                    // care: of what is left over the floor, put to a debt
  contrib: { least: 0.55, span: 0.4 },                                 // warmth: of a wage handed to the home
  time: { least: 0.3, span: 0.4 },                                     // ambition: an hour on the road, against an hour's wage
};
const by = (k, v) => TEMPER[k].least + TEMPER[k].span * v;
export const wantShareOf = (T, ms) => by('wants', grown(T, ms, 'amb'));
export const bufferOf = (T, ms) => by('buffer', grown(T, ms, 'N')) / 52;
export const repayShareOf = (T, ms) => by('repay', grown(T, ms, 'C'));
export const contribOf = p => by('contrib', p.traits?.A ?? 0.5);
export const timeWorthOf = p => by('time', p.traits?.amb ?? 0.5);
// what a home puts to its debt this year: its share of what its pay leaves once it has eaten (the food part of its
// bills is not touched), never more than it owes
export const debtDue = (T, h, ms, fullPay, bills) => Math.min(Math.max(0, -h.money), repayShareOf(T, ms) * Math.max(0, fullPay - FOOD_SHARE * bills));
