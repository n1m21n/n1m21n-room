import { boot } from './lib.mjs';
import { run } from '../lib/harness.mjs';
run(async () => {
  const { page, done } = await boot('pairdbg', { hour: 18 });
  for (const h of [18.5, 19.5, 21]) {
    await page.evaluate(h => window.world.setHour(h), h); await page.evaluate(() => window.world.step(20, 1 / 30, false));
    const o = await page.evaluate(() => { const W = window.world, C = W.crowd, T = W.agents, byId = new Map(T.people.map(p => [p.id, p]));
      const st = C.street || [], ids = new Map(st.map(q => [q.id, q.act])); let both = 0, sameAct = 0; const acts = {};
      for (const q of st) { acts[q.act] = (acts[q.act] || 0) + 1; const p = byId.get(q.id), m = p && (p.court ?? p.spouse); if (m != null && ids.has(m) && q.id < m) { both++; if (ids.get(m) === q.act) sameAct++; } }
      return { street: st.length, both, sameAct, acts: Object.entries(acts).sort((a, b) => b[1] - a[1]).slice(0, 8) }; });
    console.log('H', h, JSON.stringify(o));
  }
  return done();
});
