# 17 · Quality pillars: the gate for anything that enters the game

Owner, 2026-12-06: "the inventory cafe work is terrible but before doing that we need to have proper rules and
structure". The first seven pillars and pillar 17 are the owner's; 8–16 extend them. Nothing goes into the world (a building, a
room, a prop, an item, a vehicle, a person, an action) until it has a **spec card** that answers every pillar, and
it is not done until the **proof sheet** shows it passes. A pillar that does not apply says so and why, in one line.

The bar is an AA+ open world (GTA V, RDR2): a thing exists completely or not at all. A sandwich you can buy but not
hold, eat or see is worse than no sandwich.

## The pillars

| # | Pillar | The question | Passes when | Proof |
|---|---|---|---|---|
| 1 | **Dimensions** | How big is it really? | Real-world sizes (m, kg, litres) from a cited source; volume and mass; it fits what touches it (a door 2.1 m for a 1.75 m man, a cup to the hand, a bed to the body, a bus to the lane) | spec numbers + a scale shot beside the man |
| 2 | **Location** | Where does it live, and why there? | A place in the town plan (band, ward, road kind, catchment); what sits next to it and what never does; how it is reached (front, back, service, parking); where inside it each part is | plan map crop + site plan |
| 3 | **Look** | Does it look like it belongs in an AA+ game? | Art style matches the toon world; materials and textures real (not flat colour), with wear, era and grime; reads by its silhouette from 30 m; lit right by day and night (lamps, windows, signs); casts and takes shadows; LOD that still reads from afar | ours beside the reference, day and night |
| 4 | **Interaction** | How do the hero and other people use it? | Every use has a pose or animation (sit, open, carry, eat, queue, work, sleep), with hands and feet in contact (IK) and no clipping. Prompts work with keyboard, mouse and touch. NPCs use it too | pose sheet + a short clip |
| 5 | **Sound** | What does it sound like? | Its own sound (engine, hiss, bell), an ambient bed around it (a market's murmur, a hospital's hush), foley for each interaction (bite, sip, door, coins), and the right loudness and falloff. Silence only when silence is right. **Its acoustics are planned with its architecture** (owner, 2026-12-06): every room and outdoor space it makes is listed with its size, its surfaces' materials and the reverb time they give (Sabine / Eyring), checked against a reference range, and declared to the room-sound engine (`18-room-acoustics.md`). The materials are chosen for the look and the sound together | sound list entry (`sound-list.md`) + an acoustics row per space (size, surfaces, RT60, reference) and the off/on audio clip |
| 6 | **Society** | What does it do for the town? | Which needs it serves (hunger, health, energy, fun, social, hygiene, safety, belief, money). Who works there, who owns it, who pays; prices; jobs. Its social, political and cultural role and its place in the town's collective life (festivals, news, gossip, rituals). What the town loses if it closes | a row in the economy ledger + needs effects |
| 7 | **Seedability** | Can it be made again, and how many? | Built from a seed (same seed, same thing) with seeded variation (colour, wear, layout, stock). Count and frequency come from the plan's thresholds (per 1000 people, per ward). Parity holds for anything already in the world | seed test: 3 seeds side by side + parity check |
| 8 | **Time and state** | How does it change? | Day and night; opening hours; weather (wet, monsoon); era (1966 → today: a 1970s clinic is not a 2020s one); its states (open/closed, full/empty, clean/dirty, working/broken) and what moves it between them | state sheet |
| 9 | **Life** | Who is there, and when? | The sim people who use it, by schedule: the crowd it draws, queues and flow, staff routines. It hooks into the sim (motives, chains, emotions: `simkit.py`, the character-sim skill) | a day's timeline of who comes |
| 10 | **Systems** | What does it link to? | Items and inventory (one shared item system for every shop: cafe, chemist, kirana, hospital), money, save/load, map and minimap icon, signage, any errands or quests, and other buildings in the chain (the mandi supplies the kirana) | systems table |
| 11 | **Collision and physics** | Can he walk it right? | S3 boxes match what he sees; steps ≤ 0.45 m; doors open; nothing to fall through or get stuck in; things that should move do (carts, doors, curtains) | walk test points |
| 12 | **Performance** | What does it cost? | Triangle and draw-call budget for its LOD; baked; texture memory; the tablet tier (Safari) holds frame rate; streaming does not hitch | frame-time numbers, desktop and tablet |
| 13 | **Readability** | Can a player tell what it is and what to do? | Signage (language and script fit the town), entrances that read as entrances, a silhouette distinct from its neighbours, prompts only when useful | a shot with no labels: can you name it? |
| 14 | **Meaning** | Why does the town have it? | It fits the town's philosophy and story (15-spiral-town-plan.md, 14-town-form.md): what it says about the place and the people. References may come from any city in the world; the town is fictional | one paragraph |
| 15 | **Edge cases** | What breaks it? | Can't afford, closed, crowded, blocked door, night, rain, the hero in a vehicle, two people at one seat, save mid-action | edge list, each handled |
| 16 | **References** | What real thing is it measured against? | Text sources quoted (under 15 words each, no image downloads) for size, layout, use and look, plus the AA+ game reference for how it plays. Every step ends with ours beside the reference | `build-cache/review/fundamentals/<thing>-*.jpg` |
| 17 | **UI/UX on every platform** | Does it work and feel right on a laptop and on an iPad? | Every control and prompt has a keyboard/mouse form and a touch form (tap targets ≥ 44 pt, nothing hidden under thumbs, no key hints on touch); menus, prompts and HUD readable at both screen sizes; feedback for every action (sound, motion, text); no dead taps; it holds frame rate on both | the feature shot on laptop and on iPad (tablet emulation), side by side |

## Scoring: the strict rule (owner, 2026-12-06)

Each pillar is scored 0–3: **0** missing · **1** present but poor · **2** good · **3** matches the AA+ reference.

- **Before implementing**, Claude scores the spec card (is each pillar's plan complete and backed by a reference?).
  Every pillar must plan for 3. A card with any pillar under 2 is not built: fix the card first.
- **After implementing**, Claude scores the thing itself from the proof sheet, honestly, with the evidence named.
  **It passes only with every pillar ≥ 2 and an average ≥ 2.5** (n/a pillars are left out, each with a reason).
- **No moving on.** A thing that fails the check is not left behind for another task: it is fixed until it passes.
  After 2 failed rounds on one pillar, stop and report to the owner with the scores; the owner decides.
- Scores are written on the card and in the register, with one line of evidence each. Never round up.

## The gate (order of work)

1. **Spec card** (`research/open-world/objects/<thing>.md`, from the template below). All 17 answered and scored (plan).
2. **References** collected and quoted (pillar 16).
3. **Owner's yes** on the card's one-line summary and one picture. One image, one question.
4. **Build** in this order: dimensions and location → model, materials and light → collision → interaction poses →
   sound → society, life and systems hooks → seeds and states → performance pass.
5. **Proof sheet and score**: one picture per pillar that has a proof, ours beside the reference. Off/on on the same build
   for anything that replaces something.
6. **Regressions** rerun (physics, glitch, parity/baseline, landing, cells, opens, furniture, poses) and the
   ledger updated.
7. **Register** row (below) filled in. Two failed rounds on a pillar: stop and report.

A thing is **done** only when it passes the scoring rule above. "Looks ok" is not a 2.

## Spec card template

```
# <thing>                                   kind: building | room | prop | item | vehicle | person | action
one line: what it is, for whom
1 dimensions:   W × D × H m, mass, volume; what it must fit
2 location:     plan band / ward / road; neighbours; approach; inside layout
3 look:         style, materials, textures, wear, era; day / night; LOD; silhouette
4 interaction:  every use → pose / animation, contact points, prompt (key / tap); NPC use
5 sound:        own sound, ambient bed, foley per use, loudness
   acoustics:   per room / outdoor space: W × D × H, surfaces (floor, walls, ceiling, seats, openings),
                RT60 (mid) from the solver, the reference range it must land in; doors and windows as portals
6 society:      needs served (+/−), price, staff, owner, jobs, social / political / cultural role
7 seeds:        seeded parts, variation, count rule, parity
8 time/state:   hours, day/night, weather, era, states and transitions
9 life:         who comes when; queue and flow; sim hooks
10 systems:     items, money, save, map icon, signage, supply chain
11 collision:   boxes, steps, doors, moving parts
12 performance: tris / draws / texture budget; tablet tier
13 readability: sign, entrance, silhouette
14 meaning:     why the town has it
15 edge cases:  list, each with what happens
16 references:  quoted sources + game reference
17 ui/ux:       laptop (keys, mouse) and iPad (touch): controls, prompts, HUD, feedback
proof:          files in build-cache/review/fundamentals/
score (plan):   per pillar 0–3, one line of evidence each
score (built):  per pillar 0–3 from the proof sheet; pass = all ≥ 2, average ≥ 2.5
```

An **item** (anything you can buy, carry or use) also needs: hand grip and hold pose, use animation (steps and
timing), what is left after (wrapper, cup, empty bottle) and where it goes, stack size, shelf life, and needs effect.
One shared item system serves every shop; a shop only lists its stock.

## Register: the town's buildings

Every facility type in the plan (`FACILITIES` in townplan.js), plus homes. Columns are pillars 1–17, holding the built score 0–3. Blank means
not started. Status today: homes have kit buildings (stage 2) but no card; every facility is a plain box.

| Thing | Group | Card | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| homes (row, house, bungalow, shophouse, walkup, tower) | home | | | ~ | ~ | | | | ~ | | | | ~ | | | | | ~ | |
| anganwadi, nursery, primary school, secondary school, college, ITI, library, ward reading room, coaching centre | education | | | | | | | | | | | | | | | | | | |
| dispensary, health centre, nursing home, hospital, clinic, chemist, vet clinic | health | | | | | | | | | | | | | | | | | | |
| police outpost, police station, fire station, court and sub-jail | safety | | | | | | | | | | | | | | | | | | |
| municipal council, taluka office, utility offices, post office, bank, co-op society, offices, office block, telephone exchange | civic | | | | | | | | | | | | | | | | | | |
| water works, hill / ward water tanks, sewage pumping station, sewage treatment plant, public toilet, substation, petrol pump, waste collection point, dump and recycling yard | utility | | | | | | | | | | | | | | | | | | |
| weekly market (haat), covered market, kirana, mandi and cold storage, slaughterhouse, fish landing, hotel, industrial estate | market | | | | | | | | | | | | | | | | | | |
| tot lot, ward park, playing field, stadium, pool / gym / hall, maidan, botanical garden | play | | | | | | | | | | | | | | | | | | |
| town hall (auditorium, music and dance school) | culture | [card](objects/town-hall.md), plan 2.76 | | | | | | | | | | | | | | | | | |
| hill temple, place of worship, community hall, cinema, town hall, old age home, orphanage, women's hostel, cremation ground, cemetery, dhobi ghat | culture | | | | | | | | | | | | | | | | | | |
| bus stand, interstate bus stand, auto stand, parking, railway station, goods yard, bus depot, tram depot, jetty and boatyard | transport | | | | | | | | | | | | | | | | | | |
| streets: roads, walks, kerbs, lamps, trees, river channel, bridges, river walls | ground | | ~ | ✓ | ~ | | | | ✓ | | | | ✓ | | | | | | |
| room acoustics (system, [18](18-room-acoustics.md)) | sound | built 2.50 | 3 | 3 | n/a | 2 | 3 | n/a | 3 | 2 | 2 | 3 | n/a | 2 | 2 | 3 | 2 | 3 | 2 |
| cafe items and eating (world/eat, fb72d27) | item | | | | ✗ | ~ | | | | | | | | | | | | | |

~ = partly there, not yet scored; ✗ = judged failing. Each group splits into one row per thing as its card is written.

## Applying it

- Existing work is held to the same gate: the cafe items and eating (branch `world/eat`) get a card and are redone
  where they fail (the owner judged them poor), on the shared item system.
- City architecture continues one building at a time, card first. The register's order: the ones the player
  meets first and the ones the town cannot live without come first.
