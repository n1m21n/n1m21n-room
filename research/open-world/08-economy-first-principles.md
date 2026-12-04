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

## Research pass (proposed, needs a yes): 5 Sonnet agents in parallel, each writing one file here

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

Sections 8–12 are then written from those files.
