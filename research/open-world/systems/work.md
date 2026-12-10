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
- The real catalogue is NCO 2015 (India's National Classification of Occupations: 10 divisions, ~3,600 unit
  occupations). The town holds the ones its buildings employ: a trade with no building is demand, not a job.

## Plan (r1)
1. One catalogue: every trade keyed to an NCO 2015 code, with its education bar, pay band (PLFS 2023-24 earnings by
   occupation division), hours (shift pattern), formal flag, and the building types that employ it. The 71 roles and the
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
| work → buildings | a facility's posts held by people of the trade | open (r1 step 2) |
| work → space | commute: home → workplace on shift; out-of-town work by the station | open (r1 steps 3-4) |
| work → society | children lean to the parents' trade | built (town.js) |
| work → bonds | colleagues meet daily: a place where attraction can start | open (Bonds) |
| work → mind | strain of the hours, the pride or shame of the trade | open |

## Pillars
Not scored yet: scored before r1 build begins.
