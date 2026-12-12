import { pw } from '../../pow.js';
// 34 W5 · physics -> body and mind (research/open-world/systems/physics.md). A blow lands on a town person: the contact
// band (contact.js) says how hard. From a bump up it frightens them; from a hit up (they went down) it hurts them too.
// The fright fades like an acute stress response (cortisol peaks some 20-40 min after a stressor and is back near
// baseline within about an hour: Dickerson and Kemeny 2004, a meta-analysis of 208 lab studies); the hurt like a soft
// bruise (a contusion heals over one to two weeks). Each is kept per person, in sim minutes, and read back by what they
// say, how they look (gait) and what they feel (main.js thoughts).
//   strike(T, pid, band, at)   at: sim minutes since day 0
//   joltOf(T, pid, at) -> { fear 0..1, hurt 0..1, band, since } | null
import { BANDS } from '../contact.js';

export const JOLT = { frightHalfMin: 30, hurtDays: 10 };
// the contact bands in order (contact.js): brush 0 is felt by nobody, crash 3 the worst
const level = b => Math.max(0, BANDS.findIndex(([x]) => x === b));   // read on use: contact.js may still be loading
const DAY_MIN = 1440;

export function strike(T, pid, band, at) {
  const k = level(band); if (pid == null || !k) return null;
  const J = (T._jolt ||= new Map()), was = joltOf(T, pid, at);
  // a harder blow than the one still felt replaces it; a lighter one adds to the fright only
  const fear = Math.min(1, (was?.fear || 0) + k / 3), hurt = Math.max(was?.hurt || 0, k >= 2 ? (k - 1) / 2 : 0);
  const j = { fear, hurt, band: !was || k >= level(was.band) ? band : was.band, at };
  J.set(pid, j); return j;
}
export function joltOf(T, pid, at) {
  const j = T._jolt?.get(pid); if (!j) return null;
  const dt = Math.max(0, at - j.at);
  const fear = j.fear * pw(0.5, dt / JOLT.frightHalfMin), hurt = Math.max(0, j.hurt * (1 - dt / (JOLT.hurtDays * DAY_MIN)));
  if (fear < 0.02 && hurt <= 0) { T._jolt.delete(pid); return null; }
  return { fear, hurt, band: j.band, since: dt };
}
// what they say about it, while it is felt (the talk line, social/talk.js voice: short, first person)
export function joltLine(j) {
  if (!j) return null;
  if (j.since < 10) return j.band === 'bump' ? 'Hey! Watch where you are going.' : 'You knocked me flat. What was that for?';
  if (j.hurt > 0.2) return 'Still sore from being knocked down. Careful.';
  if (j.fear > 0.3) return 'Give me a moment, that gave me a fright.';
  return null;
}
