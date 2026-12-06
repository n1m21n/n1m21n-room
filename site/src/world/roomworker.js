// Designs room impulses off the main thread (src/spatial.js setRoom): { id, space, sr, open? } -> { id, left, right, rt, wet }.
// A lot interior sends its own room (from roomFor) as `room`; everything else names a space in spaces.js.
import { SPACE, impulseFor } from './spaces.js';
self.onmessage = e => {
  const { id, space, room, sr } = e.data;
  try {
    const sp = room ? { room } : SPACE[space];
    if (!sp) throw new Error('no space ' + space);
    const r = impulseFor(sp, sr);
    self.postMessage({ id, left: r.left, right: r.right, rt: r.rt, wet: r.wet }, [r.left.buffer, r.right.buffer]);
  } catch (err) { self.postMessage({ id, error: String(err) }); }
};
