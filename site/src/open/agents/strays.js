import { dm, pw } from '../../pow.js';
// 34 W6 · animals: the town's free-roaming dogs (research/open-world/systems/animals.md). They have bodies of their own
// and live off the town: how many there are follows how many people there are (free-roaming dogs in towns where most
// are unowned run about one to every 6-50 people; WHO/WSPA 1990, Guidelines for dog population management, take 1 to
// 20 as a middle figure), and they gather where food is thrown away: the grocers the town's people founded (found.js),
// each feeding the dogs of the homes nearer it than any other grocer.
// Their day is their own choice, hour by hour, between two costs on the same scale as the people's (laws.js cost:
// deprivation squared, 1 = fully deprived): hunger, which builds over a day without eating, and being out in the sun's
// heat or the rain (world/sky.js rainOn, the sun's height between sunrise and sunset). Out at the food they eat; in the
// shade or out of the rain they rest. There is food only while the grocer is open and throwing scraps out (its own
// hours, world/hours.js). Nothing says when dogs feed: the morning and evening at the shop and the midday sleep are theirs.
// 34 W12: how many a site feeds also follows what the homes round it throw out (a home short of its year's need has no
// scraps to spare: purse.js) and whether the ward's rate pays for catching and neutering (council.js fundedShare: the
// unfunded share of the year lets the count grow back, up to double). A dog that is run into takes the knock on the
// people's scale for a body its size (contact.js) and the same fright law as a person (jolt.js), and runs off.
//   strays(T)                    -> [{ id, x, z, site, ward }]   the town's dogs, each with the food site it keeps to
//   scare(T, dog, speed, at)     a knock at that closing speed (m/s); dogFear(T, dog, at) -> 0..1
//   strayAt(T, dog, doy, hour)   -> { x, z, act: 'eat' | 'rest' | 'shelter', hunger }
import { cost } from './laws.js';
import { rainOn } from '../../world/sky.js';
import { sunrise, sunset, Y0, YEAR } from '../../world/events.js';
import { SELL } from './found.js';
import { VENUES } from './venues.js';
import { spansOn } from '../../world/hours.js';
import { strike, joltOf } from './jolt.js';
import { bandPeople, massOf } from '../contact.js';
import { fundedShare } from './council.js';
import { purse, gap, spend } from './purse.js';
import { FOOD } from '../../social/kit.js';
import { KCAL } from '../../social/econ/econ.js';
import { nearestPlace } from './reach.js';
import { BITE, bites } from './clinic.js';
import { roadNames } from '../../world/streetsigns.js';
import { lineD } from '../../world/townplan.js';
import { ties } from '../../social/graph.js';
import { frontWalk, STAND_ALONG, WALK, KERB } from '../../world/frontage.js';

export const STRAY = { people: 20, kg: 18 };   // kg: a medium street dog, about 15-20 kg
// along: how far past the gate's stand a dog lies up (m); into: across the walk, as a share of its width; gap: a dog's
// length, between dogs lined up at the food or lying up (m); tries: how far along a walk it looks for a free spot, in dogs
// 35 Animals (money -> animals): a dog's year of food, priced as a person's (kit.js FOOD) by the energy it needs against an
// adult's (econ.js KCAL, a week): the usual veterinary estimate, resting need 70 kcal x kg^0.75 and an intact adult's
// upkeep 1.8 times that, for its 18 kg (contact.js massOf)
export const DOG_KCAL = { rest: 70, upkeep: 1.8 };
export const dogYearFood = () => FOOD * DOG_KCAL.upkeep * DOG_KCAL.rest * pw(massOf('dog'), 0.75) / (KCAL.adult / 7);
const LIE = { along: 2.5, into: [0.3, 0.8], gap: 0.7, tries: 12 }, BOLD = 0.5;
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v | 0), 16777619); return (h >>> 0) / 4294967296; };

export function strays(T) {
  const W = T._plan; if (!W) return [];
  if (W.strays?.year === T.year) return W.strays.list;
  const lots = W.plan.lots, sites = lots.filter(L => (L.founded && L.use === SELL.use || VENUES[L.use]?.show) && L.era <= T.year);   // 35 animals <- entertainment: a cinema throws its spilt food out too
  const fed = new Float64Array(sites.length), spare = new Map();
  // the share of each ward's homes with scraps to spare (not short of the year's need)
  const inLot = new Map();   // each lot's households and what they have over the year's need
  for (const [id, H] of W.E?.H || []) { const h = T.hh.get(id), p = H.lot && h && purse(T, h); if (!p) continue; const s = spare.get(H.lot.ward) || [0, 0]; s[0]++; if (gap(p.have, p.need) <= 0) s[1]++; spare.set(H.lot.ward, s);
    (inLot.get(H.lot) || inLot.set(H.lot, []).get(H.lot)).push({ h, over: p.have - p.need }); }
  // 35 Animals (shared): a household with a dog's year of food to spare takes in the dog at its gate, one dog to a
  // household (the one with most to spare first); it sets the food aside (purse.js spend) and puts it out after dark
  const keep = dogYearFood(), kept = new Set();
  const keeperOf = L => { let best = null; for (const o of inLot.get(L) || []) if (!kept.has(o.h) && o.over >= keep && (!best || o.over > best.over)) best = o; if (!best) return null; kept.add(best.h); spend(T, best.h, keep); return best.h.id; };
  const spareOf = w => { const s = spare.get(w); return s && s[0] ? s[1] / s[0] : 1; };
  // 35 A (animals -> space): a home's scraps go to the grocer its people walk to, by the streets (reach.js), not the
  // nearest in a straight line; a home with no way there by the streets feeds the nearest one it can see
  const idx = new Map(sites.map((s, i) => [s, i])), feeders = sites.map(() => []);
  if (sites.length) for (const L of lots) {
    if (!(L.people > 0) || L.era > T.year) continue;
    let b = idx.get(nearestPlace(T, SELL.use, L)?.lot);
    // a cinema nearer the home than its grocer is where its scraps go (the crowd leaving drops food: venues.js show)
    const g = b != null ? sites[b] : null, d2 = s => (s.x - L.x) ** 2 + (s.z - L.z) ** 2;
    for (const [i, s] of sites.entries()) if (VENUES[s.use]?.show && (!g || d2(s) < d2(g))) { b = i; break; }
    if (b == null) { let bd = Infinity; sites.forEach((s, i) => { const d = (s.x - L.x) ** 2 + (s.z - L.z) ** 2; if (d < bd) { bd = d; b = i; } }); }
    fed[b] += L.people; feeders[b].push(L);
  }
  const list = [];
  sites.forEach((s, i) => {
    // whole dogs: the fraction left over is a dog on the lot's own draw, so the town's count stays people / STRAY.people
    const want = fed[i] / STRAY.people * (0.5 + 0.5 * spareOf(s.ward)) * (2 - fundedShare(T, s.ward)), n = Math.floor(want) + (hash(s.x, s.z, T.year) < want % 1 ? 1 : 0);
    // 35 Animals: a dog lies up on the walk in front of one of the homes that feed its shop (one with more people in it
    // more often: more scraps, more of a welcome), either side of its gate and clear of it (world/frontage.js), and comes
    // to the shop only to eat: there they line up along its walk, two deep, a dog's length apart, either side of the way
    // in. With no walk (no road in front): round the site, as before
    const F = feeders[i], room = 4 * (Math.floor(Math.max(0, (s.w || 0) / 2 - STAND_ALONG) / LIE.gap) + 1);
    for (let k = 0; k < n; k++) {
      let r = hash(s.x, s.z, k, 5) * fed[i], home = F[F.length - 1] || s; for (const L of F) { r -= L.people; if (r <= 0) { home = L; break; } }
      const side = hash(s.x, s.z, k, 3) < 0.5 ? -1 : 1, into = f => (WALK - KERB) * (LIE.into[0] + (LIE.into[1] - LIE.into[0]) * f);
      // a spot another dog already lies in is taken: it lies a dog's length further along
      let w = null; for (let t = 0; t < LIE.tries; t++) {
        w = frontWalk(W.plan.roads, home, { along: side * (STAND_ALONG + LIE.along * hash(s.x, s.z, k, 2) + LIE.gap * t), into: into(hash(s.x, s.z, k, 4)) });
        if (!w || !list.some(o => dm.hypot(o.x - w.x, o.z - w.z) < LIE.gap)) break;
      }
      // the shop's own walk holds as many as fit along its front, two deep either side of the way in; a dog that finds no
      // room there eats what its home throws out, at the gate where it lies up (no pack of dogs down the whole street)
      const e = k < room ? frontWalk(W.plan.roads, s, { along: (k & 2 ? 1 : -1) * (STAND_ALONG + LIE.gap * (k >> 2)), into: into(k & 1) }) : w && { x: w.x, z: w.z };
      if (w && e) { list.push({ id: list.length, site: s, ward: s.ward, home, x: w.x, z: w.z, ex: e.x, ez: e.z, keeper: keeperOf(home) }); continue; }
      const a = 2 * Math.PI * hash(s.x, s.z, k, 1), rr = 2 + 4 * hash(s.x, s.z, k, 2);
      list.push({ id: list.length, site: s, ward: s.ward, x: s.x + rr * dm.cos(a), z: s.z + rr * dm.sin(a) });
    }
  });
  W.strays = { year: T.year, list, sites, fed };   // sites and the people each feeds: the birds (birds.js) live off the same scraps
  return list;
}

// how hot it is out in the open: the sun's height through the day, 0 at sunrise and sunset, 1 at noon
const sunUp = (doy, h) => { const r = sunrise(doy), s = sunset(doy); return h <= r || h >= s ? 0 : dm.sin(Math.PI * (h - r) / (s - r)); };

// 35 Animals (play -> animals): food he gives a dog is a meal like one at the shop: the hours since cap its hunger
export function feed(T, dog, at) { (T._dogFed ||= new Map()).set(T.year + ':' + dog.id, at); }
export const fedAgo = (T, dog, at) => { const f = T._dogFed?.get(T.year + ':' + dog.id); return f == null || at < f ? null : (at - f) / 60; };

export function strayAt(T, dog, doy, hour, ago = null) {
  const wet = rainOn(T.seed, T.year ?? Y0, doy);   // the day's rain (0 dry .. 1 a downpour)
  // a day back and today up to the hour: hunger is the hours since it last ate over a day (capped at fully hungry)
  let since = 0, act = 'rest', atHome = false;
  const year = T.year ?? Y0, open = d => { try { return spansOn(dog.site.use, year, d).spans; } catch { return []; } }, o0 = open((doy + 364) % 365), o1 = open(doy);
  const kf = ago != null && ago < 24 ? Math.floor(hour - ago) : null;   // the hour he fed it, if in the last day
  // each dog its own nerve: one braves the sun or the wet for food sooner than another, so a shop's dogs do not all
  // go to eat in the same hour (BOLD: the spread of how much hunger weighs against being out, round the town's 1)
  const bold = 1 + BOLD * (2 * hash(dog.id, 7) - 1);
  for (let k = -24; k <= Math.floor(hour); k++) {
    if (k === kf) since = 0;
    const h = ((k % 24) + 24) % 24, d = k < 0 ? (doy + 364) % 365 : doy, w = k < 0 ? rainOn(T.seed, year, d) : wet;
    const shop = (k < 0 ? o0 : o1).some(([a, b]) => h + 0.5 > a && h + 0.5 < b), home = dog.keeper != null && h + 0.5 > sunset(d), food = shop || home;
    const hunger = Math.min(1, since / 24), out = Math.min(1, sunUp(d, h + 0.5) + w);
    // eat if going hungry costs at least as much as being out now (35: at full hunger in a downpour both are 1, and a
    // dog that would rather starve than get wet never ate on a day of rain; a hungry dog goes out in it)
    if (food && hunger > 0 && cost(hunger) * bold >= cost(out)) { act = 'eat'; since = 0; atHome = home; } else { act = w > 0 ? 'shelter' : 'rest'; since++; }
  }
  if (kf != null) since = Math.min(since, Math.floor(hour) - kf);   // fed this hour: not hungry now
  const s = dog.site, at = act !== 'eat' || atHome ? { x: dog.x, z: dog.z } : dog.ex != null ? { x: dog.ex, z: dog.ez } : { x: s.x + (dog.x - s.x) * 0.3, z: s.z + (dog.z - s.z) * 0.3 };
  return { ...at, act, hunger: Math.min(1, since / 24), atHome: act === 'eat' && atHome };
}

// the knock lands as a person's would, scaled by how much lighter a dog is than a person (contact.js massOf)
export const scare = (T, dog, speed, at) => strike(T, 'dog' + dog.id, bandPeople(speed * Math.sqrt(massOf('person') / massOf('dog'))), at);
export const dogFear = (T, dog, at) => joltOf(T, 'dog' + dog.id, at)?.fear || 0;

// 35 A (money -> animals): each dose of a bite's course is a trip to the clinic's sitting, DOSE.day of a working day lost
// [est]; read only from the year's bites already drawn (purse.js must not draw them: they count the dogs, which read purses)
export const DOSE = { day: 0.5 };
export const doseDaysKnown = (T, id) => (T._bites?.year === T.year && T._bites.m.has(id) ? BITE.doses.length * DOSE.day : 0);
// 35 A (animals -> media): the street a dog lies up on, by the street signs' own names (world/streetsigns.js)
export function dogStreet(T, dog) {
  const plan = T._plan?.plan; if (!plan || !dog) return null;
  const names = (plan._names ||= roadNames(plan.roads)); let best = -1, bd = Infinity;
  plan.roads.forEach((R, i) => { const d = lineD(dog.x, dog.z, R.pts); if (d < bd) { bd = d; best = i; } });
  return best >= 0 ? names[best]?.en ?? null : null;
}
// 35 A (animals -> shared): word of a bite goes round the ties (social/graph.js): someone close to them (a sibling's tie
// or closer) was bitten this year; the person card says so
// 35 A (shared -> animals): bitten the day before (clinic.js bites), so a close tie calls round (meet.js visitOn)
export function bitYesterday(T, id, day) { const d0 = bites(T)?.get(id); return d0 != null && d0 === ((day - 1) % YEAR + YEAR) % YEAR; }
export function heardBite(T, p) {
  const B = bites(T); if (!B?.size) return null;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  for (const [id, w] of T._ties.G.get(p.id) || []) if (w >= 0.6 && id !== p.id && B.has(id)) return `${T.people[id]?.name?.split(' ')[0] || 'one of ours'} was bitten by a street dog this year`;
  return null;
}
