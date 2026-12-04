# R5 · Agent minds and measurement

Question: how should cheap agents decide, learn and imitate? What do LLM-agent societies show? What should we measure?

Source honesty:
- "checked" = I read a search result or abstract page this pass.
- "memory" = cited from memory, not re-opened. Numbers marked (approx) or (unverified) must be checked before they go in a public write-up.
- No citation here is invented. Where I am unsure of a title or year I say so.

---

## 1 · Findings

### A · Deciding with limited minds

1. Satisficing: people search until an option clears an aspiration level, and the level moves with experience. [lit: Simon 1955 "A behavioral model of rational choice", QJE; Simon 1956 "Rational choice and the structure of the environment", Psych Review; memory]
   - Aspiration adapts to what was achieved. This is a one-line learning rule.
2. Simple heuristics can match or beat complex models when the world is noisy. Examples: take-the-best, recognition, tallying. [lit: Gigerenzer & Goldstein 1996 "Reasoning the fast and frugal way", Psych Review; Gigerenzer, Todd & ABC Group 1999 "Simple Heuristics That Make Us Smart"; memory]
   - Lesson: fit the rule to the environment (ecological rationality), not to an optimum.
3. Zero-intelligence traders (random bids inside a budget limit) get near-full allocative efficiency in a double auction. Market structure does much of the work, not the mind. [lit: Gode & Sunder 1993 "Allocative efficiency of markets with zero-intelligence traders", JPE; memory]
   - Lesson: do not over-build the mind. Test regimes with the same dumb mind.
4. Artificial societies with a few rules (move, eat, trade, die) give skewed wealth, migration and trade without any design for them. [lit: Epstein & Axtell 1996 "Growing Artificial Societies: Social Science from the Bottom Up" (Sugarscape); memory]
5. Heterogeneous bounded agents that pick among a few rules of thumb self-organise to an aggregate outcome no single rule predicts. [lit: Arthur 1994 "Inductive reasoning and bounded rationality" (El Farol bar), AER P&P; memory]
6. Heterogeneous-agent models switch rules by a discrete-choice (logit) rule on past payoff, with an "intensity of choice" parameter. High intensity gives herding and booms and busts. [lit: Brock & Hommes 1997 "A rational route to randomness", Econometrica; memory]

### B · Learning from own experience

7. Roth-Erev reinforcement: each option has a propensity. Chosen options gain the payoff. Old propensity fades (forgetting). Choice probability is proportional to propensity. It fits human play in many experimental games without any beliefs. [lit: Roth & Erev 1995 "Learning in extensive-form games", GEB; Erev & Roth 1998 "Predicting how people play games", AER; memory]
   - Parameters: initial strength, forgetting phi, experimentation epsilon.
8. EWA (Camerer-Ho) nests reinforcement and belief learning. Unchosen options also get updated by a fraction delta of what they would have paid. Fits experiments better than either alone. [lit: Camerer & Ho 1999 "Experience-weighted attraction learning in normal form games", Econometrica; memory]
   - Needs counterfactual payoffs, which costs more per update.

### C · Learning from others

9. Social learning strategies tournament (about 100 entrants; exact count unverified), and the winner (discountmachine) used almost only social learning, weighted by how recent the information was. Copying beat solo learning even when solo learning was cheap, because copiers copy successful behaviour, not random behaviour. [lit: Rendell et al. 2010 "Why copy others? Insights from the social learning strategies tournament", Science 328:208-213; checked]
   - Caveat: this holds in a changing world with reliable payoff information. A critic argues the lesson is overstated. [lit: Heyes 2016 "Blackboxing: social learning strategies and cultural evolution", Phil Trans B; checked as a result link only]
10. Strategies are named by when and whom: copy-when-uncertain, copy-when-dissatisfied, copy the successful (payoff bias), copy the prestigious, copy kin, copy the majority (conformity). [lit: Laland 2004 "Social learning strategies", Learning & Behavior; Kendal et al. 2018 "Social learning strategies: bridge-building between fields", Trends Cog Sci; memory]
11. Proportional imitation rule: copy a model with probability proportional to how much better its payoff is than yours. It is cheap and, for large populations, follows replicator dynamics. [lit: Schlag 1998 "Why imitate, and if so, how?", J Econ Theory; memory]
    - Related: the Fermi rule, p = 1 / (1 + exp(-(pi_model - pi_self) / K)). [lit: Traulsen, Pacheco, Nowak 2007 "Pairwise comparison and selection temperature in evolutionary game dynamics", J Theor Biol; memory]
12. Conformist bias (copy the majority more than its share) keeps groups different from each other and makes traits stick. [lit: Boyd & Richerson 1985 "Culture and the Evolutionary Process"; Henrich & Boyd 1998 "The evolution of conformist transmission", Evol & Human Behavior; memory]
13. Prestige bias: people copy high-status individuals in every domain, including ones where the prestigious are not the best. This links status need and copying. [lit: Henrich & Gil-White 2001 "The evolution of prestige", Evol & Human Behavior; memory]
14. Pure copying has a paradox: if everyone copies and nobody learns, nobody tracks change. Some solo learners must exist. [lit: Rogers 1988 "Does biology constrain culture?", Am Anthropologist; memory]
    - In the tournament this is solved by mixing: copy mostly, innovate sometimes.

### D · Utility AI in games

15. Needs-based AI (The Sims and descendants): each need decays, objects "advertise" what need they fill, the agent scores advertisements by need urgency through a response curve, and picks the best (with a random pick among near-ties to avoid robot behaviour). [lit: Zubek 2010 "Needs-based AI", in Game Programming Gems 8; memory. Will Wright / Maxis Sims design is described in GDC talks; details unverified]
16. Infinite Axis Utility System: score = product of "considerations", each a response curve over one input, with a compensation factor so many considerations do not drive scores to zero. Curves (quadratic, logistic) make urgency non-linear. [lit: Dave Mark 2009 "Behavioral Mathematics for Game AI"; Mark & Mark GDC 2013 talk on IAUS; memory. Exact compensation formula: unverified]
    - Lesson: convex urgency (small deficit ignored, big deficit dominates) gives believable days at cost of one power per need.

### E · LLM-agent societies

17. Generative Agents: 25 LLM agents in a sandbox town (Smallville). Memory stream with retrieval by recency, importance and relevance; reflection; planning. Emergent: one agent's party plan spread through the town by talk, with people asking each other. [lit: Park et al. 2023 "Generative Agents: Interactive Simulacra of Human Behavior", UIST, arXiv 2304.03442; memory]
    - Cost: every agent step is an LLM call. Paper reports running 25 agents for two game days was costly; exact figure (unverified).
    - Not fake, but narrow: social facts spread by gossip, not a scarce-resource economy.
18. Project Sid / Altera: Minecraft, 10 to 1000+ agents on a modular "PIANO" architecture. Claims: role specialisation, voting to change rules (tax law), and cultural/religious meme transmission. Preliminary technical report; the 1000-agent numbers come mainly from company posts and press. [lit: Altera.AL 2024 "Project Sid: Many-agent simulations toward AI civilization", arXiv 2411.00114; checked abstract page and secondary coverage]
    - Treat as demonstration, not measurement. Roles were driven by language-prompted identity. Minecraft items are cheap to get, so scarcity is thin. Not peer reviewed (as far as I know).
19. AgentSociety: over 10k LLM agents, about 5 million interactions, about 500 interactions per agent per day, MQTT messaging; case studies on polarisation, inflammatory-message spread, UBI and hurricane shock. Authors say outputs align with five real social experiments. [lit: Piao et al. 2025 "AgentSociety: Large-Scale Simulation of LLM-Driven Generative Agents Advances Understanding of Human Behaviors and Society", arXiv 2502.08691; checked]
    - Compute: a companion paper reports 30,000 agents on 24 A800 GPUs. [lit: Zhang et al. 2025 ACL Industry, "A Parallelized Framework for Simulating Large-Scale LLM Agents with Realistic Environments and Interactions"; checked]
    - Cost lesson: GPU cluster for what our town does on one CPU core.
20. 1,000 real people were interviewed for two hours and then simulated. The agents reproduced their owners' survey answers about as well as the people reproduced their own answers two weeks later (about 85% of that ceiling). [lit: Park et al. 2024 "Generative Agent Simulations of 1,000 People", arXiv 2411.10109; memory, number approx]
    - Shows rich input data matters. We have no real interviews, so the claim does not transfer.
21. LLM agents as "economic agents" show human-like biases and respond to prices and scenarios. [lit: Horton 2023 "Large Language Models as Simulated Economic Agents: Homo silicus", NBER WP 31122; memory]
    - A macro LLM-agent study reports stylised facts (Phillips-curve-like, Okun-like) from LLM agents. [lit: Li et al. 2024 "EconAgent: LLM-empowered agents for simulating macroeconomic activities", ACL; memory, claims unverified]
22. Known weaknesses of LLM societies (what was cheap vs fake):
    - Behaviour comes from the model's training prior, not from incentives in the world. So "emergence" can be a prior echoing back. [lit: general critique across the above; Heyes-style black-box worry; no single source, my synthesis]
    - Runs are non-deterministic, costly, hard to repeat, so no Monte Carlo over seeds. Our M6 needs exactly that.
    - Agents tend to be polite, agreeable and similar. Real conflict, scarcity and inequality are weak. Opinion-dynamics runs show LLM bias toward consensus/truth. [lit: Chuang et al. 2023 "Simulating opinion dynamics with networks of LLM-based agents", arXiv; memory]
    - LLM conventions can show collective bias that no single agent has. [lit: Ashery, Aiello, Baronchelli 2025 "Emergent social conventions and collective bias in LLM populations", Science Advances; memory, year unverified]
    - Cheap part: language, gossip, plausible stories. Expensive part: every decision. Fake part: scarcity and consequences.

### F · What real societies look like (for stylised facts)

23. Small-scale societies have low wealth Gini (hunter-gatherers about 0.25, horticulturalists about 0.27, pastoralists about 0.4, agriculturalists about 0.5; approx). Modern national wealth Ginis are higher, often 0.7 to 0.9. [lit: Borgerhoff Mulder et al. 2009 "Intergenerational wealth transmission and the dynamics of inequality in small-scale societies", Science; memory. National wealth Gini: Credit Suisse / UBS Global Wealth Report, range approx, unverified]
    - Implication: our M5 band (0.35 to 0.7) fits a farming/craft town. A 300-person town above 0.8 is suspect.
24. House size as a wealth proxy: Gini of house floor area rises from low in early farming to high in later states. [lit: Kohler et al. 2017 "Greater post-Neolithic wealth disparities in Eurasia than in North America and Mesoamerica", Nature; memory]
    - Our town builds houses, so house-size Gini is a free, observable inequality measure.
25. Firm sizes follow a heavy tail close to Zipf. [lit: Axtell 2001 "Zipf distribution of U.S. firm sizes", Science; memory]
26. Wealth has an exponential bulk and a Pareto tail. [lit: Dragulescu & Yakovenko 2000 "Statistical mechanics of money", Eur Phys J B; Gabaix 2009 "Power laws in economics and finance", Annual Review of Economics; memory]
27. Intergenerational mobility: US income rank-rank slope about 0.34, much lower in some countries (Denmark about 0.18, approx). Mobility varies by place within a country. The "Great Gatsby curve" links more inequality to less mobility. [lit: Chetty, Hendren, Kline, Saez 2014 "Where is the land of opportunity?", QJE; Corak 2013 "Income inequality, equality of opportunity, and intergenerational mobility", J Econ Perspectives; memory, numbers approx]
28. Network facts: social networks have high clustering, short paths, and homophily on class, age and belief. [lit: Watts & Strogatz 1998 "Collective dynamics of small-world networks", Nature; McPherson, Smith-Lovin & Cook 2001 "Birds of a feather: homophily in social networks", Annual Review of Sociology; memory]
29. Segregation emerges from mild preferences (Schelling); measured by dissimilarity index and its information-theory cousins. [lit: Schelling 1971 "Dynamic models of segregation", J Math Sociology; Duncan & Duncan 1955 "A methodological analysis of segregation indexes", Am Sociological Review; Reardon & Firebaugh 2002 "Measures of multigroup segregation", Sociological Methodology; memory]
30. Cultural diversity under copying: neutral copying with innovation gives power-law trait frequencies (baby names, pottery styles); Axelrod's model gives stable cultural regions. [lit: Bentley, Hahn & Shennan 2004 "Random drift and culture change", Proc R Soc B; Axelrod 1997 "The dissemination of culture", J Conflict Resolution; memory]
    - Gives a null model. A trait that spreads faster than drift predicts is under bias (payoff, prestige, conformity).
31. Wellbeing: needs satisfaction relates to life evaluation; needs are measurable and the link holds worldwide. Life satisfaction is usually measured with a short scale. [lit: Tay & Diener 2011 "Needs and subjective well-being around the world", J Personality and Social Psychology; Diener et al. 1985 SWLS; memory]

---

## 2 · What to take

### 2.1 Per-person decision loop

Three clocks keep cost low:
- Fast tick (default 1 week; see section 4): pick an activity.
- Slow tick (1 year): review role, imitate, update norms.
- Event: only on a shock (hunger crisis, death, birth, move).

**State per person**
- Needs n[k] in [0,1], 1 = satisfied. k = food, shelter, warmth, rest, belonging, status, curiosity.
- Role r (a recipe set / trade). Stock of goods. Friends list (kin, neighbours, coworkers; capped about 15-30).
- Learned gains g[j][k] for each option j (what the option has given for need k, per unit time).
- Propensity q[r] per role. Aspiration A. Social weight s in [0,1]. Risk/thrift trait.

**Step 1 · Needs decay**
- n[k] = max(0, n[k] - d[k] * dt) for each k.
- Parameters (per day): food d = 0.05 (empty in about 20 days with no eating), warmth d depends on season and shelter, rest d = 0.1 then refilled by sleep, belonging d = 0.01, status d = 0.005, curiosity d = 0.01, shelter d = 0 (set by house quality).
- Heterogeneity: multiply d[k] by lognormal(0, 0.2) per person.

**Step 2 · Urgency**
- deficit u[k] = 1 - n[k].
- urgency w[k] = u[k]^gamma, gamma = 2 (convex). Weights per person: w[k] *= wt[k], wt drawn near 1 with spread 0.3 (taste).
- Survival floor: if food or warmth n < 0.15, w for that need is multiplied by 4 (panic).

**Step 3 · Options**
- Menu of J about 6-10 per person per tick: eat from stock, work at my role, gather, buy, trade with a friend, give a gift, rest, socialise, build or repair, explore/learn.
- Only options feasible now (stock, tools, a partner present, daylight/season).

**Step 4 · Score**
- S[j] = SUM over k of w[k] * min(g[j][k], u[k]) - c[j] - risk * v[j]
- min(g, u) is satiation: no credit past full.
- c[j] = effort and time cost (in fatigue units, 0.02-0.3). v[j] = outcome variance; risk trait 0-1.
- Alternative, IAUS style: S[j] = PRODUCT of response curves with compensation. Take it only if additive scoring produces visibly bad days.

**Step 5 · Choose (satisficing plus noise)**
- Go through options in the person's habit order (last chosen first). Take the first with S >= A. If none, take argmax of S[j] + noise.
- noise = uniform(-sigma, sigma), sigma = 0.1 (random utility; same effect as logit without exp).
- With probability eps = 0.03 pick a random feasible option (exploration).
- Aspiration: A = A + alpha_A * (S_realised - A), alpha_A = 0.1. Raised a little when things are going well, falls in hardship.

**Step 6 · Learn from own result**
- Observed need change o[k] for the chosen option j.
- Delta rule: g[j][k] = g[j][k] + alpha * (o[k] - g[j][k]), alpha = 0.2 (about 5-decision memory).
- Role propensity (yearly, Roth-Erev): payoff P = mean realised utility of last year (sum of w*dn, not money). Then for each role r:
  q[r] = (1 - phi) * q[r] + (r == chosen ? P * (1 - eps_R) : P * eps_R / (R - 1))
  - phi = 0.1 forgetting, eps_R = 0.1.
  - P must be shifted to be non-negative.
- Optional EWA delta step: update unchosen roles by delta * what a neighbour in that role got (delta = 0.5). This is the copy step below doing the same job.

**Step 7 · Copy (yearly, plus event-triggered)**
- Trigger: dissatisfied (mean n over year < A_year), or novelty (curiosity high), or role shock. Else with prob 0.1 anyway.
- Pick m = 3-5 models from: friends (kin weight 2), neighbours/coworkers, one prestige-weighted stranger.
- Observed payoff of a model = what is visible: house size, clothing, food seen, stock on display, plus noise N(0, sigma_obs = 0.15 of scale). Never read private ledgers. This is how status signalling arises.
- Proportional imitation: for the best-looking model M:
  p_switch = s * max(0, (V_M - V_self) / Vmax) with V_M observed, s the person's social weight.
- Prestige bias: weight model by status rank: V_M *= (1 + b * prestige_M), b = 0.3.
- Conformity for norms (price habit, festival day, greeting, belief): adopt trait x with prob sigmoid(theta * (f_x - 0.5)) where f_x is the share of the m sampled contacts holding x, theta = 3.
- Copy what? Role, recipe, price norm, medium-of-exchange acceptance, festival day, belief tag. Copy the rule with small error: mutation mu = 0.01 per copied trait; with probability of innovation rising with curiosity need.
- Copy fails at times: required tools or skills missing, cost of switching (lose 0.2-0.5 year of output). This stops random role flapping.

**Step 8 · Update bonds**
- Belonging need refills from time spent with friends. Reciprocity memory: each tie holds a running balance of favours; people prefer partners with balance near zero or positive.
- Tie decay if unused. Homophily weight h when forming new ties: P(tie) ~ base * (1 + h * similarity), h = 1.

All parameters are per-person draws with spread, set once from the seed. None encode a trade, price, currency or festival.

### 2.2 Measurement table

N = people. Cost = per call at N = 300; scale about N log N or less. All run once per sim year on a snapshot, never inside the tick.

| Metric | Formula | What it tells us | Cost |
|---|---|---|---|
| Wealth Gini | G = (2 * SUM(i * x_i) / (N * SUM x)) - (N + 1) / N, x sorted ascending, net worth floored at 0 | overall inequality | sort, about 30 us |
| Debt share | share with net worth < 0, mean debt | stress; Gini breaks with negatives, so report separately | O(N) |
| Palma ratio | share of top 10% / share of bottom 40% | tails; Gini hides the tails | same sort |
| Top shares | top 1%, 10% shares (top 3 and 30 people at N = 300) | elite concentration | same sort |
| Lorenz curve | cumulative share at 20 points | picture for the sheet | same sort |
| Tail index | Hill estimator on top 10%: alpha = 1 / mean(ln(x_i / x_k)) | heavy tail yes/no (alpha 1-3 fits real wealth and firms) | O(N) |
| House-size Gini | same Gini on built floor area | observable inequality, archaeology-comparable | O(N) |
| Firm size distribution | sizes of employer groups; tail index and top-firm share | M5 firm facts; need at least 15 firms for any slope, so report top share and max/median otherwise | O(F) |
| Rank-rank slope | OLS slope of child adult wealth/income percentile on parent percentile (age-matched) | mobility; 0 = free, 1 = frozen | O(N), needs 100+ parent-child pairs |
| Transition matrix | 5x5 quintile parent to child; P[q][q'] | where people end up; bottom-stay and top-stay shares | O(N) |
| Shorrocks mobility | (K - trace(P)) / (K - 1) | one-number mobility | O(K) |
| Within-life mobility | rank change of same person at 25 vs 55 | luck vs path | O(N) |
| Clustering | mean over nodes of (triangles / possible pairs) on friend graph | small-world / tight groups | O(N * deg^2) about 100 us |
| Path length | BFS from 30 sampled nodes, mean distance | reach of information | about 200 us |
| Degree distribution | histogram, max degree | hubs | O(N) |
| Assortativity | Newman r on class, trade, belief, age (categorical: r = (sum e_ii - sum a_i b_i) / (1 - sum a_i b_i)) | homophily; class-marriage rate is the family version | O(E) |
| Coleman homophily | H = (h - w) / (1 - w), h = same-group tie share, w = group share | group preference net of group size | O(E) |
| Segregation (dissimilarity) | D = 0.5 * SUM abs(a_i / A - b_i / B) over tiles/streets for two classes | spatial separation of rich and poor | O(tiles) |
| Info-theory segregation | H = 1 - (mean tile entropy / town entropy) | multigroup version | O(tiles * groups) |
| Cultural diversity | Shannon H = -SUM p ln p over trait values; effective number = exp(H); Simpson 1 - SUM p^2 | how many norms/beliefs live | O(N) |
| Between-group divergence | F_ST-style: 1 - (within-street diversity / town diversity) | norms differ by neighbourhood, i.e. real culture | O(N) |
| Trait spread | share holding trait vs year; time from 10% to 90% | M7 institutions; S-curve = bias, drift = neutral | O(N) |
| Neutral-test | compare trait frequency to drift expectation (copy with no bias) | bias or not | MC |
| Wellbeing | mean over need k of n[k], year average; also min-need; share with any need < 0.2 | life quality | O(N * 7) |
| Wellbeing inequality | Gini or Atkinson on wellbeing | fairness beyond money | sort |
| Loneliness | share with belonging < 0.25 for more than 6 months | social health | O(N) |
| Life story score | life-time mean wellbeing, rank changes, crises, role changes | picks stories to tell | O(N) |
| Consumption smoothing | var(delta ln c) / var(delta ln y) per person, below 1 = smoothing | M5 stylised fact | O(N) |
| Trade locality | share of trade volume inside town (and within street/neighbourhood) | M5 "most trade local" | counter |
| Price volatility | sd and kurtosis of monthly log price change | market realism | O(T) |
| Household/family | marriage across class, fertility by class, kin network size | family outcomes | O(N) |

---

## 3 · What to avoid

- Per-person LLM calls: not in budget (M8) and not repeatable. Use LLM later only to narrate decisions already made. [lit: findings 17-22]
- Hand-set emergent outputs. Do not seed a price, a currency, a festival, or a "specialisation bonus". The first two Sugarscape lessons: keep rules about bodies and land, not about outcomes.
- One universal mind that also differs by regime. Keep the mind identical across regimes or M6 differences are the mind's fault.
- Pure copying with no innovation (Rogers paradox, finding 14). Always keep solo learning and mutation, mu >= 0.005.
- Copying private information. People see houses, clothes, stalls, not ledgers. Otherwise inequality and status are unrealistically transparent.
- Exact optimisation (argmax over a long plan). Bounded rationality is the realism and the speed.
- Gini on net worth with debt: it can exceed 1. Floor at 0 and report debt on its own.
- One seed per regime. Real claims need paired seeds (same seed, different regime) and Monte Carlo.
- Reading "emergent" from LLM societies as proof. Much of it is the model's prior (finding 22).
- Money-only wellbeing. Money is a means; keep the needs as the outcome.
- Metrics on tiny groups: clustering and tail index at N = 300 are noisy. Use bootstrap bands, say "unsupported" when counts are below thresholds (firms below 15, parent-child pairs below 100).
- Letting measurement code feed back into choices. Metrics read only, run on snapshots.

---

## 4 · Cheapest version that fits 300 people / 3 s

### 4.1 Budget

- 300 people x 60 years x 365 days = 6.57 M agent-days.
- Today's whole town: about 0.47 s. Headroom to 3 s: about 2.5 s for all new work.
- Rule: minds get at most about 1.0-1.2 s; markets, goods decay, building and metrics get the rest.
- Daily ticks: 3 s / 6.57 M = about 450 ns per agent-day for everything. Too tight.
- Weekly ticks: 936k agent-ticks. 1.1 s / 936k = about 1.2 us per agent-tick for the mind. Fits.
- At 3,000 people: 9.4 M agent-ticks at weekly step. Use monthly ticks (about 2.2 M agent-ticks, 0.5 us each) or only update agents whose needs cross a threshold.

### 4.2 Design

- Typed arrays (Float32Array): needs[N][7], gains[N][J][7], propensity[N][R]. No objects in the hot loop.
- Fast tick = week. Needs decay are multiplied by 7. Actions have durations in weeks, or in "slots" (3 per week).
- Event-driven skipping: a person whose best option score is far above threshold and has a multi-week job (farming season, building) does not rescore until the job ends or a need falls below 0.3.
- Options J <= 8, K = 7 needs: scoring = 56 multiply-adds plus a few branches. In JS about 100-200 ns.
- Satisficing early exit: most ticks stop after 1-3 options, so average cost about 50-100 ns.
- Noise: precomputed table of 4096 uniform values, indexed by a seeded counter (deterministic, no Math.random).
- Copying: yearly. 300 x 60 = 18,000 copy events, each m = 4 lookups. Under 5 ms total.
- Roth-Erev role update: yearly, R about 10-20 roles. Under 5 ms total.
- Friend graph: array of fixed-size neighbour lists (cap 20). Updated once a year. Under 20 ms total.
- Metrics: once per year, 60 snapshots, about 1-2 ms each. Under 0.12 s total. Run in the test harness, not in the browser load, unless the sheet needs it.

### 4.3 Cost estimate (estimates, not measured)

| Part | Per agent-day (weekly tick) | Per run, 300 x 60 y |
|---|---|---|
| Needs decay (7 values) | about 5 ns | about 33 ms |
| Option scoring with early exit | about 15-30 ns | about 0.1-0.2 s |
| Choice, noise, aspiration update | about 5 ns | about 33 ms |
| Delta-rule gain update | about 5 ns | about 33 ms |
| Yearly copy and Roth-Erev | about 1 ns (amortised) | about 10 ms |
| Friend upkeep, belonging | about 3 ns | about 20 ms |
| Mind total | about 35-50 ns | about 0.25-0.35 s |
| Metrics, 60 snapshots | negligible | about 0.1 s |
| Slack for markets, goods, building (other files) | | about 2 s |

- The above assumes a weekly tick (1/7 of days are computed) so per-agent-day is the amortised figure.
- If scoring costs 5x more than estimated, mind total is still under 1.8 s.
- Risk: market clearing and goods bookkeeping (R1, R2) may cost more than the minds. Measure them first.
- At 3k people: about 3 s only with monthly ticks or event-driven skipping. Plan that from the start.

---

## 5 · Mapping to M5, M6, M9

### M5 · Stylised facts (default regime, 8 of 10 seeds)

| Fact | Metric from section 2 | Check |
|---|---|---|
| Wealth Gini 0.35-0.7 | Wealth Gini (net worth floored) | in band. Note: small-scale societies are 0.25-0.5 and states 0.7-0.9 (finding 23). A town of farmers and crafts at 0.4-0.6 is plausible. Above 0.7 means something is wrong |
| Heavy-tailed firms | top-firm share, max / median, Hill tail index when 15+ firms | report "unsupported" when too few firms |
| Most trade local | trade locality share | above 0.5 inside town |
| Consumption smoother than income | var(delta ln c) / var(delta ln y) < 1 | needs savings or sharing to emerge |
| Wealth tail | Hill alpha on top 10% in about 1-3 | fits findings 25-26 |
| Mobility | rank-rank slope in 0.15-0.6 (real range is wide) | too low = no inheritance, too high = caste |
| Network | clustering well above random, short paths | small-world signal |

Uncertainty: M5 band was set before this note. Finding 23 suggests a 300-person town could sit nearer 0.3-0.5. I would keep the band but add a warning line, not shrink it.

### M6 · Regime separability

- Use paired seeds: the same 10 seeds under each regime; test the per-seed difference, not overlapping group CIs. Paired CIs are tighter.
- Hold the mind fixed across regimes (section 3).
- Outcome metrics: Gini, house-building time, waste (M6 list). Add Palma, rank-rank slope, wellbeing, segregation and cultural entropy as extra axes.
- Report effect size (difference / pooled sd) next to the CI. Say which pairs separate on which metrics.
- Bootstrap bands for each metric (500 resamples of the people in a run, plus MC over seeds).
- N = 300 gives wide bands on mobility and clustering. Expect these to separate regimes less than Gini and house time.
- Risk: separability may come from regime-specific parameters, not mechanism. Log a regime-control check: if a regime with no differing rules (null regime) is run twice with different seed streams, CIs must overlap on every metric.

### M9 · Owner reads it as a living town

- Sheet per regime uses: Lorenz curve, mobility transition matrix, friend graph colour-coded by class/trade, segregation map by street, culture bars (trait share over time), wellbeing over life for 5 people.
- Life stories: pick people by story score (largest rank rise/fall, crisis then recovery, role switch, long marriage, early death). Narrate from the event log: need crossings, role changes, copied traits ("copied the potter next door"), houses built.
- A living town needs visible need-driven routine (eat, work, rest, meet), disagreement across households, and change over years. The decision loop gives the first two. The copy loop and aspiration give the third.
- Owner's rule: show real renders, not scores. Metrics here are for the harness; the sheet shows pictures.

---

## 6 · Open questions and uncertainty

- Parameter values in section 2 are starting points from the tradition, not fitted. Fit order: need decay (so people just survive), then option costs, then aspiration and copy rates.
- I did not re-open Simon, Gigerenzer, Camerer-Ho, Chetty, Borgerhoff Mulder, Kohler, Axtell. Numbers from them are approximate.
- Project Sid details (agent counts, role claims) come from the abstract page and press. Read the paper before quoting them.
- The Ashery et al. year/venue and the Li et al. EconAgent claims need a check before use.
- Whether additive scoring or multiplicative (IAUS) curves give better days is an experiment, not a literature answer.
- The weekly vs monthly tick decision needs a measurement of the real market and goods cost (R1, R2) first.
