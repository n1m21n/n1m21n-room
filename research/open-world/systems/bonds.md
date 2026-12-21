# Bonds: system card                                       kind: system (34-direction.md section 0)

One line: people are drawn to each other, court, pair, and keep or lose that bond through the life they share; a couple
is seen together in the town.

Owner 2026-12-10: "we should have attraction, love, compatibility wired in ... couple should walk together ... that is
how you make the system connected." Its own row on the map (not a card inside Society). Intimacy stays off-screen and
abstract: the bond's strength and children wanted.

Files today: `social/town.js` (marry, matches, divorces: the yearly history), `social/graph.js` (TIE.spouse 1.0),
`open/lod.js` (encounter ties in the day), `social/day.js` (each person's day chain, crowdAt).

## What is there (read 2026-12-11)
- Marriage in one yearly step: singles of the era's age look, partners scored on age gap, education, personality fit
  (town.js marry: 1 - mean trait gap over A, C, E), faith and chance; kin blocked; ~3% same-sex, within that pool.
- compat is set at the wedding and never moves; divorce chance is the era's rate times (1.6 - compat).
- The day: a spouse is the strongest tie, but each walks their own chain; no couple is ever seen together.
- No attraction, no courting, no dating, no unmarried couples, no break-ups before marriage, nothing for the player.

## Plan r1 (agent-driven: wants and meetings, no outside rates)
1. Attraction: each person's draw to another from what the sim already holds: age band, traits, orientation, the
   faces they have met (lod.js encounter ties). No table of who likes whom.
2. Courting in the day: two singles with a rising tie plan a meeting at a place both can reach and afford (café,
   park, cinema: the Entertainment venues), their own want for company against the walk, the rain and the fee.
   Each date moves the bond up or down by how it went (mood after, money strain, rain).
3. The bond moves: married or not, a couple's bond is fed by time together and worn by money strain and stress
   (Money, Mind). The yearly divorce reads the bond, not a fixed compat.
4. Together in the town: a couple, and a household's children with a parent, share one day chain segment when their
   chains overlap (going out, buying, a walk): on the street they walk side by side, a hand's gap apart, matched pace.
   This is also the Collision Society lift: people who know each other brush and greet.
5. Seen and heard: a couple's walk is visible on the street; the info card says "walking with her husband" or
   "out with a friend"; the newspaper (Media) runs the matrimonials.

## Built r1 (social/bonds.js, town.js, graph.js, day.js, main.js)
- Attraction (`drawTo`): one person's draw to another, from the two people only: who each is drawn to (orientation,
  both ways), how near in age they would choose (their openness O widens it with the years they have lived), how
  alike they are (A, C, E, O; the open are drawn by difference too), and how outgoing they are (E: who acts on it).
  Not symmetric. No table, no rate.
- Meeting and courting (`courtYear`): each year the unattached meet the people round them: the same building, the
  same shop. They court whoever they are most drawn to of those, if drawn back, as likely as that draw times how
  often the two are near (`seenOf`: one home, a building's neighbours as often as they go out, a small shop daily).
- The courting bond moves a year at a time toward what their draw and their days together give (BOND.halfLife, the
  mood half-life). A fall past what either will bear (their C: careless people part at a small fall) and they part;
  each keeps the other in `exes` and does not court them again.
- Marriage: the yearly match first marries the one a person courts (`love` in the year's row); otherwise the old
  arranged match runs as before. The bond starts at what they courted to, or what each was drawn to at the match.
- The married bond (`bondYear`) moves each year toward their fit times their days together (apart homes a third),
  worn by money strain (the home's debt over the couple's pay) and held a while by children. Divorce reads the bond
  as it is now, not the compat fixed at the wedding.
- Society: a courting pair is a tie in graph.js as strong as their bond, so the town's evening choices
  (together.js: calls, who they expect at a venue) count them like any tie.
- On the street (day.js): two courting, or a couple, go out walking together on as many evenings as the bond is
  strong (married: and as both are outgoing), with one draw for the two (the couple's own seed), so both are out at
  the one hour. On a road (main.js `walkKey`) a household or a courting pair is one key: one road, side by side,
  a hand's gap apart (pedestrians.js PAIR), the slower pace.
- Seen: the person card has a bond line: "married to X, close / steady / drifting / strained", "courting X", or
  "on their own, 2 before".

Node, three seeds, 20 years: 133-162 marriages, 7-21 from courting, 49-65 divorces, 12-17 pairs courting now;
married bond q10/50/90 0.26-0.30 / 0.62-0.63 / 0.79-0.80. One town week: 954 evening walks together, 594 with
both partners out at the one hour.

## Channels
| with | channel | state |
|---|---|---|
| mind → bonds | loneliness and belonging drive seeking; a good bond lifts mood | planned |
| money → bonds | dates and weddings cost; money strain wears the bond | planned |
| entertainment → bonds | where dates happen | built: a date at the cinema, gym or field, both there 516 of 516 (tests/bonds-date.mjs) |
| work → bonds | meeting at work (coworker ties) | built: coworkers (a shop's staff, or posts in one public building) are ties at TIE.cowork 0.4 (social/graph.js), the ties a bond grows from |
| bonds → society | the bond is a tie in graph.js | built: the courting bond is a tie at its own strength (graph.js, p.court) |
| bonds → collision | couples walk together; known faces greet instead of shove | built: wed and courting pairs stand closer (bodyspace.js tieBetween) and walk out together (pedestrians.js pairBond) |
| bonds → space | moving in together needs a home | planned |
| bonds → body | age; children wanted | planned |
| buildings → bonds | a couple packed into a flat strains on each other | built: bondYear takes the worse of debt and crowding over ROOMS.over to a room (world/fabric.js roomsOf) |
| bonds → room | a listener with a spouse at home ends the evening less alone, so the radio plays them less lonely | built: paper.js programmeOn (bond strength) |
| bonds → media | matrimonials | planned |
| bonds → municipal | marriage registration | planned |
| nature → bonds | rain calls off an evening walk unless one of the two has an umbrella (social/day.js). Built; checked in node only (bonds-date 516 of 516), not yet watched in play | built (node) |
| culture → bonds | customs and community rules (waits for the owner's yes on Culture) | not built |

## Pillars (0-3)                    before
Dimensions 1 · Location 1 · Look 0 · Interaction 0 · Sound 0 · Society 2 · Seeds 2 · Time 1 · Life 1 · Systems 1 ·
Collision 0 · Performance 2 · Readability 1 · Meaning 1 · Edge cases 1 · References 1 · UI/UX 0 · average 0.88

## Built r2 (2026-12-11, social/day.js, social/talk.js)
- A date: the pair's evening goes to the venue either of them chose (cinema, gym, field), same place, same hour; if
  neither wants out, they walk. It is on only when both are free in time to get there.
- Said: a person met on it says "I'm out with X"; earlier in the day, "Seeing X this evening".
- Node (tests/bonds-date.mjs, one week): 360 walks and 132 venue outings marked, both there in 492 of 492.

## Pillars r2
Dimensions 2 · Location 2 · Look 1 · Interaction 2 · Sound 0 · Society 2 · Seeds 2 · Time 2 · Life 2 · Systems 2 ·
Collision 1 · Performance 2 · Readability 2 · Meaning 2 · Edge cases 2 · References 1 · UI/UX 1 · average 1.65
Not a pass. Next: a couple seen in play (Look, Collision), a sound, References.

## References
| for | quoted | what it set |
|---|---|---|
| spacing (size) | "intimate distance (for interactions involving touching)" ([Proxemics](https://www.wikipedia.org/wiki/Proxemics)) | the two are a hand's gap apart, near enough to touch |
| formation (layout) | "group members tend to walk side by side, forming a line perpendicular to the walking direction" ([Moussaïd et al. 2010](https://econpapers.repec.org/RePEc:plo:pone00:0010047)) | pedestrians.js PAIR: side by side across the walk |
| use | people walk as "friends, couples, or families walking together" (same paper) | a household or a courting pair is one key: one road, one pace |
| a living street (look) | "No one you meet is an extra" ([PC Guide on Rockstar](https://www.pcguide.com/news/rockstar-games-has-a-whole-team-of-writers-for-gta-6-pedestrians-says-exec-no-one-you-meet-is-an-extra/)) | each of the two has a name, a card and a line to say |

Quoted from search results on 2026-12-11. No picture side by side with ours yet.

## Pillars r3 (2026-12-11)
Dimensions 2 · Location 2 · Look 1 · Interaction 2 · Sound 1 · Society 2 · Seeds 2 · Time 2 · Life 2 · Systems 2 ·
Collision 2 · Performance 2 · Readability 2 · Meaning 2 · Edge cases 2 · References 2 · UI/UX 2 · average 1.88

- Sound 1: two out together within 7 m are heard talking, the nearer the louder (the sound plays in a headless
  check); not heard in play.
- Collision 2: planned side by side with no overlap, 1,200 pairs (tests/bonds-pair.mjs); not watched in play.
- UI/UX 2: the person card with the bond line fits a phone and an iPad (tests/touch-cards.mjs).

Not a pass. Next: a couple seen and heard in play (Look, Sound).

## Pillars r4 (2026-12-11)
Dimensions 2 · Location 2 · Look 2 · Interaction 2 · Sound 2 · Society 2 · Seeds 2 · Time 2 · Life 2 · Systems 2 ·
Collision 2 · Performance 2 · Readability 2 · Meaning 2 · Edge cases 2 · References 2 · UI/UX 2 · average 2.00

Seen in play (tests/play/couple.mjs, GitHub's Mac): a pair on the street at 18:30, together 30 of 30 seconds, gap
0.63 m at first, at most 1.42 m, never overlapping (closest 0.06 m past touching), their talk played 6 times. Look at
2: they walk and face the way as a pair; in two of three stills a third walker or a wall shares the frame.

Every pillar is 2 or more; not yet the 2.5 average.
