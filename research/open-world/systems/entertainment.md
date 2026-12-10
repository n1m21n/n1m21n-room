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
| society → entertainment | ties expected at a place, learned by going; ties who chose the same place tonight are company | built r1 |
| entertainment → time | open hours (hours.js), a show's length, evenings after work | built r1 |
| nature → entertainment | rain weighs on an open ground (chill), not under a roof | built r1 |
| entertainment → space | the walk there and back (walkHours); people on the street to and from | built r1 |
| entertainment → buildings | the cinema and the gym are filled by the town's goers (agentsIn) | built r1 |
| entertainment → municipal | council grounds paid from the rates, free at the gate | built r1 (fee); rates not yet charged for them |
| entertainment → bonds | a date at the cinema or in the gardens | open (Bonds) |
| entertainment → sound | the house's murmur, the film through the wall | open |
| entertainment → media | what is showing, in the paper | open |
| entertainment → founding | a club, a game room or a fair founded when its takings cover its costs (found.js) | open |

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
