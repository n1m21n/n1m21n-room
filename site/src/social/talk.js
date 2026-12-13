import { dm } from '../pow.js';
// Step 17 (plan 26 D8, 24 M3): talk to anyone. Wave at a walker and they answer from their own day as the agents
// chose it (day.js dayOf over the sim's kept bits): what they are doing now, where they are going next, and the
// friends they met or the friend they are calling on. No lines by role or chance: every fact comes from the sim.
import { dayOf } from './day.js';
import { nameOf, isHere } from './town.js';
import { metOn, callsOn, umbrellaOn, moodOn } from '../open/agents/together.js';
import { rainOn } from '../world/sky.js';
import { nearestPlace, homeOf, walkHours } from '../open/agents/reach.js';
import { placeOf } from '../open/agents/known.js';
import { postOf } from '../open/agents/work.js';

// what an act sounds like when someone says it of themself (the acts are day.js's own words)
const NOW = { sleep: 'Can\'t talk, half asleep.', home: 'Just at home today.', work: 'At work.', 'buying': 'Getting a few things.',
  'meeting friends': 'Out with friends.', 'talking outside the shop': 'The shop shut on us, we\'re just talking.', 'calling on a friend': 'Visiting a friend.', 'sitting out': 'Sitting out a while.',
  'evening walk': 'Out for a walk.', 'morning walk': 'Out for a walk.', 'out in town': 'Just out in town.', school: 'School.',
  'seeing the doctor': 'At the doctor\'s.', 'getting ready': 'Only just up, getting ready.', 'reading the paper': 'Reading the paper.' };
const NEXT = { work: 'to work', 'meeting friends': 'to meet some friends', 'calling on a friend': 'to see a friend', buying: 'to the shops',
  'seeing the doctor': 'to the doctor', school: 'to school', home: 'home' };

// how they feel coming into the day (together.js moodOn, last night's end): the strongest of them, past `says`, is said
export const MOOD = { says: 0.5 };
const FEEL = { alone: 'Haven\'t had much company lately.', broke: 'Money\'s tight this week.', worn: 'Worn out, to be honest.' };
const FINE = 'Can\'t complain.';
const at = (chain, h) => chain.find(s => s.t0 <= h && h < s.t1) || chain.at(-1);
const place = q => q?.use ? `the ${q.use}` : 'the shops';

// the reply of person p, met at hour h (0-24) on that day of the year
export function talkOf(T, p, day, h) {
  if (!p || !isHere(p)) return null;
  const chain = dayOf(T, p, day), s = at(chain, h), i = chain.indexOf(s), lines = [`${nameOf(p).split(' ')[0]}.`];
  const ahead = chain.slice(i + 1).find(x => x.where !== 'street' && NEXT[x.act] && x.act !== s.act);
  const friend = id => nameOf(T.people[id]).split(' ')[0];
  if (s.where === 'street' && ahead) lines.push(ahead.act === 'calling on a friend' && callsOn(T, p.id, day) != null ? `Off to ${friend(callsOn(T, p.id, day))}'s.` : `Off ${NEXT[ahead.act]}.`);
  else lines.push(NOW[s.act] || 'Just passing.');
  const job = T._plan && postOf(T, p);   // Work r2: their post, in their own words
  if (job) lines.splice(1, 0, `I'm ${/^[aeiou]/i.test(job.role) ? 'an' : 'a'} ${job.role} at the ${job.fac}.`);
  // Bonds r2: who they are out with, or seeing later
  const later = chain.slice(i + 1).find(x => x.with != null);
  if (s.with != null) lines.push(`I'm out with ${friend(s.with)}.`);
  else if (later) lines.push(`Seeing ${friend(later.with)} this evening.`);
  const met = metOn(T, p.id, day), call = callsOn(T, p.id, day);
  if (met && h < (chain.find(x => x.act === 'meeting friends')?.t0 ?? 0)) lines.push(`Seeing friends at ${place(met)} later.`);
  else if (met) lines.push(`Saw friends at ${place(met)} today.`);
  if (call != null && !(s.where === 'street' && ahead?.act === 'calling on a friend')) { const f = T.people[call]; if (f) lines.push(h < (chain.find(x => x.act === 'calling on a friend')?.t0 ?? 0) ? `Going round to ${nameOf(f).split(' ')[0]}'s tonight.` : `Was at ${nameOf(f).split(' ')[0]}'s.`); }
  const md = moodOn(T, p.id, day - 1);
  if (md) { const [k, v] = Object.entries(md).sort((x, y) => y[1] - x[1])[0]; lines.push(v >= MOOD.says ? FEEL[k] : FINE); }
  if ((T._owed?.year === T.year && T._owed.m.get(p.hh)) > 0) lines.push(T._owed.what?.get(p.hh) === 'stall' ? 'You ran into our stall and never paid for the goods.' : 'You knocked our two-wheeler over and never paid for it.');   // 35 physics Society (contact.js parkedKnocked)
  if (T._fines?.cases.some(c => c.pid === p.id && c.paid < c.base)) lines.push('You ran me down, and the fine is still not paid.');   // 35 physics r3 Society (open/fines.js)
  if (s.where === 'street' && umbrellaOn(T, p.id, day) && rainOn(T.seed, T.year, ((day % 365) + 365) % 365) > 0) lines.push('Glad I brought the umbrella.');
  return { act: s.act, line: lines.join(' ') };
}

// step 17 (24 M3): ask the way. Wave at them again and they point you to the place their own day takes them (where
// they meet friends, else the first place they go that is not home, else the grocer nearest their home): which way
// from where you face, and how far a walk (reach.js walkHours, the town's own walk).
// (hx, hz) where he stands, yaw where he faces (forward = sin, cos); the plan's x, z are the world's.
export function wayOf(T, p, day, hx, hz, yaw) {
  const to = metOn(T, p.id, day) || dayOf(T, p, day).map(s => s.chunk).find(q => q?.use && q.use !== 'home') || placeOf(T, 'grocer', p)?.place || nearestPlace(T, 'grocer', homeOf(T, p));   // 35 B: the grocer they know
  if (!to?.use) return { line: 'Sorry, I only know my own street.' };
  const dx = to.x - hx, dz = to.z - hz, m = dm.hypot(dx, dz);
  if (m < 15) return { line: `The ${to.use}? Right here.`, to };
  const a = dm.atan2(dx, dz) - yaw, rel = dm.atan2(dm.sin(a), dm.cos(a)), deg = rel * 180 / Math.PI;
  const dir = Math.abs(deg) < 30 ? 'straight on' : Math.abs(deg) > 140 ? 'back the way you came' : deg > 0 ? 'off to your left' : 'off to your right';
  const min = Math.max(1, Math.round(60 * (walkHours({ x: hx, z: hz }, to) ?? 0)));
  return { line: `The ${to.use}? ${dir[0].toUpperCase() + dir.slice(1)}, about ${min} minute${min > 1 ? 's' : ''} on foot.`, to };
}
