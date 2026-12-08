// Plan 31 T2, the together shape (L5): days off are not written anywhere. Each morning every worker weighs resting
// against working. Resting relieves strain (L1) and, if their friends and kin are free too, the need to belong (L2).
// Working brings the day's pay (L3). Nobody knows who will be free: each worker expects it from cues they can see in
// the sky (the moon's day, the sun's day of the year) and learns from who actually was (L4, L6, L7). Whether shared
// days off, a week or yearly feasts appear is up to them.
//   restDays(T, { years, social, seed }) -> { share: Float32Array per day, workers, hoursPerWeek, day0 }
import { ties } from '../../social/graph.js';
import { isHere, householdOf } from '../../social/town.js';
import { DAY } from '../../social/day.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { rngFor } from '../../sim/rng.js';
import { strainAfter, strainDeficit, cost, relief, moneyValue, pickFirst, predict, learn, moonDay, MOON_DAYS } from './laws.js';
import { YEAR, Y0 } from '../../world/events.js';

// how the need to belong builds: a deficit of 1 after two weeks without seeing friends and kin outside the house
export const BELONG = { daysToLonely: 14 };
// L4 learning rate and L3 noise come from the person (mind): a steady, open mind learns faster, a nervous one is noisier
const rateOf = t => 0.05 + 0.1 * (t.O ?? 0.5);
const tempOf = t => 0.05 + 0.15 * (t.N ?? 0.5);
// the weight of a day's pay against the body and the heart: calibrated so a worker on their own (no friends to line up
// with) works about as many hours as people do (ILOSTAT, mean weekly hours actually worked, India, ~48 h)
export const WANT = { money: 2 };                                  // lone worker: 47.6 h/week (lab, 2026-12-08)

const works = p => isHere(p) && p.occ && p.occ !== 'retired';

export function restDays(T, { years = 5, social = 1, seed = 'rest', want = WANT } = {}) {
  const G = ties(T), people = T.people.filter(isHere), W = people.filter(works), idx = new Map(W.map((p, i) => [p.id, i]));
  const n = W.length, day0 = (T.year - Y0) * YEAR, days = years * YEAR;
  const r = rngFor(seed, T.seed);
  const st = W.map(p => {
    const hh = p.hh, link = [], free = [];
    let wFree = 0, wAll = 0;
    for (const [q, w] of G.get(p.id) || []) {
      const o = T.people[q]; if (o.hh === hh) continue;           // the household is home every evening anyway
      wAll += w;
      if (idx.has(q)) link.push([idx.get(q), w]); else { wFree += w; free.push(q); }
    }
    const h = householdOf(T, p), ms = h ? h.members.size : 1;
    const hours = DAY.workLen[0] + r.next() * (DAY.workLen[1] - DAY.workLen[0]);
    return {
      p, link, base: wAll ? wFree / wAll : 0, wLink: wAll ? 1 - wFree / wAll : 0, wAll, hours,
      perDay: ((h ? h.money / ms : 0) + p.inc) / YEAR, pay: p.inc / YEAR,
      strain: 0, belong: 0, moon: new Float32Array(MOON_DAYS), sun: new Float32Array(YEAR),
      rate: rateOf(p.traits || {}), temp: tempOf(p.traits || {}), worked: 0,
    };
  });
  const share = new Float32Array(days), rest = new Uint8Array(n), clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  for (let d = 0; d < days; d++) {
    const at = [moonDay(day0 + d), (day0 + d) % YEAR];
    let k = 0;
    for (let i = 0; i < n; i++) {
      const s = st[i];
      const expect = s.base + s.wLink * clamp(predict([s.moon, s.sun], at));
      const body = DRIVE_WEIGHTS.energy * (cost(strainDeficit(strainAfter(s.strain, s.hours))) - cost(strainDeficit(strainAfter(s.strain, 0))));
      const b = s.belong + 1 / BELONG.daysToLonely;
      const heart = social * DRIVE_WEIGHTS.social * relief(b, b * (1 - expect));
      const purse = want.money * moneyValue(s.pay, s.perDay);
      rest[i] = pickFirst(body + heart - purse, s.temp, r.next()) ? 1 : 0;
      k += rest[i];
    }
    share[d] = k / n;
    for (let i = 0; i < n; i++) {
      const s = st[i];
      let got = 0, all = 0;
      for (const [j, w] of s.link) { all += w; got += w * rest[j]; }
      const seen = all ? got / all : 0;                              // who of my working friends was free today
      learn([s.moon, s.sun], at, seen, s.rate);
      const b = s.belong + 1 / BELONG.daysToLonely;
      s.belong = rest[i] ? b * (1 - (s.base + s.wLink * seen)) : b;
      s.strain = strainAfter(s.strain, rest[i] ? 0 : s.hours);
      if (!rest[i]) s.worked += s.hours;
    }
  }
  const hoursPerWeek = n ? st.reduce((a, s) => a + s.worked, 0) / n / (days / 7) : 0;
  return { share, workers: n, hoursPerWeek, day0, st };
}
