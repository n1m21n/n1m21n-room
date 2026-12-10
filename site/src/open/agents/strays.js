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
import { sunrise, sunset, Y0 } from '../../world/events.js';
import { SELL } from './found.js';
import { spansOn } from '../../world/hours.js';
import { strike, joltOf } from './jolt.js';
import { bandPeople, massOf } from '../contact.js';
import { fundedShare } from './council.js';
import { purse, gap } from './purse.js';
import { nearestPlace } from './reach.js';

export const STRAY = { people: 20, kg: 18 };   // kg: a medium street dog, about 15-20 kg
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v | 0), 16777619); return (h >>> 0) / 4294967296; };

export function strays(T) {
  const W = T._plan; if (!W) return [];
  if (W.strays?.year === T.year) return W.strays.list;
  const lots = W.plan.lots, sites = lots.filter(L => L.founded && L.use === SELL.use && L.era <= T.year);
  const fed = new Float64Array(sites.length), spare = new Map();
  // the share of each ward's homes with scraps to spare (not short of the year's need)
  for (const [id, H] of W.E?.H || []) { const h = T.hh.get(id), p = H.lot && h && purse(T, h); if (!p) continue; const s = spare.get(H.lot.ward) || [0, 0]; s[0]++; if (gap(p.have, p.need) <= 0) s[1]++; spare.set(H.lot.ward, s); }
  const spareOf = w => { const s = spare.get(w); return s && s[0] ? s[1] / s[0] : 1; };
  // 35 A (animals -> space): a home's scraps go to the grocer its people walk to, by the streets (reach.js), not the
  // nearest in a straight line; a home with no way there by the streets feeds the nearest one it can see
  const idx = new Map(sites.map((s, i) => [s, i]));
  if (sites.length) for (const L of lots) {
    if (!(L.people > 0) || L.era > T.year) continue;
    let b = idx.get(nearestPlace(T, SELL.use, L)?.lot);
    if (b == null) { let bd = Infinity; sites.forEach((s, i) => { const d = (s.x - L.x) ** 2 + (s.z - L.z) ** 2; if (d < bd) { bd = d; b = i; } }); }
    fed[b] += L.people;
  }
  const list = [];
  sites.forEach((s, i) => {
    // whole dogs: the fraction left over is a dog on the lot's own draw, so the town's count stays people / STRAY.people
    const want = fed[i] / STRAY.people * (0.5 + 0.5 * spareOf(s.ward)) * (2 - fundedShare(T, s.ward)), n = Math.floor(want) + (hash(s.x, s.z, T.year) < want % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const a = 2 * Math.PI * hash(s.x, s.z, k, 1), r = 2 + 4 * hash(s.x, s.z, k, 2);   // where it lies up: round the site's front
      list.push({ id: list.length, site: s, ward: s.ward, x: s.x + r * Math.cos(a), z: s.z + r * Math.sin(a) });
    }
  });
  W.strays = { year: T.year, list };
  return list;
}

// how hot it is out in the open: the sun's height through the day, 0 at sunrise and sunset, 1 at noon
const sunUp = (doy, h) => { const r = sunrise(doy), s = sunset(doy); return h <= r || h >= s ? 0 : Math.sin(Math.PI * (h - r) / (s - r)); };

export function strayAt(T, dog, doy, hour) {
  const wet = rainOn(T.seed, T.year ?? Y0, doy);   // the day's rain (0 dry .. 1 a downpour)
  // a day back and today up to the hour: hunger is the hours since it last ate over a day (capped at fully hungry)
  let since = 0, act = 'rest';
  const year = T.year ?? Y0, open = d => { try { return spansOn(dog.site.use, year, d).spans; } catch { return []; } }, o0 = open((doy + 364) % 365), o1 = open(doy);
  for (let k = -24; k <= Math.floor(hour); k++) {
    const h = ((k % 24) + 24) % 24, d = k < 0 ? (doy + 364) % 365 : doy, w = k < 0 ? rainOn(T.seed, year, d) : wet;
    const food = (k < 0 ? o0 : o1).some(([a, b]) => h + 0.5 > a && h + 0.5 < b);
    const hunger = Math.min(1, since / 24), out = Math.min(1, sunUp(d, h + 0.5) + w);
    // eat if going hungry costs at least as much as being out now (35: at full hunger in a downpour both are 1, and a
    // dog that would rather starve than get wet never ate on a day of rain; a hungry dog goes out in it)
    if (food && hunger > 0 && cost(hunger) >= cost(out)) { act = 'eat'; since = 0; } else { act = w > 0 ? 'shelter' : 'rest'; since++; }
  }
  const s = dog.site, at = act === 'eat' ? { x: s.x + (dog.x - s.x) * 0.3, z: s.z + (dog.z - s.z) * 0.3 } : { x: dog.x, z: dog.z };
  return { ...at, act, hunger: Math.min(1, since / 24) };
}

// the knock lands as a person's would, scaled by how much lighter a dog is than a person (contact.js massOf)
export const scare = (T, dog, speed, at) => strike(T, 'dog' + dog.id, bandPeople(speed * Math.sqrt(massOf('person') / massOf('dog'))), at);
export const dogFear = (T, dog, at) => joltOf(T, 'dog' + dog.id, at)?.fear || 0;
