// The town's life kit: every rate and price the year step uses, in one place with where it comes from.
// Money is in the nation's own currency (see names.js; "tha" for the default nation), constant 2026 value, no inflation,
// so a 1970 wage and a 2026 wage compare directly. Rates are world-urban middle-income figures, not any one country.
// Era values are knots over the year, interpolated (eraOf). [lit] = rough public figure, [knob] = tuned by the tests.

export const START_YEAR = 1966, NOW_YEAR = 2026;
// step 13 (31 T6): no target size. The town is as big as its room lets it be: the jobs are the city's around it (far
// more than a 300-person ward fills), so newcomers come while a home stands free that pays them better than home
// does, rents move with how many homes stand empty, and a builder builds when homes are worth more than they cost
//   vacancy  the natural vacancy rate: rents hold still at it  [lit] Rosen & Smith 1983 AER (US cities, about 5-7%)
//   adjust   rent change a year per point of vacancy off it   [lit, check] Rosen & Smith 1983: about 0.6-1% a point
//   origin   what a newcomer earned where they came from, as a share of the town's pay for the same work
//            [lit] NSS 68th round 2011-12: rural MPCE Rs 1430 / urban Rs 2630 = 0.54
//   tries    a free home is shown about once a month: up to 12 would-be movers a year look at it  [tool]
export const HOUSING = { vacancy: 0.06, adjust: 0.8, origin: 0.54, tries: 12 };

// era knots: year -> value, linear between
export const ERA = {
  tfr: { 1966: 3.6, 1985: 2.6, 2000: 2.1, 2015: 1.8, 2026: 1.65 },       // [lit] world urban middle-income TFR trend (UN WPP shape)
  marryF: { 1966: 21, 1990: 24, 2026: 28 },                             // [lit] mean age at first marriage, women (world urban)
  marryM: { 1966: 24, 1990: 26.5, 2026: 30 },                           // [lit] men
  inter: { 1966: 0.15, 2000: 0.25, 2026: 0.35 },                        // [knob] share of marriages across home regions
  joint: { 1966: 0.55, 2000: 0.4, 2026: 0.22 },                         // [knob] a new couple first lives with a parent's household
  divorce: { 1966: 0.002, 2000: 0.006, 2026: 0.009 },                   // [lit] yearly per couple (crude ~2 per 1000 people)
  mort: { 1966: 1.7, 2000: 1.25, 2026: 1.0 },                           // [lit] adult mortality multiplier vs today
  infant: { 1966: 0.04, 2000: 0.015, 2026: 0.006 },                     // [lit] urban infant mortality (per birth, first year)
  college: { 1966: 0.15, 2000: 0.35, 2026: 0.5 },                       // [lit] base chance of college at 18 (urban, rising)
  careNorm: { 1966: 0.85, 2000: 0.6, 2026: 0.4 },                       // [knob] when incomes are close, the mother stays home with a baby
  secular: { 1966: 0.03, 2026: 0.12 },                                  // [lit-ish] chance a young adult leaves the family belief
  restudy: { 1966: 0.0007, 2026: 0.0015 },                                // [knob] yearly chance an adult 26-50 goes back to study (rare)
  outsideSpouse: { 1966: 0.6, 2026: 0.45 },                            // [knob] a match is made outside town when none fits inside
  emigrate: { 1966: 0.012, 2026: 0.016 },                               // [knob] yearly chance a young adult leaves the city
};
export function eraOf(key, year) {
  const k = ERA[key], ys = Object.keys(k).map(Number);
  if (year <= ys[0]) return k[ys[0]];
  for (let i = 1; i < ys.length; i++) if (year <= ys[i]) { const a = ys[i - 1], b = ys[i], t = (year - a) / (b - a); return k[a] + (k[b] - k[a]) * t; }
  return k[ys[ys.length - 1]];
}

// mortality: Gompertz-Makeham per year at age x, times the era and a person's health (0.6 robust .. 1.6 frail)  [lit]
export function deathRisk(age, year, health = 1) {
  if (age === 0) return eraOf('infant', year);
  if (age < 5) return 0.004 * eraOf('mort', year);
  return Math.min(1, (0.0006 + Math.exp(-10.6 + 0.094 * age)) * eraOf('mort', year) * health);
}

// fertility by mother's age (relative), normalised to sum 1 over 18..45; times TFR gives births per woman per year [lit]
const FA = {};
{ let s = 0; for (let a = 18; a <= 45; a++) { const v = Math.exp(-0.5 * ((a - 27) / 5.2) ** 2); FA[a] = v; s += v; } for (const a in FA) FA[a] /= s; }
export const fertAge = a => FA[a] || 0;
export const MARRIED_SHARE = 0.82;                                     // TFR is over all women; births here are in couples only

// minimum marriage age in this nation's law
export const MIN_MARRY = { f: 18, m: 18 };

// occupations: edu needed (0 none, 1 school, 2 college, 3 professional), income range per year, formal = pension,
// from = first year it exists here, share = how many such jobs the city offers. Picked by education, a parent's trade (inheritance) and temperament  [lit-ish]
export const OCCUPATIONS = {
  labourer: { edu: 0, share: 0.9, inc: [18e3, 26e3], formal: false },
  domestic: { edu: 0, share: 0.5, inc: [16e3, 24e3], formal: false },
  vendor: { edu: 0, share: 0.7, inc: [18e3, 34e3], formal: false },
  driver: { edu: 0, share: 0.9, inc: [24e3, 36e3], formal: false },
  guard: { edu: 0, share: 0.5, inc: [22e3, 30e3], formal: false },
  cook: { edu: 0, share: 0.6, inc: [22e3, 34e3], formal: false },
  tailor: { edu: 1, share: 0.35, inc: [22e3, 34e3], formal: false },
  mechanic: { edu: 1, share: 0.6, inc: [28e3, 44e3], formal: false },
  staff: { edu: 1, share: 1, inc: [22e3, 32e3], formal: false },              // works in a shop in town
  factory: { edu: 1, share: 1.6, inc: [30e3, 42e3], formal: true, until: 1995 }, // the old works, gone by the mid 90s
  clerk: { edu: 1, share: 0.6, inc: [34e3, 50e3], formal: true },
  electrician: { edu: 1, share: 0.4, inc: [30e3, 46e3], formal: false },
  sales: { edu: 1, share: 0.6, inc: [26e3, 42e3], formal: false },
  police: { edu: 1, share: 0.25, inc: [40e3, 58e3], formal: true },
  teacher: { edu: 2, share: 0.6, inc: [40e3, 62e3], formal: true },
  nurse: { edu: 2, share: 0.55, inc: [40e3, 60e3], formal: true },
  accountant: { edu: 2, share: 0.5, inc: [48e3, 80e3], formal: true },
  artist: { edu: 2, share: 0.3, inc: [18e3, 80e3], formal: false },             // musicians, designers, film crew: wide spread
  engineer: { edu: 3, share: 0.6, inc: [60e3, 110e3], formal: true },
  software: { edu: 2, share: 0.7, inc: [65e3, 150e3], formal: true, from: 1995 },
  doctor: { edu: 3, share: 0.25, inc: [90e3, 200e3], formal: false },
  lawyer: { edu: 3, share: 0.2, inc: [70e3, 160e3], formal: false },
};
export const PENSION = 0.4;                                            // formal jobs pay 40% of the last wage after 60

// businesses: shop kinds sit in a street shop site, home kinds run from the flat. capital to start, base revenue a
// year at an average spot, margin after stock. perK = how many of this kind 1000 people keep busy (demand)  [knob]
export const BUSINESSES = {
  grocery: { site: true, capital: 60e3, rev: 220e3, margin: 0.2, perK: 10 },
  kiosk: { site: true, capital: 20e3, rev: 90e3, margin: 0.24, perK: 8 },
  clothes: { site: true, capital: 70e3, rev: 180e3, margin: 0.26, perK: 5 },
  cafe: { site: true, capital: 90e3, rev: 220e3, margin: 0.26, perK: 7 },
  records: { site: true, capital: 35e3, rev: 80e3, margin: 0.3, perK: 2 },
  kitchen: { site: false, capital: 5e3, rev: 40e3, margin: 0.35, perK: 5 },
  tuition: { site: false, capital: 2e3, rev: 35e3, margin: 0.7, edu: 2, perK: 6 },
  tailoring: { site: false, capital: 5e3, rev: 36e3, margin: 0.45, occ: 'tailor', perK: 4 },
};
export const SITE_RENT = 24e3;                                         // a street shop's rent a year
export const LOCAL_SHARE = 0.3;                                        // share of a household's spending that stays in town shops

// homes: rent a year and price by unit kind; whole houses carry the land  [lit-ish: rent ~4.5% of price]
export const HOME = {
  study: { cap: 2, rent: 9e3, price: 200e3 },
  '1bhk': { cap: 4, rent: 13e3, price: 290e3 },
  '2bhk': { cap: 6, rent: 19e3, price: 420e3 },
  '3bhk': { cap: 8, rent: 27e3, price: 600e3 },
};
// outskirts land: an empty plot to buy, and what it costs to build on it (house or shop)
export const PLOT = { price: 60e3, house: 180e3, shop: 120e3, years: 1 };
export const LAND = { bungalow: 1.6, house: 1.4, walkup: 1.0, block: 1.05 };
export const LOAN = { down: 0.2, rate: 0.06, years: 20 };

// living costs: a floor plus a share of what the household earns per head (richer homes spend more, save more)  [knob]
export const LIVING = { floor: 7e3, share: 0.4, child: 0.7 };
export const CONTRIB = 0.75;                                           // share of a wage an earner hands to the household purse
