# R1 · Generative economies

Question: what is the smallest rule set that makes trade, money and prices emerge? What broke in past attempts?

Source notes:
- Tags [lit: ...] name a real work. I checked a few by web search (Lengnick 2013, Marimon et al. 1990, Ochs-Duffy 1999, Epstein-Axtell 1996 and the Mesa replication). The rest are from memory.
- Where I am unsure of a detail I say "unverified".
- [inference] marks my own reasoning, not a citation.
- Cost numbers in section 4 are estimates. Nothing was benchmarked.

---

## 1 · Findings

### A. Trade and price formation

1. [lit: Smith 1962, "An experimental study of competitive market behavior", JPE]
   - Human traders in a repeated double auction converge near the competitive price.
   - They need very little information: only their own limit price and the posted bids and asks.
2. [lit: Gode & Sunder 1993, "Allocative efficiency of markets with zero-intelligence traders", JPE]
   - Traders that bid at random, constrained only by their budget (never at a loss), still reach close to full allocative efficiency in a double auction.
   - Most of the efficiency comes from the market rule and the budget constraint, not from smart agents.
3. [lit: Cliff & Bruten 1997, "Zero is not enough", HP Labs report; citation details unverified]
   - Zero-intelligence agents reach efficiency but not the equilibrium price reliably.
   - A small adaptive margin (the ZIP trader) fixes the price.
   - So random agents get quantities right and prices roughly right. Adaptive markups are needed for prices.
4. [lit: Albin & Foley 1992, "Decentralized, dispersed exchange without an auctioneer", JEBO]
   - Pure bilateral exchange with no auctioneer can fail to converge to a single price, or can converge slowly.
   - How well it works depends on how partners are met.
5. [lit: Epstein & Axtell 1996, Growing Artificial Societies, ch. on trade]
   - Neighbouring agents trade two goods (sugar and spice). They compare their marginal rates of substitution (MRS).
   - The price is the geometric mean of the two MRS values. A trade happens only if both are better off.
   - Prices cluster around one level, but gains from trade are never fully captured.
   - Trade raises carrying capacity and raises inequality.
   - I read the last two points in a review summary. Details unverified.
6. [lit: Mesa Sugarscape replication, arXiv 1904.08315 "Multi-Level Mesa"]
   - The replication got the price convergence of the book.
   - It did not match the book's trade volume.
   - Lesson: price results replicate more easily than volume results.
7. [lit: reviews of Sugarscape, e.g. Tesfatsion's review at faculty.sites.iastate.edu/tesfatsi/archive/tesfatsi/epaxrev.pdf]
   - With mortality, reproduction and evolving preferences, the average price stops stabilising.
   - Prices become noisy with random drift.
   - So a town with births, deaths and learning will have noisy prices. Plan for it.
8. [lit: Axtell 2005, "The complexity of exchange", Economic Journal; details unverified]
   - Decentralised bilateral exchange reaches Pareto-efficient allocations.
   - The number of trades needed grows only polynomially with the number of agents.
   - Bilateral rounds are cheap enough to run at scale.
9. [lit: Kirman & Vriend 2001, "Evolving market structure: an ACE model of price dispersion and loyalty", JEDC]
   - Buyers learn loyalty to sellers by reinforcement.
   - Loyalty and persistent price dispersion emerge together.
   - Fixed partner lists with reinforcement give stable trade networks.
10. [lit: Tesfatsion 1997, "A trade network game with endogenous partner selection"; Tesfatsion 2006, Handbook of Computational Economics vol. 2 chapter]
    - Agents choose and refuse partners from expected payoff.
    - Stable trade networks form, and cooperation clusters.
    - Partner choice is a simple, cheap rule.

### B. Emergence of money

11. [lit: Menger 1892, "On the origin of money", Economic Journal]
    - Money is not designed. Traders accept the most saleable good because they expect to pass it on, even if they do not want to consume it.
    - Saleability means durable, divisible, widely wanted, cheap to store.
12. [lit: Kiyotaki & Wright 1989, "On money as a medium of exchange", JPE]
    - Random pairwise meetings. Agents differ in the good they want, the good they produce and the good they hold. Storage costs differ.
    - Equilibria are either "fundamental" (agents accept only goods they consume or that lower their own storage cost) or "speculative" (they accept a good they do not want, to resell it).
    - Money is the good accepted widely, usually the cheapest to store.
13. [lit: Marimon, McGrattan & Sargent 1990, "Money as a medium of exchange in an economy with artificially intelligent agents", JEDC]
    - Classifier-system learners in a Kiyotaki-Wright setup learn to use a medium of exchange.
    - They usually settle on the low-storage-cost good, but only slowly.
    - They reach the fundamental pattern more readily than the speculative one.
14. [lit: Ochs & Duffy 1999, "Emergence of money as a medium of exchange: an experimental study", AER; Duffy 2001, "Learning to speculate", JEDC; details of Duffy 2001 unverified]
    - Human subjects mostly play the fundamental equilibrium.
    - Speculative acceptance appears only when it clearly pays.
    - Agent-based learners calibrated to subjects behave similarly.
    - Lesson: indirect exchange needs a visible payoff, such as a large saving in search time.
15. [lit: Howitt & Clower 2000, "The emergence of economic organization", JEBO; details unverified]
    - A stripped-down economy with no auctioneer.
    - Trading firms (shopkeepers) emerge, and one commodity becomes money, all from local rules.
    - Closest published precedent to our goal.

### C. Conservation and distribution

16. [lit: Dragulescu & Yakovenko 2000, "Statistical mechanics of money", EPJ B]
    - Random pairwise transfers that conserve total money produce an exponential (Boltzmann-Gibbs) wealth distribution.
    - Gini is about 0.5.
    - This is the zero-skill null model for inequality.
17. [lit: Chakraborti & Chakrabarti 2000, "Statistical mechanics of money: effects of saving propensity", EPJ B]
    - Adding a saving propensity gives a Gamma distribution with lower Gini.
    - One parameter moves inequality across our target band of 0.35 to 0.7.
18. [lit: Axtell, Epstein & Young 2001, "The emergence of classes in a multi-agent bargaining model", in Social Dynamics]
    - Agents repeatedly bargain with partners and a convention develops.
    - Classes and persistent inequality emerge from the bargaining convention itself.
    - Sets of "norms" can fall out of trade, not just out of the starting state.
19. [lit: Godley & Lavoie 2007, Monetary Economics; Caiani et al. 2016, "Agent based-stock flow consistent macroeconomics", JEDC]
    - Stock-flow consistency means every flow has a source and a sink, and balance sheets always close.
    - It is the accepted fix for models that leak money or goods.
    - Our M1 mass balance is this rule applied to goods.

### D. Macro ABMs and what broke

20. [lit: Lengnick 2013, "Agent-based macroeconomics: a baseline model", JEBO 86:102-120]
    - Small model: households, consumption-goods firms, local goods and labour markets, no auctioneer.
    - Each household has a small set of trading partners and re-evaluates it from time to time.
    - Firms adjust price, wage and employment by simple rules from stock and demand signals.
    - It reproduces business cycles, unemployment dynamics and heavy-tailed firm growth.
    - Model code is not public in CoMSES (checked). Treat parameter values as unverified.
21. [lit: Deissenberg, van der Hoog & Dawid 2008, "EURACE: a massively parallel agent-based model of the European economy", Applied Math and Computation]
    - Very large model with many markets (goods, labour, credit, finance).
    - Costs: huge parameter count, parallel hardware, hard to validate.
    - A warning on scope, not a template.
22. [lit: Delli Gatti et al. 2005 JEBO; Gatti, Desiderio, Gaffeo, Cirillo & Gallegati 2011, Macroeconomics from the Bottom-up (CATS)]
    - Firms and banks with a financial-fragility mechanism; heavy-tailed firm sizes and fat-tailed growth emerge.
    - Credit chains cause avalanches of bankruptcy.
    - Credit is where such models become unstable. Leave it out of the default regime.
23. [lit: Fagiolo, Moneta & Windrum 2007, "A critical guide to empirical validation of agent-based models in economics", Computational Economics]
    - Calibration and validation are the weak spot of ABMs.
    - Many free parameters, many matched facts, no objective function.
    - Fits to a few stylised facts do not identify the mechanism.
24. [lit: Axtell 2001, "Zipf distribution of US firm sizes", Science; Axtell's later firm-formation ABM, details unverified]
    - Firm sizes are heavy-tailed (near Zipf).
    - Firms form when agents join teams whose payoff beats working alone.
    - A cheap rule set for M5's firm-size target.

---

## 2 · What to take

| # | Mechanism | Why | Parameter or update rule |
|---|---|---|---|
| T1 | Bilateral trade with budget constraint only, no auctioneer, no global price | Findings 2, 4, 8 | Match 2 to 3 partners per tick. Trade only if both gain. |
| T2 | Price = midpoint of the two reservation values (or geometric mean of MRS) | Finding 5 | Reservation value = own marginal need for the good, per day of labour it costs. |
| T3 | Adaptive ask and bid (+/- 2 to 5% per tick on sold out / unsold) | Finding 3 | Multiplicative, bounded. Update at end of tick. |
| T4 | Partner list of K=5 to 8 contacts plus 1 random draw per tick; reinforce partners that trade | Findings 9, 10, 20 | Loyalty weight +10% on trade, -2% decay. Small-world mix keeps new entrants connected. |
| T5 | Kiyotaki-Wright style acceptance weight per good, per agent | Findings 11 to 14 | acc[g] raised when g, once taken in payment, was re-spent within about 4 ticks without loss. Lowered when it rotted or sat unspent. |
| T6 | Storage cost = decay rate per good (durability). It is part of the physics | Finding 12 | Each good has a decay per tick. Durable, divisible goods win saleability without being named. |
| T7 | Trade must beat searching alone by a clear margin | Finding 14 | Give each agent an unmet-need penalty and a cost for the days spent travelling and searching. Indirect exchange then pays when direct matches are rare. |
| T8 | Recipe choice by running payoff per labour-day (bandit); copy better contacts | Findings 15, 18, 24 | Epsilon-greedy with epsilon about 0.05. Copy a better contact's recipe once a quarter with probability about 0.2. |
| T9 | All goods are integer units. Every step moves units, never creates or destroys them silently | Findings 16, 19 | Recipes consume inputs and emit output plus waste. Waste goes to a heap. Assert sum each year (M1). |
| T10 | Inequality null model check | Findings 16, 17 | Run pure random exchange as a control. If the real run is below Gini 0.5 or above 0.7, look at the saving propensity (reserve stock rule) before touching anything else. |
| T11 | Common random numbers for A/B tests | Needed for M3 and M6 | Same seed, same streams; the shock is the only difference. Use a separate RNG stream per subsystem so a shock does not shift unrelated draws. |
| T12 | Firms as a team rule, later | Finding 24 | Out of the first build. Add after trade works. |

---

## 3 · What to avoid

| Failure mode | Cause | Where seen | Avoid by |
|---|---|---|---|
| No convergence, price drift | Births, deaths and changing tastes keep resetting agents | Finding 7 | Judge prices over a window (3 to 5 years), not point by point. Keep initial skills and needs diverse but fixed in the first test. |
| Trade dies out | Direct matches are rare and agents will not take goods they do not want | Findings 13, 14 | Give each agent a positive acceptance weight for the most durable goods at the start, and let learning move it. That is an initial bias, not a seeded currency. Check in the first run that trades occur. |
| Everyone becomes self-sufficient | Making is cheaper than buying | [inference] | Skill varies by agent and grows with practice (learning by doing). Specialists then beat generalists. |
| Money appears, then collapses | The medium is eaten or rots (grain, fish) | [inference] from finding 12 | Keep at least two durable, non-food goods in the world (stone, metal, shell, clay). Do not remove goods to "help". |
| Hyperinflation or deflation spiral | Issuance with no anchor, or fixed money supply with growth | [inference] | No issuer in the default regime. Prices are ratios of goods, so an emergent medium cannot inflate by itself. Test a ledger currency as a separate regime with an explicit issuance rule. |
| Credit avalanches | Debts chained through firms | Finding 22 | No credit in the default regime. Add mutual credit (LETS-style) later as a regime. |
| Calibration hell | Many parameters tuned to match many facts | Finding 23 | Fix the physics from first principles (labour-days, decay, yield). Tune at most 3 to 5 knobs. Never tune to the success metrics. Check 10 seeds, not one. |
| Leaking money or goods | Rounding, birth and death, gifts to dead agents | Finding 19 | Integers only. Estate rule: stocks of the dead pass to heirs or the heap. Assert the balance every tick in tests. |
| Order effects | Agents act in fixed id order, so low ids always trade first | [inference] | Shuffle agent order each tick with the sim RNG (Fisher-Yates, deterministic). |
| Exploding cost | Matching all pairs, or sorting a global order book | Finding 8 | Local partner lists only. No global scans per agent. |
| Over-scoping | Credit, banks, financial markets, a government | Findings 21, 22 | Barter-and-goods first. Each extra market is a regime to add later. |
| Replicating exact volumes | Trade volume is sensitive to details | Finding 6 | Test signs and orders of magnitude, as M2 and M3 already do. |

---

## 4 · Cheapest version for 300 people in 3 seconds

### Time budget

- 60 years at daily steps is about 6.6M agent-days at 300 people. Too much for a rich rule set.
- Use a weekly economy tick: 52 x 60 = 3,120 ticks.
- 300 agents x 3,120 ticks = about 0.94M agent-ticks.
- Existing town code takes about 0.5 s. That leaves about 2 s for the economy, so about 2 microseconds per agent-tick at 300 people.
- At 3,000 people the same per-agent budget gives 9.4M agent-ticks. That needs about 200 ns per agent-tick, or a monthly tick (about 13 times fewer ticks than weekly is not right; monthly is 4.3x fewer). Plan the tick length as a parameter, and expect to move to a monthly tick or to activating only a share of agents per tick at 3k.

### State (typed arrays, struct of arrays)

- G about 10 to 14 goods (food types, fibre, clay, stone, timber, brick, tools, ...).
- stock[agent*G + g] as Int32.
- need[agent*G + g] daily need rate.
- skill[agent*R + r] for R recipes, Float32.
- acc[agent*G + g] acceptance weight, Float32.
- ask[agent*G + g] and bid[agent*G + g], Float32, in labour-day units.
- contacts[agent*K + k] Int32 ids, weight[agent*K + k] Float32.
- land patch stock and regrowth arrays.

### Steps per tick (weekly)

1. Order: shuffle agent ids (deterministic RNG).
2. Needs: consume stock for needs. Shortfall adds to a stress counter. Record unmet.
3. Choose activity (about 5 ops per recipe):
   - Pick recipe by epsilon-greedy over running payoff per labour-day.
   - Payoff counts own use value of the output at current bid, or the ask if a sale is likely.
4. Make: spend labour-days, consume inputs, add output, add waste to the heap. Land patches deplete and regrow.
5. Post and match:
   - For each good, surplus = stock above reserve; deficit = need beyond stock.
   - Draw 2 contacts by weight plus 1 random.
6. Bilateral trade per partner pair (at most 2 or 3 deals):
   - Direct swap if a double coincidence exists. Price = midpoint of the two reservation ratios.
   - Else indirect: the seller accepts payment in good g if acc[g] > threshold and the buyer holds some. The buyer offers its highest-acc good it holds in surplus.
   - Move integer units. Log (seller, buyer, good, payment good, ratio).
7. Adapt prices:
   - A good that sold out: raise ask 3%.
   - Unsold: lower ask 3%.
   - Failed bid: raise bid 3%.
   - Bound by [0.2x, 5x] of the labour-day cost.
8. Decay: stock decays by good durability (integer, probabilistic rounding with the RNG). Decayed units go to the heap.
9. Reinforce:
   - Loyalty weights up on trade, decay otherwise.
   - acc[g] up if a good received in payment was passed on within 4 ticks, down if it decayed or sat.
10. Every 13 ticks (quarter): each agent with probability 0.2 compares its recent payoff with one contact and copies that contact's recipe or acceptance weights if better (with small noise).
11. Every 52 ticks: mass-balance assert; write metrics (trades per pair, medium share, price series).

### Cost estimate (unmeasured)

| Step | Ops per agent-tick | Est. time |
|---|---|---|
| Needs and decay (G about 12) | about 60 | about 0.15 us |
| Activity choice and making | about 40 | about 0.1 us |
| Matching and 2 to 3 trades | about 150 | about 0.5 us |
| Price and weight updates | about 40 | about 0.1 us |
| Logging | about 10 | about 0.05 us |
| Total | about 300 | about 1 us |

- At 300 people: about 0.94M agent-ticks x 1 us = about 1 s. Fits.
- At 3,000 people and a weekly tick: about 10 s. Does not fit.
- At 3,000 with monthly ticks (4.3x fewer): about 2.3 s of economy plus town. Borderline.
- The real cost depends on cache behaviour and how many goods an agent touches. Benchmark early.

---

## 5 · How this maps to our metrics

### M2 · A medium of exchange appears, and at least 6 distinct trades appear

Definitions to fix before the build (proposal, not agreed):

| Item | Operational test |
|---|---|
| Trade type | An unordered pair (good sold, good received) with at least 20 deals in a year, between at least 5 distinct sellers. |
| Medium of exchange | A good g such that, in a year, (a) g is the payment good in at least 25% of all deals, (b) at least 50% of the units of g received in payment were passed on again within 4 ticks and not consumed, (c) its share is stable for 3 years. |
| Seeded currency | None. The only bias is the initial acceptance weights, which I propose to set by decay and bulk (see section 3), not by naming a good. |

- Rule set support:
  - T5, T6 and T7 give indirect exchange a reason to appear.
  - T1, T4 and T8 give specialisation and many trade types.
- Risk: speculative acceptance may not emerge in some seeds (findings 13, 14).
- Check: run 10 seeds and count seeds that pass. Also log why failures fail (no specialisation, no durable good, no direct-coincidence shortage).

### M3 · Prices respond to a drought and to a new clay pit

Method:
- Paired runs with common random numbers (T11). Same seed, one run with the shock.
- Drought: cut field yield by 50% for 2 years starting in year 30.
- Clay pit: add a clay patch in year 30, near the existing builders.
- Price index: use the exchange ratio of the good against the basket of other goods (not a single money), averaged over a window (for example 1 year after the shock minus 1 year before it).
- Compare the shock run against the control run in the same window, to remove drift (finding 7).

Expected signs:
- Food: unmet needs raise bids, sellers sell out, asks rise. Food price up.
- Brick: more clay lowers the cost of making brick (more output per labour-day), asks fall on unsold stock. Brick price down.

Risks:
- Drought may also shift labour to food, which changes other prices. Judge only the food and brick ratios.
- Slow adjustment: a 3% step per tick gives about 100% change in about 25 weeks, which is fast enough.
- A price index that depends on the emergent medium would fail in seeds where no medium emerges. Use the basket, not the medium.

---

## Summary (5 lines)

1. Smallest working set: local bilateral trade with budget constraints, adaptive asks and bids, partner lists with loyalty, a per-good acceptance weight, and goods with different decay.
2. Money should come from decay (storage cost) and saleability. Evidence says speculative acceptance is slow, so give indirect exchange a clear payoff and measure it.
3. Past failures: noisy prices with births and deaths, leaked money, credit avalanches, calibration to many facts, and scope creep. Skip credit in the default regime and tune at most 3 to 5 knobs.
4. Use a weekly tick, struct-of-arrays and integer goods. About 1 us per agent-tick (unmeasured) fits 300 people in 3 s. At 3k, move to monthly ticks.
5. For M2 and M3, fix the operational tests first, use paired runs with common random numbers, and measure prices against a basket, not against the medium.
