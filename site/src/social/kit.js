// The town's life kit: every rate and price the year step uses, in one place with where it comes from.
// Money is in constant 2026 rupees per year (no inflation), so a 1970 wage and a 2026 wage compare directly.
// Era values are knots over the year, interpolated (eraOf). [lit] = rough public figure, [knob] = tuned by the tests.

export const START_YEAR = 1966, NOW_YEAR = 2026;
export const TARGET_POP = { 1966: 130, 1990: 210, 2026: 300 };          // [knob] in-migration steers toward this

// era knots: year -> value, linear between
export const ERA = {
  tfr: { 1966: 4.2, 1985: 3.0, 2000: 2.1, 2015: 1.6, 2026: 1.45 },       // [lit] Mumbai / Maharashtra urban TFR trend
  marryF: { 1966: 19, 1990: 22, 2026: 25.5 },                           // [lit] mean age at first marriage, women
  marryM: { 1966: 24.5, 1990: 26.5, 2026: 29.5 },                       // [lit] men
  inter: { 1966: 0.03, 2000: 0.07, 2026: 0.13 },                        // [lit] share of marriages across communities (urban)
  joint: { 1966: 0.85, 2000: 0.65, 2026: 0.45 },                        // [knob] a new couple joins the husband's household
  divorce: { 1966: 0.0005, 2000: 0.002, 2026: 0.005 },                   // [lit] yearly per couple, low in India, rising
  mort: { 1966: 1.7, 2000: 1.25, 2026: 1.0 },                           // [lit] adult mortality multiplier vs today
  infant: { 1966: 0.055, 2000: 0.03, 2026: 0.018 },                     // [lit] urban infant mortality (per birth, first year)
  college: { 1966: 0.12, 2000: 0.35, 2026: 0.55 },                      // [lit] base chance of college at 18 (urban, rising)
  careNorm: { 1966: 0.92, 2000: 0.8, 2026: 0.62 },                      // [knob] when incomes are close, the mother stays home with a baby
  outsideSpouse: { 1966: 0.6, 2026: 0.45 },                            // [knob] a match is made outside town when none fits inside
  emigrate: { 1966: 0.012, 2026: 0.016 },                               // [knob] yearly chance a young adult leaves the city
};
export function eraOf(key, year) {
  const k = ERA[key], ys = Object.keys(k).map(Number);
  if (year <= ys[0]) return k[ys[0]];
  for (let i = 1; i < ys.length; i++) if (year <= ys[i]) { const a = ys[i - 1], b = ys[i], t = (year - a) / (b - a); return k[a] + (k[b] - k[a]) * t; }
  return k[ys[ys.length - 1]];
}
export function targetPop(year) {
  const k = TARGET_POP, ys = Object.keys(k).map(Number);
  for (let i = 1; i < ys.length; i++) if (year <= ys[i]) { const a = ys[i - 1], b = ys[i]; return k[a] + (k[b] - k[a]) * (year - a) / (b - a); }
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

// legal minimum marriage ages in India  [lit]
export const MIN_MARRY = { f: 18, m: 21 };

// occupations: edu needed (0 none, 1 school, 2 college, 3 professional), income range per year, formal = pension,
// from = first year it exists here, share = how many such jobs the city offers. Picked by education, a parent's trade (inheritance) and temperament  [lit-ish]
export const OCCUPATIONS = {
  labourer: { edu: 0, share: 1.0, inc: [1.4e5, 2.2e5], formal: false },
  domestic: { edu: 0, share: 0.8, inc: [1.2e5, 1.9e5], formal: false },
  vendor: { edu: 0, share: 1.0, inc: [1.6e5, 3.0e5], formal: false },
  driver: { edu: 0, share: 1.0, inc: [2.0e5, 3.2e5], formal: false },
  guard: { edu: 0, share: 0.7, inc: [1.8e5, 2.6e5], formal: false },
  cook: { edu: 0, share: 0.6, inc: [1.8e5, 3.0e5], formal: false },
  tailor: { edu: 1, share: 0.5, inc: [1.8e5, 3.0e5], formal: false },
  mechanic: { edu: 1, share: 0.6, inc: [2.4e5, 4.0e5], formal: false },
  staff: { edu: 1, share: 1, inc: [1.8e5, 2.8e5], formal: false },              // works in a shop in town
  mill: { edu: 1, share: 1.6, inc: [2.6e5, 3.6e5], formal: true, until: 1990 },   // textile mills, gone by the 90s  [lit]
  clerk: { edu: 1, share: 1.0, inc: [3.2e5, 5.0e5], formal: true },
  police: { edu: 1, share: 0.25, inc: [4.0e5, 6.0e5], formal: true },
  teacher: { edu: 2, share: 0.6, inc: [3.8e5, 6.5e5], formal: true },
  nurse: { edu: 2, share: 0.5, inc: [3.6e5, 6.0e5], formal: true },
  accountant: { edu: 2, share: 0.6, inc: [5.0e5, 9.0e5], formal: true },
  artist: { edu: 2, share: 0.3, inc: [1.5e5, 9.0e5], formal: false },             // musicians, designers, film crew: wide spread
  engineer: { edu: 3, share: 0.6, inc: [7.0e5, 1.4e6], formal: true },
  software: { edu: 2, share: 0.8, inc: [8.0e5, 2.2e6], formal: true, from: 1995 },
  doctor: { edu: 3, share: 0.25, inc: [1.2e6, 2.8e6], formal: false },
  lawyer: { edu: 3, share: 0.25, inc: [8.0e5, 2.0e6], formal: false },
};
export const PENSION = 0.4;                                            // formal jobs pay 40% of the last wage after 60

// businesses: shop kinds sit in a street shop site, home kinds run from the flat. capital to start, base revenue a
// year at an average spot, margin after stock  [knob]
export const BUSINESSES = {
  grocery: { site: true, capital: 6e5, rev: 1.3e6, margin: 0.2 },
  kiosk: { site: true, capital: 2e5, rev: 6e5, margin: 0.24 },
  clothes: { site: true, capital: 8e5, rev: 1.2e6, margin: 0.26 },
  cafe: { site: true, capital: 1e6, rev: 1.5e6, margin: 0.24 },
  records: { site: true, capital: 4e5, rev: 5e5, margin: 0.3 },
  tiffin: { site: false, capital: 5e4, rev: 3e5, margin: 0.35 },
  tuition: { site: false, capital: 2e4, rev: 2.5e5, margin: 0.7, edu: 2 },
  tailoring: { site: false, capital: 5e4, rev: 2.6e5, margin: 0.45, occ: 'tailor' },
};
export const SITE_RENT = 2.4e5;                                        // a street shop's rent a year
export const LOCAL_SHARE = 0.3;                                        // share of a household's spending that stays in town shops

// homes: rent a year and price by unit kind; whole bungalows and houses carry the land  [lit, older Mumbai suburbs 2026]
export const HOME = {
  study: { cap: 2, rent: 0.9e5, price: 2.6e6 },                         // old walk-ups and chawl-like rooms: rent ~3.5% of price
  '1bhk': { cap: 4, rent: 1.6e5, price: 4.6e6 },
  '2bhk': { cap: 6, rent: 2.6e5, price: 7.5e6 },
  '3bhk': { cap: 8, rent: 4.0e5, price: 1.15e7 },
};
export const LAND = { bungalow: 1.6, house: 1.4, walkup: 1.0, block: 1.05 };
export const LOAN = { down: 0.2, rate: 0.085, years: 20 };

// living costs: a floor plus a share of what the household earns per head (richer homes spend more, save more)  [knob]
export const LIVING = { floor: 5.5e4, share: 0.4, child: 0.7 };
export const CONTRIB = 0.75;                                           // share of a wage an earner hands to the household purse
