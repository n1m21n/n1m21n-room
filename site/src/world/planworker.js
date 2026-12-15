// Plans a walk-in public building off the main thread (towngen.js kitAPlanSteps): { id, seed, opts } -> { id, b }.
// A floor plan is many room tries of 20-80 ms each; on the main thread each try was one build step, and on a slow
// tablet one step could stop a frame for a third of a second. Same code, same engine: the plan is the one the main
// thread would make. The planner's own grid (each room's plan.plan) stays here: nothing after planning reads it.
import { planBuildingSteps } from './kits/buildings.js';
// what can cross to the page: plain data. A planner (a class) and its own functions stay behind
export function plain(o, seen = new Set()) {
  if (!o || typeof o !== 'object' || ArrayBuffer.isView(o) || seen.has(o)) return o;
  seen.add(o);
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'function' || (v && typeof v === 'object' && !ArrayBuffer.isView(v) && ![Object, Array, Map, Set, Date].includes(v.constructor) && Object.getPrototypeOf(v) !== null)) delete o[k];
    else plain(v, seen);
  }
  return o;
}
self.onmessage = e => {
  const { id, seed, opts } = e.data;
  try {
    const it = planBuildingSteps(seed, opts); let s; while (!(s = it.next()).done);
    const b = s.value;
    self.postMessage({ id, b: plain(b) });
  } catch (err) { self.postMessage({ id, error: String(err?.message || err) }); }
};
