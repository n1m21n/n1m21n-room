import { dm } from '../pow.js';
// Buildings (Society, Meaning): what a place is to the town, read off the plan: who runs it, who earns their living
// there, and what the town loses the day it shuts (the work, and how much further the next one of its kind is).
//   standingOf(plan, type, x, z, { keeper })  -> { owner, jobs, next, line } | null     x, z in the plan's own metres
//     keeper   the name of the person who runs this one, where an agent founded it (else the town runs it)
import { STAFF, facilitiesOf } from '../world/occupancy.js';

const FAC = new WeakMap();
const placesOf = plan => FAC.get(plan) || FAC.set(plan, facilitiesOf(plan)).get(plan);
const jobsOf = type => (STAFF[type] || []).reduce((s, [, n]) => s + (Array.isArray(n) ? n[0] : n), 0);
const far = (a, x, z) => dm.hypot(a.x - x, a.z - z);

export function standingOf(plan, type, x, z, { keeper = null } = {}) {
  const same = plan ? placesOf(plan).filter(f => f.type === type) : [];
  if (!same.length) return null;
  const self = same.reduce((a, b) => (far(b, x, z) < far(a, x, z) ? b : a));
  const next = same.filter(f => f !== self).reduce((d, f) => Math.min(d, far(f, self.x, self.z)), Infinity);
  const jobs = jobsOf(type), owner = keeper || 'the town';
  const work = jobs > 1 ? `${jobs} people lose their work` : jobs ? 'one person loses their work' : '';
  const walk = next < Infinity ? `the next ${type} is ${Math.max(10, Math.round(next / 10) * 10)} m further on` : `there is no other ${type} in town`;
  const line = `${keeper ? keeper[0].toUpperCase() + keeper.slice(1) + ' runs it' : 'The town runs it'}. If it shut, ${work ? `${work} and ` : ''}${walk}.`;
  return { owner, jobs, next, line };
}
