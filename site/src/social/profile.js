// From who a person is (age, sex, family, job, money, faith, temperament) to how their mind runs: the hand-off to the
// day sim (plan 07 Tier 0-2). Same seed, same profile. Nothing here depends on community except festivals and food.
//   profile(T, p) -> { archetype, wake, needs{}, mood{v,a,stress}, concerns[], festivals[], role }
import { ageOf, householdOf } from './town.js';
import { festivalsOf } from './names.js';
import { owesRate } from '../open/agents/council.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function archetypeOf(T, p) {
  const a = ageOf(T, p);
  if (a < 5) return 'small child';
  if (!p.eduDone) return a < 18 ? 'school' : 'college';
  if (p.study > T.year) return 'college';                               // rare: an adult back at study
  if (p.occ === 'owner' || (p.biz != null && T.biz[p.biz].open && T.biz[p.biz].site)) return 'shopkeeper';
  if (p.occ === 'retired') return 'retired';
  if (p.care > T.year) return 'carer';
  if (!p.occ) return a >= 58 ? 'retired' : 'looking';
  if (['guard', 'cook', 'driver'].includes(p.occ) && p.id % 3 === 0) return 'night shift';
  return 'worker';
}

// what's on their mind: the seeds the thought generator turns into lines
export function concernsOf(T, p) {
  const out = [], a = ageOf(T, p), h = householdOf(T, p), last = p.life.filter(e => e.y >= T.year - 1).map(e => e.e);
  if (h && h.money < 0) out.push('money is short');
  if (h && h.loan > 0) out.push('the loan');
  if (h && owesRate(T, h.id) > 0) out.push('the ward rate owed');                  // 34 W9: what the council is owed
  if (h && !h.owns && T.map.byKey.get(h.home)?.rent > 0) out.push('rent');
  if (!p.occ && p.eduDone && a >= 18 && a < 58) out.push('finding work');
  if (p.biz != null && T.biz[p.biz].last < 0) out.push('the shop is slow');
  if (p.spouse == null && a >= 24 && a <= 40 && !p.exes.length) out.push('marriage');
  if (p.kids.some(k => ageOf(T, T.people[k]) < 3 && T.people[k].died == null)) out.push('the baby');
  if (p.kids.some(k => { const c = T.people[k]; return c.died == null && ageOf(T, c) >= 22 && c.spouse == null; })) out.push("a child's wedding");
  if (last.includes('widowed')) out.push('grief');
  if (last.includes('lost job') || last.includes('laid off')) out.push('lost the job');
  if (last.includes('married')) out.push('new marriage');
  if (last.includes('bought home') || last.includes('built house')) out.push('the new home');
  if (a >= 70) out.push('health');
  if (p.traits.amb > 0.7 && p.biz == null && a < 45) out.push('a business of my own');
  return out;
}

export function profile(T, p) {
  const t = p.traits, a = ageOf(T, p), h = householdOf(T, p), arch = archetypeOf(T, p);
  const ms = h ? h.members.size : 1;
  const perHead = h ? (h.money + [...h.members].reduce((s, id) => s + T.people[id].inc, 0)) / ms : 0;
  const secure = clamp(perHead / 75e3);
  const concerns = concernsOf(T, p);
  const needs = {
    social: +(0.3 + 0.6 * t.E * (1 - 0.3 * (ms > 4))).toFixed(2),          // a full house fills the social need at home
    achieve: +(0.2 + 0.7 * t.amb * (a > 16 && a < 62 ? 1 : 0.4)).toFixed(2),
    novelty: +(0.2 + 0.6 * t.O * (a < 40 ? 1 : 0.7)).toFixed(2),
    order: +(0.2 + 0.6 * t.C).toFixed(2),
    care: +(0.2 + 0.6 * t.A + 0.2 * (p.kids.length > 0)).toFixed(2),
    faith: +(p.faith === 'none' ? 0.05 : clamp(0.2 + 0.012 * a)).toFixed(2),
  };
  const mood = {
    v: +clamp(0.55 + 0.2 * secure - 0.25 * t.N - 0.06 * concerns.length + (p.spouse != null ? 0.05 : 0)).toFixed(2),
    a: +clamp(0.35 + 0.3 * t.E - 0.004 * Math.max(0, a - 40)).toFixed(2),
    stress: +clamp(0.2 + 0.35 * t.N + 0.25 * (1 - secure) + 0.04 * concerns.length).toFixed(2),
  };
  const wake = arch === 'night shift' ? 14 : arch === 'retired' ? 5.5 : arch === 'shopkeeper' ? 6.5 : a < 25 ? 8 : 7;
  const role = p.spouse != null ? (h && [...h.members].some(id => ageOf(T, T.people[id]) > a + 18) ? 'married child' : 'head') : a < 18 ? 'child' : 'single';
  return { archetype: arch, wake, needs, mood, concerns, festivals: festivalsOf(T.lex, p.faith, T.name).map(f => f.name), role };
}
