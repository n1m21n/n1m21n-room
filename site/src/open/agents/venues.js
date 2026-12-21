// Entertainment r1: the places the town goes out to, as built (the plan's facilities). Only what each place is: what a
// visitor is doing there, whether it has a roof, and for a show the length of the feature. Who goes, when, and what it
// costs come from the agents (together.js: the fun want against the purse; the fee from the place's own wage bill).
// council: a ground the council keeps (its staff paid from the rates), so no fee at the gate
// pace: a player's own speed at it, m/s (a run on the pitch, a jog at the gym): two meeting at it close at that, which
// contact.js bands (fun.js playKnock)
// m2: the floor one visitor takes at that activity (a body's own room: a seat with its aisle; a turn at the machines; a
// player's share of a pitch; a stroll's own path), so a place holds its floor over that, a sitting at a time
export const VENUES = {
  cinema: { act: 'at the cinema', roof: true, show: 2.5, m2: 1 },
  'pool, gym and indoor hall': { act: 'at the gym', roof: true, m2: 5, pace: 2 },
  'game room': { act: 'at the game room', roof: true, m2: 4 },   // founded by the agents (found.js foundPlay): a table a body at a time
  'playing field': { act: 'playing on the field', roof: false, m2: 300, council: true, pace: 5 },
  'botanical garden': { act: 'in the gardens', roof: false, m2: 50, council: true },
};
export const VENUE_ACTS = new Set(Object.values(VENUES).map(v => v.act));
