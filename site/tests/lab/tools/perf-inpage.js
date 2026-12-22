// Frame profiler for a browser without Chrome's test harness: serve with profile-serve.mjs, open
// /world.html?town=spiral&hour=11&test=1&manual=1 and `await import('/tests/lab/tools/perf-inpage.js')`,
// then __run('walk' | 'drive' | 'stand'). Frames are stepped by hand (a covered window throttles rAF).
window.__run = async (mode, n = 300) => {
  const W = window.world, k = W.input.S.keys;
  W.renderer.debug.checkShaderErrors = false;   // as a player's page: ?test turns it on, and each check stalls its frame
  W.input.clear();
  if (mode === 'drive') { W.teleport(26, -924, 0); W.rideHere('sedan'); }
  if (mode !== 'stand') k.add('KeyW');
  if (mode === 'walk') k.add('ShiftLeft');
  W.step(30, 1 / 60, false);
  const p = self.Profiler ? new Profiler({ sampleInterval: 2, maxBufferSize: 100000 }) : null, F = [];
  for (let i = 0; i < n; i++) { const a = performance.now(); W.step(1, 1 / 30, true); W.renderer.getContext().finish(); F.push([a, performance.now()]); W.step(1, 1 / 30, false); }
  const d = F.map(f => f[1] - f[0]).sort((x, y) => x - y), out = { mode, median: +d[n >> 1].toFixed(1), p95: Math.round(d[n * 0.95 | 0]), worst: Math.round(d[n - 1]), slow: d.filter(x => x > 33).length };
  if (!p) return out;
  const tr = await p.stop(), name = id => { const f = tr.frames[id]; return `${f.name || '(anon)'} ${(tr.resources[f.resourceId] || '').split('/').pop().split('?')[0]}:${f.line || 0}`; };
  const slow = F.filter(f => f[1] - f[0] > 33), self_ = new Map(); let t = 0;
  for (const s of tr.samples) { if (s.stackId == null || !slow.some(f => s.timestamp >= f[0] && s.timestamp <= f[1])) continue; t++; const key = name(tr.stacks[s.stackId].frameId); self_.set(key, (self_.get(key) || 0) + 1); }
  out.slowSelf = [...self_].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([key, v]) => `${Math.round(v / t * 100)}% ${key}`);
  return out;
};
