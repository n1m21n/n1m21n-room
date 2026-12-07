// Async client for sim_worker.js: uses a real Web Worker in the browser (keeping Three.js at 60 fps)
// and falls back seamlessly to in-process createSimHost() in Node.js / workerless environments.
import { createSimHost } from './sim_worker.js';

export function createSimWorkerClient() {
  let seq = 1;
  const pending = new Map();
  let worker = null;
  let host = null;

  if (typeof Worker !== 'undefined') {
    worker = new Worker(new URL('./sim_worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { id, ok, result, error } = e.data || {};
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (ok) p.resolve(result);
      else p.reject(new Error(error || 'sim_worker error'));
    };
    worker.onerror = (err) => {
      for (const p of pending.values()) p.reject(err);
      pending.clear();
    };
  } else {
    host = createSimHost();
  }

  function call(cmd, payload = {}) {
    const id = seq++;
    if (worker) {
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        worker.postMessage({ id, cmd, payload });
      });
    }
    const res = host.handle({ id, cmd, payload });
    return Promise.resolve(res.result);
  }

  return {
    isWorker: !!worker,
    init: (opts) => call('init', opts),
    stepYears: (years = 1) => call('stepYears', { years }),
    stepFrame: (opts) => call('stepFrame', opts),
    snapshot: () => call('snapshot'),
    terminate: () => { if (worker) worker.terminate(); pending.clear(); },
  };
}
