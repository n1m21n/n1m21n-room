// S5, people in buildings (research/open-world/19-building-programme.md section 5). Pure logic, no three.js:
//   - jobs: every facility on the plan gets a staff roster (section 8 counts), each post held by a citizen id. The economy
//     (social/econ) has no firms or jobs by design, so the posts are given here, nearest free citizen first; ids below
//     mindLOD.count are minds (lod.js) with state, the rest are tier-2 counts only
//   - hours: S4's stateAt(facility, simMin) -> { open, busy, event, lights }; until S4 lands, stubStateAt below has the
//     same signature (swap it with setHours(module) or makeOccupancy({ stateAt }))
//   - tier 2 (every building the hero is not in): counts only, staff on shift, visitors by Little's law (arrivals x stay),
//     a seated house for events. Deterministic per facility and 10-minute slot, no per-person state
//   - live (the building the hero is in): tier 0/1 agents in the building's own frame walking door -> portals -> a use
//     point (userData.use), using it, walking out. Staff go to their posts. A house (seat list) fills for an event as a
//     prefix of a fixed seat order, drawn as a few merged meshes (occupancy_view.js); some of the audience walk in first
// simMin: minutes since day 0, 00:00 (day = floor(simMin / 1440), Monday = day 0).
import { hashSeed, rngFor } from '../sim/rng.js';
import { part } from './bodyspace.js';

const DAY = 1440, H = 60;
const h01 = (...k) => (hashSeed(...k) >>> 0) / 4294967296;

// ---- section 8: who works there. [role, count] or [role, [min, max]] picked by seed
export const STAFF = {
  library: [['librarian', 1], ['clerk', 2], ['office helper', 1]], 'ward reading room': [['attendant', 1]],
  'coaching centre': [['teacher', [2, 6]], ['front desk', 1]], dispensary: [['doctor', 1], ['dispenser', 1]],
  'health centre': [['doctor', 3], ['nurse', 4], ['lab tech', 1]], 'nursing home': [['doctor', 2], ['nurse', 5]],
  hospital: [['doctor', 8], ['nurse', 18], ['clerk', 6], ['orderly', 6], ['cook', 2]], clinic: [['doctor', 1], ['assistant', 1]],
  'vet clinic': [['vet', 1], ['helper', 1]], 'police outpost': [['constable', 2]], 'police station': [['station officer', 1], ['constable', 15], ['writer', 4]],
  'court and sub-jail': [['judge', 2], ['clerk', 4], ['office helper', 2], ['guard', 6]], 'municipal council': [['clerk', 15], ['officer', 6], ['office helper', 4]],
  'district office': [['clerk', 10], ['officer', 3], ['office helper', 2]], 'utility offices': [['clerk', 4], ['lineman', 3]],
  'post office': [['postmaster', 1], ['counter clerk', [3, 5]], ['sorter', 2], ['postman', [3, 6]]], bank: [['manager', 1], ['cashier', [2, 3]], ['clerk', [2, 4]], ['guard', 1]],
  'co-op society': [['secretary', 1], ['clerk', 1]], offices: [['staff', [5, 20]]], 'office block': [['staff', 100], ['lift attendant', 2], ['guard', 2]],
  'telephone exchange': [['operator', 4], ['clerk', 3], ['lineman', 3]], 'old age home': [['warden', 2], ['cook', 2]],
  orphanage: [['warden', 1], ['cook', 2], ['teacher', 1]], "women's hostel": [['warden', 1], ['cook', 1]],
  childcare: [['worker', 1], ['helper', 1]], nursery: [['teacher', [2, 3]]], 'primary school': [['headmaster', 1], ['teacher', 8], ['office helper', 1]],
  'secondary school': [['principal', 1], ['teacher', 25], ['clerk', 2], ['office helper', 2]], college: [['principal', 1], ['lecturer', 60], ['clerk', 12], ['office helper', 7]],
  ITI: [['instructor', 18], ['clerk', 4], ['office helper', 3]], 'community hall': [['caretaker', 1]],
  'game room': [['clerk', 1]],
  cinema: [['clerk', 1], ['projectionist', 1], ['usher', 3]], 'pool, gym and indoor hall': [['coach', 2], ['lifeguard', 1], ['clerk', 1]],
  'fire station': [['fireman', 12], ['officer', 1]], 'bus depot': [['mechanic', 10], ['driver', 20], ['clerk', 2]],
  'tram depot': [['mechanic', 8], ['controller', 2]], 'goods yard': [['porter', 10], ['clerk', 2]], 'wholesale market and cold storage': [['trader', 12], ['porter', 10]],
  slaughterhouse: [['butcher', 8]], 'fish landing': [['fisher', 15], ['auctioneer', 1]], 'water works': [['operator', 6]],
  'sewage pumping station': [['operator', [1, 2]]], 'sewage treatment plant': [['operator', 5]], substation: [['operator', 3]],
  'dump and recycling yard': [['ragpicker', 8], ['scrap dealer', 1]], 'industrial estate': [['worker', 120]], 'petrol pump': [['attendant', 3], ['cashier', 1]],
  'bus stand': [['booking clerk', 4], ['enquiry', 2], ['conductor', 9]], 'interstate bus stand': [['booking clerk', 6], ['enquiry', 3], ['conductor', 16]],
  'railway station': [['station master', 1], ['booking clerk', 4], ['porter', 8], ['signalman', 2], ['TC', 5]],
  'jetty and boatyard': [['boatwright', 6]], 'weekly market': [['trader', 80]], 'covered market': [['trader', 50], ['clerk', 1]],
  grocer: [['owner', 1], ['family', [1, 2]]], home: [], chemist: [['chemist', 1]], hotel: [['manager', 1], ['cook', [2, 4]], ['waiter', [2, 6]]],
  'hill shrine': [['priest', 1], ['helper', 2]], 'place of worship': [['priest', 1], ['helper', [1, 2]]], 'cremation ground': [['attendant', 2]],
  cemetery: [['caretaker', 1]], 'laundry yard': [['launderer', 12]], 'ward park': [['gardener', 1], ['guard', 1]], 'playing field': [['groundsman', 1]],
  stadium: [['staff', 6]], 'botanical garden': [['gardener', 6], ['clerk', 1]], parking: [['attendant', 1]], 'taxi stand': [['driver', 6]],
  'public toilet': [['attendant', 1]], 'waste collection point': [['sweeper', 1]],
  'town hall': [['clerk', 3], ['teacher', 4], ['usher', 4], ['caretaker', 1], ['performer', 4]],
};
// who stays on when the place is shut (section 1.6: closed means a watchman)
const WATCHED = new Set(['library', 'municipal council', 'district office', 'post office', 'bank', 'court and sub-jail', 'college', 'secondary school',
  'primary school', 'town hall', 'cinema', 'industrial estate', 'wholesale market and cold storage', 'covered market', 'office block', 'utility offices', 'ITI', 'bus depot', 'tram depot', 'goods yard']);
// roles that only work during an event (performers on a show night)
const EVENT_ROLES = new Set(['performer', 'usher']);

// ---- visitors: peak arrivals an hour for a building of this type in an average ward, how long they stay (min), the need
// (lod.js motive) that sends them, and the use kinds they go for
const MOTIVE = { energy: 0, hunger: 1, fun: 2, focus: 3, hygiene: 4, bladder: 5, social: 6 };
const VISIT = {
  default: { rate: 6, stay: 15, need: 'social', uses: ['sit', 'buy', 'pay', 'read', 'watch'] },
  education: { rate: 3, stay: 120, need: 'focus', uses: ['sit', 'read', 'work'] },
  health: { rate: 8, stay: 25, need: 'energy', uses: ['sit', 'pay', 'buy', 'lie'] },
  safety: { rate: 2, stay: 20, need: 'social', uses: ['sit', 'pay'] },
  civic: { rate: 10, stay: 18, need: 'focus', uses: ['pay', 'buy', 'post', 'sit'] },
  utility: { rate: 2, stay: 5, need: 'hygiene', uses: ['wash', 'pay'] },
  market: { rate: 18, stay: 8, need: 'hunger', uses: ['buy', 'pay', 'sit'] },
  play: { rate: 10, stay: 40, need: 'fun', uses: ['sit', 'watch'] },
  culture: { rate: 6, stay: 30, need: 'social', uses: ['sit', 'pray', 'watch', 'read'] },
  transport: { rate: 20, stay: 15, need: 'social', uses: ['buy', 'sit'] },
  'public toilet': { rate: 30, stay: 4, need: 'bladder', uses: ['wash'] },
  chemist: { rate: 8, stay: 5, need: 'energy', uses: ['buy', 'pay'] },
  // 35 Markets r1: a founded grocer's shoppers queue at its one counter and look along the shelves (towngen lotShopFrame)
  grocer: { rate: 18, stay: 8, need: 'hunger', uses: ['buy', 'browse'] },
  // 35: a childcare or a nursery's callers are the grown-ups who drop a child off and fetch them: many, and brief
  childcare: { rate: 8, stay: 10, need: 'social', uses: ['sit', 'pay', 'read'] }, nursery: { rate: 8, stay: 10, need: 'social', uses: ['sit', 'pay', 'read'] },
  hotel: { rate: 12, stay: 40, need: 'hunger', uses: ['sit', 'buy', 'lie'] }, library: { rate: 8, stay: 60, need: 'focus', uses: ['read', 'sit'] },
  'post office': { rate: 16, stay: 10, need: 'social', uses: ['post', 'buy', 'pay', 'sit'] }, bank: { rate: 14, stay: 15, need: 'focus', uses: ['pay', 'sit'] },
  clinic: { stay: 20, need: 'energy', uses: ['sit', 'pay'] }, home: { stay: 80, need: 'social', uses: ['sit'] }, 'town hall': { rate: 5, stay: 45, need: 'fun', uses: ['sit', 'pay', 'watch'] },
};
const visitOf = f => VISIT[f.type] || VISIT[f.group] || VISIT.default;
export const drawOf = f => visitOf(f).rate ?? VISIT.default.rate;   // how many callers an hour a place pulls: the walkers on its street
// START_HERE step 4: places whose visitors are the agents who chose them (open/agents/visits.js), not a rate from this
// table. makeOccupancy's agentsIn(f, simMin) says how many are inside; without it nobody is (no agents, no customers)
export const BY_AGENTS = new Set(['grocer', 'clinic', 'home', 'municipal council', 'cinema', 'pool, gym and indoor hall']);   // Entertainment r1: the roofed venues' house is the town's goers (agents/fun.js)
//   // 35 physical: the council's callers are the homes that come to pay the rate (council.js counterAt)   // step 16: a home holds its household and the ties who called   // step 5: a clinic's patients are the agents who chose care (open/agents/clinic.js)
// a day's shape: share of the peak arrivals by hour of the open day (morning and evening bumps)
const SHAPE = h => 0.45 + 0.35 * Math.exp(-((h - 11) ** 2) / 4) + 0.3 * Math.exp(-((h - 18.5) ** 2) / 3);

// ---- S4 stub: hours by type (minutes of the day; [open, close] spans), shut days, events. Same signature as S4's
const HOURS = {
  library: { spans: [[9, 20]], shut: [0] }, 'ward reading room': { spans: [[7, 11], [16, 20]] }, dispensary: { spans: [[9, 13], [17, 20]] },
  clinic: { spans: [[10, 13], [18, 21]] }, 'post office': { spans: [[9, 17]], half: [5], shut: [6] }, bank: { spans: [[10, 16]], shut: [6] },
  'co-op society': { spans: [[9, 13], [16, 19]] }, offices: { spans: [[9.5, 18.5]], shut: [6] }, 'municipal council': { spans: [[10, 17.75]], shut: [6] },
  'district office': { spans: [[10, 17.75]], shut: [6] }, 'utility offices': { spans: [[10, 17]], shut: [6] }, childcare: { spans: [[9, 13]], shut: [6] },
  nursery: { spans: [[9, 13]], shut: [6] }, 'primary school': { spans: [[7.5, 13]], shut: [6] }, 'secondary school': { spans: [[7.5, 17]], shut: [6] },
  college: { spans: [[8, 17]], shut: [6] }, ITI: { spans: [[8, 16]], shut: [6] }, 'coaching centre': { spans: [[7, 21]] },
  grocer: { spans: [[7, 22]] }, chemist: { spans: [[8, 23]] }, 'covered market': { spans: [[6, 21]] }, 'wholesale market and cold storage': { spans: [[5, 13]] },
  cinema: { spans: [[11.5, 24]] }, 'pool, gym and indoor hall': { spans: [[6, 22]] }, 'petrol pump': { spans: [[6, 23]] }, 'bus stand': { spans: [[5, 23]] },
  'public toilet': { spans: [[5, 23]] }, 'game room': { spans: [[16, 23]] }, 'ward park': { spans: [[6, 10], [16, 21]] }, 'hill shrine': { spans: [[5, 12], [16, 21]] },
  'place of worship': { spans: [[5, 12], [16, 21]] }, 'botanical garden': { spans: [[7, 18]] }, 'laundry yard': { spans: [[6, 18]] }, cemetery: { spans: [[6, 18]] },
  'goods yard': { spans: [[6, 22]] }, 'dump and recycling yard': { spans: [[6, 18]] }, 'industrial estate': { spans: [[8, 20]] }, 'jetty and boatyard': { spans: [[6, 18]] },
  slaughterhouse: { spans: [[4, 10]] }, 'fish landing': { spans: [[4, 10]] }, 'vet clinic': { spans: [[9, 17]] }, 'community hall': { spans: [[9, 22]] },
  // the town hall: office and school by day; show nights Thu-Sun, doors 18:15, curtain 19:00, out 21:30 (section 6)
  'town hall': { spans: [[9, 21.75]], shut: [], events: [{ name: 'show', days: [3, 4, 5, 6], doors: 18.25, start: 19, end: 21.5 }] },
};
const ALWAYS = new Set(['health centre', 'nursing home', 'hospital', 'police outpost', 'police station', 'fire station', 'telephone exchange', 'old age home',
  'orphanage', "women's hostel", 'water works', 'sewage pumping station', 'sewage treatment plant', 'substation', 'interstate bus stand', 'railway station',
  'bus depot', 'tram depot', 'hotel', 'common', 'hill water tank', 'ward water tank', 'waste collection point', 'court and sub-jail', 'taxi stand', 'parking']);
export function hoursFor(type) {
  if (ALWAYS.has(type)) return { spans: [[0, 24]], always: true };
  return HOURS[type] || { spans: [[9, 18]], shut: [6] };
}
export function stubStateAt(f, simMin) {
  const type = f.type || f.name || f.use, h = hoursFor(type), day = Math.floor(simMin / DAY), wd = ((day % 7) + 7) % 7, hr = (simMin - day * DAY) / H;
  let event = null;
  for (const e of h.events || []) if (e.days.includes(wd) && hr >= e.doors && hr < e.end + 0.5) event = { name: e.name, doors: e.doors * H, start: e.start * H, end: e.end * H, at: hr * H };
  const shut = (h.shut || []).includes(wd), half = (h.half || []).includes(wd);
  const open = h.always || (!shut && h.spans.some(([a, b]) => hr >= a && hr < (half ? Math.min(b, a + (b - a) / 2) : b))) || !!event;
  return { open, busy: open && SHAPE(hr) > 0.75, event, lights: open || hr >= 18.5 || hr < 6 };
}
let stateAtImpl = stubStateAt;
// S4's module once merged: setHours(await import('./hours.js')) (or pass stateAt to makeOccupancy)
export function setHours(mod) { if (mod?.stateAt) stateAtImpl = mod.stateAt; }

// ---- the facilities: plan footprints and plan lots with a facility use, each with a stable id
export function facilitiesOf(plan) {
  const out = [];
  for (const f of plan.facilities) out.push({ id: `${f.name}@${Math.round(f.x)},${Math.round(f.z)}`, type: f.name, group: f.group, x: f.x, z: f.z, ward: f.ward, src: f });
  for (const L of plan.lots) if (L.use && !['home', 'tower', 'site', 'village'].includes(L.use)) out.push({ id: `${L.use}@${Math.round(L.x)},${Math.round(L.z)}`, type: L.use, group: L.group, x: L.x, z: L.z, ward: L.ward, src: L });
  return out;
}

// ---- jobs: rosters for every facility, citizens nearest first (citizens: ids 0..people-1, positions from mindLOD where it
// has them, else seeded over the town's radius)
export function assignJobs(facs, { people, seed = 1, posOf, radius = 900 }) {
  const jobOf = new Int32Array(people).fill(-1), rosters = new Map();
  const pos = posOf || (i => { const r = rngFor(hashSeed(seed, 'home', i), 'p'); const a = r.next() * Math.PI * 2, d = Math.sqrt(r.next()) * radius; return [Math.cos(a) * d, Math.sin(a) * d]; });
  let vacant = 0, posts = 0;
  for (let fi = 0; fi < facs.length; fi++) {
    const f = facs[fi], r = rngFor(hashSeed(seed, 'roster', f.id), 'n'), roster = [];
    for (const [role, n] of STAFF[f.type] || [['staff', 1]]) {
      const k = Array.isArray(n) ? n[0] + Math.floor(r.next() * (n[1] - n[0] + 1)) : n;
      for (let i = 0; i < k; i++) {
        posts++;
        // 48 seeded candidates; the nearest free one takes the post (a commute, not a random pick across town)
        let best = -1, bd = Infinity;
        for (let c = 0; c < 48; c++) {
          const id = hashSeed(seed, 'cand', f.id, roster.length, c) % people;
          if (jobOf[id] >= 0) continue;
          const [x, z] = pos(id), d = (x - f.x) ** 2 + (z - f.z) ** 2;
          if (d < bd) { bd = d; best = id; }
        }
        if (best >= 0) jobOf[best] = fi;
        else vacant++;
        // shift: 24-hour places run three 8-hour shifts, the rest one (the open hours)
        roster.push({ id: best, role, shift: ALWAYS.has(f.type) ? (roster.length + 1) % 3 : 0, event: EVENT_ROLES.has(role) && STAFF[f.type]?.some(([q]) => q === 'performer') });
      }
    }
    rosters.set(f.id, roster);
  }
  return { jobOf, rosters, posts, vacant };
}

// ---- the system
export function makeOccupancy({ plan, seed = 1, mindLOD = null, services = null, stateAt = null, people = null, extra = [], agentsIn = null, staffOf = null } = {}) {
  const facs = [...(plan ? facilitiesOf(plan) : []), ...extra], byId = new Map(facs.map(f => [f.id, f]));
  const N = Math.max(mindLOD?.count || 0, Math.round(people ?? plan?.people ?? 1000));
  const posOf = mindLOD ? (i => i < mindLOD.count ? [mindLOD.x[i], mindLOD.z[i]] : null) : null;
  const jobs = assignJobs(facs, { people: N, seed, posOf: posOf && (i => posOf(i) || [(h01(seed, 'x', i) * 2 - 1) * 900, (h01(seed, 'z', i) * 2 - 1) * 900]) });
  const wardPop = plan ? plan.wards.map(w => w.people) : [], meanPop = wardPop.length ? wardPop.reduce((a, b) => a + b, 0) / wardPop.length : 1;
  const st = (f, t) => (stateAt || stateAtImpl)(f, t);

  // need: how much the ward wants this place now (city_services' disease for health, schooling for education), x [0.3, 3]
  function needOf(f) {
    const W = services?.wards?.[(f.ward || 1) - 1];
    let k = wardPop.length ? (wardPop[(f.ward || 1) - 1] || meanPop) / meanPop : 1;
    if (W) {
      if (f.group === 'health') k *= 1 + 4 * W.disease;
      if (f.group === 'education') k *= 0.6 + 0.8 * (1 - W.eduCov);
      if (f.type === 'cremation ground' || f.type === 'cemetery') k *= 0.5 + 20 * (W.lastRitesLoad / Math.max(1, W.pop));
      if (f.group === 'market') k *= 0.7 + 0.6 * (1 - W.marketCov);
    }
    return Math.max(0.3, Math.min(3, k));
  }
  // arrivals a minute at simMin
  const byAgents = (f, t) => (agentsIn ? agentsIn(f, t) : 0);
  function rate(f, t, s = st(f, t)) {
    if (BY_AGENTS.has(f.type)) return byAgents(f, t) / visitOf(f).stay;   // arrivals that keep the agents' count inside (Little's law)
    if (!s.open) return 0;
    const v = visitOf(f), hr = (t % DAY) / H;
    // plan 21 C5: a rush (events.js: the money order queue, a vaccination day, visiting hours) brings 2.5 x the people
    return v.rate / H * SHAPE(hr) * needOf(f) * (s.busy ? 1.2 : 1) * ((s.events || [s.event]).some(e => e?.kind === 'rush') ? 2.5 : 1);
  }
  const roster = id => jobs.rosters.get(id) || [];
  // staff in at simMin: on shift and open (or the watchman when shut); event roles only for the event
  function staffIn(f, t, s = st(f, t)) {
    const R = roster(f.id), hr = (t % DAY) / H, sh = Math.floor(hr / 8), out = [];
    if (!s.open) { if (WATCHED.has(f.type) && R.length) out.push({ ...R[0], role: 'watchman' }); return out; }
    const own = staffOf?.(f, t); if (own && !own.mix) return own;    // 35 physical: townspeople at their posts (agents/game.js staffAt)
    for (const p of R) {
      if (p.event && !s.event) continue;
      if (ALWAYS.has(f.type) && p.shift !== sh) continue;
      out.push(p);
    }
    // Work r1: the town's named people at their post here take the roster's places of their role (the rest are the
    // town's unsampled people of the trade); one at work today with no roster place of that role on shift still comes
    if (own?.mix) for (const q of own.mix) { const i = out.findIndex(o => o.role === q.role && !o.named); if (i >= 0) out[i] = { ...q, named: true }; else out.push({ ...q, named: true }); }
    return out;
  }
  // the house's fill for an event, 0..1: doors open -> curtain 0.92 (a full night, seeded), holds, out over 20 min
  function houseFill(f, t, s = st(f, t)) {
    const e = s.event; if (!e || e.kind === 'rush') return 0;
    const peak = 0.7 + 0.3 * h01(seed, 'house', f.id, Math.floor(t / DAY));
    const m = t % DAY, a = (m - e.doors) / Math.max(1, e.start - e.doors), b = (m - e.end) / 20;
    if (m < e.doors) return 0; if (m < e.start) return peak * Math.min(1, a) ** 0.8; if (m < e.end) return peak;
    return Math.max(0, peak * (1 - b));
  }
  // tier 2: counts for a building nobody is looking at
  function counts(fOrId, t, seats = 0) {
    const f = typeof fOrId === 'string' ? byId.get(fOrId) : fOrId, s = st(f, t), v = visitOf(f);
    const lam = rate(f, t, s) * v.stay, slot = Math.floor(t / 10);
    const noise = 0.75 + 0.5 * h01(seed, 'count', f.id, slot);
    return { staff: staffIn(f, t, s).length, visitors: BY_AGENTS.has(f.type) ? byAgents(f, t) : Math.round(lam * noise), seated: Math.round(houseFill(f, t, s) * seats), open: s.open, event: s.event?.name || null };
  }
  // a visitor's identity: a citizen near the place whose need (motive, 0 = desperate) is lowest, among seeded candidates
  function pickVisitor(f, k) {
    const mi = MOTIVE[visitOf(f).need];
    let best = -1, bs = Infinity;
    for (let c = 0; c < 12; c++) {
      const id = hashSeed(seed, 'visit', f.id, k, c) % N;
      if (jobs.jobOf[id] >= 0 && roster(f.id).some(p => p.id === id)) continue;
      let score = h01(seed, 'vs', id, k);
      if (mindLOD && id < mindLOD.count) { const dx = mindLOD.x[id] - f.x, dz = mindLOD.z[id] - f.z; score = mindLOD.motives[id * 7 + mi] + Math.hypot(dx, dz) / 2000; }
      if (score < bs) { bs = score; best = id; }
    }
    return best;
  }
  const occ = { facs, byId, jobs, N, stateAt: st, rate, staffIn, houseFill, counts, roster, needOf, pickVisitor, visitOf,
    jobOf: id => (jobs.jobOf[id] >= 0 ? facs[jobs.jobOf[id]].id : null) };
  occ.live = (f, frame, o) => makeLive(occ, f, frame, o);
  return occ;
}

// a kit's declaration as a live frame: rooms and portals as declared; doors 1.5 m outside every doorway to outdoors;
// uses: [{ kind, x, y, z, face, ... }] already in the building's frame (the caller collects userData.use); sit spots
// ([x, y, z, face], as kits return them) become 'sit' uses
const OUTDOOR = new Set(['square', 'street', 'main_street', 'lane', 'fields']);
export function frameOf(ud, { uses = [], seats = [] } = {}) {
  const rooms = ud.rooms || [], portals = ud.portals || [], doors = [];
  portals.forEach((g, pi) => {
    const out = OUTDOOR.has(g.a) ? g.a : OUTDOOR.has(g.b) ? g.b : null; if (!out) return;
    const inn = out === g.a ? g.b : g.a, r = rooms.find(q => q.space === inn); if (!r) return;
    const b = r.box, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, [x, y, z] = g.at;
    const ax = Math.abs(x - b[0]) < 0.8 || Math.abs(x - b[3]) < 0.8, sx = ax ? Math.sign(x - cx) : 0, sz = ax ? 0 : Math.sign(z - cz);
    doors.push({ x: x + sx * 1.5, y: Math.max(0, y - 1.2), z: z + sz * 1.5, portal: pi });
  });
  const all = [...uses, ...seats.map(([x, y, z, face]) => ({ kind: 'sit', x, y, z, face }))];
  return { rooms, portals, doors, uses: all, house: ud.house || [] };
}

// ---- the building the hero is in: tier 0/1 agents in the building's frame
// frame: { uses: [{ kind, x, y, z, face, room?, staffOnly?, via? }], doors: [{ x, y, z }], rooms: [{ space, box }],
//          portals: [{ a, b, at, w }], house?: [[x, y, z, face, aisleX]] }
// o: { cap (walking bodies at once), speed (m/s), t0 (simMin), warm (opened mid-day: staff at posts, visitors in) }
// 35 physical: a line at a counter: the first body 1.2 m back from it, then one every 0.7 m (a person's queueing
// spacing), at most 14 standing (the rest turn back at the door) [S: a shape]
export const LINE = { first: 1.2, gap: 0.7, max: 14 };
// owner 2026-12-10 ("a woman is literally going through the shelves"): free(x, y, z) says whether a body fits there in
// the building's frame (the game's own solids: shelves, counters, walls). With it a use point inside furniture moves
// to the nearest spot a body fits, and a walker steers round what is in its way instead of through it [S: STEER]
// a body's half width for holding apart (the shoulders: BODY.R) and one mass for all (only the share matters) [S: PART_R]
export const PART_R = 0.25, PART_M = 70;
const PART_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('part') !== '0';   // ?part=0: the A/B's off side
export const STEER = { look: 0.35, turns: [0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.2, -2.2], spot: 1.2, squeeze: 2, arrive: 0.15, give: 0.6, gain: 0.05 };
export function makeLive(occ, f, frame, { cap = 40, speed = 1.25, t0 = 0, seed = 1, warm = false, free = null } = {}) {
  const fits = free ? (x, y, z) => free(x, y, z) : () => true;
  const settle = u => { if (fits(u.x, u.y, u.z)) return u;
    for (let r = 0.15; r <= STEER.spot; r += 0.15) for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, x = u.x + Math.sin(a) * r, z = u.z + Math.cos(a) * r; if (fits(x, u.y, z)) return { ...u, x, z }; }
    return null; };
  const uses = frame.uses.map(settle).filter(Boolean).map((u, i) => ({ ...u, i, by: -1 })), doors = frame.doors.length ? frame.doors : [{ x: 0, y: 0, z: 0 }];
  const rooms = frame.rooms || [], portals = frame.portals || [], house = frame.house || [];
  const roomAt = (x, y, z) => { let best = null, bv = Infinity; for (const r of rooms) { const b = r.box; if (x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5] && y >= b[1] - 1.2 && y <= b[4]) { const v = (b[3] - b[0]) * (b[5] - b[2]); if (v < bv) { bv = v; best = r.space; } } } return best; };
  // blocked doorways (S1 door state: a door locked, a jammed shutter, a cordon): portal indices the routes go round
  const shut = new Set();
  // a route from point p to point q: the rooms' portal graph (BFS) round the blocked doorways, each doorway's middle a waypoint
  function route(p, q) {
    // a door's outside spot may lie past every declared room: its portal's outdoor side is where it is (else a straight line)
    const a = roomAt(p.x, p.y, p.z), g = q.portal != null ? portals[q.portal] : null, b = roomAt(q.x, q.y, q.z) ?? (g ? (OUTDOOR.has(g.a) ? g.a : g.b) : null), pts = [];
    if (a && b && a !== b) {
      const prev = new Map([[a, null]]), Q = [a];
      while (Q.length) { const s = Q.shift(); if (s === b) break; for (const [gi, g] of portals.entries()) if (!shut.has(gi)) for (const [u, v] of [[g.a, g.b], [g.b, g.a]]) if (u === s && !prev.has(v)) { prev.set(v, { s, g }); Q.push(v); } }
      const chain = []; for (let s = b; prev.get(s); s = prev.get(s).s) chain.unshift(prev.get(s).g);
      for (const g of chain) pts.push({ x: g.at[0], y: Math.max(0, g.at[1] - 1.2), z: g.at[2] });
    }
    for (const v of q.via ? (Array.isArray(q.via[0]) ? q.via : [q.via]) : []) pts.push({ x: v[0], y: v[2] ?? q.y, z: v[1] });
    pts.push({ x: q.x, y: q.y, z: q.z });
    return pts;
  }
  const agents = [], stats = { queued: 0, lineMax: 0, arrived: 0, left: 0, stuckMax: 0, stuck: 0, peak: 0, staffMax: 0, refusedFull: 0, squeezed: 0, rerouted: 0 };
  const openDoors = () => { const o = doors.filter(d => !shut.has(d.portal)); return o.length ? o : doors; };
  let t = t0, k = 0, acc = 0, nextId = 1;
  // house: seats claimed in a fixed order (front rows first, seeded within bands of 3 m), released in reverse. sat[i]
  // says who is drawn sitting (occupancy_view.js keeps one slot a sat seat, so any set of seats draws in a few meshes)
  const order = house.map((s, i) => i).sort((i, j) => (Math.floor(Math.abs(house[i][2] - 6.8) / 3) - Math.floor(Math.abs(house[j][2] - 6.8) / 3)) || (h01(seed, 'seat', i) - h01(seed, 'seat', j)));
  const topY = house.reduce((m, s) => Math.max(m, s[1]), 0);
  const H$ = { order, claimed: 0, filled: 0, want: 0, sat: new Uint8Array(house.length) };
  const mk = (role, mind, at, extra = {}) => { const od = openDoors(), d = od[k++ % od.length]; const a = { id: nextId++, role, mind, x: (at || d).x, y: (at || d).y, z: (at || d).z, face: 0, state: 'walk', path: [], use: -1, until: 0, prog: Infinity, still: 0, squeeze: false, door: d, ...extra }; agents.push(a); return a; };
  const goTo = (a, q, then) => { q = settle(q) || q; a.goal = q; a.path = route(a, q); a.state = 'walk'; a.then = then; a.prog = Infinity; a.still = 0; };
  const freeUse = (kinds, staff) => { const c = uses.filter(u => u.by < 0 && !!u.staffOnly === !!staff && (!kinds || kinds.includes(u.kind))); return c.length ? c[Math.floor(h01(seed, 'pick', t, c.length, nextId) * c.length)] : null; };
  // 35 physical: one line a building, behind the counter nearest the doors, a body every LINE.gap m toward the door;
  // when a visitor's place frees, the head of the line takes it and the rest step up
  const line = [], COUNTERS = new Set(['pay', 'post', 'buy']);
  const lineHead = kinds => { let best = null, bd = Infinity; for (const u of uses) if (!u.staffOnly && COUNTERS.has(u.kind) && kinds.includes(u.kind)) { const d = Math.min(...doors.map(o => Math.hypot(o.x - u.x, o.z - u.z))); if (d < bd) { bd = d; best = u; } } return best; };
  const slotOf = (c, i) => { let d0 = doors[0], dd = Infinity; for (const o of doors) { const e = Math.hypot(o.x - c.x, o.z - c.z); if (e < dd) { dd = e; d0 = o; } }
    const L = Math.max(1e-3, dd), k = Math.min(LINE.first + LINE.gap * i, Math.max(0, L - 0.6)); return { x: c.x + (d0.x - c.x) / L * k, y: c.y, z: c.z + (d0.z - c.z) / L * k }; };
  const stepUp = () => { const c = line.length && lineHead(line[0].kinds); if (!c) return; line.forEach((a, i) => goTo(a, slotOf(c, i), 'wait')); };
  const serve = () => { while (line.length) { const a = line[0], u = freeUse(a.kinds, false); if (!u) break; line.shift(); u.by = a.id; a.use = u.i; goTo(a, u, 'use'); } stepUp(); };
  const leave = a => { const was = a.use; if (a.use >= 0) uses[a.use].by = -1; a.use = -1; const q = line.indexOf(a); if (q >= 0) line.splice(q, 1); goTo(a, { ...a.door }, 'gone'); if (was >= 0 || q >= 0) serve(); };

  // 35 physical: the posts behind a public counter (a staff use within reach across it): a caller is served only at a
  // manned window, so these are filled before any desk further in, the window nearest the door first
  const reach = 2;                                           // [S: across a counter, an arm's reach each side]
  const windows = uses.filter(w => w.staffOnly && uses.some(c => !c.staffOnly && COUNTERS.has(c.kind) && Math.hypot(c.x - w.x, c.z - w.z) < reach))
    .sort((p, q) => Math.min(...doors.map(o => Math.hypot(o.x - p.x, o.z - p.z))) - Math.min(...doors.map(o => Math.hypot(o.x - q.x, o.z - q.z))));
  // staff: one agent a post on duty, at a staff-only or 'work' use, else a room middle
  function syncStaff(s) {
    const want = occ.staffIn(f, t, s), have = agents.filter(a => a.role !== 'visitor' && a.role !== 'audience' && a.state !== 'out');
    for (const a of have) if (!want.some(p => p.id === a.mind && p.role === a.role)) { if (a.then !== 'gone') leave(a); }
    for (const p of want) if (!have.some(a => a.mind === p.id && a.role === p.role)) {
      if (live() >= cap - Math.ceil(cap / 4)) break;           // a quarter of the bodies kept for visitors (a 100-desk office block)
      const u = windows.find(w => w.by < 0) || freeUse(['work'], true) || freeUse(null, true) || freeUse(['work'], false);
      let spot = null;
      if (!u) {                                             // no post free: stand somewhere in a staff room (else any room inside)
        const staffRooms = rooms.filter(q => uses.some(u => u.staffOnly && u.room === q.space)), inner = rooms.filter(q => !OUTDOOR.has(q.space));
        const pool = staffRooms.length ? staffRooms : inner;
        // a spot a body fits in (not among the seats of a raked house or behind a desk): the first of a few seeded tries that fits
        for (let k = 0; k < 48 && !spot && pool.length; k++) {
          const from = k < 24 || !inner.length ? pool : inner;   // the staff rooms full of furniture or seats: any room inside
          const r = from[Math.floor(h01(seed, 'room', p.id, k) * from.length)], b = r?.box; if (!b) continue;
          const c = { x: b[0] + 0.8 + h01(seed, 'px', p.id, k) * Math.max(0, b[3] - b[0] - 1.6), y: b[1], z: b[2] + 0.8 + h01(seed, 'pz', p.id, k) * Math.max(0, b[5] - b[2] - 1.6) };
          if (fits(c.x, c.y, c.z)) spot = c;
        }
      }
      if (!u && !spot && !settle(openDoors()[0] || doors[0])) continue;          // plan 37 A3: nowhere a body fits: they are not drawn (they stood inside furniture at the door)
      const a = mk(p.role, p.id, warm ? u || spot : null);     // opened mid-shift: already at the post (they came in before he did)
      if (u) { u.by = a.id; a.use = u.i; goTo(a, u, 'use'); }
      else goTo(a, spot || settle(a.door), 'post');
    }
  }
  function visitorArrives(s) {
    if (live() >= cap) { stats.refusedFull++; return; }
    const v = occ.visitOf(f), u = freeUse(v.uses, false);
    if (!u) {                                             // 35 physical: every counter and bench taken: stand in line for the counter
      const c = lineHead(v.uses); if (!c || line.length >= LINE.max) { stats.refusedFull++; return; }
      const sl = slotOf(c, line.length), a = mk('visitor', occ.pickVisitor(f, nextId), warm ? sl : null); stats.arrived++; stats.queued++;
      a.stay = v.stay * (0.5 + h01(seed, 'stay', a.id)); a.kinds = v.uses; line.push(a); goTo(a, sl, 'wait');
      stats.lineMax = Math.max(stats.lineMax, line.length); return;
    }
    const a = mk('visitor', occ.pickVisitor(f, nextId), warm ? u : null); u.by = a.id; a.use = u.i; stats.arrived++;
    a.stay = v.stay * (0.5 + h01(seed, 'stay', a.id));
    goTo(a, u, 'use');
  }
  // house: chase the wanted fill a few seats a step; some walk in (the budget), the rest are already in when looked at;
  // out in reverse order once the night is over, a few of them walking out
  function syncHouse(s) {
    if (!house.length) return;
    H$.want = Math.round(occ.houseFill(f, t, s) * house.length);
    let steps = 6;
    while (H$.claimed < H$.want && steps--) {
      const i = H$.order[H$.claimed++], sp = house[i], walking = agents.filter(a => a.role === 'audience' && a.then === 'seat').length;
      if (live() < cap && walking < cap / 2) { const a = mk('audience', occ.pickVisitor(f, 9000 + i)); a.seat = i; goTo(a, { x: sp[0], y: sp[1], z: sp[2], via: sp[4] != null ? [[sp[4], sp[5] ?? sp[2], topY], [sp[4], sp[2]]] : null }, 'seat'); }
      else { H$.sat[i] = 1; H$.filled++; }
    }
    steps = 6;
    while (H$.want < H$.claimed && steps--) {
      const i = H$.order[--H$.claimed], sp = house[i];
      const w = agents.find(a => a.seat === i && a.then === 'seat');
      if (w) { w.seat = -1; leave(w); continue; }                      // still on the way in: turns round
      H$.sat[i] = 0; H$.filled--;
      if (live() < cap) { const a = mk('audience', -1, { x: sp[0], y: sp[1], z: sp[2] }); goTo(a, { ...a.door }, 'gone'); if (sp[4] != null) a.path.unshift({ x: sp[4], y: sp[1], z: sp[2] }, { x: sp[4], y: topY, z: sp[5] ?? sp[2] }); }
    }
  }
  const live = () => agents.filter(a => a.state !== 'out').length;
  function walk(a, dt) {
    const q = a.path[0]; if (!q) return true;
    const dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz);
    if (d < STEER.arrive) { a.x = q.x; a.y = q.y; a.z = q.z; a.path.shift(); a.prog = Infinity; a.still = 0; return !a.path.length; }
    // held up and within an arm of the spot (someone is standing on it): that is near enough, from where it stands
    if (a.squeeze && d < STEER.give) { a.path.shift(); a.prog = Infinity; a.still = 0; return !a.path.length; }
    let vx = dx / d, vz = dz / d;
    for (const b of agents) {                            // keep a body's width from the others (not through them, ever)
      if (b === a || b.state === 'out' || b.state === 'use' && b.role === 'audience') continue;
      const ex = a.x - b.x, ez = a.z - b.z, e = Math.hypot(ex, ez);
      if (e < 0.6 && e > 1e-4 && Math.abs(a.y - b.y) < 1) { vx += ex / e * (0.6 - e) * 2; vz += ez / e * (0.6 - e) * 2; }
    }
    let l = Math.hypot(vx, vz) || 1; const st = Math.min(d, speed * dt);
    // steer: if a body would not fit a little ahead, turn toward this walker's own side first (it keeps the side it
    // picked while the way is shut, so it goes round a shelf end instead of dithering), then the other
    if (free && !fits(a.x + vx / l * STEER.look, a.y, a.z + vz / l * STEER.look)) {
      const side = a.side || 1; let ok = false;
      for (const tr of STEER.turns) { const c = Math.cos(tr * side), sn = Math.sin(tr * side), ux = (vx * c + vz * sn) / l, uz = (-vx * sn + vz * c) / l;
        if (fits(a.x + ux * STEER.look, a.y, a.z + uz * STEER.look)) { vx = ux; vz = uz; l = 1; ok = true; if (tr < 0) a.side = -side; break; } }
      if (!ok) return false;                              // boxed in this frame: hold (the stuck clock counts it)
    } else a.side = a.side || (a.id % 2 ? 1 : -1);
    a.x += vx / l * st; a.z += vz / l * st; a.y += (q.y - a.y) * Math.min(1, st / Math.max(d, 1e-3)); a.face = Math.atan2(vx, vz);
    return false;
  }
  function step(dt, simMin, me = null) {   // me: the hero in the building's frame (a body the others part round, his own feet his)
    const dSim = simMin != null && simMin > t ? simMin - t : dt;   // a frozen clock still lets them move at 1 sim-min a second
    t = simMin != null && simMin > t ? simMin : t + dt;
    const s = occ.stateAt(f, t);
    syncStaff(s); syncHouse(s);
    // 35 physical: he walks into a building mid-day, not at its opening: the visitors already in are the steady state,
    // arrivals a minute x the minutes one stays (Little's law, L = lambda W), each at the use or the place in line
    // it would have reached. Only on the first step; after that they come in through the door
    if (warm) { if (s.open) { const v = occ.visitOf(f), n = Math.min(cap, Math.round(occ.rate(f, t, s) * v.stay)); for (let i = 0; i < n; i++) visitorArrives(s); } warm = false; }
    if (!s.open) for (const a of agents) if (a.role === 'visitor' && a.then !== 'gone') leave(a);   // closing time: everyone out
    acc += occ.rate(f, t, s) * dSim;
    while (acc >= 1) { acc -= 1; visitorArrives(s); }
    for (const a of agents) {
      if (a.state === 'out') continue;
      if (a.state === 'walk') {
        const q = a.path[0];
        if (walk(a, dt)) {
          if (a.then === 'gone') { a.state = 'out'; if (a.role === 'visitor') stats.left++; continue; }
          if (a.then === 'seat') { if (a.seat >= 0) { H$.sat[a.seat] = 1; H$.filled++; } a.state = 'out'; continue; }
          if (a.then === 'wait') { a.state = 'wait'; const c = lineHead(a.kinds); if (c) a.face = Math.atan2(c.x - a.x, c.z - a.z); continue; }   // 35 physical: in line, facing the counter
          a.state = a.then === 'use' ? 'use' : 'post'; const u = uses[a.use]; if (u) a.face = u.face ?? a.face;
          a.until = t + (a.role === 'visitor' ? a.stay : 1e9);
        } else {
          const q2 = a.path[0], after = q2 ? Math.hypot(q2.x - a.x, q2.z - a.z) : 0;
          // held up means no nearer than the best yet: pushed back and forth in a doorway counts, though the feet move
          if (q2 !== q || after < a.prog - STEER.gain) { a.prog = after; a.still = 0; } else a.still += dSim;
          // held up a while: it says excuse me. It stays a body, but in the part below the ones in its way give it room
          // (they step aside, as people do), and held up twice as long it gives up this waypoint for the next one
          if (a.still > STEER.squeeze && !a.squeeze) { a.squeeze = true; stats.squeezed++; }
          if (a.still > 2 * STEER.squeeze && a.path.length > 1) { a.path.shift(); a.still = 0; a.prog = Infinity; stats.rerouted++; }
          if (a.still === 0 && a.squeeze) a.squeeze = false;
          stats.stuckMax = Math.max(stats.stuckMax, a.still);
        }
      } else if (a.state === 'use' && t >= a.until) leave(a);
    }
    for (let i = agents.length - 1; i >= 0; i--) if (agents[i].state === 'out') agents.splice(i, 1);
    // collision (systems/collision.md): the soft keep-apart above steers; this holds. Bodies on one floor that still
    // overlap are parted (a seated or busy one gives less: it is set), and a part that would put one in a shelf is undone
    if (PART_ON) { const B = []; for (const a of agents) if (a.state !== 'out' && !(a.state === 'use' && a.role === 'audience')) B.push({ uid: a.id, id: a.id, kind: 'person', x: a.x, z: a.z, r: PART_R, m: a.state === 'use' || a.squeeze ? 4 * PART_M : PART_M, ref: a });
      if (me) B.push({ uid: 'hero', id: 'hero', kind: 'person', x: me.x, z: me.z, r: PART_R, m: PART_M, fixed: true, ref: { y: me.y, hero: true } });
      const floors = new Map(); for (const b of B) { const k = Math.round(b.ref.y / 2.5); let L = floors.get(k); if (!L) floors.set(k, L = []); L.push(b); }
      for (const L of floors.values()) if (L.length > 1) for (const [b, m] of part(L).moves) { if (b.fixed) continue; const a = b.ref, x = a.x + m.dx, z = a.z + m.dz; if (fits(x, a.y, z)) { a.x = x; a.z = z; stats.parted = (stats.parted || 0) + 1; } } }
    // and a body that is in a shelf, a counter or a wall after all that (a door swung, a step from a stair) steps out to
    // the nearest spot it fits, the same search a use point gets (settle): no one ever stands inside the furniture
    if (free) for (const a of agents) if (a.state !== 'out' && !fits(a.x, a.y, a.z)) { const u = settle(a); if (u && u !== a) { a.x = u.x; a.z = u.z; stats.unstuck = (stats.unstuck || 0) + 1; } }
    const live = agents.length, staff = agents.filter(a => a.role !== 'visitor' && a.role !== 'audience').length;
    stats.peak = Math.max(stats.peak, live); stats.staffMax = Math.max(stats.staffMax, staff);
    stats.stuck = agents.filter(a => a.still >= 5).length;
    return s;
  }
  // block(i) / block(i, false): a doorway shut or open again. Anyone leaving by it takes the nearest open door; everyone
  // walking is re-routed from where they stand (a blocked door never strands anybody: the gate's pillar 15 case)
  function block(i, on = true) {
    if (on) shut.add(i); else shut.delete(i);
    for (const a of agents) {
      if (a.state === 'out') continue;
      if (shut.has(a.door.portal)) {                       // another door out of the same room if it has one, else the nearest open door
        const g0 = portals[a.door.portal], inn = OUTDOOR.has(g0.a) ? g0.b : g0.a, od = openDoors(), same = od.filter(d => [portals[d.portal].a, portals[d.portal].b].includes(inn));
        let best = a.door, bd = Infinity; for (const d of same.length ? same : od) { const e = Math.hypot(d.x - a.x, d.z - a.z); if (e < bd) { bd = e; best = d; } } a.door = best;
      }
      if (a.state !== 'walk' || !a.goal) continue;
      const goal = a.then === 'gone' ? { ...a.door } : a.goal, then = a.then;
      goTo(a, goal, then); stats.rerouted++;
    }
  }
  return { agents, uses, stats, house: H$, line, step, get t() { return t; }, route, roomAt, block, get shut() { return [...shut]; } };
}
