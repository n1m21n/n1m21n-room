// The town keeps working while the player plays. The five settled years are loaded at start (agents/settled.js), so the
// start is quick; whatever the game still has to prepare for the town (a walking graph, a flow field, a later system's
// link) is done here, a little each frame, only when frames are cheap, never in a burst that would show as a hitch.
//
// To add a job: addLiveJob('name', step). step() does one small slice of the work and returns true when it is done
// (a job that cannot be sliced is one step: it runs on the first cheap frame). Jobs run in the order they were added.
// liveTick(dtMs) is called once a frame by main.js; it runs one step, and only when the last frame was
// shorter than CHEAP_MS. liveStatus() lists what is waiting, for the tests.
const CHEAP_MS = 24;                          // the longest last frame that still has room for one slice of work (a step is written to take about 2 ms)
const jobs = [];
export const addLiveJob = (name, step) => { jobs.push({ name, step, done: false, ms: 0 }); };
export function liveTick(lastFrameMs, now = performance.now) {
  if (!jobs.length || lastFrameMs > CHEAP_MS) return;
  const t0 = now.call(performance), j = jobs[0];
  try { if (j.step() !== false) j.done = true; } catch (e) { console.warn('live job failed:', j.name, e); j.done = true; }
  j.ms += now.call(performance) - t0;
  if (j.done) jobs.shift();
}
export const liveStatus = () => jobs.map(j => ({ name: j.name, ms: Math.round(j.ms * 10) / 10 }));
