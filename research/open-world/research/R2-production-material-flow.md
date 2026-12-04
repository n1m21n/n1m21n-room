# R2 · Production and material flow

Question: how do raw materials become goods, and how is it modelled? How do real construction supply chains work?
Pass date: 2026-12-05. Web search was thin on some South Asian labour numbers. Gaps are marked **[gap]**. Anything I computed or guessed is marked **(est.)**.
Tag key: [lit: ...] = a source. [lit-memory: ...] = standard textbook or game fact I know but did not re-fetch this pass; verify before quoting.

---

## 1 · Findings

### Theory of production

1. Leontief input-output: an economy is a matrix A. Column j lists what one unit of good j needs from every other good. Total output x solves x = Ax + d, so x = (I-A)^-1 d. [lit-memory: Leontief 1936/1941, input-output economics]
   - Fits us: a recipe table is exactly an A matrix plus a labour row.
   - Weakness: fixed coefficients, no stocks, no time. We add both.
2. Leontief with capital: the "dynamic" version adds a capital matrix B (stock of good i needed per unit capacity of j). Tools and kilns are B. [lit-memory: Leontief 1953, dynamic inverse]
   - Fits us: a tool is a durable input that is not consumed per batch, only worn.
3. Sraffa: goods are made by goods plus labour, no "factor markets" needed. Prices follow from the technology table plus a wage or profit rate. [lit-memory: Sraffa 1960, Production of Commodities by Means of Commodities]
   - Fits us: we do not need a utility function to fix relative prices. Cost of production gives a reference price. People may still price differently.
4. Joint production: one process often gives several outputs (kiln gives bricks plus ash plus underfired rejects). Sraffa and von Neumann treat by-products as first-class outputs. [lit-memory: von Neumann 1945; Sraffa 1960 ch. 7-9]
   - Fits us: every recipe has an output list, waste is just a priced-or-not output.
5. Labour-time as the common unit: a recipe states labour-days per batch. Time is the one resource everyone has and cannot store. [lit-memory: Sraffa 1960; classical labour-embodied accounting]

### Game and sim recipe systems (mechanics only)

6. Factorio: a recipe = inputs list + outputs list + craft time. A machine has a speed multiplier. Throughput is rate = batch output / time. Bottlenecks are found by comparing rates. [lit-memory: Factorio wiki, Recipe and Machine pages]
   - Take: recipe as plain data row, integer counts, tick-based time.
7. Dwarf Fortress: jobs sit in a queue, workshops need a worker plus materials hauled in, stockpiles hold items, items carry wear levels and can rot or be dumped. Haulers are a separate job from makers. [lit-memory: Dwarf Fortress wiki, Job and Stockpile pages]
   - Take: logistics (carry) as its own labour cost. Wear as a counter on the item.
   - Warning: DF simulates every item as an object. That is far too slow for us.
8. Victoria 3: a building runs production methods; each method has input goods, output goods and workers by job type. Output scales with "level". Prices come from supply and demand per market. [lit-memory: Victoria 3 wiki, Production methods]
   - Take: methods as swappable recipes for the same output (hand brick vs kiln brick).
9. Anno series: production chains are depth-first (raw -> intermediate -> final), a building needs a road-reach to its inputs, and shortage stalls the chain visibly. [lit-memory: Anno 1800 wiki, production chains]
   - Take: a stalled input shows as a stall in the next stage. This is how build time becomes supply-dependent for free.

### Material-flow and circular-economy accounting

10. MFA defines: substance (chemical element or compound), good (an economic entity of matter with positive or negative value, made of substances), process (transforms, transports or stores), stock (accumulation in a process). Every process obeys input = output + stock change. [lit: Brunner & Rechberger 2004, Practical Handbook of Material Flow Analysis, via https://en.wikipedia.org/wiki/Material_flow_analysis and the handbook listing at https://www.routledge.com/Handbook-of-Material-Flow-Analysis-For-Environmental-Resource-and-Waste-Engineers-Second-Edition/Brunner-Rechberger/p/book/9780367574093. Exact wording not checked against the book.]
    - Key point for M1: waste is a good with negative value, so it is inside the balance, not outside.
11. In MFA the balance is per substance or per mass, never per money. Some processes cannot be balanced per element (the book's own example is a nuclear plant), so the balance must be declared per recipe. [lit: same sources as 10]
12. Circular economy framing: keep products and materials in use, design out waste, regenerate natural systems. The "butterfly" diagram separates technical loops (reuse, repair, remanufacture, recycle) from biological loops (compost, return to soil). [lit-memory: Ellen MacArthur Foundation 2013-2015, Towards the Circular Economy]
    - Take: two kinds of waste. Technical (bricks, tiles, metal) gets reuse/recycle. Biological (peel, dung, straw) gets compost or fuel.

### Waste and informal recycling in India

13. Informal actors remove a large slice of waste before it reaches official counts. One 2011 report estimates roughly 9-20 percent of urban waste is collected for recycling by informal actors and is missed by municipal figures. [lit: Hande et al. 2019 Field Actions Science Reports, via search result at https://doaj.org/article/bcd0b7d0ed3f4d7b9415012452bed426; the 9-20 percent figure was quoted in a search snippet, not read in full. Verify.]
14. Kabadiwalas are informal scrap dealers. They buy sorted waste by weight, resell to bigger dealers, and sit outside formal waste law. [lit: Mongabay India 2026-05, https://india.mongabay.com/2026/05/how-ngos-are-bringing-indias-informal-waste-collectors-into-the-system/]
    - Take: a price-per-kg for each waste type is the whole mechanism. Households keep waste in the house while the price is low and sell when it is high.
    - Single-ward case: Chennai Ward 100, about 720 t/yr of recyclables via informal network. One ward, not a rule. [lit: Kabadiwalla Connect via https://www.weforum.org/projects/kabadiwalla-connect]
15. A 56 percent recovery claim for recyclables in one Indian city exists but its underlying study is unnamed. Do not use as a calibration number. [lit: Down To Earth, https://www.downtoearth.org.in/blog/waste/a-day-in-a-ragpickers-slum-in-new-delhi-59106]

### Bricks and building in South Asia

16. Brick sector scale: hand moulding is about 98 percent of Indian brick production; fixed-chimney Bull's trench kilns (FCBTK) do a large majority of firing. FCBTK capacity range 20,000-60,000 bricks/day. [lit: Bureau of Energy Efficiency, Brick sector energy mapping, https://beeindia.gov.in/sites/default/files/Brick_sector_Energy_Mapping.pdf; CSE overview https://cdn.cseindia.org/docs/photogallery/slideshows/TP-cleaner-brick-production-20171211-15-Overview-of-Brick-Manufacturing-Technologies-Sonal-Kumar.pdf]
17. Kiln fuel: one Bihar-area unit reported 0.1 t coal per 1,000 bricks. Case study only. Zigzag kilns use up to about 25 percent less fuel than FCBTK. [lit: CSE/ICIMOD brick case studies via search snippets; verify before use]
    - Our setting has groves, so replace coal by wood or husk. Energy per brick is the same order, mass differs (est.).
18. Kiln labour: one case reports 57 workers for about 30,000 bricks/day; another 100 workers. That is roughly 0.2-0.3 worker-days per 100 bricks **(est. from those two figures)**. These include moulding, carrying, setting, firing, unloading. [lit: same search results; kiln type unconfirmed]
19. Hand moulder output: about 750 bricks/day from a weak source. Karnataka legal piece rates exist per 1,000 bricks for moulding and for kiln setting. [lit: weak Scribd study document; wage rates at https://wageindicator.org/en-in/ai/work-in-india/minimum-wage/31024-karnataka/36168-brick-making-and-pre-stressed-products-manufacturing-industries-piece-rates/] **[gap: need an ILO or labour-survey figure.]**
20. Brick count per wall area: a 230 x 110 x 76 mm brick with 10 mm joint gives about 48.5-50 bricks per m2 of half-brick (single skin) wall, and double for a one-brick wall. Includes about 3 percent breakage in orders. [lit: Midland Brick / Littlehampton Bricks, https://littlehamptonbrick.com.au/how-many-bricks-are-there-per-square-metre/]
    - Indian traditional 230 x 115 x 75 mm brick: about 414 bricks per m3 of wall. [lit: Indian source quoted in search, https://infralens.in/knowledge/brickwork-calculation-is-2212]
    - Check by hand: face of one brick plus joint is 0.240 x 0.085 m = 0.0204 m2, so 49 per m2. Matches.
21. Mason output norm: about 1.0 m3/day of superstructure brickwork per mason (1.25 m3 in foundation), or about 600 bricks/day. [lit: Indian rate analysis sheets, https://www.scribd.com/doc/300835491/Analysis-Rates, IS 7272 Part I labour norms https://www.slideshare.net/kuku99/is-7272-1-1. Figures from search snippets.]
22. A rural Indian mud house (8 x 4 m typical, labour basis 22.5 m2 plan, mud with wheat husk, stone footing 0.76 m deep, thatch or tile roof on wood) took about 85 man-days, built by owner, local unskilled masons and villagers. Wall lifts of 0.76 m, 1-2 days drying between lifts, husk-mud rests about 1 week. [lit: World Housing Encyclopedia report 23, https://wheki-dev.globalquakemodel.org/reports/report_23]
    - Take: the drying wait between lifts is a minimum calendar time that labour cannot shorten.
23. Earth houses decay by weather. Lifespan is poorly documented; a Himachal case showed significant deterioration over 20+ years without maintenance. The WHE report notes the practice has lasted 200+ years but inadequate maintenance is a known problem. [lit: WHE report 23 above; Peace Corps, Handbook for Building Homes of Earth, https://files.peacecorps.gov/documents/R0034_Handbook-for-Building-Homes-of-Earth.pdf]
    - Take: house durability is not one number. Roof and plaster wear fast, walls and footing slow. Model parts.
24. Affordable housing in India is built incrementally by owner-managed staging: buy materials when cash allows, lay as a mason is available. Supply chain is fragmented, with dealers, local kilns, and small contractors. [lit-memory: UNDP 2023, Understanding affordable housing construction material value chain, https://www.undp.org/sites/g/files/zskgke326/files/2023-07/understanding_affordable_housing_construction_material_value_chain.pdf. Not read in full this pass. Verify before quoting.]
    - This is the real mechanism behind M4 "0.5-3 years": it is a savings-and-supply queue, not a work-hours count.

### Not found

- **[gap]** Total person-days for a small fired-brick house in South Asia. Computed below as an estimate.
- **[gap]** Clay and fuel mass per 1,000 bricks, green-to-fired shrinkage and rejection rate with sourced numbers. Estimates below.
- **[gap]** Everyday goods lifetimes (clothes, pots, tools) with South Asian sources. Estimates below.

---

## 2 · What to take: starter recipe table

Mass unit: kg (integer). Time: labour-days (integer, 1 day = 1 person-day). Everything marked (est.) is mine; replace when sourced. Dissipated = water vapour, CO2, ash, eaten food. It goes to a named "air/body" sink so the balance closes.

### 2a · Derived constants

| Item | Value | Basis |
|---|---|---|
| Fired brick 230x115x75 mm | volume 1.98 L; mass about 3 kg | (est.) density about 1.5-1.7 kg/L |
| Green brick before firing | about 3.5 kg | (est.) loses about 0.5 kg water and shrinks |
| Bricks per m2 half-brick wall | 49 | [lit: item 20, hand check] |
| Bricks per m2 one-brick wall | 98 | [lit: item 20] |
| Bricks per m3 wall | about 414 | [lit: item 20] |
| Mortar share of wall volume | about 22 percent | (est.) 1 - (1.98 L / (0.24 x 0.125 x 0.085 m = 2.55 L)) |
| Mortar per m2 half-brick wall | about 25 L | (est.) 0.22 x 0.115 m3 |
| Wall area, 8x4 m house, 2.7 m high, minus openings | about 58 m2 | (est.) perimeter 24 m, 14 m2 off for doors/windows removed from 65 |
| Bricks for that house, 230 mm walls | about 5,700 | (est.) 58 x 98 |
| Bricks for that house, 115 mm walls | about 2,850 | (est.) 58 x 49 |

### 2b · Recipes

| Resource -> good | Inputs | Labour-days per batch | Tool | Lifetime of output | Waste product |
|---|---|---|---|---|---|
| Clay pit -> wet clay, 100 kg | digging in pit | 0.3 (est.) | spade | - | spoil (soil) |
| Wet clay + husk/sand + water -> green brick x100 | 350 kg clay-mix, 20 L water | 0.13 (est., = 1/750 per brick, from item 19 weak figure) | brick mould | green: weeks | rejects (broken green brick back to clay, 3 percent est.) |
| Green brick x1000 + fuel -> fired brick x1000 | 3,500 kg green, 150-300 kg wood or husk (est.; coal analogue 100 kg, item 17) | 55-80 (est., items 18) incl. setting, firing, unloading | kiln (a stock good, not consumed) | fired brick: 50+ years in a wall (est.) | ash, underfired brick (5-10 percent est.), smoke/water vapour to air sink |
| Brick x N + lime/clay/cement mortar -> wall m2 | 98 bricks, 25 L mortar per m2 (230 mm) | mason 98/600 = 0.16 + helper 0.16 (item 21 norm) | trowel, scaffold (wood) | wall: 30-80 years (est.) | brick breakage 3 percent [lit: item 20], mortar splatter |
| Timber from grove -> beam/post | standing tree | 1-3 days per tree, felling plus hauling (est.) | axe, saw | beam: 40+ years (est.) | bark, branches (fuel) |
| Timber + thatch/tile -> roof | beams, thatch or clay tiles | 10-20 (est., within mud-house 85 total, item 22) | tools | thatch 5-10 yr, tile 25+ yr (est.) | old thatch (compost or fuel) |
| House = foundation + walls + roof + door | see recipes above | total about 70-120 person-days (est., range from item 22 mud=85 and brick sums above) | - | parts renew separately | rubble on demolition (reusable) |
| Field + seed + water -> grain | seed, rain or irrigation | per person-season (est.) | plough, sickle | grain: 1-2 years stored (est.) | straw, husk (by-product, useful) |
| Grove -> fruit, firewood | tree | seasonal (est.) | knife, ladder | fruit: days; wood: years | peel, leaves |
| Sea -> fish | net | 1 boat-day per catch (est.) | net, boat | fish: 1-2 days fresh; dried: months | offal (compost, bait) |
| Fish + salt + sun -> dried fish | fish, salt | 0.2 per 10 kg (est.) | rack | months | water to air |
| Sand + lime -> mortar/plaster | sand, lime | 0.2 per 100 L (est.) | mixing board | - | spill |
| Clay -> pot | clay, fuel | 0.5 per pot incl. firing share (est.) | wheel, kiln | 1-3 years (est.) | shards (broken pots become grog, a useful temper) |
| Fibre -> cloth -> garment | cotton, labour | many days (est.) | loom | 1-3 years (est.) | rags (reuse, then sell to scrap) |
| Stone -> block | quarry | 1 block per 1-2 days (est.) | chisel | wall: 100+ years (est.) | stone chips (road fill) |
| Tools: iron tool | ore/scrap iron, charcoal | 2-5 days smith (est.) | forge | wear counter 2-5 years (est.) | slag, scale |

### 2c · Rules that fall out of the real world

- Drying and curing are calendar waits. Labour cannot speed them. Mud walls: 1-2 days between lifts [lit: item 22]. Add a `wait` field on recipes. Cheap and realistic.
- Hauling is a separate labour cost, as in Dwarf Fortress [item 7]. Without it, location does not matter. Charge it per kg per distance step.
- Wear belongs to the item class, not each item. Keep an aging histogram per good (see section 4).
- Tools wear by use count, not by age. Kilns wear by firing count.
- Waste has a price per kg set by whoever will buy it (kabadiwala mechanism, item 14). If nobody buys it, it piles up, and the pile is visible.
- Two waste loops [item 12]: technical (shards, rubble, rags, metal -> reuse or sale) and biological (straw, offal, peel -> compost, fuel, fodder).

---

## 3 · What to avoid

- Per-item objects. DF does this and it will not fit 3 s [item 7].
- Fixed-coefficient output forced to demand. Leontief needs a demand vector we should not impose [item 1]. People choose what to make.
- Counting money as part of the balance. MFA balances matter, never value [item 10].
- A balance that omits dissipation. Burning wood makes ash plus gas, and eating food makes waste plus gas. If M1 says "raw in = stock + in use + waste + recycled" only, it will fail the first fired brick. Add a `dissipated` term (air and body sink) so M1 stays exact. This is a change to the M1 wording. I recommend it, owner's call.
- One flat lifespan per house. Roof, plaster and walls age at different rates [item 23].
- Using a single "labour-days per house" as the build time. Real build time is dominated by cash, supply and mason availability [item 24], so M4 should come out of the queue, not out of the recipe.
- Treating informal recycling as a free magic sink. It costs labour, needs a buyer and a price [item 14].
- Using the 9-20 percent and 56 percent waste figures [items 13, 15] as calibration targets. Sources are thin.
- Sourced-looking numbers I could not confirm (cement bags per sq ft from a forum, any "man-days per 1000 sq ft"). Not used.

---

## 4 · Cheapest version for 300 people, 3 s

### 4a · Data layout (all integer, typed arrays)

| Array | Shape | Type | Meaning |
|---|---|---|---|
| `G` | about 40 goods | static table | id, kind (raw/part/final/waste), massPerUnit (kg, int), perishAge, wearClass |
| `R` | about 60 recipes | static table | inputs [(good, qty)], outputs [(good, qty)], laborDays, waitDays, toolGood, toolWear, dissipatedKg |
| `stock` | places x goods | Int32Array | places = people/households (300-3000) plus a few shared (pit, kiln, heap, market) |
| `inUse` | holders x goods | Int32Array | goods that are part of a house or carried (tools, clothes, wall parts) |
| `age` | goods x ageBuckets (8) | Int32Array per holder or per good-class | histogram: units per age bucket; each tick moves a fraction up one bucket; last bucket becomes waste |
| `flow` | goods x 6 | Float-free Int32/BigInt-safe | per-year counters: rawIn, made, wasteOut, recycled, dissipated, tradedOut (balanced on exit) |
| `jobs` | one record per active job | typed arrays | person, recipe, daysLeft, batchCount |
| `house` | houses x parts | Int32Array | per part: needed qty, delivered qty, labour done, wait-until day |

Mass bookkeeping rule: every recipe is checked at load: sum(input kg) = sum(output kg) + dissipated kg, in integers. A failing recipe throws before the sim starts. Then M1 holds by construction, and the yearly check only catches code bugs.

Yearly check (M1):
`cumRawIn == sum(stock) + sum(inUse) + cumWaste + cumRecycledBackIntoStock? + cumDissipated`
Define recycled as waste that a recipe turned into a new good. Count it once: either leaves waste and enters stock. So recycled is a flow, not a bucket. If you keep the owner's wording, track `recycledCum` as a memo line, not as an extra addend, or the sum double-counts. Flag to owner.

### 4b · Per-day production step

1. Each day, for each person with no job: pick a recipe by need and local stock (utility, no search of all 60: look at 3-6 candidates from known trades).
2. Reserve inputs from stock. Set `daysLeft = laborDays`, `wait = waitDays`.
3. Push the job on a day-indexed wheel (array of lists by finish day). Do not touch the person until the finish day.
4. On finish: write outputs to stock, wear the tool counter, send waste outputs to the heap or the waste buyer, add dissipated to flow.
5. Houses: a house is a list of recipe jobs (foundation -> walls by lift -> roof). Each part waits for delivered materials. When a job stalls for lack of bricks, the person waits or switches to making bricks. That is how M4 emerges [item 9].
6. Aging runs monthly, not daily: shift histogram buckets, move expired units to waste.

### 4c · Cost estimate (all est.)

| Quantity | 300 people | 3,000 people |
|---|---|---|
| Person-days over 60 years | 6.6 M | 66 M |
| Job events if avg job lasts 3 days | 2.2 M | 22 M |
| Cost per job event (read recipe, move about 6 ints, wheel push) | about 150-300 ns | same |
| Job-event time | about 0.3-0.7 s | about 3-7 s |
| Aging, monthly, goods x buckets x places | 720 x 40 x 8 x 300 = 69 M simple ops, about 0.1 s | 690 M ops, about 1 s. Use sparse (only non-zero) or coarser grid |
| Memory | stock 300 x 40 x 4 B = 48 KB | 480 KB |

- At 300 people it fits the 3 s budget with room.
- At 3,000 people, move to weekly ticks (7-day jobs, integer labour budget per week) and run aging per household only when its stock changed. That divides job events by about 2-3 (est.). Needs a benchmark before claiming 3 s.
- Existing sim is 0.47 s for 60 years [08 file, section 6]. Budget of about 2.5 s for the whole material layer at 300 people is available.
- Tests: determinism (seeded RNG only, no `Math.random`, no `Date`), plus the M1 check every simulated year.

---

## 5 · How this maps to the metrics

### M1 · mass balance

| Need | How the design meets it |
|---|---|
| Exact, integer | masses in kg as ints; recipes validated at load (4a) |
| Waste inside the balance | MFA: waste is a good with negative value [item 10] |
| Closed per year | per-good `flow` counters plus stock sums |
| Recycling not double-counted | recycled is a flow from waste to stock, so it leaves the waste bucket |
| Burning and eating | `dissipated` sink; **recommend adding it to the M1 sentence** |
| Imports/exports of goods | name a `trade out of town` term or forbid it in the test run |

### M4 · house built in 0.5-3 years

| Driver | Source in the model | Real-world anchor |
|---|---|---|
| Labour-days | recipe sums, about 70-120 person-days for a small house (est.) | mud house 85 man-days [item 22] |
| Material supply | bricks come from kilns with batch size (about 1,000 per firing), timber from groves | kiln capacity and labour [items 16-18] |
| Waits | wall lifts need 1-2 days cure, mud mix about 1 week [item 22], kiln cooling | cannot be bought away |
| Mason availability | masons are specialised people with a daily output of about 600 bricks [item 21] | |
| Cash or savings | incremental building by cash on hand [item 24] | why a 100-day job takes a year |
| Result | build time = max over (labour, supply, waits, saving rate) | M4 range 0.5-3 years should come from changing these, not from a tuned constant |

Test idea for M4: run the same seed with (a) brick supply doubled, (b) masons halved, (c) one kiln closed. The build-time shift must have the right sign in every case. Pair with M3.

---

## Open questions for the owner

- Add `dissipated` to M1's wording? Recommended yes.
- House detail: model walls in lifts and roof as separate parts (more realistic, slightly more state), or one recipe? Recommended parts.

## Sources actually opened this pass

- World Housing Encyclopedia report 23 (rural Indian mud house): https://wheki-dev.globalquakemodel.org/reports/report_23
- Search snippets only (not opened in full): BEE brick sector mapping, CSE brick overviews, Littlehampton and Midland brick counts, Indian rate analysis and IS 7272, Mongabay kabadiwala article, Field Actions Science Reports (Hande 2019), Karnataka brick piece rates, Wikipedia on MFA.
- Two fetches failed with HTTP 403: ICIMOD cleaner-brick training manual and an IIT Madras construction PDF.
- Theory and game items marked [lit-memory] come from general knowledge. None were re-fetched.
