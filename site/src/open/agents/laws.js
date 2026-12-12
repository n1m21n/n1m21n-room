import { dm } from '../../pow.js';
// Plan 31, the laws inside one agent (L1-L4), shared by every mind at every distance (L10). Pure and seeded: the caller
// passes the uniform draw. Nothing here says when, how many or how much: only how a body drains, how a drive costs,
// how a choice is made and how an expectation learns.
//   L1 body    strain builds with work hours and falls with each night; a day off is a day with no work added
//   L2 drives  a deficit costs its square (convex: the worse it gets, the more it hurts; Keramati & Gutkin 2014)
//   L3 value   relief of a deficit minus costs; money by log utility (Bernoulli 1738); softmax choice
//   L4 learn   expectations move toward what happened by the prediction error (Rescorla & Wagner 1972)

// L1: a body. Strain is unrecovered work in hours. Nights recover a sustainable week's worth spread over its seven
// nights: Pencavel 2015 finds output stops rising past ~50 h/week, so ~50 h is what a week of rest absorbs.
export const BODY = { weekHours: 50, nights: 7 };
export const nightly = (B = BODY) => B.weekHours / B.nights;
export const strainAfter = (strain, workHours, B = BODY) => Math.max(0, strain + workHours - nightly(B));
// in drive units: one sustainable week of unrecovered work = a deficit of 1
export const strainDeficit = (strain, B = BODY) => strain / B.weekHours;

// L2: a deficit's cost, and the relief of moving from one deficit to another
export const cost = d => (d > 0 ? d * d : 0);
export const relief = (from, to) => cost(from) - cost(to);

// L3: money is worth its log share of what one already has per day (one more coin matters less to the rich)
export const moneyValue = (amount, perDay) => Math.log1p(Math.max(0, amount) / Math.max(1, perDay));
export const sigmoid = x => 1 / (1 + dm.exp(-x));
// two options: the chance of the first, given the value gap and the mind's noise (temperature > 0)
export const pickFirst = (gap, temp, u) => u < sigmoid(gap / Math.max(1e-6, temp));
// many options: softmax sample, returns the index
export function choose(values, temp, u) {
  const t = Math.max(1e-6, temp), top = Math.max(...values), w = values.map(v => dm.exp((v - top) / t));
  let s = w.reduce((a, b) => a + b, 0) * u;
  for (let i = 0; i < w.length; i++) if ((s -= w[i]) <= 0) return i;
  return w.length - 1;
}

// L4: the delta rule. A prediction made of several cues (each a table indexed by what the agent can see) moves every
// cue that was present by the same share of the error, so cues compete to explain what happened.
export const predict = (tables, idx) => { let s = 0; for (let k = 0; k < tables.length; k++) s += tables[k][idx[k]]; return s; };   // a plain loop (the same sum in the same order)
export function learn(tables, idx, obs, rate) {
  const err = obs - predict(tables, idx);
  for (let k = 0; k < tables.length; k++) tables[k][idx[k]] += rate * err;
  return err;
}

// L7: cues every agent can see in the sky. Physics only: the moon's mean synodic month and a known new moon
// (2000-01-06 18:14 UTC = day 12423.76 counted from 1 January 1966), and the sun's place in the 365-day year.
export const MOON = { synodic: 29.530589, newMoonDay: 12423.76 };
export const moonDay = day => Math.floor((((day - MOON.newMoonDay) % MOON.synodic) + MOON.synodic) % MOON.synodic);
export const MOON_DAYS = Math.ceil(MOON.synodic);
// the full moon: half a synodic month after the new moon (the night everyone can see is lit)
export const FULL_MOON = Math.round(MOON.synodic / 2);
