# Entertainment: system card                            kind: system (34-direction.md section 0)

One line: where the town's people go for a good time, when they choose to, and what the place charges.

Files: `open/agents/venues.js` (what each place is: its act, roof, a show's length, the floor one body takes there),
`open/agents/together.js` (the choice: PLAY, the fun want, the evening's options, the venue's fee and its markup),
`open/agents/fun.js` (venueOn: the record a day; goersAt: who is inside now, for the building), `social/day.js` goOut
(the walk there, the show or the stay, home), `open/agents/game.js` agentsIn + `world/occupancy.js` BY_AGENTS (the
cinema and the gym filled by the town's own goers).

## State found (2026-12-10, owner's question)
- On the plan: 2 cinemas, 2 pool, gym and indoor halls, 3 playing fields, a botanical garden, a stadium, ward parks,
  48 playgrounds, community halls. Each had staff by roster; visitors were dice (occupancy.js lam x noise).
- Nobody chose to go out to them. Fun was "not measured" in the wants census (wants.mjs).
- No amusement park, water park, concert venue, club or bar as a place people go, indoor game room, or fair: none
  built, and none founded, since no agent want asked for one yet.

## Correction during r1 (owner 2026-12-10)
The first draft gave each venue a draw knob tuned to a national ticket-sales figure, priced tickets in sourced
rupees, and named a national sport. All were removed before commit. Going out is now the agents' own choice, and
the price is the place's own cost.

## How it works (r1)
- **The want.** Each person's fun want grows a day at a time. It runs from a good time to fully bored in
  PLAY.daysToBored = belonging's 14 days x the mind's fun decay over its social decay (sim/utility.js) = 12.3 days.
  Company relieves it too: the day's meetings with ties, an evening call, the radio.
- **The choice.** On an evening, going to a place is one option beside calling on a tie, ringing, writing or staying
  in. Its worth is the fun want it ends (DRIVE_WEIGHTS.fun) plus the ties expected there (learned by going), less the
  walk there and back on a tired body, less the rain on an open ground, less what the fee costs the household
  (payWorth). People pick the best place that is open tonight.
- **The room.** A place holds its floor over the room one body takes there, a sitting at a time (a show, or a stay)
  across its evening hours. When it is full, whoever wanted it is turned away and counted.
- **The fee.** A place's fee is its staff's pay a day (STAFF posts x what the town's people of that trade earn) over
  the visits it has had (learned at the agents' own pace). A house that turns people away raises its markup by the
  share it turned away, and eases back toward cost when it has room. The council's grounds (fields, gardens) are paid
  from the rates and are free at the gate.
- **The day.** day.js lays it out: the walk there; at a cinema, the next show of the feature run back to back from
  opening; elsewhere, a stay; then home before the place shuts.

## Channels
| with | channel | state |
|---|---|---|
| mind → entertainment | the fun want (PLAY), measured in the census (wants.mjs: fun row) | built r1 |
| entertainment → money | the fee comes out of the household purse (payWorth) | built r1 |
| work → entertainment | the fee is the staff's pay; the staff are posted people (work.js) | built r1 |
| entertainment → physics | two players meeting at an activity's pace (VENUES.pace) are a knock of the band contact.js gives that closing speed | built: fun.js playKnock (field: hit, gym: bump) |
| society → entertainment | ties expected at a place, learned by going; ties who chose the same place tonight are company | built r1 |
| entertainment → time | open hours (hours.js), a show's length, evenings after work | built r1 |
| nature → entertainment | rain weighs on an open ground (chill), not under a roof | built r1 |
| entertainment → space | the walk there and back (walkHours); people on the street to and from | built r1 |
| entertainment → buildings | the cinema and the gym are filled by the town's goers (agentsIn) | built r1 |
| entertainment → municipal | council grounds paid from the rates, free at the gate | built r1 (fee); rates not yet charged for them |
| entertainment → bonds | a date at the cinema, gym or field (social/day.js) | built with Bonds r2; both there 516 of 516 (tests/bonds-date.mjs) |
| entertainment → sound | the house's murmur (roomtone.js), the film through the wall (main.js filmsHeard) | built r3 (not yet heard in play) |
| entertainment → media | what is showing, in the paper (paper.js: "At the pictures this week", same title the counter sells) | built, seen in node |
| entertainment → founding | a game room founded in a ward whose evenings out have no seat left: the ward's visits at the want's own pace (people over PLAY.daysToBored) less the seats of its roofed places; founded when the unmet visits fill the room's seats, so its fee clears them (found.js playYear). Front and inside: the shop kit's `game room` (shops.js, shopfit.js) | built r4 in node; not yet seen in play (clubs and fairs still open) |

## Found in r1 (node, seed n1m21n, 1,317 sampled people)
- 110 visits a head a year, so a good time out about every third evening. No figure set this; it is how the want,
  the walk and the fee weigh up.
- Both cinemas and both gyms are full most evenings. Turning people away raised the fee to about 50 tha a cinema
  visit and 41-44 at the gym, against 64 tha for a week's food. The evenings go to those who value them most.
- The fields and the garden are free and near-empty in the evening: the garden shuts at 18:00, and a field is far
  for most.

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | a place holds its floor over a body's room at that activity, a sitting at a time |
| 2 | Location | 1 | 2 | the plan's own venues; each person reaches only the ones in walking range |
| 3 | Look | 1 | 1 | the cinema's raked hall exists (rooms kit); not yet walked in or shot full |
| 4 | Interaction | 0 | 1 | the hero cannot buy a ticket yet |
| 5 | Sound | 0 | 0 | none |
| 6 | Society | 0 | 2 | ties expected and found at a place; ties choosing the same place are company |
| 7 | Seeds | 2 | 2 | pure from plan, sample and seed; first-comer rotates by day |
| 8 | Time/state | 1 | 2 | hours, shows, evenings, the fee learned day by day |
| 9 | Life | 0 | 2 | play: a cinema's best evening house in a week is 2,612 of the town's people (sample + its share) |
| 10 | Systems | 0 | 2 | mind, money, work, society, time, nature, space, buildings, municipal |
| 11 | Collision | 2 | 2 | the shared steering inside buildings |
| 12 | Performance | 2 | 2 | inside the daily loop already run; townRest about 15 s a year in node |
| 13 | Readability | 0 | 1 | nothing in game says what is showing or what it costs |
| 14 | Meaning | 0 | 2 | an evening out costs real money against food; full houses price the poor out |
| 15 | Edge cases | 0 | 2 | full house turns people away; a place with no visits does not price itself out if it is the council's |
| 16 | References | 0 | 2 | none from outside: every number is the agents' or a body's room (allow rows) |
| 17 | UI/UX | 0 | 1 | none yet |

## Result r1 (2026-12-10)
Play run (`systems.mjs --only=entertainment,work,markets`): 19 checks, 0 fail.
- In the game's town: 34.9 visits a head a year; 2,542 turned away at full houses over the year; the cinema fee 0.1
  tha and the gym 0.3. The game's houses are rarely full, so the markup stays near cost. The node town (fun3, a
  different sample year) filled both cinemas and priced a visit near 50 tha. Both come from the same law, so the
  difference is the town, not a knob. r2: find which town state sets the room against the want.
- The cinema shot (`entertainment-cinema.png`) landed in an alley next to the cinema's plan point at 11:00, not
  at the building in the evening. Look stays 1 until a shot shows the house going in.

Sum 28 over 17 = 1.65. Not a pass (needs every pillar at 2 or more and an average of 2.5 or more).
r2: walk into the cinema at a show time with the house seated (Look, Life); a ticket at the door for the hero
(Interaction, UI/UX); the film heard through the wall and the crowd leaving (Sound); what is showing in the paper
(Readability, Media); founding a club or game room when its takings would cover its costs (founding).

## References
| for | quoted | ours |
|---|---|---|
| sightlines (layout) | "unobstructed vision to the screen over the heads of occupants of the row directly ahead" ([SMPTE journal](https://journal.smpte.org/periodicals/Journal%20of%20the%20Society%20of%20Motion%20Picture%20Engineers/50/4/10/07227606.pdf)) | the raked hall and the cinema climb a riser a row (rooms_play.js) |
| row spacing (size) | "1200mm or more" for good leg space ([EDCF seating guide](https://edcf.net/edcf_docs/EDCF_ABestPracticesGuide_Architecture_Seating.pdf)) | 1.05 m a row: tighter than their comfortable figure |
| use | "front row seated viewers (worst case) should not have to tilt their head" past 30 degrees ([QSC](https://www.qsys.com/resource-files/corporate/q_cin_ctp_specifications.pdf)) | not yet checked from a front seat |
| a living house (look) | "a real consistency of quality, rather than pockets of excellence" ([GTA V art director](https://mcvuk.com/?p=80936)) | the same room kit and dressing as every other building |

Quoted from search results on 2026-12-11. These are for comparing rooms; no price or visit count comes from outside.

## Pillars r2 (2026-12-11)
Dimensions 2 · Location 2 · Look 1 · Interaction 2 · Sound 1 · Society 2 · Seeds 2 · Time 2 · Life 2 · Systems 2 ·
Collision 2 · Performance 2 · Readability 2 · Meaning 2 · Edge cases 2 · References 2 · UI/UX 2 · average 1.88

- Interaction, Readability 2: the hero buys a ticket at both cinemas and both sports halls; the film is named, the
  price is the house's own fee, the books balance (tests/ticket.mjs).
- Sound 1: a house with goers in it is heard within 30 m, film or balls and voices (plays in a headless check); not
  heard in play.
- UI/UX 2: the ticket is sold on the counter card, which fits a phone and an iPad (tests/touch-cards.mjs).

Not a pass. Next: the cinema seen full and heard in play (Look, Sound).

## Pillars r3 (2026-12-11)
Look 1 → 2, the rest as r2 · average 1.94

- Look 2: a cloud play run at 19:00 shows the hall with the film on the screen and the audience seated facing it
  (tests/play/cinema.mjs). The same run found them sitting with their backs to it; fixed (seats now turn with their
  furniture, in every public building).
- Sound stays 1: the house is now heard at its door in play, but the hall has no acoustics of its own (18-room-acoustics.md
  is not built) and buying a ticket makes no sound.

## Pillars r4 (2026-12-11)
Sound 1 → 2, the rest as r3 · average 2.00

- Sound 2: the hall is heard with its own echo in play (tests/play/cinema.mjs, "heard in the hall as: auditorium"),
  the house is heard at its door, and buying a ticket makes its own sound. Not judged by ear.

Every pillar is now 2 or more. Not a pass: the average needs 2.5, so nine pillars have to reach 3.

## r5 (2026-12-23)
- Readability: each cinema now puts this week's picture and ticket price on a board in its front window
  (main.js `filmBoards`, drawn within 90 m). Seen in a local browser run at 17:00; the first placement was half behind the
  pier and was moved. Score left at 2: one view, no night or tablet still yet.
