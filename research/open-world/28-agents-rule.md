# Plan 28: the agent rule (owner, 2026-12-08)

> "agents drive everything ... through simulations is how you animate things"

## The rule
1. **Everything that acts is an agent.** Drivers, walkers, riders, shopkeepers, animals, doors that people open.
   A car is not an agent; its driver is. A building is not an agent; it offers actions to agents.
2. **An agent wants something.** Mind (needs, mood, traits) picks a goal; the goal becomes a plan (a chain of acts).
3. **The body only does what the mind asks, inside physics and shared space.** One movement layer for all bodies:
   - claims the space it will sweep (`src/open/agents/space.js`); nobody enters claimed space,
   - mood and traits only change numbers (speed, gap, patience, push), never code paths (`agents/temper.js`).
4. **No hardcoded scenes or yield rules.** If something looks wrong (a gridlock, a robotic walk, a dead shop),
   fix the agent's wants, knobs or the shared rule, never with a special case for that spot.
5. **Animation comes from the sim.** Poses, speeds, waits, honks, glances come from what the agent is doing and
   feeling. Nothing plays on a timer for its own sake.
6. **Places advertise.** Each of the 75 buildings lists the acts it offers and what each gives (need, money, mood).
   A new building needs data, not code.
7. **Detail follows the player.** Full mind and body near him, a cheap schedule far away, same agent underneath.
8. **We build toward what agents want.** When the sim shows agents wanting an act the world can't serve (eat at
   night, cross where there is no zebra), that is the next piece of world to build.

## How we check it (lab, node, seconds)
- Outcomes, not code paths: no bodies inside each other, traffic flows, nobody stuck, days make sense.
- Temper shows: rushed drivers are faster than calm ones; the same seed gives the same day.
- A case per lane in `site/tests/lab/cases/`. First: `space.mjs` (a bare junction, shared space only).

## Status
- space.js, temper.js written. space lab 3/3 pass in 1.4 s: 0 overlap, 0.9 of arrivals through, longest wait 14 s,
  rushed drivers 10-20% faster on the open road. Fair turns: waiting counts only at the line (first come, first served).
- Next: move townlife traffic onto space.js (coordinate with the main session, which edits townlife.js),
  then walkers, then buildings as smart objects.
