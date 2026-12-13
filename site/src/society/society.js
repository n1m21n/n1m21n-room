import { dm, pw } from '../pow.js';
// The society engine: one seeded, deterministic world that every person in the n1m21n room lives inside.
// Seven pillars step once a story day (citizens once a week), each on a published model (params.js says which):
//   climate   seasons, a warming trend, weather anomalies, droughts, and Poisson natural hazards with heavy tails
//   economy   Hamilton boom/bust regimes, Minsky leverage and crashes, Okun unemployment, Phillips inflation, Taylor rate
//   trade     openness and disruption (war, disaster, unrest), food prices, livelihoods
//   social    trust, crime (Becker), cohesion, festivals, opinion clusters (Deffuant + Schelling over 240 citizens)
//   politics  Turchin's political stress index, legitimacy, peace -> tension -> unrest -> war -> recovery, war memory
//   fortune   talent vs luck events per citizen (Pluchino 2018), so wealth and inequality are emergent, not set
//   mind      each citizen's worldview (hope, trust, agency, meaning, allostatic load) moves with what they live through
// Instability is not a separate switch: it is what these equations do when their noise and hazard rates are high.
// vol[pillar] (settings) scales them: 0 rigid, 1 normal, 3 chaos. at(tMin) gives the state of any story minute.
import { P } from './params.js';
import { makeRng, hashSeed, clamp } from '../sim/rng.js';

export const PILLARS = ['climate', 'economy', 'trade', 'social', 'politics', 'fortune', 'mind'];
export const REGIMES = ['peace', 'tension', 'unrest', 'war', 'recovery'];
const DAY_MS = 86400000, YR = 1 / 365;
const gaussPdf = (x, m, w) => dm.exp(-0.5 * ((x - m) / w) ** 2);

export function dateOf(day) { return new Date(P.clock.epochMs + day * DAY_MS); }
export function doyOf(day) { const d = dateOf(day); return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / DAY_MS) + 1; }
export function seasonOf(doy) { return doy < 60 || doy >= 335 ? 'winter' : doy < 152 ? 'spring' : doy < 274 ? 'wet summer' : 'autumn'; }
const startDay = () => Math.round((Date.UTC(P.clock.startYear, 9, 17) - P.clock.epochMs) / DAY_MS);

// ------------------------------------------------------------------------------------------------ citizens
function makeCitizens(rng) {
  const A = P.agents, out = [];
  for (let i = 0; i < A.n; i++) out.push({
    id: i, hood: i % A.hoods, talent: clamp(A.talentMean + A.talentSd * rng.gauss()), wealth: 1, employed: rng.chance(0.94),
    opinion: clamp(rng.gauss() * 0.35, -1, 1), neuro: clamp(0.5 + 0.18 * rng.gauss()), age: rng.int(18, 80),
    hope: 0.6, trust: 0.6, agency: 0.6, meaning: 0.55, allo: 0.1, expect: 0, wellbeing: 0.6, lucky: 0, unlucky: 0, hit: 0, warSeen: 0,
  });
  return out;
}
const gini = xs => { const a = [...xs].sort((p, q) => p - q), n = a.length; let s = 0, t = 0; for (let i = 0; i < n; i++) { s += (2 * i - n + 1) * a[i]; t += a[i]; } return t > 0 ? s / (n * t) : 0; };

// ------------------------------------------------------------------------------------------------ the engine
export function makeSociety({ seed = 'n1m21n', vol: vol0 = {} } = {}) {
  const vol = Object.fromEntries(PILLARS.map(k => [k, vol0[k] ?? 1]));
  const base = hashSeed('society', seed);
  const day0 = startDay();
  let S = null, rng = null, day = day0 - 1;
  const states = new Map();                     // day -> frozen summary (kept for the last ~3 years + every 30th day)
  const shocks = [];                            // { day, kind } injected from settings (local only)

  function fresh() {
    rng = makeRng(base);
    S = {
      clim: { temp: 0.5, anom: 0, wet: 0.2, rain: 0, drought: 0, deficit: 0, season: 'autumn', disaster: null, homesLost: 0 },
      econ: { y: 0, regime: 'boom', lev: 0.3, pi: 0.04, pie: 0.04, i: 0.05, u: 0.06, food: 1, A: 1, wage: 1, wTrend: 1, debt: 0.5 },
      trade: { open: 0.6, disrupt: 0, flow: 0.6 },
      soc: { trust: 0.6, crime: 0.06, cohesion: 0.55, polar: 0.3, segreg: 0.1, festival: null, solidarity: 0 },
      pol: { psi: 0.15, mmp: 0.4, emp: 0.4, sfd: 0.4, legit: 0.6, regime: 'peace', since: day0, memory: 0.8, weary: 0, wars: 0 },
      fort: { luck: 0 },
      mind: { hope: 0.6, trust: 0.6, agency: 0.6, meaning: 0.55, allo: 0.1, wellbeing: 0.6, anomie: 0.1 },
      inst: Object.fromEntries(PILLARS.map(k => [k, 0])),
      gini: 0.3, topShare: 0.2, events: [], history: [],
    };
    S.people = makeCitizens(rng.fork('people'));
    day = day0 - 1; states.clear();
  }

  // a draw that depends only on (seed, day, label): history replays the same however far you jump
  const LH = new Map(), lh = l => { let h = LH.get(l); if (h == null) { h = hashSeed(l); LH.set(l, h); } return h; };
  const mix = (a, b, c) => { let h = (a ^ Math.imul(b, 0x9E3779B1) ^ Math.imul(c, 0x85EBCA77)) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); return (h ^ (h >>> 16)) >>> 0; };
  const draw = (label) => makeRng(mix(base, day, lh(label)));
  const u01 = (label) => mix(base, day, lh(label)) / 4294967296;
  const pois = (ratePerYr, label) => u01(label) < 1 - dm.exp(-Math.max(0, ratePerYr) * YR);
  const pareto = (r) => Math.min(1, P.climate.sevScale * pw(1 - r.next() * 0.999, -1 / P.climate.paretoAlpha));
  const event = (pillar, kind, text, sev = 0) => { S.events.push({ pillar, kind, text, sev: +sev.toFixed(2) }); if (sev >= 0.3 || ['war', 'crash', 'peace', 'unrest'].includes(kind)) S.history.push({ day, pillar, kind, text, sev: +sev.toFixed(2) }); if (S.history.length > 400) S.history.shift(); };

  function climate(doy, years) {
    const C = P.climate, c = S.clim, v = vol.climate;
    const seasonal = dm.sin(2 * Math.PI * (doy - C.tPeakDoy + 91) / 365);
    c.anom = c.anom * dm.exp(-1 / C.anomTau) + C.anomSigma * v * Math.sqrt(1 - dm.exp(-2 / C.anomTau)) * rng.gauss();
    c.temp = clamp(C.tMean + C.tAmp * seasonal + c.anom + C.warmingPerYear * years);
    c.wet = clamp(C.wetBase + (C.wetPeak - C.wetBase) * gaussPdf(doy, C.wetDoy, C.wetWidth) + 0.15 * c.anom * -1);
    const r = draw('rain');
    c.rain = r.next() < c.wet ? clamp(0.25 + 0.75 * pw(r.next(), 1.6) * (1 + 0.6 * gaussPdf(doy, C.wetDoy, C.wetWidth))) : 0;
    c.deficit = c.deficit * dm.exp(-1 / C.droughtTau) + (c.wet * 0.5 - c.rain) * (1 - dm.exp(-1 / C.droughtTau));
    c.drought = clamp((c.deficit - 0.04) * 6);
    c.season = seasonOf(doy);
    if (c.disaster && --c.disaster.left <= 0) { event('climate', 'clear', `the ${c.disaster.kind} is over`); c.disaster = null; }
    if (!c.disaster) {
      const gate = { wet: gaussPdf(doy, C.wetDoy, C.wetWidth) * 2.5, late: gaussPdf(doy, 262, 35) * 2.5, hot: c.anom > 0.06 && seasonal > 0.3 ? 6 : 0, any: 1 };
      for (const [kind, h] of Object.entries(C.hazards)) {
        let rate = h.rate * gate[h.season] * v;
        if (kind === 'flood') rate *= 1 + 3 * c.rain;
        if (kind === 'epidemic') rate *= 1 + 2 * S.soc.crime + (S.pol.regime === 'war' ? 2 : 0);
        if (!pois(rate, 'hz:' + kind)) continue;
        const r2 = draw('sev:' + kind), sev = pareto(r2), left = Math.round(h.dur[0] + (h.dur[1] - h.dur[0]) * r2.next());
        c.disaster = { kind, sev, left, total: left, hood: Math.floor(r2.next() * P.agents.hoods) };
        S.econ.y -= h.econ * sev * 4; S.trade.disrupt = clamp(S.trade.disrupt + 0.4 * sev); S.econ.debt += P.econ.reliefCost * sev * 0.3;
        c.homesLost += h.homes * sev; S.soc.solidarity = clamp(S.soc.solidarity + 0.35 + 1.5 * sev);   // everyone helps at once, whatever the size
        S.pol.legit = clamp(S.pol.legit + (S.pol.legit > 0.55 ? 0.03 : -0.08) * sev * 3);   // good response earns trust, bad loses more
        event('climate', kind, `${kind === 'quake' ? 'an earthquake' : kind === 'epidemic' ? 'an epidemic' : 'a ' + kind} hits the city`, sev);
        break;
      }
    }
    if (c.drought > 0.6 && !S.events.some(e => e.kind === 'drought') && day % 30 === 0) event('climate', 'drought', 'a drought: wells low, crops thin', c.drought);
  }

  function economy() {
    const E = P.econ, e = S.econ, v = vol.economy, war = S.pol.regime === 'war';
    const flip = e.regime === 'boom' ? E.boomToBust * (1 + 5 * Math.max(0, e.lev - 0.6)) : E.bustToBoom * (war ? 0.3 : 1);
    if (pois(flip * Math.max(0.3, v), 'cycle')) { e.regime = e.regime === 'boom' ? 'bust' : 'boom'; event('economy', e.regime === 'bust' ? 'recession' : 'recovery', e.regime === 'bust' ? 'a recession begins: orders dry up' : 'the economy picks up again', 0.2); }
    const crash = E.crashBase * dm.exp(E.crashK * (e.lev - E.crashAt)) * v;
    if (e.regime === 'boom' && pois(crash, 'crash')) {
      e.lev -= 0.3; e.y -= 0.05 + 0.04 * v; e.regime = 'bust';
      for (const p of S.people) if (p.wealth > 1.2) p.wealth *= 0.8;
      event('economy', 'crash', 'markets crash: savings wiped, credit frozen', 0.5);
    }
    e.lev = clamp(e.lev + (e.regime === 'boom' ? E.levUp * (1 + 8 * Math.max(0, e.y)) : -E.levDown * e.lev) * YR, 0.05, 1.2);
    const mu = e.regime === 'boom' ? E.muBoom : E.muBust;
    const tradeGap = P.trade.flowToY * (S.trade.flow - P.trade.openBase);
    const rateDrag = E.rateBite * (e.i - E.rStar - e.pi);
    e.y += (E.kappa * (mu + tradeGap - e.y) - rateDrag - (war ? P.politics.warShockY * 0.5 : 0)) * YR + E.sigmaY * v * Math.sqrt(YR) * rng.gauss();
    e.y = clamp(e.y, -0.25, 0.15);
    e.u = clamp(E.uStar - E.okun * e.y + (war ? 0.02 : 0) + 0.05 * S.clim.homesLost, 0.02, 0.45);
    const supply = 0.25 * (e.food - 1) + (war ? 0.04 : 0);
    e.pie += E.expectLearn * (e.pi - e.pie) * YR * 12;
    e.pi = clamp(e.pie + E.phillips * e.y + supply * 0.5 + 0.004 * v * rng.gauss() + (0 - e.pie + E.piStar) * 0.02, -0.03, 0.6);
    e.i = Math.max(0, E.rStar + e.pi + E.taylorPi * (e.pi - E.piStar) + E.taylorY * e.y);
    const harvest = 0.06 * dm.sin(2 * Math.PI * (doyOf(day) - 290) / 365);   // cheapest after the autumn harvest
    e.food = clamp(1 + harvest + 0.45 * S.clim.drought + 0.35 * S.trade.disrupt + (war ? 0.2 : 0) + (S.clim.disaster ? 0.15 * S.clim.disaster.sev : 0), 0.7, 2.5);
    e.A *= 1 + (war ? -0.02 : E.growth * (0.6 + S.trade.open)) * YR;
    e.wage = clamp(e.A * (1 - 0.6 * (e.u - E.uStar)) / pw(e.food, 0.35), 0.2, 3);
    e.wTrend += (e.wage - e.wTrend) * YR / 8;
    const revenue = E.taxRate * (1 + e.y) + E.consolidate * Math.max(0, e.debt - E.debtTarget), spend = E.spendBase + E.benefit * e.u + (war ? E.warCost : 0) + (S.clim.disaster ? 0.02 : 0);
    e.debt = clamp(e.debt + (spend - revenue + (e.i - e.pi) * e.debt) * YR, 0, 3);
  }

  function trade() {
    const T = P.trade, t = S.trade, war = S.pol.regime === 'war', v = vol.trade;
    const closed = (war ? 0.55 : 0) + (S.pol.regime === 'unrest' ? 0.15 : 0);
    t.disrupt = clamp(t.disrupt * dm.exp(-YR / T.disruptTau) + closed * YR * 6 + (pois(0.3 * v, 'trade:block') ? 0.15 + 0.2 * draw('tb').next() * v : 0));
    if (t.disrupt > 0.5 && !S.events.some(e => e.kind === 'blockade') && day % 14 === 0) event('trade', 'blockade', 'ships wait offshore: shelves go thin', t.disrupt);
    const peace = S.pol.regime === 'peace' ? 1 : 0;
    t.open += (T.openBase + T.openPeace * peace * Math.min(1, (day - S.pol.since) / 3650) - t.open) * YR * 0.5;
    t.flow = t.open * (1 - t.disrupt);
  }

  function social(doy) {
    const Q = P.social, s = S.soc, e = S.econ, war = S.pol.regime === 'war';
    s.festival = (Q.festivals.find(([d]) => Math.abs(d - doy) <= 1) || [])[1] || null;
    if (s.festival && Math.abs(Q.festivals.find(([, n]) => n === s.festival)[0] - doy) === 0 && !war) event('social', 'festival', `the ${s.festival}: streets full of music and stalls`, 0.1);
    const crime = Q.crime0 + Q.crimeU * (e.u - P.econ.uStar) + Q.crimeG * (S.gini - 0.3) - Q.crimeTrust * (s.trust - 0.5) - Q.crimeLegit * (S.pol.legit - 0.5) + (war ? 0.05 : 0) + 0.02 * S.clim.homesLost;
    s.crime += (clamp(crime, 0.01, 0.6) - s.crime) * YR / Q.crimeTau;
    const trust = 0.8 - 0.5 * S.gini - 0.5 * s.crime - 0.3 * s.polar + 0.15 * (S.pol.legit - 0.5);
    s.trust += (clamp(trust) - s.trust) * YR / Q.trustTau;
    s.solidarity *= dm.exp(-YR / 0.15);                       // disaster solidarity fades in weeks (Solnit's "paradise built in hell")
    const rally = war ? 0.12 : 0;
    s.cohesion += (clamp(0.25 + 0.5 * s.trust - 0.35 * s.polar + 0.3 * s.solidarity + rally + (s.festival ? 0.15 : 0)) - s.cohesion) * YR / Q.cohesionTau * (s.festival ? 20 : 1) * (1 + 6 * s.solidarity);   // a shared threat pulls people together fast
  }

  function politics() {
    const Pp = P.politics, p = S.pol, e = S.econ, v = vol.politics, R = Pp.rate;
    // MMP: immiseration (real wage below trend, food dear, joblessness); EMP: elite overproduction ~ top wealth share
    const top = S.topShare;
    p.mmp = clamp(0.3 + 1.6 * (1 - Math.min(1, e.wage / e.wTrend)) + 0.6 * (e.food - 1) + 1.2 * (e.u - P.econ.uStar) + 0.3 * (0.6 - S.mind.hope));
    p.emp = clamp(0.2 + 1.2 * (top - 0.2) + 0.5 * S.soc.polar);
    p.sfd = clamp(0.2 + 0.35 * e.debt);
    p.psi = clamp(p.mmp * p.emp * p.sfd / Pp.psiNorm * 0.15);
    p.legit += (clamp(0.75 - 0.6 * p.psi - 0.3 * S.soc.crime + 0.2 * Math.max(0, e.y) * 5 + 0.1 * (p.regime === 'peace' ? 1 : 0)) - p.legit) * YR / Pp.legitTau;
    p.memory *= dm.exp(-YR / Pp.warMemoryTau);
    const k = p.psi * Math.max(0.2, v), wary = 1 - 0.85 * p.memory, go = (rate, label) => pois(rate, 'pol:' + label);
    const to = (r, text, sev = 0.3) => { p.regime = r; p.since = day; event('politics', r, text, sev); };
    switch (p.regime) {
      case 'peace': if (go(R.peaceToTension * k * 3 * wary, 'pt')) to('tension', 'tension rises: protests, angry papers', 0.2); else if (go(R.externalWar * v * wary, 'ext')) { p.wars++; to('war', 'war: a border war is declared', 0.8); } break;
      case 'tension': if (go(R.tensionToPeace * p.legit * (1 - p.psi), 'tp')) to('peace', 'tensions ease', 0.3); else if (go(R.tensionToUnrest * k * 2 * (1.2 - p.legit), 'tu')) to('unrest', 'unrest: strikes and street clashes', 0.4); break;
      case 'unrest': if (go(R.unrestToTension * p.legit, 'ut')) to('tension', 'the streets calm, for now', 0.2); else if (go(R.unrestToWar * k * 2 * (1 - p.legit) * wary, 'uw')) { p.wars++; to('war', 'civil war breaks out', 0.9); } break;
      case 'war': p.weary += YR * (1 + 3 * Math.max(0, -e.y)); p.memory = 1; if (go(R.warToRecovery * p.weary * 2, 'wr')) { p.weary = 0; to('recovery', 'a ceasefire: the war ends', 0.6); } break;
      case 'recovery': if (go(R.recoveryToPeace, 'rp')) to('peace', 'peace returns', 0.4); else if (go(R.recoveryToWar * k * wary, 'rw')) { p.wars++; to('war', 'the fighting starts again', 0.8); } break;
    }
  }

  // ---------------------------------------------------------------------------------------------- weekly citizens
  function citizens() {
    const A = P.agents, N = S.people, e = S.econ, war = S.pol.regime === 'war', dis = S.clim.disaster, r = rng.fork('wk', day);
    const threat = clamp((war ? 0.6 : S.pol.regime === 'unrest' ? 0.3 : 0) + (dis ? 0.5 * dis.sev : 0) + 2 * (e.u - P.econ.uStar));
    // opinions: bounded confidence shrinks under threat (people listen less), homophily grows (Deffuant; Schelling moves)
    const eps = A.eps * (1 - 0.5 * threat) * (1 - 0.3 * S.soc.polar), homo = clamp(A.homophily + 0.3 * threat);
    const byHood = Array.from({ length: A.hoods }, () => []); for (const q of N) byHood[q.hood].push(q);
    for (let k = 0; k < N.length / 2; k++) {
      const a = N[(r.next() * N.length) | 0];
      let b = N[(r.next() * N.length) | 0];
      if (r.chance(homo)) { const same = byHood[a.hood]; b = same[(r.next() * same.length) | 0]; }
      if (a === b) continue;
      const d = b.opinion - a.opinion;
      if (Math.abs(d) < eps) { a.opinion += A.mu * d; b.opinion -= A.mu * d; }
      else if (Math.abs(d) > 1.2 && r.chance(0.15 * threat)) { a.opinion = clamp(a.opinion - 0.05 * Math.sign(d), -1, 1); }   // backfire under threat
    }
    for (const q of N) q.opinion = clamp(q.opinion + A.mediaSigma * vol.social * r.gauss(), -1, 1);
    const mean = byHood.map(g => g.length ? g.reduce((s, q) => s + q.opinion, 0) / g.length : 0);
    for (const q of N) if (Math.abs(q.opinion - mean[q.hood]) > A.tolerance * 1.6 && r.chance(0.08)) {
      let best = q.hood; for (let h = 0; h < A.hoods; h++) if (Math.abs(mean[h] - q.opinion) < Math.abs(mean[best] - q.opinion)) best = h; q.hood = best;
    }
    const all = N.reduce((s, q) => s + q.opinion, 0) / N.length, tot = N.reduce((s, q) => s + (q.opinion - all) ** 2, 0) / N.length;
    const between = N.reduce((s, q) => s + (mean[q.hood] - all) ** 2, 0) / N.length;
    S.soc.polar = clamp(Math.sqrt(tot) * 1.6); S.soc.segreg = tot > 1e-6 ? clamp(between / tot) : 0;

    // jobs, income, luck, war and disaster, then worldview
    const lose = A.jobLoseBase * (e.u / P.econ.uStar), find = lose * (1 - e.u) / Math.max(0.02, e.u);
    let luckSum = 0;
    for (const q of N) {
      if (q.employed && r.chance(1 - dm.exp(-lose / 52))) q.employed = false; else if (!q.employed && r.chance(1 - dm.exp(-find / 52))) q.employed = true;
      const income = (q.employed ? e.wage * A.wageShare * (0.6 + 0.8 * q.talent) : 0.35 * P.econ.benefit * 4) / 52, cost = A.livingCost * e.food / 52 * Math.min(1.5, 0.6 + 0.4 * pw(q.wealth, 0.3));
      const w0 = q.wealth;
      q.wealth = Math.max(0.05, q.wealth + income - cost + q.wealth * (e.i - e.pi) * 0.5 / 52);
      let luck = 0;
      const rate = A.luckRate * vol.fortune / 52;
      if (r.chance(rate * (1 + 0.6 * Math.max(0, e.y) * 10))) { if (r.next() < q.talent) { q.wealth *= A.luckMul; q.lucky++; luck = 1; } }
      if (r.chance(rate * (1 + 0.6 * Math.max(0, -e.y) * 10 + (war ? 1 : 0)))) { q.wealth /= A.luckMul; q.unlucky++; luck = -1; }
      luckSum += luck;
      let hit = 0;
      if (dis && (q.hood === dis.hood || dis.kind === 'epidemic' || dis.kind === 'heatwave' || r.chance(0.2))) hit = dis.sev;
      if (war) { hit = Math.max(hit, 0.4); q.warSeen = 1; if (r.chance(P.politics.warDeath * vol.politics)) { Object.assign(q, { wealth: 1, age: 18, employed: true, hope: 0.6, trust: 0.55, agency: 0.6, meaning: 0.5, allo: 0.1, warSeen: 0, lucky: 0, unlucky: 0 }); continue; } if (q.wealth > 2) q.wealth *= 1 - P.politics.leveler; }
      if (hit > 0.05) q.hit++;
      // worldview: experience vs expectation, losses count double; uncontrollable hits erode agency, support turns them into meaning
      const gain = dm.log(q.wealth / w0) * 52;
      const surprise = gain - q.expect, felt = surprise >= 0 ? surprise : A.lossAversion * surprise;
      q.expect += (gain - q.expect) / (A.adaptTau * 52);
      const support = 0.5 * S.soc.cohesion + 0.5 * S.soc.trust;
      q.allo = clamp(q.allo + (hit * 0.08 * (0.5 + q.neuro) + (q.employed ? 0 : 0.01) - q.allo / (A.alloTau * 52)));
      q.agency = clamp(q.agency + (luck === -1 || hit > 0.2 ? -A.helplessK * 0.05 * (1 - support) : 0) + (q.employed ? 0.0004 : -0.002) + (luck === 1 ? 0.015 : 0) + (0.6 - q.agency) * 0.006);
      q.meaning = clamp(q.meaning + (hit > 0.2 ? A.growthK * 0.05 * (support - 0.45) : 0) + 0.04 * (S.soc.festival ? 1 : 0) * 0.1 + (0.55 - q.meaning) * 0.004 - 0.0008 * S.mind.anomie);
      q.trust = clamp(q.trust + 0.03 * (S.soc.trust - q.trust) + (S.soc.crime - 0.06) * -0.02);
      q.hope = clamp(q.hope + 0.02 * (clamp(0.6 + 3 * e.y + 0.2 * (S.pol.regime === 'peace') - 0.3 * war) - q.hope) + 0.01 * felt * (1 - q.neuro * 0.5));
      q.wellbeing = clamp(0.12 + 0.07 * dm.log(1 + q.wealth) + 0.2 * q.hope + 0.15 * q.agency + 0.15 * q.meaning + 0.1 * support - 0.3 * q.allo + 0.05 * dm.tanh(felt) + (q.employed ? 0.05 : -0.05));
    }
    const ws = N.map(q => q.wealth); S.gini = gini(ws);
    ws.sort((a, b) => b - a); S.topShare = ws.slice(0, Math.ceil(ws.length / 10)).reduce((a, b) => a + b, 0) / Math.max(1e-6, ws.reduce((a, b) => a + b, 0));
    S.fort.luck = S.fort.luck * 0.9 + luckSum / N.length;
    const avg = k => N.reduce((s, q) => s + q[k], 0) / N.length;
    const m = S.mind, prevHope = m.hope;
    for (const k of ['hope', 'trust', 'agency', 'meaning', 'allo', 'wellbeing']) m[k] = avg(k);
    m.anomie = clamp(m.anomie * 0.92 + 0.08 * (0.05 + 15 * Math.abs(m.hope - prevHope) + 2 * Math.abs(S.econ.y) + 0.4 * S.soc.polar * (1 - S.soc.cohesion)));   // Durkheim: rapid change either way
  }

  // instability index per pillar: an EWMA of each pillar's day-to-day movement, scaled so ~0.5 reads "unstable"
  let prev = null;
  function measure() {
    const cur = { climate: S.clim.disaster ? S.clim.disaster.sev : S.clim.anom, economy: S.econ.y * 4 + S.econ.pi, trade: S.trade.disrupt, social: S.soc.polar - S.soc.trust, politics: S.pol.psi + REGIMES.indexOf(S.pol.regime) * 0.25, fortune: S.fort.luck, mind: S.mind.allo - S.mind.hope };
    const level = { climate: S.clim.disaster ? S.clim.disaster.sev : S.clim.drought * 0.5, economy: clamp((S.econ.u - 0.06) * 4 + Math.abs(S.econ.pi - 0.03) * 4 + (S.econ.regime === 'bust' ? 0.25 : 0)), trade: S.trade.disrupt, social: clamp(S.soc.polar * 0.6 + S.soc.crime * 2 + (0.6 - S.soc.trust)), politics: clamp(S.pol.psi * 0.6 + [0, 0.3, 0.6, 1, 0.5][REGIMES.indexOf(S.pol.regime)]), fortune: clamp(Math.abs(S.fort.luck) * 3), mind: clamp(S.mind.allo * 2 + S.mind.anomie) };
    for (const k of PILLARS) { const d = prev ? Math.abs(cur[k] - prev[k]) * 20 : 0; S.inst[k] = clamp(S.inst[k] * 0.9 + 0.1 * clamp(0.6 * level[k] + 0.4 * d)); }
    prev = cur;
  }

  function stepDay() {
    day++;
    S.events = [];
    const doy = doyOf(day), years = (day - day0) / 365;
    for (const sh of shocks) if (sh.day === day) applyShock(sh.kind);
    climate(doy, years); trade(); economy(); social(doy); politics();
    if ((day - day0) % 7 === 0) citizens();
    S.clim.homesLost *= dm.exp(-YR / 1.5);                     // rebuilding
    measure();
    if (day >= -1100 || day % 30 === 0) states.set(day, summary());
  }

  function applyShock(kind) {
    if (P.climate.hazards[kind]) { const sev = 0.6; S.clim.disaster = { kind, sev, left: 6, total: 6, hood: 0 }; S.econ.y -= P.climate.hazards[kind].econ * sev * 4; S.trade.disrupt = clamp(S.trade.disrupt + 0.3); S.soc.solidarity = 0.4; event('climate', kind, `a ${kind} hits the city`, sev); }
    if (kind === 'crash') { S.econ.lev = 1.1; S.econ.regime = 'boom'; S.econ.y -= 0.08; S.econ.regime = 'bust'; for (const p of S.people) if (p.wealth > 1.2) p.wealth *= 0.75; event('economy', 'crash', 'markets crash: savings wiped, credit frozen', 0.6); }
    if (kind === 'boom') { S.econ.regime = 'boom'; S.econ.y = 0.06; event('economy', 'recovery', 'a boom: hiring signs in every window', 0.2); }
    if (kind === 'war') { S.pol.regime = 'war'; S.pol.since = day; S.pol.wars++; event('politics', 'war', 'war is declared', 0.8); }
    if (kind === 'peace') { S.pol.regime = 'peace'; S.pol.since = day; S.pol.weary = 0; event('politics', 'peace', 'peace is signed', 0.4); }
    if (kind === 'unrest') { S.pol.regime = 'unrest'; S.pol.since = day; event('politics', 'unrest', 'unrest: strikes and street clashes', 0.4); }
    if (kind === 'festival') { S.soc.festival = 'street festival'; S.soc.cohesion = clamp(S.soc.cohesion + 0.15); event('social', 'festival', 'a street festival: music on every corner', 0.1); }
  }

  function summary() {
    const c = S.clim, e = S.econ, p = S.pol, s = S.soc;
    return {
      day, date: dateOf(day).toISOString().slice(0, 10), doy: doyOf(day),
      climate: { season: c.season, temp: +c.temp.toFixed(3), wet: +c.wet.toFixed(3), rain: +c.rain.toFixed(3), drought: +c.drought.toFixed(3), disaster: c.disaster ? { kind: c.disaster.kind, sev: +c.disaster.sev.toFixed(2), left: c.disaster.left, hood: c.disaster.hood } : null, homesLost: +c.homesLost.toFixed(3) },
      economy: { regime: e.regime, gap: +e.y.toFixed(4), unemployment: +e.u.toFixed(4), inflation: +e.pi.toFixed(4), rate: +e.i.toFixed(4), leverage: +e.lev.toFixed(3), food: +e.food.toFixed(3), wage: +e.wage.toFixed(3), debt: +e.debt.toFixed(3) },
      trade: { open: +S.trade.open.toFixed(3), disrupt: +S.trade.disrupt.toFixed(3), flow: +S.trade.flow.toFixed(3) },
      social: { trust: +s.trust.toFixed(3), crime: +s.crime.toFixed(3), cohesion: +s.cohesion.toFixed(3), polar: +s.polar.toFixed(3), segreg: +s.segreg.toFixed(3), festival: s.festival, gini: +S.gini.toFixed(3) },
      politics: { regime: p.regime, years: +((day - p.since) / 365).toFixed(2), psi: +p.psi.toFixed(3), legit: +p.legit.toFixed(3), memory: +p.memory.toFixed(3), wars: p.wars },
      fortune: { luck: +S.fort.luck.toFixed(3) },
      mind: Object.fromEntries(Object.entries(S.mind).map(([k, x]) => [k, +x.toFixed(3)])),
      instability: Object.fromEntries(PILLARS.map(k => [k, +S.inst[k].toFixed(3)])),
      events: S.events.slice(),
    };
  }

  // advance to `target` day (never backwards: a jump back replays from the start, which is still exact)
  function advance(target) {
    if (!S || target < day) fresh();
    while (day < target) stepDay();
  }
  // run in slices so a loading screen (or the game's frames) can draw between them; onYear(year, fraction) after each
  // slice. slice: days a slice (the result is the same for any slice)
  // budget (ms): with a frame on screen, stop a slice once it has taken this long and go on after the next frame is
  // drawn, so the replay never takes more than that from a frame (back-to-back timeouts starved the frames on a tablet)
  async function warm(target = 0, onYear = null, slice = 365 * 3, budget = 0) {
    if (!S) fresh();
    const total = target - day0, raf = budget > 0 && typeof requestAnimationFrame === 'function';
    while (day < target) {
      const stop = Math.min(target, day + slice), t0 = raf ? performance.now() : 0;
      while (day < stop && (!raf || performance.now() - t0 < budget)) stepDay();
      onYear?.(dateOf(day).getUTCFullYear(), (day - day0) / total, summary());
      await new Promise(r => raf ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0));
    }
  }
  const dayOf = tMin => Math.floor(tMin / 1440);
  function at(tMin = 0) { const d = dayOf(tMin); if (S && d <= day && states.has(d)) return states.get(d); advance(d); return states.get(d) || summary(); }

  // the whole engine's state as plain data, and back: the history is replayed in a worker (warm.worker.js) and taken
  // over here exactly where it stopped, so the replay costs the game's frames nothing
  const snapshot = () => ({ S, day, prev, rs: rng?.state(), states: [...states], shocks: shocks.slice() });
  function restore(o) { S = o.S; day = o.day; prev = o.prev; rng = makeRng(base); rng.setState(o.rs); states.clear(); for (const [k, v] of o.states) states.set(k, v); shocks.length = 0; shocks.push(...o.shocks); }
  return {
    PILLARS, at, advance, warm, snapshot, restore, summary: () => summary(),
    get day() { return day; }, get people() { return S?.people || []; }, get history() { return S?.history || []; },
    get vol() { return { ...vol }; },
    setVol(k, x) { if (k in vol) { vol[k] = Math.max(0, Math.min(3, +x)); } },
    // a shock from the settings panel, today (local to this browser; history before today is unchanged)
    shock(kind) { if (!S) fresh(); shocks.push({ day, kind }); applyShock(kind); states.set(day, summary()); },
    headline: (tMin = 0) => headline(at(tMin)),
  };
}

// one short line for the loading screen and the place sign: the most important thing happening today
export function headline(s) {
  const big = [...s.events].sort((a, b) => b.sev - a.sev)[0];
  if (big && big.sev >= 0.2) return big.text;
  if (s.climate.disaster) return `${s.climate.disaster.kind} days: ${s.climate.disaster.left} more to go`;
  if (s.politics.regime === 'war') return `war, year ${Math.max(1, Math.ceil(s.politics.years))}: blackout curtains, short queues for bread`;
  if (s.politics.regime === 'unrest') return 'unrest in the city: shutters half down, sirens far off';
  if (s.social.festival) return `the ${s.social.festival} is on: music in the streets`;
  const sky = s.climate.rain > 0.6 ? 'heavy rain' : s.climate.rain > 0 ? 'rain' : s.climate.temp > 0.75 ? 'a hot day' : s.climate.temp < 0.3 ? 'a cold day' : 'a mild day';
  const money = s.economy.regime === 'bust' ? 'work is scarce' : s.economy.food > 1.25 ? 'food is dear' : s.economy.gap > 0.03 ? 'the shops are busy' : 'prices steady';
  return `${s.climate.season}, ${sky}; ${money}`;
}
