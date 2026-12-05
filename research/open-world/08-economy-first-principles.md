# 08 · The town's economy from first principles

Owner brief (2026-12-04, paraphrased):
- Define as little as possible. People invent their own currency, beliefs, festivals, marriages, money and political systems. The real world is a reference, not a template; they may find a better system.
- Build the economic infrastructure:
  - raw materials from the land
  - families who make goods from them
  - buying, trading, selling and keeping goods
  - goods that wear out and become waste, and a way to deal with that waste
  - a circular economy that can grow
- Houses get built from materials and labour, not placed instantly.
- Test several economic systems against each other, and read the effect on money, people, culture, social clusters, family trees and inner life.
- Ground it in research: economics, sociology, evolution, social systems, humanities.

Sections 1–7 need sign-off before any build. Sections 8–12 are filled after the research pass.

---

## 1 · Goal

Give the town a **physics, not a rulebook**:
- what exists (land, materials, bodies, time)
- what can be done (gather, make, build, carry, give, keep, discard)
- what things cost in effort and decay

Everything social on top of that emerges from people choosing. That covers money, prices, jobs, firms, norms, belief, festivals, marriage customs and governance.

The engine runs any number of **regimes** side by side, so we can compare what each does to the town:
- barter
- commodity money
- a ledger currency
- gift economy
- commons rules
- planned allocation
- whatever the people settle on themselves

## 2 · Problem

Today the economy is a **rulebook**, written top-down:

| Area | What's hard-coded now (site/src/social/kit.js, town.js, names.js) |
|---|---|
| Work | 22 fixed occupations, each with a set income range and education gate |
| Firms | 8 fixed business kinds with set capital, revenue and margin; demand is "perK" |
| Money | the currency name is chosen by us (names.js); wages come in from outside (`ext`) with no production behind them |
| Goods | none exist in the sim; the shops' catalogue is decorative (Block M was planned to price it in thas) |
| Building | a house appears one year after paying a fixed `PLOT.house`; no materials, no labour, no builders |
| Waste | none |
| Norms | fixed by us: minimum marriage age, a wife taking her husband's name, `careNorm`, `secular`, one nation |
| Culture | belief exists only as a leave-or-stay chance; no festivals, no institutions |

So nothing can surprise us. Prices can't move. Specialisation, trade, money, inequality and class are drawn from tables, not produced by the town.

## 3 · Scope

**In:**
- **A material layer:** resources on the land (fields, groves, clay, stone, water, fish at the coast, sand), and recipes that turn inputs plus labour-time plus tools into goods.
- **Durability and decay** for every good. Waste goes to a heap. Reuse and recycling are recipes too.
- **Bodies and needs:** food, shelter, warmth, rest, belonging, status and curiosity.
  - Daily needs drive demand.
  - This reuses the motive model from the character-sim work.
- **Exchange as a free choice:** give, barter, lend, sell or keep. Any good can become money if people start accepting it.
  - A currency, its name included, exists only if people invent one.
- **Learning:** people copy what works for others they see, and switch trades, so specialisation emerges.
- **Institutions as emergent rules:** a rule (a price norm, a tax, a festival day, a marriage custom, a belief) is a shared, spreading idea, adopted or dropped by people.
  - We seed none, or a tiny optional set when a regime test needs one.
- **Building from materials:**
  - a house is a recipe: bricks, timber, labour-days and a plot
  - builders, a builders' firm and hiring can emerge
- **Regime experiments:** the same seed under different starting rules, with Monte Carlo over seeds.
- **Measures beyond money:** the family tree, social clusters, culture spread, wellbeing and inner states.

**Out, for now:**
- Rendering any of this. The world first reads it through the existing shops, homes and plots. Visuals of fields, workshops and the dump come later.
- LLM minds per person. Choices stay cheap utility and learning rules. "Thoughts" can later narrate what the sim already decided.
- Real-world nations and currencies.

## 4 · Existing constraints

| Constraint | Source |
|---|---|
| Deterministic: same seed gives the same town | town tests, glitch `nondet` |
| Fast: today 60 years in ~0.4 s; the browser needs the town at load | `tests/town.mjs` |
| ~300 people now; must scale to ~1–3k as the town grows into the outskirts | the town brief |
| One invented nationality now, with mixing possible later; nothing based on real countries | owner, 2026-12-04 |
| Kit + seed + step + ledger + tests kernel: every system is replicable and checked | round-2 plan |
| Money is already conserved (`insideMoney` + `outsideNet` ledger); goods must be conserved the same way (mass balance) | town.js |
| M2 8 GB laptop; no big models in the loop | machine |
| Show stills and sheets, not scores; new systems are shown before they ship | owner rules |

## 5 · Hypothesis

**H1 · Emergence:** a small physics layer plus people who need, choose and copy will by itself produce:
- specialisation
- trade
- a medium of exchange (some durable, divisible, widely wanted good)
- price levels that respond to scarcity
- firms that hire
- inequality in a realistic band

**H2 · Regimes differ in measurable ways:** with the same seed and the same people, barter, commodity money, ledger currency, gift and commons regimes give clearly different results in:
- wealth spread and mobility
- house-building speed
- waste
- social clustering
- family outcomes such as marriage across classes and children's paths

**H3 · Grounding:** the default regime stays inside real stylised facts without us tuning outcomes directly. The facts:
- a skewed wealth distribution
- firm sizes heavy-tailed
- consumption smoother than income
- most trade local

## 6 · Baseline (recorded once, now, from the current town; not re-measured later)

From `node tests/town.mjs --mc=2` on world/street today:

| Measure | Today | How it arises |
|---|---|---|
| Wealth Gini | 0.65 | from fixed income tables |
| Households in debt | 0.13 | |
| Home owners | 0.63 | |
| In-migration / out-migration over 60 years | 127 / 107 | knob-steered toward `TARGET_POP` |
| Emergent institutions | 0 | currency, jobs and firms are all hand-made |
| Goods, materials, waste in the sim | 0 | |
| Ways a house gets built | 1 (pay `PLOT.house`, wait 1 year) | |
| Regimes we can compare | 1 | |
| Run time, 60 years | ~0.47 s | |

## 7 · Success metrics (fixed before the build)

| # | Metric | Bar |
|---|---|---|
| M1 | Mass balance: raw in = stock + in use + waste + recycled, every year | closes to 0 (exact, integer units) |
| M2 | Emergence with no seeded currency or jobs: a medium of exchange appears; at least 6 distinct trades appear | in ≥ 9 of 10 seeds |
| M3 | Prices respond: a drought on the fields raises food prices, and a new clay pit lowers brick prices | sign correct in ≥ 9 of 10 seeds |
| M4 | Houses are built by people from materials and labour; build time depends on labour and supply | true; build time 0.5–3 years in the default regime |
| M5 | Default regime stylised facts: wealth Gini 0.35–0.7; firm sizes heavy-tailed; most trade inside the town | in band in ≥ 8 of 10 seeds |
| M6 | Regimes differ: at least 3 regimes give separable results on Gini, house-building and waste | MC confidence intervals don't overlap on ≥ 2 of the 3 |
| M7 | Institutions emerge: at least one shared rule (a price norm, festival, custom or belief) arises and spreads to more than 30% of people | in ≥ 7 of 10 seeds |
| M8 | Speed and determinism | 60 years < 3 s; same seed gives the same town |
| M9 | Owner reads the result as a living town: a sheet per regime, with a family tree, a map of trades, a goods-flow diagram and a few life stories | owner's call |

---

## Research pass (done 2026-12-05): 5 Sonnet agents, one file each in research/R1–R5

| Agent | Question | Fields |
|---|---|---|
| R1 · Generative economies | What's the smallest rule set that makes trade, money and prices emerge? What broke in past attempts? | agent-based computational economics; the emergence of money (Menger; Kiyotaki–Wright); decentralised price formation; Sugarscape-style artificial societies; macro ABMs |
| R2 · Production & material flow | How do raw materials become goods, and how is it modelled (input–output tables, recipes, labour-time, tools, durability)? How do construction supply chains really work? | production theory; input–output; material-flow and circular-economy accounting; waste studies; building-trade ethnographies |
| R3 · Institutions & culture | How do norms, property, currencies, festivals, beliefs and marriage customs arise and spread without a designer? | Ostrom (commons rules); cultural evolution; diffusion of norms; anthropology of gift, debt and money; kinship |
| R4 · Regimes to test | Which economic systems are worth A/B testing, and what does research say each does to inequality, mobility, family and wellbeing? | comparative economic systems; experiments with UBI, cooperatives and LETS; historical gift, commons and planned economies |
| R5 · Agent minds & measurement | How should cheap agents decide, learn and imitate? What do LLM-agent societies show, and what should we measure? | bounded rationality; social learning; generative-agent and large agent-society studies; inequality, mobility and network-clustering metrics |

Each file holds:
- findings, each tagged [lit] with the source
- what to take
- what to avoid
- the cheapest version that fits our 300-person, 3-second budget

Sections 8–12 below are written from those files.

---

## 8 · Method

### 8a · Physics we write (the only hand-made layer)

| Part | What it is | Source |
|---|---|---|
| Goods | about 14 to start: grain, fruit, fish, dried fish, fibre, cloth, clay, brick, timber, stone, lime, pot, tool, fuel. Each has kg per unit, decay per tick, wear class | R1 T6, R2 2b |
| Recipes | inputs + labour-days + calendar wait + tool → outputs + waste + dissipated kg. Checked at load: input kg = output kg + waste kg + dissipated kg, or the sim throws | R2 2b, 4a |
| Land | fields, groves, clay pit, quarry, shore: integer stock per patch with regrowth; hauling costs labour per kg per distance step | R2 2c |
| Bodies | 7 needs (food, shelter, warmth, rest, belonging, status, curiosity) that decay per tick; per-person spread drawn once from the seed | R5 2.1 |
| Skill | grows with practice (learning by doing), so specialists beat generalists | R1 §3 |
| Houses | a list of part jobs: foundation, wall lifts (cure wait between lifts), roof, door. Each part waits for delivered materials and a worker | R2 4b, M4 table |
| Waste | a heap per street. Waste is a good; a recipe that reuses it (shards → grog, rubble → fill, rags → cloth scrap) is recycling. If nobody wants it, the heap grows and can be seen | R2 2c |

Nothing names a currency, trade, price, firm, festival or custom. Those come from people.

### 8b · The mind (identical in every regime)

Three clocks:

| Clock | What runs |
|---|---|
| Week | needs decay → urgency (convex, panic below 0.15) → score 6–10 feasible options → take the first in habit order that clears the aspiration, else best + noise; 3 % random exploration → learn from the result (delta rule) |
| Year | role choice (Roth-Erev on need-utility, not money); copy from 3–5 visible models (kin, neighbours, one prestige-weighted stranger), seeing only houses, clothes, stalls, never ledgers; bonds update |
| Event | hunger crisis, birth, death, move: rescore at once |

Parameters are the R5 starting values; fit order: need decay (people just survive), then option costs, then aspiration and copy rates. At most 3–5 tuned knobs, never tuned to M2–M7.

### 8c · Exchange: one layer, one settle hook

- Each week a person meets 2 weighted contacts + 1 random (partner list K = 5–8, loyalty +10 % on a trade, −2 % decay).
- Trade only if both gain. Price = midpoint of the two reservation values in labour-days. Asks and bids move ±3 % on sold-out / unsold, bounded to 0.2×–5× of labour cost.
- Acceptance weight per good per person (Kiyotaki–Wright): up when a good taken in payment was passed on within 4 ticks, down when it rotted or sat. The starting weight comes from durability and bulk only, never from a named good.
- `settle(a, b, offerA, offerB)` is the one place a regime changes the rules (section 8e).

### 8d · Ideas (institutions)

- Every institution is one small idea record: kind (convention, price, rite, belief, custom, rule), subject slot (a good, a day, a role, a pair type), action, cost, sanction.
- Invention: rare mutation, need-driven tries, repeated one-off acts. Target dozens per run, not thousands.
- Adoption: conformity + prestige + own payoff − cost/wealth, with per-person thresholds. Costly ideas need 2 holders among contacts (complex contagion). Contacts are clustered; no global lookup.
- Dropping with hysteresis; strength decays without reinforcement. Sanction ladder: gossip → shun → fine → expel, each with a cost to the enforcer.
- Caps: about 6 active ideas per person, 64 slots in the town. Names come last, from the naming layer, once an idea has followers.

### 8e · Regimes (rule swaps, not separate economies)

| Id | Regime | What changes |
|---|---|---|
| R0 | Self-chosen (default) | nothing: the H1 run. Compared as a result, not an arm |
| R1 | Barter | settle = goods only, double coincidence needed |
| R2 | Commodity money | one durable good accepted by all (a starting condition; tests money without waiting for it to emerge) |
| R3 | Ledger currency | integer balances, conserved; credit limit and interest are two numbers (r = 0 covers interest-free) |
| R3b | Mutual credit | R3 with zero-sum balances, no interest, a credit limit per person |
| R4 | Gift | no price; give to those in need in the circle; 8-entry gift memory, shame = takes − gives |
| R5 | Commons | raw patches shared; a yearly quota per source, a monitor chance, a fine |
| R6 | Plan | a yearly planner with stale, noisy reports sets quotas and rations; firms never close (soft budget) |
| R7 | Transfer overlay | flat yearly payment from a flat tax on visible wealth; on top of R2 or R3 |
| R8 | Co-op | a firm flag: output split by hours worked |

Build R1, R2, R3, R7 first (they share the trade code), then R4, R5, R6, R8. Land reform and wealth tax are starting-condition knobs, not regimes. Regimes are named by rule, never by ideology.

### 8f · Time and cost

| Layer | Tick | Estimated cost, 300 people × 60 years |
|---|---|---|
| Mind | week | 0.25–0.35 s (R5) |
| Production and jobs | job events on a day wheel; ageing monthly | 0.4–0.8 s (R2) |
| Trade | week | about 1 s (R1) |
| Ideas | year | under 50 ms (R3) |
| Metrics | year, on snapshots, in the harness only | about 0.1 s |
| Existing town | | 0.47 s |
| Total | | about 2.3–2.8 s against the 3 s bar (estimates; measure trade and goods first) |

At 3,000 people: monthly ticks or only people whose needs cross a threshold get scored. The tick length is a parameter from day one.

### 8g · Determinism and conservation

- Typed arrays, integers for goods and money, seeded RNG with one stream per subsystem (common random numbers for paired runs), people shuffled each tick by a seeded Fisher–Yates.
- Estates: stocks of the dead go to heirs or the heap.
- Mass balance asserted every simulated year in tests; money balance as today.

### 8h · Changes to section 7 that the research asks for (owner's sign-off, with §1–7)

| Metric | Change | Why |
|---|---|---|
| M1 | add a dissipated term (burnt fuel, eaten food, evaporated water) and a "left town" term; recycled is a flow from waste to stock, counted once | without it the first fired brick breaks the balance (R2 §3) |
| M2 | trade type = a pair of goods with ≥ 20 deals a year by ≥ 5 sellers; medium = ≥ 25 % of deals paid in it, ≥ 50 % of units passed on within 4 ticks, stable 3 years | an operational test fixed before the build (R1 §5) |
| M3 | price = exchange ratio against a basket, 1 year after minus 1 year before, shock run minus paired control | does not depend on a medium emerging (R1 §5) |
| M5 | report "unsupported" for firm tails with fewer than 15 firms; add a warning that a 300-person farm town may sit at Gini 0.3–0.5 | small-N honesty (R5 §5) |
| M6 | paired seeds (30 per regime), paired-difference intervals; pre-registered triple R3 / R4 / R6 on Gini, build time, waste; results set by our own parameters marked "by construction" and not counted; a null regime run twice must overlap everywhere | R4 §5, R5 §5 |
| M7 | rule = agent-invented idea with a cost, sanction or alternative; spread = > 30 % of living people for ≥ 3 years; variants of the same kind and subject count as one | R3 §5 |

## 9 · Trajectories

| | A · Full physics in one go | B · Staged: goods + minds, then trade, then ideas, then regimes | C · Goods bolted onto today's rulebook |
|---|---|---|---|
| What | build 8a–8e together, then test | four stages, each with its own sheet and gate | keep the 22 occupations and 8 firm kinds; add materials and a house queue |
| Pros | one integration; fastest to a full picture | each stage proves itself (mass balance, then trade, then money, then ideas); failures are local | smallest change; the town keeps working |
| Cons | when M2 fails, no way to tell which layer broke it | four gates take longer | fails H1 by design: jobs and money stay hand-made |
| What if trade never starts | debugging everything at once | stage 2 gate catches it; fix acceptance weights and search cost first (R1 §3) | n/a |
| What if 3 s is blown | late surprise | measured after stage 1 and 2, tick length moved early | n/a |
| What if no medium emerges | M2 fails, regimes still run | R2 regime tests money as a starting condition; M2 is reported honestly | n/a |
| Pick | | **B** | |

## 10 · Benchmarking against the baseline

Filled per stage after the build. Each row links to §6 (baseline) and §7 (bar, as amended in 8h).

| Stage | Metrics checked | Result |
|---|---|---|
| 1 · Goods, recipes, minds, houses | M1, M4, M8 | **E1 built 2026-12-05** (`node tests/econ.mjs`, 10 seeds). M1 PASS: mass closes every year, exact to the gram. M4 PASS at e0e5bdd (9/10 in band), **then FAIL after the food fix** (same day): households used to stop farming at 20 weeks of grain and starve each winter; they now store for the lean half of the year and treat foods as substitutes (cheapest calories first), so yearly hunger fell from 0.07–0.14 to 0.06–0.09, and the labour that went into storage made houses slower: median 3.0–3.6 years, just over the 3-year bar, 0/10. Not tuned back (plan rule). M8 PASS: 1.7–2.4 s per 60-year run, the same seed gives the same economy. Sheets: `node tests/econ-sheet.mjs` (goods flow, five people's weeks). |
| 2 · Trade and prices | M2, M3, M5 | M5 PASS: Gini 0.40–0.55 in 10/10; firm tails unsupported (almost no firms yet, < 15). **M2 FAIL**: ≥ 6 trade types in 10/10, but no medium in 0/10. The goods paid most often (brick, straw, salt) each carry 10–18 % of deals, and only 10–30 % of what is taken in payment is passed on. Barter stays barter; not tuned (plan rule: never tune to M2–M7). **M3 FAIL**: drought raises grain in 10/10; the clay pit lowers brick in 8/10 at e0e5bdd, 7/10 after the food fix (econ-4, 6, 8 go the wrong way). Deviation: M3 compares 3-year means on each side instead of 1 year, because a good has only a few dozen deals a year. |
| 3 · Ideas | M7 | not built |
| 4 · Regimes and sheets | M6, M9 | not built |

## 11 · Critique

| Weak point | Risk | Answer |
|---|---|---|
| Recipe numbers are mostly estimates (R2 marks them est.) | build times and prices reflect our guesses | test signs and orders of magnitude only; M4 comes from the queue, not a tuned constant; replace numbers as sources come |
| Effect sizes in regime results come from our recipes and decay rates | M6 can pass for reasons the literature doesn't support | literature gives sign and mechanism only; the "by construction" rule and a null regime |
| 300 people is small | wide bands on mobility, clustering, firm tails | bootstrap bands; "unsupported" below count thresholds |
| The mind's parameters come from a tradition, not a fit | robotic or starving people | fit in the stated order; read days of 5 people before any metric |
| Emergence can be fragile (findings on money emergence) | M2 fails in some seeds | log why each failure fails; R2 still lets regime tests run |
| Gift, plan and family results have the weakest evidence | over-claiming in sheets | each sheet says which effects are strong (cash transfers, microcredit, money in lab) and which are weak (gift, family) |
| Section 7 is amended after research | moving goalposts | the changes in 8h are measurement fixes, all made before any build, and need the owner's yes with §1–7 |

## 12 · Next steps

- ✅ **Signed off 2026-12-05** (owner): goal approved, §1–7 with the 8h amendments. Owner's words, paraphrased: people gather materials from the land and make goods; mimic the actual human economy closely so the experiments mean something.
- **Wider ask, same day:** everything social that is still a table becomes an algorithm: minds, economy, social interaction, social clustering, the family tree, nationalities, human interaction. Added below as E4.
- Then three blocks on their own branches (fewer, bigger chunks):
  - **E1** stages 1 + 2: goods, recipes, minds, houses, trade, prices. Gate: M1, M2, M3, M4, M5, M8 on 10 seeds, and a sheet of a goods-flow diagram plus 5 people's weeks.
  - **E2** stage 3: ideas, invention, sanctions, naming. Gate: M7 and an idea life-story sheet.
  - **E3** stage 4: regimes R1–R8 and the per-regime sheets. Gate: M6 (pre-registered triple) and M9.
  - **E4** the rest of the social layer off tables, after E3:
    - an allowlist scanner first (`tests/social-literals.mjs`): it lists every literal in `src/social/` and passes only physics (body, land, time, recipe numbers) and test fixtures. Everything else is a target.
    - targets known today: fixed occupations and firm kinds (E1 replaces), the currency name (E1/E2), marriage age, name-taking and `careNorm` (E2 customs), the one fixed nationality and name pools (groups that split, mix and name themselves through E2 ideas and contact), contacts and clusters drawn from tables (from meetings and trades, E1 8c), family ties kept as structure only (from courtship and encounters).
    - gate: the scanner's target list is empty, and town.mjs still passes M1 and M8.
- Ship / iterate / abandon is decided per block from §10, against the bars in §7.
- Block 1 of the world (people, homes, nature, vehicles, UI) finishes first; E1 starts after it.
