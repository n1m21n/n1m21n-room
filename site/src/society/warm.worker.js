// The town's history, replayed off the game's thread: the same engine, the same seed, run to today in one go, then
// handed back as plain data (society.js snapshot / restore). live.js falls back to slices on the main thread without it.
import { makeSociety } from './society.js';

self.onmessage = async ({ data: { seed, vol, target } }) => {
  try {
    const s = makeSociety({ seed, ...(vol ? { vol } : {}) });
    await s.warm(target, null, 1e9, 0);
    self.postMessage({ ok: true, snap: s.snapshot() });
  } catch (e) { self.postMessage({ ok: false, err: String(e?.message || e) }); }
};
