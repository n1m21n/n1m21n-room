// The one town for this page: the room's man, the open world, the loader and the settings panel all read this instance.
// The canonical town is seed SOCIETY_SEED at vol 1 with no shocks (tools/sim/make_life.mjs bakes the man's checkpoints
// against it). Settings may change vol or fire a shock: that changes this browser's copy only, from today on.
import { makeSociety } from './society.js';
import { P } from './params.js';

export const SOCIETY_SEED = 'n1m21n';
let soc = null;
export const todayDay = (ms = Date.now()) => Math.floor((ms - P.clock.epochMs) / 86400000);
export function society(vol = null) { if (!soc) soc = makeSociety({ seed: SOCIETY_SEED, ...(vol ? { vol } : {}) }); return soc; }
// replay the town's history up to today in slices (the loader draws the years as they pass)
// With a budget (the game is on screen) and no loader to draw, the replay runs in a worker and the result is taken over
// whole: the same days, so the same town. Any failure there falls back to slices here.
export async function warmSociety(onYear = null, vol = null, slice, budget) {
  const s = society(vol), target = todayDay();
  if (budget > 0 && !onYear && typeof Worker === 'function' && s.day < target) {
    const snap = await new Promise(res => {
      let w; try { w = new Worker(new URL('./warm.worker.js', import.meta.url), { type: 'module' }); } catch { return res(null); }
      w.onmessage = ({ data }) => { w.terminate(); res(data.ok ? data.snap : null); };
      w.onerror = () => { w.terminate(); res(null); };
      w.postMessage({ seed: SOCIETY_SEED, vol, target });
    });
    if (snap && s.day < snap.day) s.restore(snap);
  }
  await s.warm(target, onYear, slice, budget); return s;
}
