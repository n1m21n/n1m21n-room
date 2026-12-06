// Block 2 · E2: emergent ideas, norms, customs and institutions (plan 08 §8d, §12).
// Nothing names a rule, festival or norm in advance. Rare need-driven tries or individual chaos/curiosity
// invent a small idea record; it spreads only through local contacts (complex contagion: costly ideas need >= 2
// holders among contacts), decays without reinforcement, enforces via a costly sanction ladder (gossip -> shun ->
// fine -> expel), and gets a name only after it gains followers.
import { GN, gid } from './goods.js';

const MAX_TOWN_IDEAS = 64;
const MAX_PERSON_IDEAS = 6;
const KINDS = ['convention', 'price', 'rite', 'custom', 'rule'];
const SANCTIONS = ['none', 'gossip', 'shun', 'fine', 'expel'];

// Possible physical subjects & actions an autonomous agent can stumble upon when pressed by need or curiosity
const TEMPLATES = [
  { kind: 'convention', subject: 'house_aid',   action: 'pool_build',   cost: 0.12, sanction: 1, trigger: (E, H) => H.proj && !H.house },
  { kind: 'rule',       subject: 'wood_quota',  action: 'spare_trees',  cost: 0.15, sanction: 2, trigger: (E) => E.trees < 4200 },
  { kind: 'price',      subject: 'fair_grain',  action: 'cap_markup',   cost: 0.14, sanction: 2, trigger: (E, H) => H.hunger > 0.05 },
  { kind: 'rite',       subject: 'harvest_day', action: 'gather_share', cost: 0.10, sanction: 1, trigger: (E) => (E.w % 52) >= 20 && (E.w % 52) <= 32 },
  { kind: 'custom',     subject: 'elder_care',  action: 'feed_kin',     cost: 0.16, sanction: 2, trigger: (E, H) => H.m >= 3 },
  { kind: 'convention', subject: 'kiln_share',  action: 'lend_kiln',    cost: 0.11, sanction: 1, trigger: (E, H) => H.s[gid.kiln] >= 1 || H.proj },
  { kind: 'rule',       subject: 'waste_clean', action: 'clear_heap',   cost: 0.13, sanction: 2, trigger: (E) => E.wasteOut > 50000 },
  { kind: 'custom',     subject: 'craft_guild', action: 'teach_skill',  cost: 0.12, sanction: 1, trigger: () => true },
];

const SYLLABLES = ['sa', 'ka', 'ra', 'mi', 'na', 'to', 'pa', 'va', 'li', 'da', 'nu', 'sha', 'ba', 'ko'];
function coinName(r, id, kind) {
  const a = SYLLABLES[(id * 7 + r.int(0, 13)) % SYLLABLES.length];
  const b = SYLLABLES[(id * 11 + r.int(0, 13)) % SYLLABLES.length];
  return `${a}${b}-${kind.slice(0, 4)}`;
}

export function initIdeas(E) {
  E.ideas = [];          // active & historical idea records (up to MAX_TOWN_IDEAS)
  E.nextIdeaId = 1;
}

export function ensurePersonIdeas(P, r) {
  if (P.ideas) return;
  P.ideas = new Set();
  P.chaos = 0.2 + r.f() * 0.6;       // individual autonomy / willingness to try new rules
  P.thresh = 0.35 + r.f() * 0.35;    // individual adoption threshold
}

// Rare autonomous invention: triggered by urgency, scarcity, or individual chaos/curiosity
function maybeInvent(E, P, H, r) {
  if (E.ideas.length >= MAX_TOWN_IDEAS || P.ideas.size >= MAX_PERSON_IDEAS) return;
  // Base rate: ~0.5-1.0 inventions/year across town (target dozens per 60y run), modulated by chaos & stress
  const stress = (H.hunger || 0) + (H.cold || 0) + (H.proj && !H.house ? 0.25 : 0);
  if (r.f() > 0.004 + 0.006 * P.chaos + 0.006 * stress) return;

  const tpl = TEMPLATES[r.int(0, TEMPLATES.length - 1)];
  if (!tpl.trigger(E, H)) return;

  // Don't duplicate an already-widespread idea with the same subject
  const existing = E.ideas.find(id => id.subject === tpl.subject && id.alive);
  if (existing) {
    if (!P.ideas.has(existing.id)) adoptIdea(E, P, existing, r);
    return;
  }

  const idea = {
    id: E.nextIdeaId++,
    kind: tpl.kind,
    subject: tpl.subject,
    action: tpl.action,
    cost: tpl.cost,
    sanction: SANCTIONS[tpl.sanction],
    sanctionLvl: tpl.sanction,
    born: E.year,
    inventor: P.id,
    name: null,          // named only once it gains followers
    holders: 1,
    peak: 1,
    years30: 0,          // consecutive years > 30% of living workers
    alive: true,
  };
  E.ideas.push(idea);
  P.ideas.add(idea.id);
  // Household members talk at home: a co-worker in the same household may adopt it immediately if payoff > cost
  for (const Q of H.workers) {
    if (Q !== P && Q.ideas && ideaPayoff(E, H, idea) > idea.cost) adoptIdea(E, Q, idea, r);
  }
}

function adoptIdea(E, P, idea, r) {
  if (P.ideas.has(idea.id)) return;
  if (P.ideas.size >= MAX_PERSON_IDEAS) {
    // Drop the oldest / weakest idea to make room
    const first = P.ideas.values().next().value;
    P.ideas.delete(first);
  }
  P.ideas.add(idea.id);
  idea.holders++;
  if (idea.holders > idea.peak) idea.peak = idea.holders;
  if (!idea.name && idea.holders >= 5) idea.name = coinName(r, idea.id, idea.kind);
}

// Payoff of an idea to household H given current town state
function ideaPayoff(E, H, idea) {
  switch (idea.subject) {
    case 'house_aid':   return H.proj && !H.house ? 0.45 : 0.14;
    case 'wood_quota':  return E.trees < 4500 ? 0.40 : 0.12;
    case 'fair_grain':  return H.hunger > 0.02 ? 0.42 : 0.16;
    case 'harvest_day': return 0.24;
    case 'elder_care':  return 0.22;
    case 'kiln_share':  return H.proj ? 0.30 : 0.15;
    case 'waste_clean': return E.wasteOut > 30000 ? 0.35 : 0.12;
    default:            return 0.20;
  }
}

// Yearly social diffusion (complex contagion + costly sanctions + hysteresis)
export function ideasYear(E, T) {
  if (!E.ideas) initIdeas(E);
  const r = E.r0, W = E.workers;
  if (!W.length) return { active: 0, top: [] };

  for (const P of W) ensurePersonIdeas(P, r);

  // 1. Autonomous invention
  for (const P of W) {
    const H = E.H.get(P.hh);
    if (H) maybeInvent(E, P, H, r);
  }

  // 2. Local complex contagion over P.c contacts
  const addList = [];
  const dropList = [];
  for (const P of W) {
    const H = E.H.get(P.hh);
    if (!H) continue;
    // Count how many contacts hold each idea
    const counts = new Map();
    let totContacts = 0;
    for (let k = 0; k < P.c.length; k++) {
      const Q = P.c[k] >= 0 ? E.byId.get(P.c[k]) : null;
      if (!Q || !Q.ideas) continue;
      totContacts++;
      for (const iid of Q.ideas) counts.set(iid, (counts.get(iid) || 0) + 1);
    }
    if (!totContacts) continue;

    for (const [iid, cnt] of counts) {
      if (P.ideas.has(iid)) continue;
      const idea = E.ideas.find(x => x.id === iid && x.alive);
      if (!idea) continue;
      // Costly rules/sanctions require >= 2 holders among local contacts (complex contagion)
      if (idea.cost > 0.12 && cnt < 2 && totContacts >= 2) continue;
      const conformity = cnt / totContacts;
      const payoff = ideaPayoff(E, H, idea);
      const net = 0.45 * conformity + payoff + 0.15 * P.chaos - idea.cost;
      if (net > P.thresh) addList.push([P, idea]);
    }

    // Hysteresis drop: if an idea has 0 contact reinforcement and poor payoff
    for (const iid of P.ideas) {
      const idea = E.ideas.find(x => x.id === iid);
      if (!idea) { dropList.push([P, iid]); continue; }
      const cnt = counts.get(iid) || 0;
      const conformity = cnt / totContacts;
      const payoff = ideaPayoff(E, H, idea);
      if (conformity === 0 && payoff < idea.cost && r.f() < 0.25) dropList.push([P, iid]);
    }
  }

  for (const [P, idea] of addList) adoptIdea(E, P, idea, r);
  for (const [P, iid] of dropList) P.ideas.delete(iid);

  // 3. Recount exact living holders & update M7 streak
  const counts = new Map();
  for (const P of W) for (const iid of P.ideas) counts.set(iid, (counts.get(iid) || 0) + 1);
  for (const idea of E.ideas) {
    idea.holders = counts.get(idea.id) || 0;
    if (idea.holders === 0 && E.year - idea.born > 3) idea.alive = false;
    const share = idea.holders / W.length;
    if (share > 0.30) idea.years30++;
    else idea.years30 = 0;
  }

  // Expose fast lookup flags for econ.js behavioural coupling
  E.normShare = Object.create(null);
  for (const idea of E.ideas) {
    if (!idea.alive) continue;
    E.normShare[idea.subject] = Math.max(E.normShare[idea.subject] || 0, idea.holders / W.length);
  }

  return {
    active: E.ideas.filter(x => x.alive && x.holders > 0).length,
    top: E.ideas.filter(x => x.alive && x.holders > 0).sort((a, b) => b.holders - a.holders).slice(0, 5)
      .map(x => ({ name: x.name || x.subject, kind: x.kind, subject: x.subject, share: +(x.holders / W.length).toFixed(2), years30: x.years30, sanction: x.sanction })),
  };
}

export const hasIdea = (P, E, subject) => {
  if (!P.ideas || !E.ideas) return false;
  for (const iid of P.ideas) {
    const x = E.ideas.find(i => i.id === iid);
    if (x && x.subject === subject) return true;
  }
  return false;
};
