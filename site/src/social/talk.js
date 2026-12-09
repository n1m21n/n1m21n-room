// Step 17 (plan 26 D8, 24 M3): talk to anyone. Wave at a walker and they answer from their own day as the agents
// chose it (day.js dayOf over the sim's kept bits): what they are doing now, where they are going next, and the
// friends they met or the friend they are calling on. No lines by role or chance: every fact comes from the sim.
import { dayOf } from './day.js';
import { nameOf, isHere } from './town.js';
import { metOn, callsOn, umbrellaOn } from '../open/agents/together.js';
import { rainOn } from '../world/sky.js';

// what an act sounds like when someone says it of themself (the acts are day.js's own words)
const NOW = { sleep: 'Can\'t talk, half asleep.', home: 'Just at home today.', work: 'At work.', 'buying': 'Getting a few things.',
  'meeting friends': 'Out with friends.', 'calling on a friend': 'Visiting a friend.', 'sitting out': 'Sitting out a while.',
  'evening walk': 'Out for a walk.', 'morning walk': 'Out for a walk.', 'out in town': 'Just out in town.', school: 'School.',
  'seeing the doctor': 'At the doctor\'s.' };
const NEXT = { work: 'to work', 'meeting friends': 'to meet some friends', 'calling on a friend': 'to see a friend', buying: 'to the shops',
  'seeing the doctor': 'to the doctor', school: 'to school', home: 'home' };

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
  const met = metOn(T, p.id, day), call = callsOn(T, p.id, day);
  if (met && h < (chain.find(x => x.act === 'meeting friends')?.t0 ?? 0)) lines.push(`Seeing friends at ${place(met)} later.`);
  else if (met) lines.push(`Saw friends at ${place(met)} today.`);
  if (call != null && !(s.where === 'street' && ahead?.act === 'calling on a friend')) { const f = T.people[call]; if (f) lines.push(h < (chain.find(x => x.act === 'calling on a friend')?.t0 ?? 0) ? `Going round to ${nameOf(f).split(' ')[0]}'s tonight.` : `Was at ${nameOf(f).split(' ')[0]}'s.`); }
  if (s.where === 'street' && umbrellaOn(T, p.id, day) && rainOn(T.seed, T.year, ((day % 365) + 365) % 365) > 0) lines.push('Glad I brought the umbrella.');
  return { act: s.act, line: lines.join(' ') };
}
