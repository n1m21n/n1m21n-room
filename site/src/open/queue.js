// S2 · queues at counters (research/open-world/19-building-programme.md §5). Pure logic, no three.js and no DOM, so a node
// test runs it. A counter's queue is a line of slots on the floor going back from the counter; whoever is at the front
// is served, then the clerk says "next" and everyone steps up one slot.
//   makeQueue({ id, at: {x, z}, dir: {x, z}, cap, serve, first, gap, rng })
//     at    the front slot's floor point (where the person being served stands), world metres
//     rng   Math.random or a world/seed.js rng (the clerk's words)
//     dir   unit vector from the counter back along the line (slot i = at + dir * gap * i)
//     cap   how many slots the room has (a full line refuses: why 'full')
//     serve seconds one ordinary customer takes at the counter (the player is served for as long as he likes)
//   q.join(who) -> { ok, place, why }    who: any id ('hero' is the player). place 0 = at the counter
//   q.leave(who)                         walks out of the line (if he was at the front, the clerk says next)
//   q.done(who)                          the front one is finished: he leaves and the clerk says next
//   q.step(dt)                           NPCs at the front are served after `serve` s; returns this step's events
//   q.slot(i) -> { x, z, yaw }           where the i-th one stands, facing the counter
//   q.events()                           drains [{ type: 'join' | 'leave' | 'served' | 'next', who, line? }]
// The clerk's line for 'next' is chosen by the queue (its rng), so a seed gives the same words every run.
export const NEXT_LINES = ['Next!', 'Next, please.', 'Who\'s next?', 'Yes, next.', 'Next one, come.'];
export const HERO = 'hero';

export function makeQueue({ id = 'q', at = { x: 0, z: 0 }, dir = { x: 0, z: 1 }, cap = 6, serve = 4, first = 0, gap = 0.8, rng = Math.random } = {}) {
  const line = [];                    // [{ who, t }] t: seconds at the front
  const ev = [];
  const L = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / L, dz = dir.z / L;
  const yaw = Math.atan2(-dx, -dz);   // facing the counter: against dir
  const rnd = typeof rng === 'function' ? rng : rng.f;     // Math.random or a seed.js rng
  const pick = a => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
  const idx = who => line.findIndex(m => m.who === who);
  const next = () => { if (line.length) { line[0].t = 0; ev.push({ type: 'next', who: line[0].who, line: pick(NEXT_LINES) }); } else ev.push({ type: 'next', who: null, line: pick(NEXT_LINES) }); };
  const q = {
    id, cap, serve,
    get length() { return line.length; },
    get full() { return line.length >= cap; },
    get front() { return line[0]?.who ?? null; },
    get members() { return line.map(m => m.who); },
    placeOf: who => idx(who),
    slot(i) { const d = first + gap * i; return { x: at.x + dx * d, z: at.z + dz * d, yaw }; },
    // the tail: where a newcomer walks to join (one slot past the last)
    tail() { return q.slot(line.length); },
    join(who) {
      if (idx(who) >= 0) return { ok: false, why: 'already', place: idx(who) };
      if (line.length >= cap) return { ok: false, why: 'full', place: -1 };
      line.push({ who, t: 0 }); ev.push({ type: 'join', who });
      return { ok: true, place: line.length - 1 };
    },
    leave(who) {
      const i = idx(who); if (i < 0) return false;
      line.splice(i, 1); ev.push({ type: 'leave', who });
      if (i === 0) next();
      return true;
    },
    done(who) {
      if (line[0]?.who !== who) return false;
      line.shift(); ev.push({ type: 'served', who }); next();
      return true;
    },
    step(dt) {
      const f = line[0];
      if (f) { f.t += dt; if (f.who !== HERO && f.t >= serve) q.done(f.who); }
      return q.events();
    },
    // seconds until `who` reaches the counter, if nobody else joins in front (for the queue card)
    wait(who) { const i = idx(who); if (i <= 0) return 0; return Math.max(0, serve - (line[0].t || 0)) + serve * (i - 1); },
    events() { return ev.splice(0); },
  };
  return q;
}
