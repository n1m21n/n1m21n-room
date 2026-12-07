// Off-thread simulation runner (Web Worker + pure handler export for Node/fallback).
// Keeps Three.js rendering at 60 fps on the main thread while town, economy, services, politics, and Tier-2 minds
// run in the background—100% client-side, zero server or Cloudflare Workers cost.
import { makeTown, stepYear } from '../social/town.js';
import { attachEcon, econYear, massCheck } from '../social/econ/econ.js';
import { makeTownPlan } from '../world/townplan.js';
import { attachSpatial, projectWards } from '../social/econ/spatial.js';
import { attachCityServices, stepCityServices } from '../social/econ/city_services.js';
import { attachPolitics, stepPolitics } from '../social/econ/politics.js';
import { makeMindLOD } from '../open/lod.js';
import { START_YEAR } from '../social/kit.js';

export function createSimHost() {
  let T = null, E = null, plan = null, mindLOD = null;

  function init({ seed = 'n1m21n', regime = null, shock = {}, withSpiral = true, until = START_YEAR } = {}) {
    T = makeTown({ seed, until });
    E = attachEcon(T, { regime, shock });
    if (withSpiral) {
      plan = makeTownPlan(seed);
      attachSpatial(E, T, plan);
      attachCityServices(E, plan);
    }
    attachPolitics(E);
    mindLOD = makeMindLOD({ seed, pop: withSpiral ? Math.round(plan.people) : Math.max(300, T.people.length) });
    return snapshot();
  }

  function stepYears({ years = 1 } = {}) {
    if (!T || !E) return null;
    for (let i = 0; i < years; i++) {
      stepYear(T);
      econYear(E, T);
      if (E.services) stepCityServices(E, T);
      stepPolitics(E, T);
    }
    return snapshot();
  }

  function stepFrame({ x = 0, z = 0, dt = 1 / 30, agents = [] } = {}) {
    if (!mindLOD) return null;
    for (const a of agents) mindLOD.setPosition(a.id, a.x, a.z);
    mindLOD.step(dt, { px: x, pz: z });
    const emotions = {};
    for (const a of agents) {
      const st = mindLOD.liteMap?.get(a.id);
      if (st) emotions[a.id] = { emotion: st.emotion, valence: st.mood?.valence, stress: st.mood?.stress };
    }
    return { stats: mindLOD.stats(), emotions };
  }

  function snapshot() {
    if (!T || !E) return null;
    const last = E.rows.at(-1);
    const m = massCheck(E);
    return {
      year: T.year,
      pop: plan ? Math.round(plan.people) : T.people.filter(p => p.died == null && p.left == null).length,
      massDiff: m.diff,
      deals: last?.deals || 0,
      gini: last?.gini ?? 0,
      hunger: last?.hunger ?? 0,
      politics: E.politics ? {
        legitimacy: +E.politics.legitimacy.toFixed(3),
        taxRate: +E.politics.taxRate.toFixed(3),
        protests: E.politics.protests,
        turnovers: E.politics.turnovers,
      } : null,
      wards: plan ? projectWards(E, plan).filter(w => w.simHH > 0) : [],
    };
  }

  return {
    handle(msg) {
      const { id, cmd, payload } = msg;
      let result = null;
      if (cmd === 'init') result = init(payload);
      else if (cmd === 'stepYears') result = stepYears(payload);
      else if (cmd === 'stepFrame') result = stepFrame(payload);
      else if (cmd === 'snapshot') result = snapshot();
      return { id, ok: true, result };
    },
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  const host = createSimHost();
  self.onmessage = (e) => {
    try {
      self.postMessage(host.handle(e.data));
    } catch (err) {
      self.postMessage({ id: e.data?.id, ok: false, error: err?.message || String(err) });
    }
  };
}
