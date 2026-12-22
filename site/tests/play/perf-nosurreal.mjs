// temporary A/B: the same speed gate with the surreal layer off (to be removed)
process.env.PERF_QUERY = '&nosurreal';
await import('./gameplay-perf.mjs');
