import { dm } from '../../pow.js';
// 34 W8 · media: the town's morning paper and its radio. What they cost and what they give a home (together.js weighs
// them day by day), and what the paper prints: the notices the town's sellers put in when they open or shut
// (found.js notice), the kept places the ward's rate leaves shut today (upkeep.js keptOn) and how much of last year's
// rate came in (council.js); 34 W13: who is down sick and who saw a doctor (clinic.js), how many took the paper
// yesterday (together.js), the town's grocers (found.js), its stray dogs (strays.js) and a full moon (laws.js). A plan loaded already founded (world/founded.js) prints from the year on each founded lot. The post office pins up the day's paper (main.js paperBoards).
//   notice(plan, q)          a seller's notice of opening or shutting, printed the year it happens
//   edition(T, day)          -> [['en', text]] the day's front page
//   programmeOn(T, day)      -> { feel, list: [{ id, file, title }] } the radio's pieces today, for how its listeners felt
import { pairBond } from '../../social/bonds.js';
import { SELL } from './found.js';
import { townRest } from './together.js';
import { filmOn } from './fun.js';
import { keepOf, keptOn, dogsAtWaste } from './upkeep.js';
import { YEAR } from '../../world/events.js';
import { fundedShare, asksOn, ASK_WORDS, reliefLine } from './council.js';
import { sickOn, seesDoctorOn } from './clinic.js';
import { strays } from './strays.js';
import { moonDay, FULL_MOON } from './laws.js';
import { paperOn, radioOn, moodOn } from './together.js';
import { MIDI_PIECES } from '../../sim/data/midi.gen.js';
import { knocksOn } from '../contact.js';
import { greenest, binsDown } from './green.js';
import { placesNow } from './reach.js';
import { jobsBoard } from './work.js';
import { isHere } from '../../social/town.js';
import { frontWalk, STAND_ALONG } from '../../world/frontage.js';

// step 16: the morning paper, brought to the door from the post office before the day starts. It prints which shops
// open today, so a reader whose shop is shut does not walk there. Nobody is told to take it: a person keeps a running
// worth of it (the walks to a shut shop it would have saved) and takes it while that beats the price
// read: hours a reader spends on it, about half an hour (an estimate; readership surveys put daily reading at 20-40 min)
export const PAPER = { price: 3, round: 5.5, read: 0.5 };
// step 16: a radio set in the home, tuned to the town's one programme. On an evening in, it is a little company (a voice
// in the room, far less than a person). A household keeps a running worth of the evenings in it would have eased and
// buys a set once that worth over the set's life beats its price; the set lasts its years, then they choose again
export const RADIO = { price: 400, years: 8, company: 0.1 };

export function notice(plan, q) { (plan.notices ||= []).push({ year: q.year, use: q.use || plan.lots[q.lot]?.use, ward: q.ward ?? plan.lots[q.lot]?.ward, close: !!q.close, rates: q.rates }); }

// 35 A: the day's items a reader can take to heart, as data (temper.js newsOf): yesterday's knocks, the latest rates
// notice, and the shops opened or shut this year with their wards
export function news(T, day) {
  const plan = T._plan?.plan; if (!plan) return null;
  const all = plan.notices || [], now = all.filter(n => n.year === T.year && n.rates == null);
  return { knocks: knocksOn(T, day - 1), rates: all.filter(n => n.year <= T.year && n.rates != null).pop() || null, shops: now };
}
export function edition(T, day) {
  const W = T._plan; if (!W) return [];
  const plan = W.plan, all = plan.notices?.length ? plan.notices : plan.lots.filter(L => L.founded && L.since).map(L => ({ year: L.since, use: L.use, ward: L.ward })).sort((p, q) => p.year - q.year);
  const ns = all.filter(n => n.year <= T.year && n.rates == null), rn = all.filter(n => n.year <= T.year && n.rates != null).pop(), last = ns[ns.length - 1], year = ns.filter(n => n.year === T.year);
  const kept = plan.lots.filter(L => keepOf(L.use) > 0 && L.era <= T.year), closed = kept.filter(L => !keptOn(T, L.ward, day, L.use)).length;
  const wards = [...new Set(kept.map(L => L.ward))], paid = wards.length ? wards.reduce((s, w) => s + fundedShare(T, w), 0) / wards.length : 1;
  const out = [['en', `Morning paper, day ${(day % YEAR) + 1}`]];
  if (last) out.push(['en', `${last.use} ${last.close ? 'shut' : 'opened'}, ward ${last.ward}, ${last.year}`]);
  out.push(['en', `${year.filter(n => !n.close).length} opened, ${year.filter(n => n.close).length} shut this year`]);
  const here = T.people.filter(p => p.died == null && p.left == null), y = day - 1;
  let sick = 0, doc = 0, read = 0; for (const p of here) { if (sickOn(T, p.id, day)) sick++; if (seesDoctorOn(T, p.id, day)) doc++; if (paperOn(T, p.id, y)) read++; }
  out.push(['en', `${sick} down sick, ${doc} to see a doctor`], ['en', `${plan.lots.filter(L => L.use === SELL.use && L.era <= T.year).length} grocers, some ${strays(T).length} stray dogs`]);
  if (rn) out.push(['en', `Ward ${rn.ward} paid ${Math.round(rn.rates * 100)}% of its rates in ${rn.year}`]);   // the council's notice (council.js)
  if (read) out.push(['en', `${read} took this paper yesterday`]);
  // 35 media r2 (society -> media): the town's own count, the people living here, born and died this year (social/town.js)
  { const born = T.people.filter(p => p.born === T.year && p.left == null).length, died = T.people.filter(p => p.died === T.year).length;
    out.push(['en', `${here.length} living in the town; ${born} born, ${died} died this year`]); }
  const kn = knocksOn(T, y);   // 35 A (media -> physics): yesterday's knocks in the street (contact.js)
  if (kn?.down) out.push(['en', `${kn.down} knocked down in the street yesterday`]);
  if (kn?.crash) out.push(['en', `${kn.crash} crash${kn.crash > 1 ? 'es' : ''} on the roads yesterday`]);
  if (kn?.rows) out.push(['en', `${kn.rows} row${kn.rows > 1 ? 's' : ''} in the street over it`]);   // 35 A: who made a row (contact.js, temper.js)
  if (kn?.streets?.length) out.push(['en', `Worst on ${kn.streets.sort((a, b) => kn.streets.filter(x => x === b).length - kn.streets.filter(x => x === a).length)[0]}`]);
  if (kn?.care?.length) out.push(['en', `${kn.care.length} seen to at the ${[...new Set(kn.care.map(c => c.use))].join(' and the ')}`]);
  for (const g of dogsAtWaste(T, day).slice(0, 2)) out.push(['en', `Ward ${g.ward}'s waste point not cleared: ${g.n} dog${g.n > 1 ? 's' : ''} at it${g.street ? ', on ' + g.street : ''}`]);   // 35 A (municipal -> animals; the street: animals -> media)
  const gr = day % 7 === 0 && greenest(T);   // 35 A (nature): the week's garden column, and a storm's damage
  if (gr?.best && gr.best.ward !== gr.worst.ward) out.push(['en', `Greenest verges: ward ${gr.best.ward}${gr.best.street ? `, along ${gr.best.street}` : ''}; barest: ward ${gr.worst.ward}`]);
  const bins = binsDown(T, y); if (bins) out.push(['en', `Storm yesterday: ${bins} street bin${bins > 1 ? 's' : ''} blown over`]);
  const ask = day % 7 === 3 && asksOn(T, day)[0];   // 35 A (politics): the week's council column, the loudest ask
  if (ask) out.push(['en', `Council: ward ${ask.ward} asks about ${ASK_WORDS[ask.about]} (${Math.round(ask.share * 100)}% of it)`]);
  if (day % 7 === 5) out.push(['en', jobsBoard(T)]);   // 35 media (work -> media): the week's wanted column, as the jobs board reads it (work.js)
  if (day % 7 === 6) { const wed = here.filter(p => p.spouse != null && p.spouse > p.id && T.people[p.spouse] && isHere(T.people[p.spouse])).length, court = here.filter(p => p.court != null && p.court > p.id).length;   // 35 media (bonds -> media): the week's household column
    out.push(['en', `${wed} married couples in the town, ${court} courting`]); }
  const rel = day % 7 === 3 && reliefLine(T); if (rel) out.push(['en', rel]);   // 35 politics r2: the general body's write-off
  if (moonDay(day) === FULL_MOON) out.push(['en', 'Full moon tonight']);
  if (kept.length) out.push(['en', `${closed} of ${kept.length} kept places shut today`]);
  // 35 A (entertainment -> media): the week's picture at each cinema (fun.js filmOn, the same title its counter sells)
  { const on = [...new Set(townRest(T).venues.filter(v => v.f.name === 'cinema').map(v => filmOn(T, v.f, day)))]; if (on.length) out.push(['en', `At the pictures this week: ${on.join('; ')}`]); }
  // 35 media r2: the rate as the council funded each ward this year (council.js setFunded), the lowest named
  const fw = [...(W.funded || new Map())].sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  if (fw.length) out.push(['en', `Ward rates came in ${Math.round(fw.reduce((t, [, f]) => t + f, 0) / fw.length * 100)}%; lowest ward ${fw[0][0]}, ${Math.round(fw[0][1] * 100)}%`]);
  else if (kept.length) out.push(['en', `Ward rates came in ${Math.round(paid * 100)}%`]);
  return out;
}

// 35 A (media -> room): the radio's programme is chosen from his own profiled pieces (sim/data/midi.gen.js, each scored
// for the feelings it suits), to how the town's listeners ended last evening (together.js moodOn over those who had
// the radio on): alone -> lonely, broke -> anxious and sad, worn -> drowsy and calm, the rest content. Heard in the
// cafes, the music shops and any home radio (cafe-music.js), and named when he turns a set on.
// ON_AIR: only what the town may broadcast: public-domain editions and the project's own pieces (media/midi/CREDITS.txt)
const ON_AIR = /^(aguado|bwv|archangelsky|lobe|mit_|spirit|aminor|spanish|clair|curious|dazed|happy|tired|uneasy|gen-|guitar-gen-)/;
export const PROGRAMME = { pieces: 8, vary: 0.05 };
const hash = (s, d) => { let h = 2166136261 ^ d; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
export function pieceTitle(id) {
  const a = id.split('__')[0];
  let m = /^aguado-op(\d+)n(\d+)$/.exec(a); if (m) return `Aguado, Op. ${+m[1]} No. ${+m[2]}`;
  m = /^aguadoop(\d+)no(\d+)$/.exec(a); if (m) return `Aguado, Op. ${m[1]} No. ${m[2]}`;
  m = /^bwv-?(\w+?)(?:_.*)?$/.exec(a); if (m) return `Bach, BWV ${m[1]}`;
  m = /^guitar-gen-(\d+)$/.exec(a); if (m) return `Guitar piece No. ${+m[1]}`;
  m = /^gen-(\d+)$/.exec(a); if (m) return `Piano piece No. ${+m[1]}`;
  return a.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
// 35 bonds -> room: a listener with a spouse at home (social/bonds.js) ends the evening less alone, by how strong their bond is
const bondOf = (T, p) => pairBond(T, p, T.people[p.spouse]) === 'spouse' ? p.bond ?? 0 : 0;
export function programmeOn(T, day) {
  const d = ((day % YEAR) + YEAR) % YEAR;
  if (T._prog?.day === d && T._prog.year === T.year) return T._prog.v;
  let n = 0, alone = 0, broke = 0, worn = 0;
  for (const p of T.people) { if (!radioOn(T, p.id, d - 1)) continue; const m = moodOn(T, p.id, d - 1); if (!m) continue; n++; alone += m.alone * (1 - bondOf(T, p)); broke += m.broke; worn += m.worn; }
  if (n) { alone /= n; broke /= n; worn /= n; }
  const w = { lonely: alone, anxious: broke, sad: (alone + broke) / 2, drowsy: worn, calm: worn / 2, content: Math.max(0, 1 - Math.max(alone, broke, worn)) };
  const ws = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const list = Object.entries(MIDI_PIECES).filter(([id]) => ON_AIR.test(id))
    .map(([id, P]) => ({ id, file: '/media/midi/' + P.file, title: pieceTitle(id), s: Object.entries(w).reduce((a, [e, x]) => a + x * (P.suits?.[e] || 0), 0) / ws + PROGRAMME.vary * hash(id, d) }))
    .sort((a, b) => b.s - a.s).slice(0, PROGRAMME.pieces).map(({ id, file, title }) => ({ id, file, title }));
  const top = Object.entries(w).sort((a, b) => b[1] - a[1])[0][0];
  const v = { feel: { listeners: n, alone, broke, worn, top }, list };
  T._prog = { year: T.year, day: d, v }; return v;
}

// 35 media r1 (Dimensions, Look): the paper as it is pinned up at the post office: the front page and the second page
// side by side, each the size of a broadsheet's front page (305 x 578 mm, Wikipedia "Broadsheet": the US front page),
// newsprint grey-white with black ink, its middle at eye height on a stand of the same width
export const PAGE = { w: 0.305, h: 0.578, eye: 1.5, stand: { w: 0.7, d: 0.06, h: 1.85 } };
// the edition laid on the two pages: the masthead heads the first, the rest split in two
export function pagesOf(lines) {
  if (!lines?.length) return [];
  const [head, ...rest] = lines, half = Math.ceil(rest.length / 2);
  return [[head, ...rest.slice(0, half)], rest.length > half ? [['en', `${head[1]}, page 2`], ...rest.slice(half)] : null].filter(Boolean);
}
// 35 media r1 (Sound): a home radio heard through its window. A household that had the set on this evening (together.js
// radioOn, the sim's evening in) plays the town's programme from home between 18 and 22 h (the sim's evening in; radio
// surveys put the day's listening in the morning and the afternoon drive, falling after 18 h: Nielsen 2014, so only a
// home's own evening set is heard, not a street of them); the nearest few within reach, nearest first. at: plan frame
export const WINDOW_RADIO = { from: 18, to: 22, reach: 30, most: 2 };
export function radiosHeard(T, day, hour, at) {
  const W = T._plan; if (!W || !at || !(hour >= WINDOW_RADIO.from && hour < WINDOW_RADIO.to)) return [];
  const out = [];
  for (const [id, H] of W.E.H) {
    if (!H.lot) continue; const e = dm.hypot(H.lot.x - at.x, H.lot.z - at.z); if (e > WINDOW_RADIO.reach) continue;
    const h = T.hh.get(id); if (!h?.members?.size) continue;
    if ([...h.members].some(pid => radioOn(T, pid, day))) out.push({ hh: id, x: H.lot.x, z: H.lot.z, e });
  }
  return out.sort((a, b) => a.e - b.e || String(a.hh).localeCompare(String(b.hh))).slice(0, WINDOW_RADIO.most);
}
// 35 media r1 (Interaction, Edge): the paper he bought, read later. It is that day's edition, named so when it is old;
// a town with no plan or no post office yet prints nothing
export function readPaper(T, boughtDay, today) {
  const W = T._plan; if (!W) return null;
  if (!standsOf(T).length) return null;
  const d = Number.isFinite(boughtDay) && boughtDay <= today ? boughtDay : today, lines = edition(T, d); if (!lines.length) return null;   // a day ahead of today (a clock set back) reads as today's
  const age = today - d;
  return { lines, age, note: age <= 0 ? "today's paper" : age === 1 ? "yesterday's paper" : `a paper ${age} days old` };
}
// 35 media r1: where the paper is pinned up: one stand out front of each post office (the planning table's facility or
// an agents' lot), on its street side (the face nearer the street node the walkers reach it by), 1 m out, facing the
// street. Plan frame: { key, x, z, ry }
export function standsOf(T) {
  const W = T._plan; if (!W) return [];
  if (W.paperStands?.year === T.year && W.paperStands.sig === W.sig) return W.paperStands.list;                // the stands move only when a year's places do
  return (W.paperStands = { year: T.year, list: placesNow(T, 'post office').filter(q => !q.lot || q.lot.era == null || q.lot.era <= T.year).map(q => {
    const f = q.fac || q.lot, w = frontWalk(W.plan.roads, { x: q.x, z: q.z, a: f.a, d: f.d }, { along: STAND_ALONG }); if (!w) return null;
    return { key: `paper:${Math.round(q.x)},${Math.round(q.z)}`, x: w.x, z: w.z, ry: w.ry };
  }).filter(Boolean) }, W.paperStands.sig = W.sig, W.paperStands).list;
}
