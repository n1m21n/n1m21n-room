# R4 · Regimes to test

Question: which economic systems are worth A/B testing in the town, and what does research say each does to inequality, mobility, family and wellbeing?
Parent: `../08-economy-first-principles.md` (sections 1-7, metric M6).
Written 2026-12-05.

Evidence flags used below:
- **[chk]** = I confirmed the headline via web search this session (abstract level, not full text).
- **[mem]** = from memory of the literature, not re-checked. Treat numbers as unverified; the author and title are what I am sure of.
- No effect size is quoted unless marked [chk].

---

## 1 · Findings

### A. Cash transfers and UBI (the "transfer overlay")

1. Kenya GiveDirectly, general-equilibrium study: one-off transfers of about USD 1000 to 10,500+ households in 653 villages. Consumption and assets rose, local inflation was tiny (about 0.1%), labour supply barely moved, and the local multiplier was about 2.5 in the published version. [chk] [lit: Egger, Haushofer, Miguel, Niehaus, Walker 2022, "General Equilibrium Effects of Cash Transfers: Experimental Evidence from Kenya", Econometrica 90(6)]
   - Sim lesson: a transfer into a town with slack capacity multiplies. A town with no slack will show prices rising instead. Both outcomes must be possible.
2. Kenya, short-term effects on recipients: better psychological wellbeing, more assets, more food security. Companion work reports lower life satisfaction among non-recipient neighbours (envy). The envy part is [mem]. [lit: Haushofer & Shapiro 2016, "The Short-Term Impact of Unconditional Cash Transfers to the Poor", QJE; and Haushofer, Reisinger, Shapiro, "Your gain is my pain", working paper]
3. Finland 2017-18: 2,000 unemployed people got EUR 560/month. Small employment gain (confounded by other policy changes) and clearly better self-reported wellbeing and trust. [chk, secondary summary] [lit: Kela 2020, Finnish basic income experiment final report]
4. Stockton SEED: USD 500/month to 125 people. First-year report: more full-time work (one source says +12 points) and better mental health. Small, privately funded, advocate-run, so treat as weak. [chk] [lit: West et al 2021, SEED preliminary analysis, via CBS/KQED coverage]
5. Madhya Pradesh pilot (SEWA, about 6,000 people in 9 villages, 12-18 months): reported better food security, school attendance for girls, productive investment. The report is by advocates and amounts differ between sources, so check the book before quoting numbers. [chk] [lit: Davala, Jhabvala, Mehta, Standing 2015, "Basic Income: A Transformative Policy for India", Bloomsbury]
6. Across many cash programmes, no robust fall in work effort. [mem] [lit: Banerjee, Hanna, Kreindler, Olken 2017, "Debunking the Stereotype of the Lazy Welfare Recipient", World Bank Research Observer]
7. Family effects of income: Cherokee casino per-capita payments raised children's schooling and lowered later offending. [mem] [lit: Akee, Copeland, Keeler, Angold, Costello 2010, AEJ Applied, "Parents' Incomes and Children's Outcomes"]
   - Counter-signal: 1970s negative-income-tax experiments (SIME/DIME) found more marital dissolution, later contested. [mem] [lit: Hannan, Tuma, Groeneveld 1977/1980; re-analyses disagree]
   - Mincome (Manitoba): fewer hospital visits, teens stayed in school longer. [mem] [lit: Forget 2011, Canadian Public Policy]

### B. Credit, microfinance, graduation

8. Microfinance RCT, Hyderabad: take-up rose 8.4 points; more business investment and durable spending, less "temptation" spending; no significant effect on consumption, health, education or women's empowerment. Gains faded as controls got access. [chk] [lit: Banerjee, Duflo, Glennerster, Kinnan 2015, "The Miracle of Microfinance?", AEJ Applied 7(1)]
9. Six microcredit RCTs agree: modest, not transformative. [mem] [lit: Banerjee, Karlan, Zinman 2015, "Six Randomized Evaluations of Microcredit", AEJ Applied]
10. The "graduation" bundle (asset + training + cash + coaching) gave lasting gains for the very poor in six countries. Bundles beat plain credit. [mem] [lit: Banerjee, Duflo et al 2015, "A multifaceted program causes lasting progress for the very poor", Science]
    - Sim lesson: credit alone does not lift the bottom; an asset (a plot, tools, materials) does.

### C. Community currencies, ledgers, money

11. Mutual-credit systems (LETS, Sardex, WIR) are real but narrow. LETS serves individuals, Sardex and WIR serve small firms. [chk] [lit: Nesta, "More than money" literature review; ETH/Nethood 2010 Sardex paper]
    - WIR credit moved counter-cyclically to the Swiss business cycle (stabiliser). [mem] [lit: Stodder 2009, "Complementary credit networks and macroeconomic stability: Switzerland's wir banking system", JEBO]
    - Brixton pound: I found no rigorous evaluation. [chk, negative result] Do not cite effects.
    - Time banks: no strong evidence found this pass; skip as separate regime.
12. "Money is memory": credit and money do the same job when everyone can see everyone's record. With anonymous or untraceable people, a durable token is needed. [mem] [lit: Kocherlakota 1998, "Money is memory", J. Economic Theory]
13. Lab evidence: a medium of exchange appears for storable, divisible, widely wanted goods, and money raises trust among strangers. [mem] [lit: Brown 1996, JEDC; Camera, Casari, Bigoni 2013, "Money and trust among strangers", PNAS]
14. Market institutions alone give near-efficient allocation even with random "zero-intelligence" traders. [mem] [lit: Gode & Sunder 1993, "Allocative efficiency of markets with zero-intelligence traders", JPE]
    - Sim lesson: efficiency differences between regimes should come from the rule, not the cleverness of agents.

### D. Gift, sharing, kinship economies

15. Food sharing in small societies works as risk pooling plus tolerated scrounging. [mem] [lit: Gurven 2004, "To give and to give not", Behavioral and Brain Sciences; Kaplan & Hill 1985, Ache food sharing]
    - Reciprocity vs "demand sharing": the asker has a claim. [mem] [lit: Peterson 1993, Current Anthropology]
16. Reciprocal exchange is self-sustaining when many others use it, and large markets can destroy it. [chk] [lit: Kranton 1996, "Reciprocal Exchange: A Self-Sustaining System", AER 86(4)]
    - Sim lesson: gift and market regimes can be tipping systems. Tipping is a real outcome, not a bug.
17. Egalitarian foragers keep equality by active levelling (mocking, shaming, ostracism of boasters). [mem] [lit: Boehm 1999, "Hierarchy in the Forest"]
18. Wealth inequality grows with farming and storable, heritable wealth. House-size Gini was higher in post-Neolithic Eurasia than in the Americas. [mem] [lit: Kohler et al 2017, Nature, "Greater post-Neolithic wealth disparities in Eurasia than in North America and Mesoamerica"]
    - Sim lesson: house size is a measurable wealth proxy in the sim too. This is the archaeologist's Gini.

### E. Commons

19. Commons can last centuries under rules: clear boundaries, local rules, monitoring, graduated fines, cheap conflict resolution. Cases: Swiss alpine meadows (Torbel), Japanese commons, Spanish irrigation. [mem] [lit: Ostrom 1990, "Governing the Commons"; Netting 1981, "Balancing on an Alp"; Cox, Arnold, Villamayor-Tomas 2010, "A review of design principles for community-based natural resource management", Ecology & Society]
20. Lab: communication and costly punishment lift cooperation; punishment alone, without agreement, can backfire. [mem] [lit: Ostrom, Walker, Gardner 1992, "Covenants with and without a sword", APSR; Fehr & Gachter 2000, AER]
21. Agent-based commons studies exist and use lab-calibrated agents. [mem] [lit: Janssen, Holahan, Lee, Ostrom 2010, "Lab experiments for the study of social-ecological systems", Science]

### F. Planning, firms, systems

22. Planned economies suffer soft budget constraints: losing firms are bailed out, so they hoard inputs and over-ask. Result: chronic shortage and queues, not just inefficiency. [mem] [lit: Kornai 1986, "The Soft Budget Constraint", Kyklos 39; Kornai 1980, "Economics of Shortage"]
    - Hayek's knowledge problem: planners lack local information. [mem] [lit: Hayek 1945, "The Use of Knowledge in Society", AER]
23. Soviet income inequality was lower than in market economies, with large non-money privileges for elites. Exact Gini values unchecked. [mem] [lit: Atkinson & Micklewright 1992, "Economic Transformation in Eastern Europe and the Former Soviet Union"]
    - China 1958-61: planned procurement plus information failure helped cause the famine. [mem] [lit: Meng, Qian, Yared 2015, "The Institutional Causes of China's Great Famine", REStud]
24. Worker cooperatives: survival at least as good as conventional firms, productivity similar or higher, pay compressed, more employment stability in downturns. Mondragon is special (federation, bank, 40% of workforce are members). Satisfaction results are mixed (Eroski). [chk partial] [lit: IZA DP 5711 on Eroski; Perotin 2006, J. Comparative Economics, "Entry, exit and the business cycle"; Dow 2003, "Governing the Firm"; Bradley & Gelb 1983, "Cooperation at Work: The Mondragon Experience"]

### G. Land, tax, interest

25. Land reform: tenancy reform raised productivity in West Bengal. [mem] Landlord-system districts did worse on investment and productivity in India. [chk] Reform effects fade with time. [chk] [lit: Banerjee, Gertler, Ghatak 2002, "Empowerment and efficiency", JPE; Banerjee & Iyer 2005, "History, Institutions and Economic Performance", AER; Besley & Burgess 2000, QJE (numbers not verified)]
26. Wealth tax: strong avoidance. Denmark elasticity of taxable wealth to net return is about 0.8-1.2; Switzerland shows sizable evasion; Catalonia lost revenue after reintroduction. Top evasion in Scandinavia is about 25% of tax owed. [chk, abstract level] [lit: Jakobsen, Jakobsen, Kleven, Zucman 2020, QJE; Brulhart, Gruber, Krapf, Schmidheiny 2022; Alstadsaeter, Johannesen, Zucman 2019]
    - Sim lesson: a wealth tax is only as good as the sim's ability to hide wealth. If wealth is fully visible (houses, stock), the tax works perfectly and the result is a tautology. Include a hide-wealth action or skip.
27. Interest-free (Islamic) finance: profit-sharing instead of interest; evidence on stability and efficiency is mixed. Zakat is a flat wealth levy for the poor. [mem] [lit: Kuran 2004, "Islam and Mammon"; Beck, Demirguc-Kunt, Merrouche 2013, J. Banking & Finance]

### H. Models and measurement

28. Agent-based wealth models give skewed distributions with simple rules. Sugarscape yields long-tailed wealth. The yard-sale exchange model drifts to condensation (one agent holds nearly all) unless redistribution or a risk cap exists. Higher transfer or protection lowers Gini. [chk, abstract level] [lit: Epstein & Axtell 1996, "Growing Artificial Societies"; Boghosian et al 2017+ yard-sale papers; arXiv 2508.06666 and 2508.06650]
29. Macro ABM comparisons of fiscal and credit regimes exist. [mem] [lit: Dosi, Fagiolo, Napoletano, Roventini, Treibich 2015, "Fiscal and monetary policies in complex evolving economies", JEDC (title approximate, check before citing)]
30. Mobility tracks neighbourhood structure: segregation, income inequality, family structure and cross-class friendships ("economic connectedness"). [mem] [lit: Chetty, Hendren, Kline, Saez 2014, QJE, "Where is the land of opportunity?"; Chetty et al 2022, Nature, "Social capital I"]
    - Sim lesson: clustering and mobility must be measured together, with cross-class ties as one metric.

---

## 2 · What to take

Eight regimes. Rules are the least each needs. "Dir." = expected direction versus the commodity-money baseline, as a hypothesis, not a result.

### 2a · Rules

| # | Regime | Minimal rule in the sim |
|---|---|---|
| R1 | Barter | Trades only swap goods one-for-one, need both sides to want the other's good, and have a search cost. No store of value except goods that decay. |
| R2 | Commodity money | One durable, divisible good (e.g. grain or salt) is accepted by all in trade. Others cannot be forced to accept it. Money decays or is stolen at a small rate. |
| R3 | Ledger currency | Integer balances per person, a central record, optional credit limit and interest rate. Sum of balances conserved (extends current `insideMoney`). |
| R3b | Mutual credit (LETS / Sardex) | Same ledger, zero-sum, no interest, per-person credit limit. Variant of R3 with one parameter set. |
| R4 | Gift and sharing | No price. A person gives to anyone in need in their circle; each person keeps a memory of who gave. Takers who never give get shamed (lower share next time). |
| R5 | Commons | Raw sources (grove, clay, water) are shared; each period has a harvest quota; a monitoring chance and fine for over-take. |
| R6 | Planned allocation | A planner assigns inputs and sets output quotas each year from last year's reports. Firms that lose are refilled (soft budget). Households get rations. |
| R7 | Transfer overlay (UBI + tax) | On any of R2/R3: every adult gets a flat payment each month, funded by a flat wealth or income tax. Parameter, not a new world. |
| R8 | Worker co-op | Firms split output equally by hours worked; members vote on hires. Tested against profit-owner firms. |

### 2b · Expected effects

| Regime | Gini | Mobility | House-building | Waste | Clustering | Family | Wellbeing | Best-evidenced effect |
|---|---|---|---|---|---|---|---|---|
| R1 Barter | Higher variance, wealth tied to being a useful trader (Findings 12-14) | Lower: hard to save | Slower: materials need matching trades (13, 14) | Higher spoilage, no store of value (13) | Strong local clusters of repeat partners (16) | More kin trade (15, 16) | Unknown | Lab: money beats barter for trust and efficiency (13) |
| R2 Commodity money | Moderate, long tail from savings and inheritance (18, 28) | Moderate | Fast once savings pool | Moderate | Weaker local ties (16) | Inheritance matters more | Unknown | Lab: money emerges for storable, divisible goods (13) |
| R3 Ledger | Higher if credit is by wealth, lower with limits (8-10, 12) | Higher if credit reaches the poor with assets (10); modest otherwise (8, 9) | Fastest: credit lets labour and materials pool (inference) | Lower waste of idle stock | Mixed | Mixed | Debt stress: no direct evidence this pass | Microcredit RCTs: modest gains, no transformation (8, 9) |
| R3b Mutual credit | Lower than R3, bounded by limits (11) | Moderate | Slower than R3, faster than R1 (inference) | Low | Strong local clusters (11) | Neutral | Unknown | WIR counter-cyclical effect (11, Stodder 2009) [mem]; effect on equality not shown |
| R4 Gift | Lowest of the voluntary regimes, if levelling norm active (15, 17) | Low: no accumulation to climb | Slow and communal: house raisings, labour pooling | Low: surplus is shared or spoiled | Tight kin and band clusters (15) | Strong kin ties, cross-family obligation | Risk pooling helps (15); envy and levelling cost status seekers (17) | Food-sharing as risk pooling (15) |
| R5 Commons | Lower on resource wealth, no effect on made goods (19) | Moderate | Depends on materials rule | Lower over-extraction if monitored; collapse if not (19, 20) | Moderate: users of the same source meet | Unknown | Unknown | Ostrom cases and lab (19, 20) |
| R6 Plan | Low money Gini, high privilege Gini (23) | Low except via party-like roles (inference) | Slow, queue-driven (22) | High: hoarding, mismatch, unsold stock (22) | Workplace clusters | Housing allocated by status | Hunger shocks in worst cases (23) | Soft budget constraint and shortage (22) |
| R7 Transfer overlay | Lower, scale depends on tax (28, 1) | Higher for the poor with assets (10) | Faster for low-wealth households (inference) | Neutral | Neutral | Kids do better (7); marriage results contested (7) | Higher for recipients (2-4); envy of non-recipients [mem] (2) | Recipient wellbeing and no work drop (1-3, 6) |
| R8 Co-op | Lower within firm, little change across town (24) | Moderate | Neutral | Neutral | Workplace clusters | Unknown | Mixed: pay compressed, satisfaction not clearly higher (24) | Survival and pay compression (24) |

### 2c · Where the evidence is strongest

| Effect | Strength | Why |
|---|---|---|
| Cash transfers to recipients' consumption and wellbeing (R7) | Strongest, RCTs | Findings 1-6 |
| Microcredit does not transform outcomes (R3) | Strong, six RCTs | Findings 8-9 |
| Money helps trust and trade among strangers (R2/R3) | Strong in lab | Finding 13 |
| Commons survive under rules (R5) | Strong, many cases, but not randomised | Findings 19-20 |
| Soft budget constraint creates shortage (R6) | Strong theory plus historical record | Finding 22 |
| Gift economy effects on Gini and mobility | Weakest: ethnography, no counterfactual | Findings 15-18 |
| Co-op effects on town-wide Gini | Weak | Finding 24 |
| Any claim about family outcomes | Weak, contested | Finding 7 |

---

## 3 · What to avoid

| Avoid | Why |
|---|---|
| Land reform as its own regime | Cannot be separated from the base physics: who owns plots is already a world rule. Use as a starting-condition knob (equal vs skewed plots) on R2/R3. |
| Wealth tax as a regime | Only works if wealth can be hidden. Visible wealth makes the tax perfect by construction. Fold into R7 with a hide-wealth leak, or drop. |
| Interest-free finance as its own regime | R3 with interest 0 and profit-sharing is a parameter of R3, not a world. Test as R3 with r = 0. |
| "Communism vs capitalism" labelled worlds | Strawmen. Name each by its rule (R4, R6, R8), never by ideology. |
| Brixton pound, time banks as regimes | No outcome evidence found; they are R3b with a local scope. |
| Self-chosen as an A/B arm | It is the target of H1, not a rule set. Run it, but compare it to the others as a result, not as a prior. |
| Planned allocation with a perfect planner | A strawman. R6 only tests if the planner has stale, noisy reports and soft budgets (22). |
| Gini on money only | Barter and gift worlds have little money. Measure wealth as goods + house value + tools + claims. |
| Reading wellbeing from cash alone | The cash RCTs measure self-report. The sim must define wellbeing from needs met, stress and belonging, then state it. |
| Effect sizes copied from RCTs | The RCT populations are poor, rural and short-term. Use signs and orders of magnitude only. |

---

## 4 · Cheapest version for 300 people, 3 s

One shared exchange layer with swappable rules. Do not build 8 separate economies.

| Layer | Cost design |
|---|---|
| Trade step | Each person meets k = 3-5 partners per tick, picked from kin, neighbours and a few random. About 300 x 5 = 1,500 meetings per tick. |
| Settlement hook | One function `settle(a, b, offerA, offerB)`; regime sets what counts as an acceptable return: swap goods (R1), money good (R2), ledger entry (R3/R3b), memory entry (R4). |
| Credit | Integer balance plus a limit per person. Limit = 0 gives pure cash; larger limit gives credit. Interest is one number. |
| Gift memory | Ring buffer of last 8 gifts per person: who gave, who took. Shame score = takes minus gives. |
| Commons | One quota per source per year, one monitor chance, one fine. No patrols as agents. |
| Plan | One yearly pass: sum reports, set quotas, hand out inputs. Soft budget = firms do not close. |
| Transfer overlay | One yearly pass: tax rate on wealth (visible part only), equal payment out. |
| Co-op | One flag on a firm: equal split instead of owner profit. |
| Time | Tick = 1 month; 60 years = 720 ticks. Budget 3 s / 720 = about 4 ms per tick, so about 2.5 microseconds per meeting. Keep partner sets cached and integer-only. |
| Monte Carlo | 7 regimes x 30 seeds x about 3 s = about 10 min single-thread; 4 workers about 3 min. Fits an overnight or lunch job. |
| Outputs | Gini of wealth (goods + house + tools), Gini of house size (as in Kohler 2017), build time, waste mass, cross-class tie share, marriage across class, child path, needs-met score. All integer arrays, saved per seed. |

Do first: R1, R2, R3 and R7 (share the same trade code). Then R4, R5, R6, R8.

---

## 5 · Mapping to metric M6

M6: at least 3 regimes with MC confidence intervals that do not overlap on at least 2 of Gini, house-building and waste.

### Predictions (hypotheses, not results)

| Measure | Likely separable pair | Why |
|---|---|---|
| Gini | R6 (plan) and R4 (gift) low versus R2/R3 high | Rations and levelling compress; savings and credit stretch (15, 17, 23, 28). Risk: R6 low Gini can be a tautology of equal rations; report privilege Gini beside it. |
| House-building time | R3 (ledger) fast versus R1 (barter) slow versus R6 (plan) slow | Pooling inputs needs a medium or credit (12-14); queues slow plan (22). |
| Waste | R6 high versus R5/R4 low versus R1 high | Hoarding and mismatch in plan (22); spoilage in barter (inference); monitored commons and sharing reuse (15, 19). |

### Triple most likely to pass M6

| Regime | Gini | House-building | Waste |
|---|---|---|---|
| R3 Ledger | high | fast | medium |
| R4 Gift | low | slow | low |
| R6 Plan | low-middle (privilege Gini high) | slow | high |

- R3 vs R4 separate on Gini and likely building.
- R4 vs R6 separate on waste.
- R3 vs R6 separate on building and waste.
- R1 vs R2 may overlap on Gini; do not rely on that pair.

### How to run it

- 30 seeds per regime. Report mean and 95% bootstrap interval on the seed means.
- Same seed means the same land, people and kin tree across regimes. Pair the seeds and also report the paired difference with its interval. This is tighter than comparing two unpaired intervals.
- Pass rule per measure: intervals of the two regimes do not overlap.
- Pre-register which triple is tested and which measures, to avoid picking after the fact.
- Guard against tautology: if a result follows from a parameter set by us (equal ration, tax rate), mark it "by construction" and do not count it toward M6.
- Check the base: R2 must itself pass M5 (Gini 0.35-0.7) before any comparison counts.
- Open uncertainty: effect sizes in the sim depend on our recipes and decay rates, not on the literature. The literature gives only sign and mechanism.

---

## Gaps

- Not checked at full text: all [mem] items; Besley & Burgess 2000 numbers; Dosi et al exact title; Soviet Gini values.
- Not found: any rigorous evaluation of the Brixton pound or time banks.
- Weakest area for the sim: family outcomes. Only Findings 7 and 30 touch it, and one is contested.
