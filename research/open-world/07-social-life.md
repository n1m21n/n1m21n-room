# Social life: every person has a mind, a home, and ties

Date 2026-12-04. Plan only. Nothing built, nothing downloaded. Draft for sign-off on sections 1-7.
Builds on `00-PLAN.md` (the kernel: kit + seed + step + ledger + tests) and `03-crowds.md` (schedules, LOD, groups).

Verification key, same as 03:
- **[read]** read in the code or docs this session.
- **[lit]** standard result from the literature, quoted from memory. Not re-read this session. Verify before it becomes a gate.
- **[est]** my own estimate. To be measured.

---

## 1. Goal

A town where strangers become friends, friends become clusters, and nobody scripted it.

- **Minds:** every person runs the same life algorithm he does (`site/src/sim/`). One engine, not a fork.
- **Homes and days:** each person has a home, a rhythm, and reasons to go out.
- **Ties:** meetings leave traces. Traces build a weighted graph. The graph gets a social score per person and clusters per town.
- **Feedback:** clusters meet more, so ties tighten, so clusters meet more. Bounded by boredom, crowding and time.
- **Emergence:** run thousands of town-days headless and look for what nobody wrote in, as with him: moods, habits, loneliness, cliques, bridges, outcasts.
- **Payoff:** a city that feels inhabited. Same two layers as the main character: inner life (thoughts, emotions) and outer life (where people go and with whom).

## 2. Problem

| Area | Today |
|---|---|
| Pedestrians | `world/pedestrians.js: planPeople/spawnPeople`. Walkers slide along a sidewalk and wrap at the street end. Sellers, shoppers, sitters are fixed poses. No goals, no home, no memory. |
| Identity | `crowd.js: genPerson(seed)` makes a body and a face. Nothing else. No traits, tastes, name or history. |
| Minds | Only he has one: `sim/core.js: makeSimCore` (motives, utility, chains, emotion, neuro, ledger, memory, thoughts, self model). Cost about 2.5 ms per simulated day [read: `sim/life.js` header]. |
| Others in his sim | `core.cue`, `core.visitor`, `city_visit` and `greet_visitor` treat other people as events. No other person is a mind. |
| Homes | Buildings have units (`world/kits/buildings.js: unitAt(b, f, ci)`) and he can enter a flat (`open/main.js: enter`). Nobody lives in them. |
| Social | His `social` motive and `loneliness` trace exist (`sim/utility.js: BASE_DECAY.social`, `sim/brain.js: TRACE_ORDER`). Nobody else has them, so nothing can meet or be missed. |
| Measurement | No graph, no score, no cluster, no town metric. |

## 3. Scope

**In**

| Block | What gets built |
|---|---|
| A. Person | Persistent identity: traits, tastes, home, work/haunt slots, name, ledger. One `PersonState` per person. |
| B. Minds in 3 tiers | Full (his core), Lite (his motives and rewards, 5-min step), Daily (one step per sim hour or day). Same seeded state across tiers. |
| C. Town | Home assignment, venues, schedule archetypes, a place graph (door, street, venue). |
| D. Encounters | Co-presence turns into a conversation with a quality, an effect on both minds, and a tie update. |
| E. Social graph | Decaying weighted edges, tie strength, social score, clusters, cluster memory. |
| F. Headless runner | `tools/social/run.mjs`: many towns, many days, in node, metrics out as JSON and sheets. |
| G. On screen | Walking groups, greetings, thought bubbles, in the existing look. |
| H. Tests | Determinism, tier fidelity, network ranges, ablations, Monte Carlo. |

**Out for now**

- Language: no generated dialogue. Thoughts reuse `sim/thought_gen.js` templates only.
- Romance, family trees, births, deaths, jobs and money (money is `04-money-food.md`, plugs in later).
- Crime, police, politics, rumours.
- Multiplayer. Player-to-NPC ties (later, via the nudge log, see Phase 9).
- Training any model. Pure hand-written rules plus the existing sim.

## 4. Existing constraints (what it builds on)

| Piece | Where | How it is used |
|---|---|---|
| Seeds | `world/seed.js: childSeed, hash32`; `sim/rng.js: makeRng, rngFor, hashSeed` | `personSeed = childSeed(townSeed, 'p'+id)`. Every draw comes from `rngFor(personSeed, 'day', d, slot)`, never a running stream. This keeps tiers in agreement (section 8.4). |
| Body and face | `crowd.js: genPerson(seed, opts)`, `makePerson`; `body.js` | Looks stay as they are. Add `traitsOf(seed)` beside it so traits and looks share a seed but not a stream. |
| His mind | `sim/core.js: makeSimCore({seed, withGrid, ...})`; `advance(storyMinutes)`; `snapshot/restore`; `cue({act,n,secs})`; `visitor()`; `catchUp`, `awayScale` | Tier 0. Already has a headless mode and an away catch-up. Phase 0 proves it runs for many seeds (the one big unknown). |
| Motives, rewards | `sim/utility.js: BASE_DECAY, urgency, MOTIVE_KEYS`; `sim/data/activities.gen.js: ACTIVITIES`; `open/life.js: makeLife` | Tier 1 is `open/life.js` generalised: same decay, same activity rewards, 7 motives. Not new numbers. |
| Emotion | `sim/emotion.js: makeEmotionPicker`; `composeAffect`; `sim/neuro.js` | Tier 0 uses them. Tier 1 keeps 2 numbers (valence, arousal) and a stress trace, and maps to the same emotion names by `dist2`. |
| Ledger | `sim/ledger.js: makeLedger`; events in `sim/data/world.gen.js: LEDGER` | New events (`chat_warm`, `chat_cold`, `snub`, `met_friend`, `lost_touch`) added through the generator, not by hand. Same trace mechanics. |
| Thoughts | `sim/thought_gen.js: generateThought(core, doing, seed)`; `thoughts.js`, `thought-lines.js` | Bubbles for people near the player. Social thoughts are a new tag set of templates. |
| Persistence | `sim/persist.js`; `sim/life.js: makeLife` (checkpoints, nudge log) | A town can be a pure function of (seed, clock, nudge log), like him. Optional Phase 9. |
| Town data | `open/citygen.js: planChunk, zoneOf`; `world/kits/street.js: planStreet` (lots, items); `open/main.js: doorOf(lot)`; `world/kits/buildings.js: planBuilding, unitAt` | Homes, venues and doors come from the plan, not from the scene. Headless runs never need three.js. |
| Walkers | `world/pedestrians.js: planPeople` (`kind: walk/sell/shop/sit`) | The visible layer. A walker becomes the body of a person. Seller, shopper and sitter become person states (`working`, `shopping`, `resting`). |
| Crowd plan | `03-crowds.md` 7a to 7c (activity chains, utility over smart objects, 3 LOD tiers) | This plan fills those rows with real minds. Tier names below match 03 (full, reduced, aggregate). |

Rules from memory that bind this plan:

- New nodes, modes and panels need the owner's yes. Everything in "Design" is limited to what already exists.
- Test with phrases, not one-shots: social tests run whole days, with expression.
- No local builds on this laptop: the headless runner and test suite run in node and on CI. Big batch runs wait for a yes.
- Learner-not-hand-picked: pairings come from rules over traits and history, never from a fixed list of "best friends".

## 5. Hypothesis

- **H1, minds:** a Lite mind built on his motive and reward tables gives the same day shape as his full core, within a stated error, at under 1/100 of the cost.
- **H2, graph:** with only four rules (co-presence, homophily, triadic closure, decay), a 300-person town reaches a small-world graph. Clustering is far above a random graph. Path length stays short.
- **H3, clusters:** clusters appear without being coded, are stable week to week, and tighten by feedback, but saturate.
- **H4, score:** social score separates three kinds of person (hub, member, isolate) and predicts mood and loneliness. People with a low score get lonelier and act on it (go out more, try new places).
- **H5, emergence:** among 1000 seeded town runs, some produce things nobody coded: bridge people, cliques that split, a lonely person who recovers, a venue that becomes the centre.
- **H6, ablation:** switching a rule off moves the right metric. No triadic closure: clustering falls. No homophily: assortativity falls to zero. If it does not, the rule was decoration.

## 6. Baseline (to record before building, on the branch point)

| Measure | Value now |
|---|---|
| Persons with a mind | 1 (him) |
| Persons with a home | 0 |
| Encounters logged | 0 |
| Graph, score, clusters | none |
| Headless cost, him | about 2.5 ms per simulated day [read] |
| Headless cost, N full cores | not measured. Phase 0 measures it for N = 1, 50, 300. |
| `tests/sim.mjs`, montecarlo | green, kept green |
| `world.mjs`, `glitch.mjs` | green, kept green |

## 7. Success metrics

| Gate | Pass when |
|---|---|
| G1 determinism | Same (town seed, days) twice gives an identical event hash. Hash covers every person's ledger. Also true after a promote/demote round trip at any hour. |
| G2 tier fidelity | On 40 sampled people, 14 days: Lite daily social minutes, mean valence and sleep minutes sit within 15% of Full (mean) and within 25% (per person 90th percentile) [est]. |
| G3 bounds | All motives in [0,1]. No NaN. No person in two places. No encounter with a person who is asleep or inside another door. |
| G4 small world | 300 people, 30 days. Average clustering C at least 4x a degree-matched random graph. Average path length (largest component) within 1.5x of the random one. Sigma above 3 [lit]. |
| G5 clusters | Modularity Q between 0.3 and 0.7 [lit]. 5 to 25 clusters at 300 people. Week-to-week cluster match (Jaccard of best-matched sets) at least 0.6. |
| G6 degrees | Strong-tie degree mean 4 to 15. Strength Gini between 0.25 and 0.65. No node above 5x the mean of its tier. Isolates (no tie above the threshold) between 2% and 15%. |
| G7 homophily | Trait assortativity r between 0.1 and 0.6 [lit-ish]. Zero when trait labels are shuffled (null model). |
| G8 feedback | Within-cluster meeting share rises over the first 30 days, then plateaus (slope below 5% of the early slope in days 60-90). It does not reach 1.0. |
| G9 ablations | 5 rule ablations each move the named metric by at least 25% in the expected direction (table in 9, Phase 7). |
| G10 mood link | Spearman correlation of social score with mean valence between 0.1 and 0.6, and of score with mean loneliness between -0.6 and -0.1. Zero would mean the graph is not connected to the minds. |
| G11 perf | Section 10 budgets met. |
| G12 emergence list | At least 5 named emergent patterns found across 1000 runs, each reproducible by one seed and one command. |

All blocks keep `tests/sim.mjs`, montecarlo, `world.mjs` and `glitch.mjs` green.

---

## 8. Method (proposed)

### 8.1 Research in brief: which algorithms, and why

| Need | Choice | Why this one | Source |
|---|---|---|---|
| Edge weights | Weighted undirected edge per pair, `w` grows per encounter, decays exponentially with half-life H (about 20 sim days [est]) | Cheap, lazy (apply decay on read), keeps old friends alive but fading | Granovetter 1973 tie strength [lit]; Jin, Girvan, Newman 2001 "Structure of growing social networks" (decay + closure + focal) [lit] |
| Tie strength | `s = f(minutes together, mood effect, reciprocity, shared venues)` | Granovetter's four ingredients: time, emotional intensity, intimacy, reciprocal services. We have the first three directly. | Granovetter 1973 [lit] |
| Who meets whom | Co-presence at a place, then accept with `p = sigmoid(a*sim + b*tie + c*extraversion + d*(1-social motive) - e*busy)` | Co-presence is the real source of ties. Prefer this to a global "friend lottery". | Kossinets and Watts 2006 (focal closure) [lit] |
| Homophily | `sim = exp(-d^2 / 2 sigma^2)` over a 6-number taste vector, plus same age bucket and district | Birds of a feather: similar people meet and stay. | McPherson, Smith-Lovin, Cook 2001 [lit] |
| Triadic closure | Introduction boost: if i and j share a friend k present, `p *= 1 + g * min(w_ik, w_jk)` | Friends of friends meet. Raises clustering. | Granovetter; Jin et al. [lit] |
| Preferential attachment | Soft: visibility at a venue is `(1 + deg)^alpha`, alpha 0.5 | A popular person is noticed more. Hubs appear without a power law being forced. | Barabasi and Albert 1999 [lit] |
| Culture drift | After a good chat, each person's taste vector moves toward the other by eps = 0.02, plus rare random drift | Axelrod's model: interaction makes similar people more similar, so clusters get cultural identity. Drift stops a monoculture. | Axelrod 1997; Klemm et al. 2003 drift [lit] |
| Spatial sorting | Home district shapes who you meet; people can move home slowly if lonely | Schelling's lesson: mild preferences give strong sorting. Used as a metric to watch, not a rule to add. | Schelling 1971 [lit] |
| Small world | Local clustering from closure and neighbours, shortcuts from workplaces and venues that mix districts | Watts-Strogatz shape without a rewiring step | Watts and Strogatz 1998 [lit] |
| Cluster finding | Weighted **label propagation**, seeded order, warm start from yesterday's labels, once per sim day | Near-linear time, easy to make incremental, no tuning. Fine for 300-2000 nodes. | Raghavan, Albert, Kumara 2007 [lit] |
| Cluster check | **Louvain** (and Leiden if easy) run offline in the tests, only to confirm modularity and agreement with label propagation | Better quality, more code. Not needed live. | Blondel et al. 2008; Traag et al. 2019 [lit] |
| Cluster identity | Match today's clusters to yesterday's by max Jaccard overlap, keep the id if overlap at least 0.5, else new id | A cluster can have a name, a haunt and a history | own design |
| Social score | `score = 0.6 * pct(strength) + 0.25 * pct(PageRank) + 0.15 * pct(reach)` | Strength is the plain meaning. PageRank adds "knows well-connected people". Reach adds breadth. Percentiles keep it in 0..1 and comparable across town sizes. | Brandes; Page et al. 1999 [lit] |
| Group size | Soft layers 5 / 15 / 50 / 150 for close, good, friend, acquaintance | Caps stored ties, gives realistic tier counts | Dunbar [lit]. Used as a cap, not as a claim. |

**Measurable** (all cheap, all computed from the graph in node):

| Metric | Meaning | Use |
|---|---|---|
| Average clustering C, transitivity | How many friends of friends are friends | G4, ablation of closure |
| Average path length L, diameter | How far apart | G4 |
| Sigma = (C/Crand) / (L/Lrand) | Small-world index | G4 |
| Modularity Q | How cluster-like | G5 |
| Degree and strength distributions, Gini, CV | Hubs and isolates | G6 |
| Assortativity (by degree, by trait) | Do like attach to like | G7 |
| Edge turnover, cluster Jaccard | Stability over time | G5 |
| Within-cluster meeting share | The feedback | G8 |
| Components, isolates | Fragmentation | G6 |
| Social score vs valence, loneliness | Graph tied to minds | G10 |

Null models for every test: random graph with the same degrees (configuration model), and trait labels shuffled.

### 8.2 Data model

Everything is a kit table plus a seed. Plain JSON, no classes in saved state.

| Object | Fields |
|---|---|
| Kit `PERSON_KIT` | Rows: trait name, distribution, range, source. Traits: extraversion, agreeableness, neuroticism (0..1, Big Five subset [lit]); `sociability` (how fast the `social` motive decays); `taste[6]` (music, quiet, food, outdoors, art, crowds); `chronotype` (wake hour 5..10); `routine` (archetype id). |
| Kit `ARCHETYPES` | Day templates as activity chains (03 7a): worker, shopkeeper, student, retired, night owl, wanderer. Each: wake, out windows, venue tags per window, home-return hour. |
| `PersonState` | `id, seed, name, traits, home: {chunk, lot, floor, col}, anchors: {work?, haunts[2-4]}, tier, t, place, motives[7], mood{v,a,stress}, lonely, plan{cursor, chain}, ties: Map(id -> Tie), met: ring buffer of last 12 encounters, cluster, score, coreSnap?` About 1 KB without `coreSnap`. |
| `Tie` | `{ w, t, n, minutes, valenceSum, lastPlace, firstT }`. Decay applied on read: `w * 2^(-(now - t)/H)`. |
| `Place` | `{ id, kind: home/street/bench/stall/shop/cafe/door, x, z, cap, tags[], chunk }`. Built from `planChunk` lots and `st.items` (bench, stall, lamp). Cafes and shops come from lot kinds. |
| `Encounter` | `{ t, a, b, place, minutes, quality, kind: greet/chat/long/avoid }` |
| Ledger (per person) | Same shape as `sim/ledger.js` events plus social lines: `met_new`, `chat_warm`, `chat_cold`, `snub`, `met_friend`, `joined_cluster`, `left_cluster`, `lost_touch`. Bounded ring, 300 entries as today. |
| Town ledger | Daily row: graph metrics, cluster list, top 5 hubs, isolates, venue loads. Kept for the whole run (small). |

Where it lives:

```
site/src/social/
  kit.js         PERSON_KIT, ARCHETYPES, ENCOUNTER_KIT (all constants with source)
  person.js      traitsOf(seed), makePersonState, name table (seeded)
  town.js        makeTown({seed, n}): homes from planChunk, places, archetype assignment
  schedule.js    dayPlan(person, day): chain of (place, from, to) from archetype + rngFor
  mind_lite.js   Tier 1 step (extends open/life.js motive rules)
  mind_daily.js  Tier 2 step (hour or day)
  mind_full.js   Tier 0 adapter around makeSimCore
  lod.js         promote / demote, budget, hysteresis
  encounter.js   meet(), accept probability, outcome, effects on both minds
  graph.js       edges, decay, strength, PageRank, reach
  cluster.js     label propagation, cluster ids, haunts
  metrics.js     C, L, sigma, Q, Gini, assortativity, turnover
  ledger.js      per-person and town ledgers
  view.js        (browser only) groups, greetings, bubbles
tools/social/run.mjs      headless runner, sweeps, sheets
tests/social.mjs          gates G1 to G10
```

`social/` has no three.js import except `view.js`. Everything else runs in node, like `sim/`.

### 8.3 The day loop (one town step)

```
step(town, dtMin):
  for each person by tier:           # Tier decides cost, not meaning
    advance mind(dtMin)              # motives, mood, plan cursor
    move along plan (place graph)    # not geometry in Tier 1/2
  group people by place              # spatial hash in Tier 0/1, place buckets in Tier 2
  for each place with 2+ present:
    encounters = pairs(place)        # sampled, not all pairs: at most 3 tries per person per step
    for each pair: p = acceptProb(a, b) ; if hit -> meet(a, b)
  every sim day at 04:00:
    graph.decay(); score(); clusters.step(); metrics.row(); schedule.next()
```

`meet(a, b)`:

1. Quality `q` in [-1, 1] from traits (agreeableness, mood, similarity, stress of each) plus noise from `rngFor(seed, day, 'meet', a, b)`.
2. Minutes: greet 0.5, chat 5-20, long 30-90 (needs a bench or cafe).
3. Effects on each mind, through the one existing path:
   - Tier 0: ledger event (`chat_warm` or `chat_cold`) and `social` motive fill with the `ACTIVITIES` row of a new `chat` act (rewards social, fun; small drain energy).
   - Tier 1 and 2: the same ledger event and the same reward numbers.
4. Tie: `w += k * max(q, 0) * log1p(minutes)`; a cold chat gives `w -= small` and sets an avoid flag with cooldown.
5. Taste drift (Axelrod step) if `q > 0.3`.
6. Log `Encounter` to both persons' rings and the town ledger.

A **meeting intention** is the bridge to clusters: after a warm chat of 10+ minutes, with `p = f(w)`, the pair adds "see you at {place} around {time}" to both plans for a day within 3. This is what the existing `sim/intent.js: makeIntentions` already does for him ("call someone tonight"): reuse it for Tier 0, and a 2-slot array for Tier 1 and 2.

### 8.4 Three tiers, one state (LOD)

Names match 03 section 7c. Distances are from the player.

| Tier | Who | What runs | Step | Cost per person per sim day [est] |
|---|---|---|---|---|
| 0 Full | At most 12 within about 30 m, plus anyone in his view or flat | `makeSimCore` for that person: all of his machinery. Real geometry, ORCA from 03, animation | real time | about 2.5 ms (his measured figure), or about 40 microseconds per frame |
| 1 Lite | Loaded chunks, visible or near (about 30-120 m), up to 150 | Motive step with `BASE_DECAY` and `ACTIVITIES` rewards, 2-number mood, plan cursor, steering along the place graph | 5 sim min | about 20-60 microseconds |
| 2 Daily | Everyone else, the whole town, and all headless runs | Place-level day: for each plan slot sample location, effect on motives from the same reward table, encounters by place buckets | 1 sim hour | about 3-10 microseconds |

Same state, so a person stays the same:

1. **One canonical `PersonState`.** Tiers are lenses over it. Fields that all tiers share: traits, motives[7], mood, place, plan, ties, ledger, lonely.
2. **Draws are keyed, not streamed.** `rngFor(personSeed, 'day', d, 'slot', k)`. Whatever tier ran, the same slot gets the same draw. Promotion cannot shift the future.
3. **Promote (Tier 1 or 2 to 0):**
   - If `coreSnap` exists (person was Full before): `core.restore(coreSnap)`, then `core.advance(away minutes)` (his existing catch-up path), then overwrite shared fields from `PersonState` where the Lite world changed them (ties, taste, meetings). This keeps his deep internals (chains, memory, self model) continuous.
   - Else: `makeSimCore({seed: personSeed, withGrid: false})`, set `motives`, `affect`, neuro baselines and `lastSocialT` from the state, and advance to now.
4. **Demote:** write motives, mood, trace summary (loneliness, pride, frustration), place and plan back. Keep `coreSnap` in an LRU (40 entries, about 30-60 KB each [est], measured in Phase 0). Drop the oldest.
5. **Hysteresis:** promote inside R, demote outside 1.4 R, minimum stay 20 s, so people at the edge do not flicker. Swaps happen out of view (behind a door, behind the camera), as in 03.
6. **Honest limit:** Tier 1 and 2 forget inner detail (thoughts, chains) while demoted. Not a bug: the state that matters to others (ties, moods, plans) is exact. Section 11 lists it.

Fidelity gate G2 compares Lite to Full on the same seeds. If Lite drifts, the fix is to tune Lite, never to fork the engine.

### 8.5 Homes, doors, places

- **Supply:** every building lot has units: `unitAt(b, f, ci)`. Count homes from `planChunk(world, i, j)` over a town radius, no scene needed.
- **Assignment:** person `k` gets the unit `hash(townSeed, 'home', k) mod supply`, with a household size drawn from a kit (1, 2, 3, 4 with weights). Housemates are the first ties (w starts at a family value, never decays).
- **Doors:** `open/main.js: doorOf(lot)` gives the street door. Move `doorOf` into `world/` (pure function of the lot) so the headless town and the game share it. Leaving home = appearing at the door at the plan time, as a `kind: walk` body in the street chunk if it is loaded, else just a place change.
- **Entering:** he can enter a flat today. Inside, the flat is the person's home. Occupant is whoever lives in that unit, sleeping, eating or out. This reuses the existing room kit and sim acts (`sleep`, `eat`, `cook`, `shower` are in `ACTIVITIES` already).
- **Venues:** benches, stalls, shop doors, cafes, the beach band (`citygen.js: BEACH_J`), the nature zone. Each has `cap` and `tags`. A venue's pull = sum of (taste match) x (fame), where fame is the fraction of the town's ties that were made there.

### 8.6 Why clusters tighten (the feedback), and what stops it running away

| Pull toward the cluster | Brake |
|---|---|
| Meeting intentions after a warm chat put pairs at the same place and time | `social` motive fills: a satisfied person stops seeking company |
| A cluster's haunt (place with the most member co-presence) gets higher venue pull for members | Crowding penalty: `-e * density` in acceptance and in venue choice |
| Triadic closure raises acceptance among friends of friends | Edge decay: unmet friends fade, half-life H |
| Axelrod drift makes members more alike, so homophily rises | Random drift and novelty need (`curiosity` motive) push some people out of the haunt |
| Neighbours (same district) meet first | Work and venue anchors cross districts: shortcuts |
| | Cap on stored ties (Dunbar layers) and on cluster share of a person's time (about 60% [est]) |

Two outcomes are possible: a stable mix, or fragmentation into walled cliques. G8 and G6 detect the second. The brakes are tunables in the kit, found by sweep, not by hand.

### 8.7 Headless runner

`node tools/social/run.mjs --seed 5 --n 300 --days 90 --tier daily --out results/social/s5`

- Tier 2 for everyone, Tier 0 for a sampled 10 "focal" people (for fidelity and for thoughts).
- Writes: `town.json` (final state), `metrics.csv` (one row per day), `ledger.jsonl` (events), `clusters.json`, a stills sheet (graph plot with positions, colours by cluster) via the existing sheet tools.
- Sweep mode: `--sweep kit.json` varies kit values, runs K seeds each, writes a table of metrics with mean and spread. Extends `tools/sim/sweep.mjs` and `montecarlo.mjs` style; reuse their helpers.
- Speed target: 300 people x 90 days in under 60 s on this laptop [est]. See 10.
- Seeds fork per run: `childSeed(base, 'run'+k)`. Same command, same output, byte for byte.
- Emergence finder (extends `tools/sim/explore_emergent.mjs`): a list of detectors, each a named pattern with a threshold: `bridge` (person whose removal splits a cluster), `split` (one cluster to two within 14 days), `recovery` (loneliness above 0.7 then below 0.3 after joining a cluster), `hub_venue` (one place holds above 30% of ties made), `outcast` (score below 10th percentile for 20 days while sociability is high), `rival_haunts` (two clusters alternate the same place), `merge`.

### 8.8 Hooks into the world

| Hook | Where | What |
|---|---|---|
| Spawn | `world/pedestrians.js: planPeople` | Today it plans walkers by chunk seed. New: ask `town.presentIn(chunk, t)` for who is on this street now, and spawn those persons' bodies (`genPerson(person.seed)`). Fallback keeps today's behaviour when no town is present, so old tests stay green. |
| Update | `spawnPeople(...).update(dt)` | Walkers follow `person.route` (place to place) instead of wrapping at the street end. Stops at venues. Existing sidestep logic stays as the avoidance layer until ORCA lands (03). |
| Despawn | same | When a person leaves the loaded chunk, demote and keep their place in the town. |
| Doors | `open/main.js: doorOf`, `enter` | Person appears and disappears at their door. A flat shows its real occupants. |
| His own sim | `sim/core.js: cue`, `visitor` | When a person Tier 0 meets him, use `core.cue({act:'chat'})` on him, and a mirror ledger event on them. His `city_visit` act can choose a venue by the same pull. |
| Time | `open/life.js: MIN_PER_SEC` | One sim minute per real second out here. The town runs on the same clock as his open-world life. |
| Thoughts | `sim/thought_gen.js` | Add a `social` tag set: "wonder if she's at the bench", "good to see him again". Chosen from the last `met` ring. |

### 8.9 Determinism and the ledger (house rule)

- Every decision logs `(t, person, kind, args, rngKey)`. Replays by key, not by order.
- Town ledger hash per day. Test G1 compares hashes.
- Order of iteration is by person id, then by place id. No `Map` iteration order that depends on insertion from async code.
- Floats: use the same operations in all tiers for shared fields, and round only on write to JSON.

---

## Design: how social life shows (existing look, nothing new for you to approve)

Uses what is already in the world: toon people, ink outlines, thought lines, the painted street. No new panel, no HUD, no graph overlay for players. The graph and sheets are developer output.

| Idea | How it looks | Built from |
|---|---|---|
| Walking together | Pairs and threes walk side by side with matched speed and a slight turn toward each other. Friends closer than strangers. Family closer still. | `03-crowds.md` 5a (Moussaid groups), tie strength sets the gap |
| Greeting | A raised hand and head turn when two people with a tie pass. Stronger tie, longer wave. Strangers do nothing. | `crowd.js: makePerson` `set()` of `upperarmR`, `forearmR`, `handR` (as the phone pose does), his `wave` move |
| Stopping to talk | Two people face each other, small head nods and arm gestures, 20-90 s. | `pedestrians.js` `sell` and `shop` poses as the base |
| Bench and cafe groups | Cluster members sit together; a bench holds 2-3 who know each other. | `kind: sit` bodies, `bench` items |
| Thought bubbles | Only for people within about 8 m, one at a time, at most 3 on screen. Short social lines from `thought_gen`. | `thoughts.js`, `thought-lines.js` as his own do |
| Mood in posture | Lonely people walk slower, head down. Warm people walk upright. Uses the emotion picker's name for the posture. | `sim/posture.js`, `sim/emotion.js` |
| Cluster colour | None on screen. Clusters show only through who is with whom. Clothing similarity is a side effect of taste drift: tastes feed `top` and `accent` choices only for people who are new (never changes an existing person mid-life). | `genPerson`, `CLOTH` |
| Doors and windows | A light in a window at night when someone is home. Lights go out as people sleep. | `citygen.js` building build, `night` flag |
| Stills sheets | Per town: 12 streets at noon and 9 pm, circled groups only in the sheet (not in the game). | existing sheet tools |

Art rules: toon outline stays, no new colours, no UI text over people, bubbles in the existing thought style. Anything that adds a visible new thing (for example an icon over a head, or a "friends" list) is a new feature and waits for your yes.

---

## 9. Trajectories (phased build order)

Fewer, bigger chunks: three blocks, one branch per block. One tracker at the top of this file once built.

### Block 1: minds and a town (headless, no pixels)

| Phase | What | Test | Exit |
|---|---|---|---|
| 0 Spike | Run `makeSimCore({seed, withGrid:false})` for 1, 50, 300 seeds in node. Measure ms per sim day, memory, snapshot size. Check what `advance` does for acts that need his room. Also measure what Lite would need to copy. | A script prints a table | We know the real Tier 0 cost and can set LOD counts. If Tier 0 is over 6 ms per day, Lite and Daily carry more. |
| 1 Person kit | `kit.js`, `person.js`, `traitsOf`, names. | Same seed same person; trait ranges; no overlap with `genPerson` stream | Kit with a source column for every row |
| 2 Town | `town.js`: homes from `planChunk`, places, archetype assignment, `dayPlan`. `doorOf` moved to `world/`. | Every person has a unique home unit; all plans end at home; no plan slot overlaps | A printed day for 10 people |
| 3 Lite mind | `mind_lite.js` from `open/life.js` and `BASE_DECAY`. Plan cursor. | G2 first cut: Lite vs Full on 10 people, 3 days | Error table; tune until under limits |
| 4 Encounters and graph | `encounter.js`, `graph.js`, ledger events, `chat` act row via the generator. | G1, G3; edges decay; reciprocity; no ties from nowhere | A 100-person, 30-day run produces a graph |

### Block 2: structure, score, emergence

| Phase | What | Test | Exit |
|---|---|---|---|
| 5 Score and clusters | `cluster.js` (label propagation, cluster ids, haunts), score, `metrics.js`. Louvain in tests for cross-check. | G4 to G7 on 300 people; null models | Metrics sit in range at the default kit |
| 6 Feedback | Meeting intentions, haunt pull, brakes (section 8.6), Axelrod drift. | G8; no runaway; no frozen town | Within-cluster share rises then plateaus |
| 7 Ablations and sweeps | `tools/social/run.mjs --sweep`. | G9 table below | All 5 ablations pass |
| 8 Emergence hunt | Detectors in 8.7, 1000 runs (needs your yes to start the batch). | G12 | A sheet of 5+ named patterns, each with one seed |

Ablation table (G9):

| Switch off | Metric that must move |
|---|---|
| Triadic closure boost | Clustering C falls at least 25% |
| Homophily (sim term to 0.5 constant) | Trait assortativity falls to near 0 |
| Edge decay | Strength Gini and degree grow without bound over 90 days (shows why decay is needed) |
| Meeting intentions | Within-cluster share stays flat |
| Brakes (crowding, social motive saturation) | Largest cluster share above 60% (shows the brakes matter) |

### Block 3: on screen and live

| Phase | What | Test | Exit |
|---|---|---|---|
| 9 LOD in the browser | `lod.js`, `mind_full.js`, promote/demote, spawn from `town.presentIn`. Fallback to today's behaviour. | G1 round trip; `world.mjs`; `glitch.mjs` (no stuck, no overlap) | 150 Lite and 12 Full in a loaded street at frame budget |
| 10 View | Groups, greetings, stops, bubbles from the Design table. | Stills sheet; walk-through by you | You pick the stills you like |
| 11 Live town (optional) | Town as a pure function of (seed, clock, nudge log) with checkpoints in `public/sim/town.json`, like `sim/life.js`. Player nudges become `chat` or `greet` events. | Same town for two clients at the same clock | Needs your decision (open question 4) |

Options considered:

| Option | Pros | Cons | Pick |
|---|---|---|---|
| A. Full core for everyone | One engine, richest minds | 300 x 2.5 ms per sim day, memory | No, only near the player |
| B. Separate cheap NPC brain | Fast | Forks the algorithm, people change on promotion | No |
| C. Lite built from his tables, 3 tiers, keyed rng | Same numbers, stays the same person | Needs a fidelity gate (G2) | **Yes** |
| D. Clusters by Louvain live | Better quality | Heavier, unstable ids | No: label propagation live, Louvain only in tests |
| E. Clusters assigned from traits (no graph) | Trivial | Not emergent | No |

---

## 10. Benchmarking (budgets to measure, all [est] until Phase 0 and 3)

| Item | Budget |
|---|---|
| Tier 2 step, one person, one sim hour | under 10 microseconds |
| Tier 1 step, one person, 5 sim min | under 60 microseconds |
| Tier 0, one person | what Phase 0 finds. Plan assumes under 40 microseconds per frame amortised, at most 12 persons, so under 0.5 ms per frame |
| Encounter sampling | at most 3 tries per person per step, spatial hash for Tier 0/1 |
| Graph update (decay, score, label propagation, metrics), 300 nodes | under 20 ms per sim day. At 1000 nodes under 100 ms |
| Memory per person | under 2 KB without `coreSnap`. `coreSnap` LRU of 40 |
| Browser sim total | under 2 ms per frame of 16 ms on an M2, 150 Lite + 12 Full. Move to a Web Worker if over 3 ms |
| Headless | 300 people x 90 days in under 60 s. 1000 runs of 300 x 30 in under 3 hours on CI [est] |
| Max people | design for 2000 in headless (Tier 2), 150 Lite + 12 Full on screen |

Rule: each phase prints its cost against this table. The per-phase numbers go in a "Results" section under the tracker, not in this plan.

Real GPU timing is unavailable here (swiftshader). Browser frame time needs one run on your laptop, same as 00-PLAN.

---

## 11. Critique

**Risks that could make it fake or boring**

| Risk | Why it matters | Mitigation |
|---|---|---|
| Lite is not him | People look alive far away, flat up close | G2; spot-check 5 people at Tier 0 for a week, read their ledgers |
| Only numbers change | A graph can move while nothing can be seen | Design table makes every tie visible as distance, wave, bench |
| Everyone becomes friends, or nobody does | Parameters have narrow good ranges | Sweep, G6, brakes; report ranges, not single values |
| Cliques lock in | Boring: nothing new happens | Novelty need, drift noise, workplaces mix districts |
| Same shape every run | The graph looks like a template | G12 asks for different patterns across seeds; compare runs with a distance on metrics |
| Homophily rules fake diversity | If taste is 6 numbers, clusters are just taste buckets | Check clusters are not recoverable from taste alone (cluster purity under 0.8) |
| Trait stereotypes | Names, looks and traits should not map to each other in a way that reads as bias | `traitsOf` independent of `genPerson` features by construction; test: mutual information near 0 |
| Tier jitter | A person's mood jumps on promotion | Hysteresis, write-back of full set, G1 round trip |
| Hand-set constants | Kit numbers are guesses | Every row has a source or "[est]"; sweep reports sensitivity |
| Scope creep | Language, family, money | Out list in section 3 |
| His rule: "learner, not hand-picked" | Pairings must come from rules, not lists | No named pairs anywhere, enforced by a scanner of the kit |
| Heavy Tier 0 | `makeSimCore` is built around his room and grid | Phase 0 may force a "light core" flag that skips grid and art; do this inside the core by options, not by a copy |

**What the plan does not claim**

- The real-world numbers in G4 to G7 are from memory. Before they become gates, check them against primary sources (Newman 2002, Newman 2003, Watts and Strogatz 1998, Humphries and Gurney 2008, ego-network surveys). Until then they are wide bands.
- Real friendships come from far more than co-presence. This model is a toy of that one channel. Good enough to ask "what emerges from meeting", not "how do humans bond".
- A hundred small, pretty emergent moments will not happen in every run. The emergence hunt is a search, and may report few.

## 12. Next steps

1. Your sign-off on sections 1 to 7 (and the 5 questions below).
2. Phase 0 spike (read-only, a script in `tools/social/`): Tier 0 cost for 1, 50, 300 seeds. Everything else waits on this number.
3. Branch `social/minds-and-town` for Block 1. Tracker at top of this file.
4. Ask before any batch of runs (1000-run hunt is a batch).
5. Add the `chat` act, ledger events and social thought tags through their generators (`tools/emotions/motive_matrix.json`, `sim/data/world.gen.js` sources), not by hand.
6. After Block 2, show one stills sheet of the graph and one of a street at noon, and let you choose.

---

## Open questions for the owner

1. **Population:** is 300 people in the whole town (150 near any street) the right size to design for, or do you want a smaller, more intimate town (about 60) where you can learn each person?
2. **Names and faces over time:** should a person keep one name and a visible history you can learn (for example "the baker who sits on the bench at 5")? This leans toward persistent identity and the Tier 0 priority for people he has met.
3. **Social score on screen:** developer-only (sheets), or do you want it visible in the game in some form later? Any visible form is a new feature and needs your yes.
4. **Live town:** one shared town, a pure function of the real clock like him (same for every visitor), or a fresh town per visit? Shared is the stronger story but locks the rules after launch.
5. **His place in the graph:** is he a node like everyone else (people can befriend him, his `city_visit` shapes his ties), or an observer outside the graph?
