import { dm } from '../pow.js';
// How the town's conditions reach one person's mind (the room man). The society engine says what is happening out
// there; this file says what it does to him: his worldview drifts, his body chemistry carries a tonic load, what he
// wants to do shifts (Maslow, scarcity tunnel, curfew), and big days become flashbulb memories.
// Every coefficient is in M below. Pure + deterministic: same society + same day -> same answer.
//
// Models used (one line each, where the number comes from is in M):
//   appraisal   Lazarus & Folkman 1984: stress = threat x (1 - coping); coping = agency x trust x (1 - allostatic load)
//   allostasis  McEwen 1998: chronic threat raises the cortisol baseline itself, and it recovers over years
//   hedonic     Brickman 1978: good or bad fortune fades as expectations catch up (adaptTau)
//   loss        Kahneman & Tversky 1979: a loss weighs ~2x a same-sized gain
//   helpless    Seligman 1967: repeated uncontrollable shocks lower agency; growth (Tedeschi & Calhoun 1996) if coped
//   anomie      Durkheim 1897: fast change in norms (not just bad times) erodes meaning (serotonin, here)
//   solidarity  Solnit 2009 / Fritz 1961: a shared disaster raises oxytocin and closeness for weeks
//   scarcity    Mullainathan & Shafir 2013: money worry narrows attention to the urgent (work up, play and art down)
//   Maslow      1943: unmet safety needs gate the upper ones (soft gate: a multiplier, never a ban)
import { clamp } from '../sim/rng.js';
import { P } from './params.js';

export const M = {
  // tonic offsets at full load (neuro units above/below base); a rate offset/tau keeps the offset steady against decay
  tonic: { CORT: 0.22, NE: 0.14, HT: -0.12, DA: -0.08, OXY: 0.10 },
  alloGain: 0.6,              // allostatic load adds this share of the cortisol offset on top, even after threat passes
  dayTau: { hope: 120, trust: 300, agency: 200, meaning: 260, allo: 900, expect: 550 },   // days
  lossAversion: P.agents.lossAversion,
  helplessK: P.agents.helplessK, growthK: P.agents.growthK,
  tunnelAt: 0.35,             // money pressure above this starts to narrow attention
  curfewMul: 0.18, outdoorDisasterMul: 0.12, festivalMul: 1.5,
  fortuneRate: 0.9 / 52,      // personal lucky / unlucky events per week (Pluchino luckRate, per person)
};

const OUTDOOR = new Set(['cycle', 'motor_ride', 'drive', 'beach', 'swim', 'jungle', 'city_walk', 'run', 'country_walk', 'shop', 'visit_flat', 'nature_escape', 'city_visit']);
const PLAY = new Set(['guitar', 'keys', 'records', 'tv', 'dance', 'boxing', 'gallery_view', 'build', 'snake', 'read']);
const WORK = new Set(['work', 'work_through', 'night_work']);
const SOCIAL = new Set(['greet', 'visit_flat', 'city_visit', 'dance', 'shop']);
const NEWS = new Set(['tv', 'window', 'pace']);   // watching the world: rumination in hard times

function h01(a, b) { let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }

export function makeMindLink({ society, seed = 7, neuroDef = null } = {}) {
  // his own worldview, separate from the town's average (he starts as an average citizen)
  const W = { hope: 0.6, trust: 0.55, agency: 0.62, meaning: 0.55, allo: 0.1, expect: 0, wealthMood: 0, lastDay: null, seen: {}, fortune: [] };
  let cache = { day: null, s: null, load: null };
  const seedN = typeof seed === 'number' ? seed : [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

  function stateAt(tMin) {
    const day = Math.floor(tMin / 1440);
    if (cache.day === day) return cache;
    const s = society.at(tMin);
    catchUp(day, s);
    cache = { day, s, load: loads(s) };
    return cache;
  }

  // what each pillar threatens, 0..1
  function loads(s) {
    const e = s.economy, p = s.politics, c = s.climate, so = s.social;
    const econ = clamp(1.6 * Math.max(0, e.unemployment - 0.05) * 4 + 1.5 * Math.max(0, e.inflation - 0.04) + (e.regime === 'bust' ? 0.25 : 0) + 0.6 * Math.max(0, e.food - 1.1));
    const pol = clamp({ peace: 0.02, tension: 0.25, unrest: 0.6, war: 0.95, recovery: 0.35 }[p.regime] + 0.3 * so.crime + 0.2 * so.polar);
    const dis = clamp(c.disaster ? 0.4 + 0.6 * (c.disaster.sev ?? 0.5) : 0) + clamp(c.homesLost * 2, 0, 0.3);
    const w = P.mind.threatW;
    const threat = clamp(w.econ * econ + w.politics * pol + w.disaster * dis);
    const scarcity = clamp(0.5 * econ + 0.4 * Math.max(0, e.food - 1) * 3 + (c.disaster ? 0.15 : 0));
    const curfew = p.regime === 'war' ? 1 : p.regime === 'unrest' ? 0.6 : 0;
    const anomie = s.mind.anomie;
    const shared = c.disaster ? 1 : p.regime === 'war' ? 0.6 : 0;    // a threat everyone faces together
    return { econ, pol, dis, threat, scarcity, curfew, anomie, shared, festival: so.festival, disaster: c.disaster?.kind ?? null };
  }

  // daily worldview update (also replays days he was away, cheaply)
  function catchUp(day, sNow) {
    if (W.lastDay == null) { W.lastDay = day - 1; seedFromTown(sNow); }
    const from = Math.max(W.lastDay + 1, day - 60);
    for (let d = from; d <= day; d++) stepDay(d, d === day ? sNow : society.at(d * 1440));
    W.lastDay = day;
  }
  function seedFromTown(s) { W.hope = s.mind.hope; W.trust = s.mind.trust; W.agency = s.mind.agency; W.meaning = s.mind.meaning; W.allo = s.mind.allo; }

  function stepDay(d, s) {
    const L = loads(s), T = M.dayTau;
    const coping = clamp(W.agency * (0.5 + 0.5 * W.trust) * (1 - 0.6 * W.allo));
    const stress = L.threat * (1 - coping);
    const ease = (x, target, tau) => x + (target - x) / tau;
    // personal fortune: rare weekly draw, seeded by (seed, week); loss-averse reading
    let luck = 0;
    if (d % 7 === 0) {
      const u = h01(seedN ^ 0x5eed, d);
      if (u < M.fortuneRate) luck = 1; else if (u > 1 - M.fortuneRate * (1 + L.econ)) luck = -1;   // hard times make bad luck likelier
      if (luck) { W.fortune.push({ day: d, luck }); if (W.fortune.length > 40) W.fortune.shift(); }
    }
    const felt = luck > 0 ? 0.12 : luck < 0 ? -0.12 * M.lossAversion : 0;
    W.wealthMood += felt; W.wealthMood *= dm.exp(-1 / (P.agents.adaptTau * 365));          // hedonic fade
    // a shock he could not control: helplessness if he was not coping, growth if he was
    const shock = (L.disaster && !W.seen['d' + L.disaster + (d >> 4)]) || luck < 0;
    if (L.disaster) W.seen['d' + L.disaster + (d >> 4)] = 1;
    if (shock) W.agency = clamp(W.agency + (coping > 0.45 ? M.growthK : -M.helplessK) * 0.08);
    W.hope = clamp(ease(W.hope, clamp(0.62 - 0.6 * L.threat + 0.25 * W.wealthMood + (s.economy.regime === 'boom' ? 0.06 : -0.04)), T.hope));
    W.trust = clamp(ease(W.trust, clamp(s.social.trust * 0.7 + 0.3 * s.politics.legit - 0.2 * L.pol + 0.15 * L.shared), T.trust));
    W.agency = clamp(ease(W.agency, 0.6 - 0.15 * L.econ, T.agency));
    W.meaning = clamp(ease(W.meaning, clamp(0.58 - 0.5 * L.anomie + 0.12 * L.shared + (L.festival ? 0.1 : 0)), T.meaning));
    W.allo = clamp(W.allo + stress * 0.006 - W.allo / T.allo);
  }

  // per-second neuro push: offset/tau keeps a steady offset of that size against each variable's own decay
  function tonic(tMin, dt) {
    const { load: L } = stateAt(tMin), out = {}, def = neuroDef?.vars;
    const coping = clamp(W.agency * (0.5 + 0.5 * W.trust) * (1 - 0.6 * W.allo));
    const stress = L.threat * (1 - coping);
    const off = {
      CORT: M.tonic.CORT * stress + M.alloGain * M.tonic.CORT * W.allo,
      NE: M.tonic.NE * (0.6 * L.threat + 0.4 * L.curfew),
      HT: M.tonic.HT * (L.anomie * 1.5 + 0.5 * (1 - W.meaning) - 0.4),
      DA: M.tonic.DA * (0.62 - W.hope) * 3 + 0.03 * W.wealthMood,
      OXY: M.tonic.OXY * (L.shared * 0.8 + (L.festival ? 0.6 : 0)),
    };
    for (const [k, o] of Object.entries(off)) { const tau = def?.[k]?.tau || 600; out[k] = (o / tau) * dt; }
    return out;
  }

  // act score multiplier (Maslow gate, scarcity tunnel, curfew, disaster, festival, rumination)
  function actMul(name, tMin) {
    const { load: L } = stateAt(tMin);
    let m = 1;
    const tunnel = clamp((L.scarcity - M.tunnelAt) / (1 - M.tunnelAt));
    if (WORK.has(name)) m *= 1 + 1.2 * tunnel;
    if (PLAY.has(name) || name.startsWith('art_')) m *= 1 - 0.45 * tunnel - 0.25 * Math.max(0, L.threat - 0.5);
    if (OUTDOOR.has(name)) m *= (1 - (1 - M.curfewMul) * L.curfew) * (L.disaster && L.disaster !== 'epidemic' && L.disaster !== 'heatwave' ? M.outdoorDisasterMul : 1);
    if (L.disaster === 'epidemic' && SOCIAL.has(name)) m *= 0.35;
    if (L.disaster === 'heatwave' && OUTDOOR.has(name)) m *= 0.5;
    if (L.festival && SOCIAL.has(name)) m *= M.festivalMul;
    if (NEWS.has(name)) m *= 1 + 0.8 * L.threat;
    if (name === 'sleep') m *= 1 - 0.25 * L.threat * (1 - W.agency);   // worry keeps him up
    return clamp(m, 0.03, 4);
  }

  // daily flashbulb events: the first day of a disaster / war / crash / festival; returns [{id, face, note, interrupt, stick}]
  function events(tMin) {
    const { s, load: L, day } = stateAt(tMin), out = [];
    const key = (k) => { if (W.seen[k]) return false; W.seen[k] = 1; return true; };
    if (L.disaster && key('ev:' + L.disaster + ':' + (day >> 4))) out.push({ id: 'disaster:' + L.disaster, face: 'alarm', interrupt: L.disaster === 'quake' || L.disaster === 'cyclone' ? 'hard' : 'soft', stress: 0.85, valence: 0.2 });
    const reg = s.politics.regime;
    if (W.lastReg !== undefined && W.lastReg !== reg && key('pol:' + reg + ':' + day)) {
      if (reg === 'war') out.push({ id: 'war:start', face: 'anxious', interrupt: 'soft', stress: 0.9, valence: 0.15 });
      if (reg === 'unrest') out.push({ id: 'unrest', face: 'uneasy', interrupt: 'none', stress: 0.6, valence: 0.35 });
      if (reg === 'recovery') out.push({ id: 'ceasefire', face: 'relieved', interrupt: 'none', stress: 0.4, valence: 0.7 });
    }
    W.lastReg = reg;
    if (s.economy.regime === 'bust' && key('bust:' + Math.floor(day / 120))) out.push({ id: 'recession', face: 'uneasy', interrupt: 'none', stress: 0.55, valence: 0.35 });
    if (L.festival && key('fest:' + L.festival + ':' + day)) out.push({ id: 'festival:' + L.festival, face: 'joyful', interrupt: 'none', stress: 0.15, valence: 0.85 });
    const f = W.fortune.at(-1);
    if (f && f.day === day && key('luck:' + day)) out.push(f.luck > 0 ? { id: 'fortune:lucky', face: 'delighted', interrupt: 'none', stress: 0.15, valence: 0.85 } : { id: 'fortune:misfortune', face: 'sad', interrupt: 'soft', stress: 0.6, valence: 0.2 });
    return out;
  }

  // nature / city pulls for pickAct; pay and cost multipliers for era
  function pulls(tMin) {
    const { load: L } = stateAt(tMin);
    const outside = (1 - (1 - M.curfewMul) * L.curfew) * (L.disaster && L.disaster !== 'heatwave' ? 0.2 : 1);
    return { nature: outside * (1 + 0.5 * L.threat * W.agency), city: outside * (L.disaster === 'epidemic' ? 0.3 : 1) * (L.festival ? 1.5 : 1) };
  }
  function money(tMin) {
    const { s } = stateAt(tMin);
    return { payMul: clamp(s.economy.wage / 2.8 * (1 + s.economy.gap), 0.4, 1.6), costMul: clamp(1 + s.economy.inflation * 3 + 0.5 * (s.economy.food - 1), 0.6, 2) };
  }
  // thought bias for the workspace: which worries / hopes surface
  function thought(tMin) {
    const { load: L } = stateAt(tMin);
    const topics = [['money', L.econ], ['safety', L.pol], ['weather', L.dis], ['people', L.shared + (L.festival ? 0.5 : 0)], ['meaning', L.anomie * 2]];
    topics.sort((a, b) => b[1] - a[1]);
    return { topic: topics[0][1] > 0.15 ? topics[0][0] : null, weight: topics[0][1] };
  }

  function summary(tMin) {
    const { s, load } = stateAt(tMin);
    return { worldview: { hope: +W.hope.toFixed(3), trust: +W.trust.toFixed(3), agency: +W.agency.toFixed(3), meaning: +W.meaning.toFixed(3), allo: +W.allo.toFixed(3), wealthMood: +W.wealthMood.toFixed(3) }, load: Object.fromEntries(Object.entries(load).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])), thought: thought(tMin), headline: society.headline?.(tMin), date: s.date };
  }
  const snapshot = () => JSON.parse(JSON.stringify(W));
  const restore = (o) => { if (o) Object.assign(W, JSON.parse(JSON.stringify(o))); cache = { day: null }; };
  return { stateAt, tonic, actMul, events, pulls, money, thought, summary, snapshot, restore, W };
}
