# 04 — Money, food, and body chemistry for the open-world sim

Scope: a small city economy (shops, stalls, cafes, markets, transport) and the food-to-body-chemistry layer for the main character. Research pass dated 2026-12-04.

How to read this file:
- **Evidence grade:** Strong (multiple RCTs or meta-analyses), Moderate (some RCTs or consistent reviews), Weak (animal or mechanism only, or small/contradictory human data), Myth (popular claim not supported).
- **"Unverified"** marks a number I could not confirm from a fetched or searched source. Those cells are design placeholders, not facts.
- Sources are listed at the end. This pass used search snippets only; no full texts were opened.

---

## Part A — Money and a small economy

### A1. Economy design reference points

| Reference | What to take for this sim | Source status |
|---|---|---|
| Sugarscape (Epstein & Axtell) | Agent grid, metabolism, trade of two resources (sugar and spice); trade price converges to a stable level in the sugar-spice model. Good template for a market price rule. Exact trade rules are not in the public summaries; read the NetLogo trade model. | Confirmed in search |
| Gintis / Scarf agent economies | Price discovery by private bilateral pricing, not a central auctioneer. Price convergence needs both individual and social learning. Good for stall-by-stall pricing. | Confirmed in search |
| Stardew Valley | Gold is a soft-ish economy. Commentators say prices were tuned for gameplay: cheap big builds, high-priced convenience items. Money piles up with few sinks late game. Lesson: keep a few hard sinks that matter after week 3. | Anecdotal in search |
| RimWorld (trade) | Sell at 60% of market, buy at 140%; haggling via a Social-skill stat ("Trade Price Improvement"); traders carry a limited silver pool (cap on income); bulk selling depresses price (mod-reported). | Player wiki; Ludeon docs not checked |
| The Sims 4 | Six base needs (bladder, hunger, hygiene, social, fun, energy). Careers pay for household bills; unpaid bills cut power and water. Good model for bills as a recurring sink. | Confirmed in search |
| GTA / Animal Crossing / EVE / Dwarf Fortress | Not verified in this pass. Use as design inspiration only until checked. | Not searched |

Design rules that follow from the sources above:

| Rule | Why | Implementation hint |
|---|---|---|
| Every faucet (income) gets a matching sink | Without sinks, money inflates (Stardew late game) | Rent, food, transport, bills, gear decay |
| Keep soft sinks and hard sinks separate | A soft sink only moves money (tax, tip). A hard sink destroys it (consumed food, rent) | Tips to a shop are soft; rent paid to the city is hard |
| Cap merchant cash | RimWorld's silver pool stops infinite farming | Each stall holds a daily cash float |
| Price moves with bulk trade | Sugarscape / RimWorld both show it | Price drops 1-3% per unit sold, recovers per day |
| Haggle with a skill and a roll | RimWorld ties haggling to a Social stat | Charisma or Social skill shifts the price band |
| Needs decay, money gates them | The Sims pattern | Hunger still decays if the wallet is empty |

### A2. What people spend money on (real household categories)

Basis: the official categories used by India's CPI (COICOP 2018 structure, 12 divisions) and the US BLS Consumer Expenditure Survey / CPI. Shares are the best I could confirm; the rest are marked unverified.

**Shares of household spending (confirmed where marked):**

| Division | India CPI 2024-base weight | US CE 2024 share of spending | Notes |
|---|---|---|---|
| Food and non-alcoholic beverages (incl. eating out in India's 'food and beverages' division) | 36.75% (2024 base, combined) | Food 12.9% (food total) | India: food and beverages falls from 40.10% (2012 series) to 36.75% (2024 series). Rural/urban split of 2024 weights not found. |
| Housing / rent | Unverified (new basket adds rural housing; urban includes rent) | Housing 33.4% (all housing) | US figure from BLS Economics Daily; a BLS regional table says 33.2% for 2023-24 |
| Transportation | Unverified | 17.0% | US: $13,318 per year |
| Health | Unverified (SBI notes health weight rose in new series) | Unverified | |
| Telecom / phone and internet | Unverified (SBI notes weight rose) | Unverified | |
| Apparel | Unverified | Unverified (approx. 2-3%) | |
| Personal care, other goods | Unverified | Unverified | |
| Education | Unverified | Unverified | |
| Entertainment, recreation | Unverified | Unverified | |

India sector note: in the 2012 series the rural share of weights was 57.36% and urban 42.64%. Food's share of monthly per-capita spending fell from 52.90% to 46.38% in rural India and from 42.62% to 39.17% in urban India between 2011-12 and 2022-23. An Angel One article gives about 39.7% urban and 47% rural for current figures, but that article names no survey, so treat those as unverified.

**Category table for the sim** (price ranges are design estimates; cells marked "verify" need a check against MoSPI Annexure 5.3 or a local price survey):

| Category | Example items | How often bought | Indian metro price band (est.) | Western city price band (est.) | Share of spend (sim target) |
|---|---|---|---|---|---|
| Food at home | Atta, rice, dal, milk, eggs, vegetables, oil | Daily to weekly | Rs 300-900 per week per person (verify) | USD 40-90 per week per person (verify) | 25-30% of basic costs |
| Eating out, street food | Chai, vada pav, samosa, dosa, thali | Daily to several times a week | Chai Rs 7-15 (historical baseline); vada pav Rs 13-20 (2026 railway stalls) | Coffee USD 3-5; meal USD 12-20 | 8-12% |
| Cafe and coffee | Filter coffee, cold brew, pastry | Few times a week | Rs 80-250 | USD 4-7 | 2-4% |
| Transport, fares | Metro, bus, auto, train, rideshare | Daily | Metro/bus Rs 10-60 per trip (verify) | Transit USD 2-3 per ride | 4-6% |
| Fuel, vehicle | Petrol, service, insurance | Weekly to yearly | Verify per city | Verify | 3-6% (car owners) |
| Housing rent | Room, flat share, PG | Monthly | Rs 6,000-25,000 per month (verify) | USD 1,200-2,500 per month (verify) | 20-35% |
| Utilities | Electricity, water, gas, cooking gas | Monthly | Rs 500-2,000 per month (verify) | USD 100-250 per month (verify) | 2-4% |
| Clothing and footwear | Shirts, shoes, ethnic wear | Few times a year | Rs 500-5,000 per item (verify) | USD 20-100 per item (verify) | 2-4% |
| Personal care | Soap, shampoo, haircut, toiletries | Monthly | Rs 100-600 per visit or pack (verify) | USD 10-40 per visit (verify) | 1-3% |
| Health | Pharmacy, clinic visit, dental | Monthly to occasional | Rs 200-1,500 per visit (verify) | USD 50-200 per visit (verify) | 3-8% |
| Phone and internet | Mobile plan, broadband | Monthly | Rs 200-1,000 per month (verify) | USD 40-100 per month (verify) | 2-4% |
| Entertainment | Cinema, streaming, games, concerts, gigs | Weekly to monthly | Cinema Rs 150-400; streaming Rs 150-600 per month (verify) | Cinema USD 10-15; streaming USD 8-20 per month | 2-5% |
| Music gear and instruments | Strings, cables, plugins, studio time | Irregular | Varies widely (verify) | Varies widely (verify) | Sim-specific |
| Education and courses | Courses, books, music lessons | Monthly to yearly | Verify | Verify | 1-3% |
| Gifts and occasions | Festival gifts, birthdays, weddings | Several per year | Verify | Verify | 1-3% |
| Savings and debt | Savings, EMI, credit payments | Monthly | Not a price | Not a price | 5-15% (income-dependent) |
| Alcohol and tobacco | Beer, liquor, cigarettes | Weekly | Verify | Verify | 0-3% |

Pricing signal: US CPI for food away from home rose 4.1% from Dec 2024 to Dec 2025, against 2.4% for food at home; the beverage materials group (coffee and tea) rose 11.8% in 2025 and coffee rose 18.4% year-on-year in the December 2025 table. These are rate changes, not dollar prices.

### A3. Ways to earn

| Source | Schedule | Wage/yield (design band) | Notes |
|---|---|---|---|
| Salaried job (shop, cafe, office) | Fixed shifts (e.g. 4 h x 5 days) | Hourly band; pays monthly | Gives the Sims-style bill cycle; missing shifts costs pride and pay |
| Gig (delivery, errands, moving) | On demand, 1-3 h | Per job, plus tip | Good for short time gaps; high stress |
| Selling items (second-hand, crafts, food) | Any time at a stall | Sell price is 40-70% of new value | Resale matches RimWorld's 60% model |
| Busking / music | Scheduled slots; crowd dependent | Tips per song, plus merch | Link to fun, social, and pride motives |
| Gigs / paid live sets | Booked, rare | Fixed fee | Big one-off income; pride boost |
| Savings interest | Daily | Small, e.g. 3-6% per year in-game | Tiny; keeps savings meaningful, not a farm |
| Gifts and allowance | Event-driven | Fixed | Use sparingly to avoid inflation |

### A4. Buying and selling mechanics

| Mechanic | How it works | Source basis |
|---|---|---|
| Fixed price list | Shops and cafes show one price | Standard |
| Market haggling | Start at list price; a Social/charisma roll moves it ±5-15%; a refusal blocks that stall for a day | RimWorld trade-price-improvement model |
| Bulk pricing | Each unit sold drops price 1-3%; recovers daily | Sugarscape / RimWorld (mod-reported) |
| Second-hand resale | Resell at 40-70% of purchase price; condition reduces it | RimWorld sell multiplier pattern |
| Stall float | Each merchant holds a daily cash cap; cannot buy when out of cash | RimWorld silver-cap |
| Receipts | Log each purchase with item, price, and time; feeds a ledger for the sim | Design |
| Tips | Soft sink; optional; boosts shop mood | Design |
| Price-tag reads | Show price band (cheap / fair / steep) rather than exact number until bought | Design |

---

## Part B — Food, body, and brain chemistry

### B1. Evidence per food, grade by claim

| Food or drink | Claim | Evidence grade | What the sources say |
|---|---|---|---|
| Caffeine (chai, coffee) | Blocks adenosine A1/A2A receptors, raises alertness, shortens perceived fatigue | Strong | Reviews agree on adenosine blocking as the main mechanism |
| Caffeine | Mean half-life about 5 h (range roughly 1.5-9.5 h); oral contraceptives can about double it; smoking shortens it | Strong | NCBI chapter |
| Caffeine | Taken before bed: longer sleep onset, shorter sleep, less slow-wave sleep | Strong | Review and meta-analysis of 24 trials (search summary) |
| Caffeine | Mood lift | Moderate | Weak direct mood evidence in this pass; alertness and vigilance are the strong effects |
| Sugar / sweets | Palatable food activates reward pathways (dopamine, striatum) | Strong in animals; weak in humans | Rat bingeing models; dopamine release in NAc falls with repeated exposure; human sugar-addiction claims are weak |
| Sugar / sweets | Quick energy and mood lift | Myth as a long effect; moderate as an acute effect | Acute palatability effects, no lasting energy |
| Chocolate | Mood lift via palatability and small stimulants | Weak | No search result this pass; treat as palatability effect, same as sweets |
| Refined carbohydrate meal | Raises brain serotonin via insulin clearing competing amino acids, so tryptophan enters the brain more easily | Weak for mood | Mechanism plausible; the serotonin rise may be too small to matter for mood; endorphin route proposed instead |
| Tryptophan (protein foods) | Limits brain serotonin synthesis | Strong as mechanism; weak for dietary mood effect | Depletion studies link low serotonin to low mood; only about 1% of dietary tryptophan goes to brain serotonin |
| Spicy food (capsaicin) | Triggers endorphin release | Weak in humans | Mechanism and injection studies (CSF beta-endorphin); one controlled gel study found no mood change; analgesic effect shown |
| Spicy food | Mood lift | Weak | Popular-press claims; not confirmed |
| Fried snacks | Palatable fat, comfort eating | Weak as a neurochemical claim | Mostly behavioural; no specific chemistry shown |
| Fruit | Stable energy, hydration | Moderate for hydration; weak for mood | Water content and fibre; no strong mood effect |
| Rice and carbs (refined) | Quick energy, possible post-meal dip | Moderate for post-meal dip (group level); weak for crash | Reactive hypoglycaemia at group level, 1-3 h after meal; not linked to individual variation in 2024 secondary analysis |
| Protein | Fullness and satiety | Strong | Higher-protein meals raise fullness and satiety more than lower-protein ones; threshold ~25-30 g per meal (2015 review); hormone effects above ~35 g |
| Protein | Better mood or energy | Weak | Not established in these sources |
| Alcohol | Sleep onset faster | Strong | Shorter onset at high dose |
| Alcohol | REM suppression, worse sleep quality | Strong | 2025 meta-analysis: REM disrupted from about 2 standard drinks, worsening with dose; first REM delayed (2013 review) |
| Alcohol | Next-day mood drop | Moderate (hypothesis) | Mood link plausible; not directly measured in the meta-analysis |
| Water | Dehydration (>2% body mass loss) worsens mood, fatigue, alertness | Moderate | Benton & Young 2015 narrative review; cognition effects inconsistent |
| Water | Mild dehydration (~1.4%) worsens mood and some executive functions | Weak | Conference abstract (preliminary) |
| Street food (general) | Mix of above: caffeine, sugar, fat, spice, protein-poor | Mixed | Use the component rows above |

Myths to avoid in the sim:
- "Sugar causes a crash" as a strong claim: weak evidence for a crash in healthy adults.
- "Spicy food releases endorphins, so it lifts mood": weak in humans.
- "Carbs make you sleepy because of serotonin": the mechanism is weak in real meals.
- "Sugar addiction" as a human fact: not supported in the reviews found.

### B2. Timing

| Effect | Onset | Peak | Duration | Source basis |
|---|---|---|---|---|
| Caffeine (alertness) | 15-45 min | 30-60 min | 3-5 h (half-life ~5 h) | NCBI chapter |
| Caffeine (sleep loss if late) | Same day | n/a | Affects sleep up to 6 h before bed (verify) | Review |
| Sugar (palatability / reward) | Minutes | Within 30 min | Short | Animal and review data |
| Refined carb meal (blood glucose) | 15-30 min | 30-60 min | 2-3 h; reactive dip 1-3 h post-meal | GI and reactive hypoglycaemia reviews |
| Protein meal (fullness) | 30-60 min | 1-2 h | 2-4 h | Satiety meta-analyses |
| Spicy food (pain relief) | Minutes | Minutes | Minutes; mood effect not shown | Capsaicin study |
| Alcohol (sleep onset) | 30-60 min | 1-2 h | Sleep disruption through night | 2025 meta-analysis |
| Alcohol (REM suppression) | Night | Night | Through the night; next-day mood unclear | Meta-analysis |
| Water (fatigue relief) | 30-60 min | Hours | Hours; deficit builds without intake | Hydration reviews |

### B3. Proposed sim table

Hunger units: 0-100 scale, 100 = full. Chemistry deltas are model values on a -1 to +1 scale per 1.0 unit of the chemical axis (dopamine, serotonin, cortisol, adenosine/sleep pressure, endorphin, oxytocin). Values are sim design guesses grounded in the evidence grades above. Price bands are sim placeholders for the city economy.

| Food item | Price band (sim) | Hunger restored | Chemical deltas (direction, rough size) | Duration | Side effects |
|---|---|---|---|---|---|
| Chai (milk tea, sugar) | Low (Rs 7-15 equivalent) | +5 | Adenosine: block -0.4 for ~3 h; dopamine: +0.1 (sugar); cortisol: none | 3 h | Sugar dip if repeated; late-day sleep loss |
| Black / filter coffee | Low-mid | +3 | Adenosine: block -0.6 for ~4 h; dopamine: +0.05; cortisol: +0.1 | 4-5 h | Sleep loss if after 4 pm; jitter if double |
| Cold brew / espresso | Mid | +2 | Adenosine: block -0.7 for ~4 h | 4 h | Sleep loss |
| Sweets / mithai | Low | +5 | Dopamine: +0.3 (short); serotonin: +0.05 | 30-45 min | Crash if eaten alone (weak); craving loop |
| Chocolate bar | Low-mid | +4 | Dopamine: +0.2; serotonin: +0.05; caffeine-light (small) | 45 min | Small caffeine load late |
| Fruit (banana, apple) | Low | +4 | None strong; fluids +; fructose slight | 2 h | Low side effects |
| Rice and dal (plate) | Low-mid | +25 | Glucose-driven serotonin rise: small (+0.05, weak); satiety strong | 3-4 h | Post-meal dip after 1-3 h (moderate for refined rice) |
| Protein meal (eggs, paneer, chicken) | Mid | +30 | Fullness strong; dopamine: 0; serotonin: +0.02 (weak) | 3-4 h | None |
| Fried snack (samosa, pakora) | Low | +12 | Dopamine: +0.15 (palatable fat); cortisol: 0 | 1-2 h | Heaviness; slow energy after |
| Street spicy snack (pani puri, chaat) | Low | +10 | Endorphin: +0.05 (weak); dopamine: +0.1 | 30 min | Heartburn; sleep disruption if late (weak) |
| Vada pav | Low (Rs 13-20 equivalent) | +20 | Dopamine: +0.1; adenosine: 0 | 2-3 h | Post-meal dip (moderate); fat load |
| Street dosa / thali | Mid | +30 | Satiety moderate; dopamine: +0.05 | 3-4 h | Low |
| Water (glass) | Free | +0 (hydration +) | Removes dehydration penalty; no chemistry | Hours | None |
| Beer / cheap liquor (one serve) | Mid | +3 | Dopamine: +0.2 (short); adenosine: +0.2; REM quality -0.3 next night | Night + next morning | Sleep disruption; next-day mood drop (hypothesis) |

Rules for the sim (from the table):
- Caffeine blocks adenosine; it does not raise it. Sleep pressure rebuilds when the block wears off. Late doses shorten the night.
- Refined carbs give a short glucose-linked dip, not a crash model, unless the meal is large and sugary.
- Protein gives satiety first, so a protein meal scores better on hunger than the same calories of sugar.
- Alcohol: short-term dopamine and adenosine tweaks, then REM loss the next night.
- Keep a cap on repeated sugar palatability so reward drops over repeats (dopamine falls with repetition).

---

## Gaps and next steps

- Indian price bands and per-category CPI item weights need a MoSPI Annexure 5.3 pull and a local price survey of 2-3 shops or stalls in one metro.
- US category shares other than housing, transport, and food need the BLS CE 2024 full table (not fetched).
- Chocolate, spicy-food mood, and reactive hypoglycaemia in adults need one more search each. Stardew, GTA, Animal Crossing, EVE, and Dwarf Fortress economy designs were not checked.
- All chemical deltas in B3 are design values, not measured. Tune them against the sim's own reward-ledger logs, not against this file.

---

## Sources

Economy and game design
- Sugarscape, NetLogo wealth distribution model: https://ccl.northwestern.edu/netlogo/models/Sugarscape3WealthDistribution
- Sugarscape, Wikipedia overview: https://en.wikipedia.org/wiki/Sugarscape
- Gintis, agent-based Walrasian economy (PDF): https://www.otago.ac.nz/__data/assets/pdf_file/0029/249491/document-1-078416.pdf
- Scarf economy with learning (Chen et al.): https://ah.lib.nccu.edu.tw/bitstream/140.119/129720/1/197.pdf
- Game economy design, sources and sinks (GMTK): https://gmtk.substack.com/p/how-video-game-economies-are-designed
- Stardew Valley economy discussion (Game Rant): https://gamerant.com/stardew-valley-economy-cost-goods-market-supply-demand/
- RimWorld trading (community wiki): https://www.rimworldwiki.com/wiki/Trading
- The Sims 4, needs and careers (Game Informer / Gameranx): https://gameranx.com/updates/id/22824/article/the-sims-4-let-s-talk-bills-careers-and-more/
- The Sims 4, overview (Wikipedia): https://www.wikipedia.org/wiki/Sims_4

Consumption and prices
- India CPI 2024 export report (MoSPI): https://www.mospi.gov.in/uploads/documents/documents/1769670534541-Export_report_CPI.pdf
- India new CPI series, food weight change (Business Standard): https://www.business-standard.com/economy/news/news-volatile-items-have-less-weight-in-new-cpi-series-126021201554_1.html
- India new CPI series, SBI Research note: https://sbi.bank.in/documents/13958/14472/05032026_CPI+New+Series_SBI+Research.pdf/76e24379-0954-e6c1-593d-e1fd34e5d037?t=1772705263442
- India new CPI series, weights and categories (The Federal): https://thefederal.com/category/business/new-consumer-price-index-2024-weightage-down-food-housing-health-telecom-up-229588
- India CPI metadata (MoSPI): https://mospi.gov.in/sites/default/files/CPI/National_Metadata_Structure_for_CPI.pdf
- US BLS Consumer Expenditure Survey 2024 release: https://www.bls.gov/news.release/cesan.nr0.htm
- US BLS CE 2024 report: https://www.bls.gov/opub/reports/consumer-expenditures/2024/
- US BLS, housing and transportation at 50% of spending in 2024: https://www.bls.gov/opub/ted/2026/housing-and-transportation-accounted-for-50-percent-of-household-spending-in-2024.htm
- US BLS CPI 2025 in review: https://www.bls.gov/opub/ted/2026/consumer-price-index-2025-in-review.htm
- Mumbai railway vada pav price rise, May 2026 (Free Press Journal): https://www.freepressjournal.in/mumbai/central-railway-hikes-vada-pav-price-from-13-to-20-samosas-also-dearer-as-new-food-rates-kick-in-from-june-1
- Mumbai vada pav and cutting chai prices (Deccan Herald, undated): https://www.deccanherald.com/india/mumbais-favourite-vada-pav-cutting-chai-turn-dearer-1102670.html

Caffeine, sleep, and mood
- Caffeine pharmacology chapter (NCBI Bookshelf): https://www.ncbi.nlm.nih.gov/books/NBK223808/
- Adenosine, caffeine, and sleep-wake regulation review (PubMed): https://pubmed.ncbi.nlm.nih.gov/35575450/
- Caffeine and adenosine (PubMed): https://pubmed.ncbi.nlm.nih.gov/20164566/

Sugar, palatability, and reward
- Sugar and dopamine, Frontiers review (Wiss, Avena, Rada): https://www.frontiersin.org/articles/10.3389/fpsyt.2018.00545/full
- Sugar bingeing, preclinical review (PMC): https://pmc.ncbi.nlm.nih.gov/articles/PMC6234835
- Sugar addiction critical review (European Journal of Nutrition): https://rd.springer.com/content/pdf/10.1007/s00394-016-1229-6.pdf

Carbohydrate, tryptophan, serotonin
- The effects of nutrients on mood (review): https://pubmed.ncbi.nlm.nih.gov/10610080/
- Mood, food, and cognition: role of tryptophan and serotonin: https://pubmed.ncbi.nlm.nih.gov/26560523/
- Food-derived serotonergic modulators: https://pubmed.ncbi.nlm.nih.gov/24134856/

Capsaicin and spicy food
- Analgesic effect and neural mechanism of spicy food intake (PMC): https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12108327/
- Capsaicin and endorphins, press summary (University at Buffalo, 2009): https://www.buffalo.edu/news/ub-in-the-news/2009/06/10159.html

Glycaemic index and reactive hypoglycaemia
- GI and GL of breakfast predict cognition and mood in children (RCT, British Journal of Nutrition): https://www.cambridge.org/core/product/7FCB610094FBEBC12BAA783C95ED90B1
- Reactive hypoglycaemia, 2024 secondary analysis (European Journal of Nutrition): https://e-space.mmu.ac.uk/635642/1/s00394-024-03467-y.pdf

Protein and satiety
- Effects of increased protein intake on fullness, meta-analysis (PubMed): https://pubmed.ncbi.nlm.nih.gov/26947338/
- Protein and appetite RCT meta-analysis (PubMed): https://pubmed.ncbi.nlm.nih.gov/32768415/
- Dietary protein and appetite in overweight/obesity, systematic review (PubMed): https://pubmed.ncbi.nlm.nih.gov/32648023/

Alcohol and sleep
- Effect of alcohol on subsequent sleep in healthy adults, systematic review and meta-analysis (Monash): https://research.monash.edu/en/publications/the-effect-of-alcohol-on-subsequent-sleep-in-healthy-adults-a-sys/
- Alcohol and sleep I: effects on normal sleep (Ebrahim et al. 2013, PubMed): https://pubmed.ncbi.nlm.nih.gov/23347102/

Hydration
- Effects of hydration status on cognitive performance and mood (British Journal of Nutrition, PubMed): https://pubmed.ncbi.nlm.nih.gov/24480458/
- Hydration and cognition: critical review (Lieberman, PubMed): https://pubmed.ncbi.nlm.nih.gov/17921465/
- Hypohydration and mood, face-valid model (PMC): https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4580852/
