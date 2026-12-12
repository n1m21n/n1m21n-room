import { dm } from '../pow.js';
// The town's life kit: every rate and price the year step uses, in one place with where it comes from.
// Money is in the nation's own currency (see names.js; "tha" for the default nation), constant 2026 value, no inflation,
// so a 1970 wage and a 2026 wage compare directly. Every price is the town's own (prices.js); the rates of birth,
// marriage and death here are the town's story over the years.
// Era values are knots over the year, interpolated (eraOf). [lit] = rough public figure, [knob] = tuned by the tests.
export { openBook, tha, PAY_DAY, WORK_DAYS, OCCUPATIONS, BUSINESSES, HOME, PLOT, LOAN, LIVING, FOOD, FOOD_SHARE, SITE_RENT, PENSION, MODES, MODELS, HOUSING,
  wantShareOf, bufferOf, repayShareOf, contribOf, timeWorthOf, debtDue } from './prices.js';

export const START_YEAR = 1966, NOW_YEAR = 2026;
// step 13 (31 T6): no target size. The town is as big as its room lets it be: the jobs are the city's around it (far
// more than a 300-person ward fills), so newcomers come while a home stands free that pays them better than home
// does, rents move with how many homes stand empty, and a builder builds when homes are worth more than they cost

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
  return Math.min(1, (0.0006 + dm.exp(-10.6 + 0.094 * age)) * eraOf('mort', year) * health);
}

// fertility by mother's age (relative), normalised to sum 1 over 18..45; times TFR gives births per woman per year [lit]
const FA = {};
{ let s = 0; for (let a = 18; a <= 45; a++) { const v = dm.exp(-0.5 * ((a - 27) / 5.2) ** 2); FA[a] = v; s += v; } for (const a in FA) FA[a] /= s; }
export const fertAge = a => FA[a] || 0;
export const MARRIED_SHARE = 0.82;                                     // TFR is over all women; births here are in couples only

// minimum marriage age in this nation's law
export const MIN_MARRY = { f: 18, m: 18 };

export const LOCAL_SHARE = 0.3;                                        // share of a household's spending that stays in town shops

export const LAND = { bungalow: 1.6, house: 1.4, walkup: 1.0, block: 1.05 };
// how far a job in the city around is: the hours a person is ready to ride to it, by bus, and how widely that differs
export const JOB_REACH = { hours: 0.35, spread: 0.7 };
// walking, cycling and waiting at a stop take about twice the effort of sitting in a seat, so their minutes count double
export const ACTIVE_W = 2;
