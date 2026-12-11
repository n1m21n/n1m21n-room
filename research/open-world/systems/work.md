# Work: system card                                       kind: system (34-direction.md section 0)

One line: what the town's people do for a living, where they do it, and the hours that put them on the street.

Files: `social/kit.js` OCCUPATIONS (22 trades + owner, staff, retired: education bar, share, pay band, formal) and
BUSINESSES (8 kinds people found); `social/town.js` startJob / retire / lose (the yearly history: who takes which trade,
children lean to their parents'); `world/occupancy.js` STAFF (71 building types, 71 roles, posts filled by the nearest
free citizen); `open/agents/reach.js` workplaceOf (where a worker goes: only sellers and keepers have a place);
`open/agents/together.js` works (who is at work today).

## State found (2026-12-10, owner's question)
- Two job lists that never meet. The life list (22 trades) sets income, so money and markets; the building list (71
  roles) fills a clinic, a post office, a station. A post goes to the nearest free person whatever their trade: the
  clinic's doctor can be a labourer on paper, and the town's doctors never go to the clinic.
- Only keepers and sellers have a place of work (reach.js: "a job in the city: no such place is built yet"). The rest
  earn without going anywhere, so no rush hour, no one at the bus stop for work, no lunch crowd at the cafe.
- A catalogue grows from the buildings the town has: a trade exists because some place needs its work.

## Plan (r1)
1. One catalogue: every trade with its education bar, its pay (from what the town's people of that trade earn), hours (shift pattern), formal flag, and the building types that employ it. The 71 roles and the
   22 trades fold into it; an allow row per number with its source.
2. Jobs come from buildings: each facility on the plan offers its STAFF posts; the yearly history fills them by trade
   and education (applicants who hold the trade, else trained into it), not nearest-first. Posts with no one are
   vacancies the town can see (a notice at the door, media).
3. A trade with no building in town (the factory after 1995, software, lawyers) works out of town: a commute to the
   station or bus stand at its hours, so the town empties and fills.
4. Workers walk to work on shift: the street's morning and evening crowd is the town's workers (pedestrians.js by
   workplace), the building's staff are those same people (occupancy.js reads the roster, not a dice).
5. Play: the hero sees the doctor he met in the street at the clinic; jobs board at the council office.

## Channels (to fill as built)
| with | channel | state |
|---|---|---|
| work → money | pay from the trade's band, pensions for formal | built (town.js) |
| work → markets | keepers and their family staff the grocer | built (STAFF grocer, keeperOf) |
| work → buildings | every building's posts (occupancy.js STAFF, 1,097 in town) go to the town's people of the trade (trades.js POSTS: life trade5 code), nearest home first; the sample holds its share (250 named), the rest are the town's unsampled people of the trade (scale 42.7) | built 2026-12-10 (Work r1: work.js postsOf) |
| work → space | a posted person's workplace is their building (reach.js workplaceOf via T._postOf), so their commute and their day go there | built 2026-12-10 (Work r1) |
| work → time | a post holder works the building's own days (hours.js: a school shuts Sundays and holidays), not the own-account rest-day choice; 80% of posts at work on a weekday at 11 (was 45%) | built 2026-12-10 (Work r1: day.js postOpen) |
| work → occupancy | inside a building the roster's places of a role are taken by the named people posted there and at work now (occupancy staffIn mix) | built 2026-12-10 (Work r1) |
| work → municipal | vacancies: posts whose trade the whole town (sample x scale) cannot fill; today one, the hill shrine's priest (no life trade for it yet) | built 2026-12-10 (Work r1, listed) |
| work → space | commute: home → workplace on shift; out-of-town work by the station | open (r1 steps 3-4) |
| work → society | children lean to the parents' trade | built (town.js) |
| work → bonds | colleagues meet daily: a place where attraction can start | open (Bonds) |
| work → mind | strain of the hours against a full week (together.js moods.worn); said when met: "Worn out, to be honest." (talk.js) | built (strain); pride in the trade not built |

## Found in r1 (node, seed n1m21n)
- 821 of the sample's 1,317 at work, 22 trades; 51 building types on the plan, 1,097 posts. The town (56,201) holds
  every trade many times over the posts (teachers 2,219 for 389 posts): posts are 3% of the town's work, as in a real
  town where most work is in shops, homes and the street.
- Doctors: 15 in the sample = 640 in a town of 56k, many over the clinic's posts: the life history makes trades with no
  look at the posts open. r2: a trade is chosen against the posts and pay the town has (agents), not a national share.
- The posts that most need people are teachers (389), clerks (268) and childcare workers (138).

## Pillars
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | posts counted per building from STAFF; the town's scale (42.7 per sampled person) kept |
| 2 | Location | 0 | 2 | a teacher works at a school, a TC at the station, nearest their home |
| 3 | Look | 1 | 1 | the roster's bodies inside; no uniforms, no trade seen on the street |
| 4 | Interaction | 0 | 1 | none yet: the hero cannot ask for work or see a notice |
| 5 | Sound | 0 | 0 | none |
| 6 | Society | 2 | 3 | the two job lists are one; trades from parents (town.js) now lead to a building |
| 7 | Seeds | 2 | 2 | pure from plan, sample and seed (post shares hashed) |
| 8 | Time/state | 1 | 2 | the building's days and the year's town |
| 9 | Life | 1 | 2 | named people at their posts in the school, station, police station at 11 |
| 10 | Systems | 1 | 2 | money, space, time, occupancy, municipal (above) |
| 11 | Collision | 2 | 2 | the walkers inside steer round the building's solids (this pass) |
| 12 | Performance | 2 | 2 | postsOf 2 ms, once a year |
| 13 | Readability | 0 | 1 | nothing in game says who works where yet |
| 14 | Meaning | 1 | 2 | a job is a place to go and a day shaped by it |
| 15 | Edge cases | 1 | 2 | a trade with no one: vacant and listed; posts past the town's supply: vacant, last buildings first |
| 16 | References | 0 | 1 | struck 2026-12-10 (owner): national codes removed; posts map to the trade whose work it is |
| 17 | UI/UX | 0 | 1 | none yet |

## Result r1 (2026-12-10)
Average after 1.71: not a pass. Lifts for r2: Look (a uniform or tool per trade), Interaction and UI (the council's
jobs board: the vacancies; ask a worker what they do), Sound (the station's call, the school bell at the post's
hours), Readability (a name and trade on hover), trades chosen against the town's own posts and pay.


## Result r2 (2026-12-11)
Played (tests/play/counters.mjs): the notices give filled posts and the top three wanted; the primary school bell rings
at 7:30 (in) and 13:00 (out); the police counter staff wear one striped top (screenshot). A worker's line now names
their post (node talk test passes, not played). Moved: Look 1→2, Interaction 1→2, Sound 0→2, Readability 1→2,
UI/UX 1→2. Average 2.00: not a pass. Next: References, trades chosen against the town's posts, the commute seen.

## Correction 2026-12-10 (owner)
No national classifications or names: the NCO codes are gone, and posts with local names are renamed plainly (office
helper, orderly, dispenser, station officer, lift attendant). References falls to 1.

## References
| for | quoted | ours |
|---|---|---|
| use | school bells mark "the beginnings and ends of the school day" ([Wikipedia](https://en.wikipedia.org/wiki/School_bell)) | the school bell rings 7:30 and 13:00; the works bell at its shift (played) |
| look | a uniform helps "a customer quickly identify a staff member" ([uniform guide](https://uschamber.com/co/start/strategy/employee-uniforms-guide)) | one top per post, seen on the police counter staff |
| layout | "a clearly visible reception desk provides reassurance and effective oversight of the entrance" ([UK Government Property Agency](https://gpa.gov.uk/?p=6785)) | the staffed counter faces the door in the public hall |
| AA+ game | people "mill about and do their jobs" ([Cyberpunk 2077 preview](https://www.tweaktown.com/news/73048/)) | named people at their posts at their hours |
| size | none from outside: how many posts a building has comes from the building's own staff list | postsOf |

Quoted from search results on 2026-12-11. No pay, hours or head count comes from outside.

## Pillars r3 (2026-12-11)
References 1→2 (the table above). Average 2.06: every pillar 2 or more, not yet the 2.5 average. Lifts to 3: the
commute seen on the street (Life, Look), trades chosen against the town's own posts and pay (Society, Systems).
