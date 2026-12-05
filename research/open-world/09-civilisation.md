# 09 · From a town to a civilisation

Owner brief (2026-12-05, paraphrased):
- Improve the room's algorithms across the board: society, politics, money, trade, livelihoods, clusters, inner life, weather and seasons.
- Add instability in every one of them: unrest, crashes, broken trade, disasters, unstable minds.
- Show how each person's thoughts and chemistry change with all of that.
- **The principle (owner, 2026-12-05):** the room man's mind (neurochemistry, chains, memory) is the deepest part of the project. The same depth now has to be projected outward. We built the inner mind; next is the outer, collective mind, and human civilisation.
- Then: do we have diseases and technology? What materials exist? Where are we headed, and what do we need at the core to mimic human civilisation? Make a plan.

Plan 08 (the economy from first principles) stays the base and is not redone here. 08 covers goods, recipes, minds, trade, ideas and regimes. This plan adds what 08 leaves out: water and energy, bodies and disease, technology that piles up over time, conflict that comes from real scarcity, and one spine that joins the three engines.

Sections 1–7 need sign-off before any build. Sections 8–12 are a first draft and get finished after the research pass.

---

## 1 · Goal

### The principle: the same depth, outward

Every part of the man's mind gets two outward projections:
- **every citizen** carries a lighter copy of the same model, with the same variables, stepped daily or weekly instead of each minute
- **the town** has a collective version, built from those citizens and their contacts, never from one averaged number

| The man (`src/sim/`) | Every citizen (lite) | The collective mind (the town) |
|---|---|---|
| `neuro.js`: DA, HT, NE, CORT, OXY, sleep | the same 6 variables, daily | the **town's mood** as a distribution; emotional contagion along contacts (Hatfield 1993); panic, grief and euphoria spreading street by street |
| `emotion.js`: prototypes with hysteresis | a current emotion | **collective emotions:** fear, anger, hope, mourning, pride; slow to enter and to leave (a city that stays afraid after the danger) |
| `memory.js`: short-term to long-term in sleep, flashbulb, recall | a few lived episodes | **collective memory:** events many people encoded, kept by retelling, anniversaries, places and names. Living memory fades in ~3 generations (Assmann); cultural memory stays if it's rehearsed |
| `workspace.js`: topics compete for attention and one is broadcast | what's on their mind | **the public sphere:** topics compete for the town's attention through gossip, the café, later radio, TV and internet; the agenda, and the news cycle that leaves |
| `chains.js`: routines, interruption, resumption | daily and weekly routines | **collective routines:** the market day, the week's rhythm, festivals, rites, strikes, curfews; broken by shocks, slowly resumed |
| `intent.js`, `plan.js`: what he means to do | own plans (a house, a trade, a move) | **collective projects:** a well, a school, a bridge, a war; started, stalled, finished or abandoned |
| `reward.js`: prediction error steers learning | copying what pays for others | **cultural learning:** a custom or rule kept when it beats what people expected, dropped when it disappoints (payoff-biased copying) |
| `ledger.js`: traces of what was done to him | debts, favours, grudges | the **social ledger:** reputation; gratitude and grievance between families and groups, remembered for years |
| `self_model.js`, `meta.js`: who he thinks he is, watching himself | identity, groups belonged to | **collective identity:** "who we are", us and them, the town's story about itself; reflexivity, where the town reacts to its own news (fear of crime rising faster than crime) |
| `brain.js`: a learned policy | habits | **institutions** as the town's learned policy: what gets done without anyone deciding again |
| `instability.js` | personal volatility | instability per pillar (done in `society/`) |
| `spatial.js` | where they live and walk | neighbourhood geography, clusters, segregation |

The man stays the one simulated at full depth, minute by minute. The citizens and the town use his equations at lower resolution. Nothing new is invented for them that he doesn't already have.

### The ladder

The town should behave like a small civilisation. Its history moves forward, and sometimes back, because of what its people have, know and suffer, not because of curves we drew.

Everything is built on one ladder. Each rung stands on the one below:

| # | Rung | Core mechanism |
|---|---|---|
| 1 | Environment | energy, water, land, climate: everything is a flow |
| 2 | Bodies | needs, health, births and deaths, disease spread through contact |
| 3 | Surplus | making more than you eat, so some people can do other things |
| 4 | Knowledge ratchet | know-how that piles up and gets taught: recipes unlock recipes (this is technology) |
| 5 | Exchange | division of labour, trade, money that emerges (plan 08) |
| 6 | Trust and kin | networks, reputation, norms (plan 08 E2/E4) |
| 7 | Institutions | property, law, who holds force, taxes, all emerging from repeated disputes (plan 08 E2) |
| 8 | Conflict and collapse | fights over surplus, war, the slow decay of institutions |
| 9 | Meaning | beliefs, stories, rites, art, memory of history |
| 10 | The individual | how all of it feels from inside one person (the room man, `society/mind.js`) |

The headline numbers people quote (GDP, Gini, unrest, inflation) are **measured** from these rungs, never **set** by an equation, wherever the town can produce them.

## 2 · Problem

Three engines describe the same world and don't talk to each other:

| Engine | Where | How it works | Problem |
|---|---|---|---|
| Town and economy | `src/social/`, `src/social/econ/` (world/economy) | bottom-up: households, 27 goods, 23 recipes, mass exact | stuck at village tech (kiln, pots, bricks); only fuel is firewood; no water; no illness |
| Society | `src/society/` (world/society, today) | top-down textbook equations: Hamilton cycle, Okun, Taylor, Turchin PSI | imitates statistics, not causes. Food gets "dear" with no grain missing; war switches on at a rate, not from a shortage |
| The man | `src/sim/` | deep single mind: neurochemistry, chains, memory | now fed by the society engine, so he inherits its shallowness |

What's missing outright:
- **Technology:** one productivity number growing 1.5% a year. No inventions, no spread of new tools, no eras. The town's history runs 1966→2026 in a modern city, but its economy can't make a nail.
- **Disease:** `epidemic` is a weather-like hazard that hits everyone at once. Nobody catches anything from anybody.
- **Water and energy:** the two things disasters and wars cut first don't exist.
- **Conflict from causes:** war and unrest come from a Markov regime switch, not from hunger, inequality or a rival.

## 3 · Scope

**In:**
- **One spine.** The society engine reads food, jobs, homes and wages from the town's real stocks. Its equations stay only as a fast stand-in for times the town doesn't simulate in detail (the far past, other towns). Disasters destroy real crops, stores and bricks.
- **Water and energy as goods.** Wells, river, rain tanks; firewood → charcoal → coal → oil → electricity as the ratchet climbs. Energy is counted, like mass is.
- **The knowledge ratchet.**
  - Know-how is held by people and taught (parent, master, school, later books and broadcast).
  - Recipes need know-how.
  - Inventions are new recipes. They come more often where more people are connected and trade is open (the "collective brain"), and they can be lost when the people who hold them die out (the Tasmania effect).
  - Every invention spreads on an S-curve.
- **A material ladder** unlocked by the ratchet: ore → metal → glass → cement → engines → power → plastics → electronics. Each step is a recipe with mass and energy in and out.
- **A deep prologue.** The town is founded centuries before 1966 at village level and runs coarse (yearly) until 1900, then fine. By 1966 it has climbed, on its own, to roughly the city the world renders. If a seed climbs slower or faster, that is its history.
- **Bodies and disease.**
  - Each person has health.
  - Infection spreads through the same contact network as trade and family (an SEIR model on a network).
  - Flu comes every winter, and rarely a new disease arrives against which nobody is immune.
  - Medicine and sanitation are inventions on the ratchet.
- **Demographic transition.** Fewer children per family when child deaths fall and schooling rises, from people's own choices, not a fixed table.
- **Conflict from causes.** Shortage, inequality and elite crowding raise the odds of crime, unrest and raids. A rival polity outside the town is a black box with its own coarse ladder. War destroys stock and people and resets know-how.
- **The man stays linked** through `society/mind.js`. His era (the phone, the TV, what work pays) follows the town's ladder.
- **A stylised-facts lab** (`tests/civ-facts.mjs`): pass or fail against facts the real world shows, never against our own targets.

- **The collective mind** (the table in §1):
  - lite minds for every citizen, using the man's own neuro, emotion, memory and chains modules at a daily or weekly step
  - emotional contagion, collective memory with retelling and forgetting, a public sphere where topics compete, collective routines and projects, a social ledger, collective identity
  - the man reads it all through `society/mind.js`: the town's mood and topic reach him through the café, his window, the news

**Out, for now:**
- More than one simulated town. Rivals and the outside world are coarse black boxes.
- Rendering any of this beyond what the world already shows. Sheets come first; the world reads the ladder later (which shops exist, which vehicles, which lights).
- Real nations, real history, real religions.
- LLM minds per person.

## 4 · Existing constraints

| Constraint | Source |
|---|---|
| Plan 08 is the base. Its E1 is on world/economy (e0e5bdd, ee11d1c) with M2 and M3 failing honestly; E2–E4 are not built | 08 §10, §12 |
| Deterministic: same seed, same history | town tests, glitch `nondet` |
| The browser needs the history at load: today the town takes ~0.5 s for 60 years, E1 takes 1.7–2.4 s, the society engine ~0.5 s | `tests/town.mjs`, `tests/econ.mjs`, smoke runs |
| ~300 people now, 1–3k later | 08 §4 |
| Mass is conserved exactly; money too | 08 §8g |
| Never tune toward a success metric; report failures honestly | 08 plan rule |
| Kit + seed + step + ledger + tests | round-2 plan |
| No local Infinite builds; the site's headless tests are fine | machine rules |
| Show sheets, not scores; new systems are shown before they ship | owner rules |
| The world is a neutral mixed city; only the gali is Indian | owner, 2026-12-05 |

## 5 · Hypothesis

**H1 · Ratchet:** the town gets from a village to a modern city with no dates written in by us. It needs only know-how held by people, taught to others, and invented more often where people are dense and connected.
- Bigger, better-connected towns climb faster.
- A town cut off, or one that loses many people, can lose know-how and fall back.

**H2 · One spine:** fed by real stocks instead of equations, the society engine still reproduces the macro patterns its equations were chosen for: business cycles, Okun's law, crime rising with joblessness, unrest rising with inequality. Now there's a cause behind each.

**H3 · Bodies:** disease spreading through contacts gives the textbook epidemic shape, and its final size follows R0. Medicine and sanitation on the ratchet bring child deaths down, and families get smaller after that, not before.

**H4 · Conflict:** unrest and war follow shortage and inequality more often than chance. War sizes are fat-tailed: many small wars, rarely a huge one.

**H6 · The collective mind:** citizens running the man's own model, connected by contacts, produce town-level moods, memories and agendas that behave like real ones:
- fear spreads faster than it fades
- a shock is remembered for about 3 generations unless it's retold
- attention to a topic rises and decays like a news cycle
- after a shock, routines come back in a predictable order: survival, then work, then rites

**H5 · The person:** one man's inner life changes visibly across an era change, through the same mind model. Example: the decade the TV arrives, or the year the disease comes.

## 6 · Baseline (recorded once, now; not re-measured later)

From world/society at commit 7e05cdb and world/economy on 2026-12-05. Society numbers come from `node site/tests/society.mjs --lab` (10 seeds lab0–lab9, 1966 → day 50). An earlier draft quoted 5 seeds from before that day's tuning; those rows are replaced.

| Measure | Today |
|---|---|
| Goods types / recipes / land kinds | 27 / 23 / 7 (village level, top recipe: build a kiln) |
| Energy sources | 1 (firewood) |
| Water in the sim | none |
| Inventions possible / that ever happen | 0 / 0 |
| Technology | one number, +1.5%/yr in peace, −2%/yr in war, feeds wages only |
| People with health / contagion between people | 0 / none |
| Epidemics | hazard ~3 per century, hits everyone at once |
| Society quantities set by equation that the town could produce instead | food, jobs, wage, homes, wealth, crime, unrest, war (8) |
| Wealth Gini (society engine) | 0.38–0.48 at vol 0.2–1 (lab), 0.52–0.82 in the earlier 5-seed run (0.40–0.55 in E1's town) |
| Talent vs luck (lab) | correlation with log wealth: talent 0.35–0.41, net luck 0.42–0.61; the most talented citizen is in the top 10% in 5 of 10 towns |
| Disaster solidarity (lab) | cohesion 0.51 the day before, 0.61 thirty days after (390 disasters) |
| Wars in 60 years | 7 across 10 seeds (about half the towns see one); onset by rate, not by cause; median peace 3.7 years, longest 30 |
| History length | 60 years (1966→2026) |
| Warm-up time (society only) | ~0.5 s for 60 years |
| Citizens with a mind model | 240 in `society/` with 7 worldview numbers (hope, trust, agency, meaning, allostatic load, expectation, wellbeing); none with neurochemistry, emotions, memory or routines |
| Collective mind | none: town mood is an average; no shared memory, attention, routines or identity |
| Stylised facts passing (S1–S7 below) | 0 measured; `tests/society.mjs --lab` asks related questions, but it is not the S1–S7 lab |

## 7 · Success metrics (fixed before the build)

| # | Metric | Bar |
|---|---|---|
| S1 | Engel's law: richer households spend a smaller share on food | negative slope in ≥ 9 of 10 seeds |
| S2 | Wealth: Gini in 0.35–0.85, with a Pareto tail (α between 1 and 3) above the top 10% | ≥ 8 of 10 seeds; tail "unsupported" below 30 households |
| S3 | Diffusion: each invention's adoption fits an S-curve (logistic) better than a straight line | ≥ 80% of inventions with ≥ 20 adopters |
| S4 | Ratchet: a town with double the people and double the contacts invents faster; cutting it off for 30 years loses at least one recipe | sign correct in ≥ 8 of 10 paired seeds; loss in ≥ 5 of 10 |
| S5 | Demographic transition: fertility falls after child mortality falls, in the same run | ≥ 8 of 10 seeds |
| S6 | Epidemics: the final size matches the final-size equation for the run's measured R0 | within 15% in ≥ 8 of 10 outbreaks with R0 > 1.2 |
| S7 | Conflict: unrest and war onsets follow a food or inequality shock more often than shuffled timing; war sizes heavier-tailed than exponential | p < 0.05 over 30 seeds; tail test over pooled wars |
| S8 | Conservation: mass and energy close every year | exact (integers) |
| S9 | One spine: the 8 equation-set quantities in §6 now read from the town | allowlist scanner (`tests/society-literals.mjs`) lists 0 |
| S10 | Speed and determinism: deep prologue + 60 detailed years | < 3 s warm-up in the browser, or cached per seed; same seed gives the same history |
| S12 | One model, two resolutions: citizens run the man's own neuro, emotion, memory and chain modules (same code, different step); no separate "lite" equations | code check: 0 duplicated mind formulas in `society/` (allowlist scanner) |
| S13 | Collective mind behaves like a real one: contagion (fear rises at least 2× faster than it decays after a shock); memory half-life of a big event between 25 and 80 years without retelling; attention to a shock topic peaks within a week and halves within a month; routines return in order (eat and work before rites) | ≥ 8 of 10 seeds per item |
| S11 | The owner reads it as a civilisation: a timeline sheet per seed (inventions, eras, wars, plagues, population) and the man's year across one era change | owner's call |

---

## 8 · Method (draft; finished after the research pass)

- **Research pass first:** 5 agents (Sonnet), one file each in `research/R6–R10`. Needs the owner's yes before starting.
  - R6 · collective brain and tech loss (Henrich 2004, Kremer 1993, Kline & Boyd 2010)
  - R7 · diffusion and displacement (Bass 1969, Rogers, Acemoglu & Restrepo)
  - R8 · network epidemics and the demographic transition (Kermack–McKendrick, Pastor-Satorras, Caldwell)
  - R9 · conflict onset and size (Richardson, Cederman, Turchin, Miguel et al. on rainfall shocks)
  - R10 · the collective mind: emotional contagion, collective memory (Halbwachs, Assmann), agenda setting and attention decay, ritual and routine recovery after disasters, social identity (Tajfel)
- **Know-how:** each person holds a small bitset of skills with levels. Teaching copies a skill with some loss (imperfect copy), and practice improves it. A recipe needs its skill held at a certain level by someone in the household or a hired hand.
- **Invention:** a rare event while practising. It recombines two known recipes into a candidate from a fixed **tech tree** (physics we write: what is possible, never when). Its odds grow with skill and with how many people the inventor talks to.
- **Tech tree:** about 60–80 recipes from the village to electronics. Each has mass and energy in and out, so S8 holds by construction. This is the only hand-made layer, the same rule as 08 §8a.
- **Deep prologue:**
  - yearly steps, households aggregated per neighbourhood, founding ~1600
  - monthly from 1900, weekly from 1966
  - cached per seed in IndexedDB after the first load
- **Disease:** SEIR on the contact graph, weekly steps, health 0–1 per person. Medicine and sanitation recipes lower the chance of passing it on and of dying.
- **Conflict:** the hazard of unrest, crime or raids is a function of the real food stock per head, inequality and elite crowding. A rival polity is a coarse aggregate with its own ladder.
- **Spine:** the society engine becomes a reader. Its daily step takes the town's week, and its equations run only where the town has no data (the prologue's fine detail, the outside world).

## 9 · Trajectories (draft)

| | A · Deep prologue (recommended) | B · Start in 1966 at modern level | C · Keep the top-down engine, add tech and disease as equations |
|---|---|---|---|
| What | found the town at village level ~1600, climb by itself, detail from 1966 | seed 1966 with a hand-set tech level; the ratchet runs only 1966→ | add a tech index and an SIR curve to `society/` |
| Pros | the city we render is earned; every seed gets its own history; H1 is actually tested | fast; small change; the world matches at once | smallest, quickest |
| Cons | warm-up time; a seed may not reach a modern city by 1966 | the 1966 state is ours, not theirs; H1 only half tested | fails the goal: still describes, doesn't mimic |
| What if too slow | coarse steps plus a per-seed cache; worst case B for the browser and A for the lab | n/a | n/a |
| What if a seed stalls at village level | that's its history: the world shows an older city (fewer cars, more carts) or we pick seeds that reach it for the default | can't happen | can't happen |

## 10 · Benchmarking against the baseline

Filled per block after the build, each row linked to §6 and §7.

## 11 · Critique (draft)

| Weak point | Risk | Answer |
|---|---|---|
| The tech tree is ours | the "when" is emergent, but the "what" isn't | write only what is physically possible; sign and order checks only; report the tree's own choices as "by construction" |
| 300 people can't invent the modern world alone | H1 fails by size, not by mechanism | the outside world trades know-how in through contacts; S4 tests the mechanism with paired seeds, not the absolute pace |
| 08's E1 still fails M2 (no medium) and M3 | building on a shaky base | C1 doesn't need a medium; it needs stocks, which pass M1 |
| A deep prologue adds a lot of run time | browser load | coarse steps, cache, fall back to B in the browser if needed |
| Conflict theories disagree | over-claiming in S7 | test timing and tail shape only, not a theory |
| Many new systems | the "too many parts" problem | 4 blocks below, one branch each, one tracker |
| 240–3,000 lite minds cost run time | the browser warm-up | the man's modules at a daily step, typed arrays, only the prologue's last 60 years at citizen level |
| The society engine's rates were tuned on 2026-12-05 toward plausible bands (wars, debt, Gini) | that is tuning toward a target, which this plan forbids from here on | frozen at 7e05cdb as the baseline; from C1 on those rates are replaced by readings from the town, never re-tuned |
| S10 (under 3 s) against S12 (the man's own modules for every citizen, daily) | 240–3,000 citizens × 365 days × 60 years of full mind steps will not fit in 3 s in a browser | bake the canonical seed's history at build time (as `life.json` already is); compute live only for other seeds and the lab |
| S7's tail test needs many wars | 30 seeds × 60 years gives ~20 wars, too few to test a tail | pool wars from the deep prologue (centuries per seed), or run the tail test over 200 seeds in the lab only |
| Numbering | H6 sits between H4 and H5; S12/S13 come before S11 | renumber at sign-off; ids in tests follow the new numbers |
| A collective mind can become a metaphor | "the town feels" with nothing under it | every collective quantity is computed from citizens and contacts; S12 forbids separate equations |

## 12 · Next steps

Three blocks, each on its own branch, after the society work on world/society is committed:

| Block | What | Gate |
|---|---|---|
| **C1 · One spine** | water and energy as goods; disasters destroy real stock; the society engine reads the town; the stylised-facts lab and the allowlist scanner | S1, S2, S8, S9 + a sheet of a disaster's goods flow |
| **C2 · The collective mind** | lite minds for every citizen from the man's own modules; contagion, collective memory, the public sphere, collective routines and projects, the social ledger, identity; the man hears the town | S12, S13 + a sheet: one shock seen as the town's mood, memory and agenda over 5 years, next to the man's week |
| **C3 · The ratchet** | know-how, teaching, invention, the tech tree to electronics, S-curves, job displacement, the deep prologue; the man's era follows the ladder | S3, S4, S10 + a timeline sheet per seed |
| **C4 · Bodies and power** | health, SEIR on contacts, medicine, demographic transition, conflict from causes, a rival polity; institutions through 08 E2 ideas | S5, S6, S7, S11 |

Order with plan 08:
- E1 (done) → **C1** → **C2** → E2 ideas → **C3** → E3 regimes → **C4** → E4.
- C1 goes first because everything else reads from the spine.
- C2 goes right after: it is the owner's principle, and E2's ideas spread through the minds and contacts that C2 builds.
- C4 goes after E2 because institutions come from E2's ideas.

Ship / iterate / abandon is decided per block from §10 against §7.
