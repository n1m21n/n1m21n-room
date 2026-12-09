# Politics and tax: system card                       kind: system (34-direction.md section 0)

One line: who decides for the town, what it takes from each household, what it pays for, and whether people go along.

Files: `social/econ/politics.js` (the 60-year history: grievance, legitimacy, council by trust, a tax in grain), and
`open/agents/council.js` (today: the ward rate that keeps the public places, paid day by day from household purses).

## Channels (out of 14 others, both ways)
| with | channel: what flows | state |
|---|---|---|
| shared → politics | each day's bills include the ward rate (together.js), and a short purse skips it | built 2026-12-09 |
| markets → politics | founding a public place is weighed against the rate it would add (found.js) | built 2026-12-09 |
| politics → society | the rate is set by the ward's people (pop) and its places | built 2026-12-09 |
| politics → mind | legitimacy from how often people were short (census money want) | built 2026-12-09 |
| play → politics | at a ward-kept place he reads its board: the rate a head, what came in, what is owed (main.js rateNotice) | built 2026-12-09 |
| municipal → politics | public places run on what was collected; a shortfall shuts them that share of days (upkeep.js keptOn, gate tests/council.mjs) | built 2026-12-09 |
| politics → media | the ward that paid under 90% of its rate goes in the paper (council.js setFunded, paper.js) | built 2026-12-09 |
| money → politics | a household's year needs its ward rate plus last year's arrears (purse.js, council.js rateDue, owesRate) | built 2026-12-09 |
| markets → politics (real) | founding now weighs the council's actual added rate per head (found.js addedRate) | built 2026-12-09 |
| media → politics | the paper prints the rate and the council's year | open |
| politics → physics, nature, animals, space, buildings, body | roads, drains, strays, zoning, the council office itself | open |

## Pillars (0 missing · 1 poor · 2 good · 3 AA+ reference)
| # | pillar | before | after | evidence |
|---|---|---|---|---|
| 1 | Dimensions | 1 | 2 | rate = the real keep of each place (rent + staff pay, kit.js) over the ward's people; no invented % |
| 2 | Location | 1 | 1 | the council office is a plain box in the plan; the rate is per ward |
| 3 | Look | 0 | 0 | nothing seen yet: no office, no notice, no collector |
| 4 | Interaction | 0 | 1 | he reads the board at a kept place; nothing to do about it yet |
| 5 | Sound | 0 | 0 | none |
| 6 | Society | 2 | 2 | needs served (health via sanitation), who pays (every household), what is lost if unpaid |
| 7 | Seeds | 2 | 2 | pure from the plan and the census |
| 8 | Time/state | 1 | 2 | daily in the town of now, yearly legitimacy |
| 9 | Life | 0 | 1 | people pay or fall short; nobody works at the council yet |
| 10 | Systems | 0 | 1 | 4 of 28 links (map) |
| 11 | Collision | n/a | n/a | no body of its own |
| 12 | Performance | 2 | 2 | one sum per ward per day |
| 13 | Readability | 0 | 1 | the board line; no sign drawn |
| 14 | Meaning | 2 | 2 | the town pays for what it chose to found (plan 32) |
| 15 | Edge cases | 0 | 1 | short purse skips (arrears kept); empty ward = zero rate; no places = zero |
| 16 | References | 1 | 1 | needs a cited municipal property-tax share |
| 17 | UI/UX | 0 | 1 | a toast on laptop and iPad, no detail view |

Before: average 0.6. After: 1.25. **Not passing.** Next to lift: Look (an office with a notice), Life (a clerk and a
collection round), References, Municipal (hours cut by shortfall), Media (the paper prints it).

Measured (tests/council.mjs, seed n1m21n): the founded set keeps one place on the rate (ward 15's phone booth, 3,000 a
year over 2,253 people, 1.3 a head); the year took in 8 from the sampled households, nothing owed. The rate is real but
small until the wards found toilets, waste points and parks (46,000-50,000 a year each).
