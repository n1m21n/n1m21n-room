# n1m21n world · master plan (2026-12-04)

This plan replaces `WORLD_PLAN.md` (round 1) and `00-PLAN.md` (round 2) as the one tracker. Those files and the research files 01–08 stay as references.

It covers every ask from 2026-12-03 to 2026-12-04, listed in Part A with its status.

It follows the 12-section research format:
- Sections 1–7 need sign-off before work starts.
- Section 8 holds the methods.
- Section 9 holds the options.
- Sections 10–12 get filled as the blocks land.

---

## Tracker · Block 1 (updated 2026-12-05, Block N)

| Item | Status | Where |
|---|---|---|
| 1a Look pick: print vs paint | 🟡 your pick pending (materials and light work under both) | `?look=paint` |
| 1a Design system | ✅ design system + asset bench + catalog | 6806167 |
| 1a Material library | ✅ Block M done 12-05 (8a4cf79): 30 materials, every part tagged; your pick on the sheets pending | design/materials-light-PLAN.md |
| 1c-1 People: 3D face, hair, clothes kits, idle poses | ✅ face ✅ 12-05 (relief, one strange part each, jaw in real proportion, mouth and nose to real ratios); clothes ✅ 12-05 (hippie and funky for everyone: prints, vests, ponchos, maxis, flares, beads); hair ✅ 12-05 (napes, colour streaks, hair under hats); idle poses ✅ 12-05 (weight shift, breath, hang / hips / cross / back / pocket / phone); crowd timed: 23 people at 18:00 hold 60 fps (tests/crowd-time.mjs); design/refs/people.md | cff7960, 2f8750a, 85a9c5c, 5f53263 |
| 1c-2 Street kit | ✅ props 977418d; imperfection (curves, grades, raised roads, kerbs, trees) + galis + original gali kept | this commit |
| 1c-3 Café in and out | ✅ heroes + interior; your pick pending | 6806167, 9de3f99 |
| 1c-4 Shops | ✅ fronts + interiors; your pick pending | 9de3f99 |
| 1c-5 Facades | ✅ brutalist, 7 colour schemes, tower + slab (passed) | 59d9532, 8add98c |
| 1c-6 Homes | ✅ 12-05 | his room's quilt print, arm lamp, succulent ported; Indian home kit: ceiling fan, tube light, clock, calendar, steel almirah, gas stove + cylinder + cooker, steel rack, water filter, bucket + mug, geyser, slippers, clothes on chairs; tests/kit-sheet.mjs close-ups |
| 1c-7 Nature | ✅ 12-05: sea (shallows, breakers, lace, haze), sand (grains, footprints, wrack, wet edge), worn jungle path, country track ruts, logs + stones on the floor (floor still dark under canopy) | 57bda1f, 9e5aad0 |
| 1c-8 Vehicles | ✅ 12-05: scooter rebuilt (lofted body, leg shield, seat), bicycle mudguards, chain guard, stand, bell, reflector; van as is | 49f7519, afda2da |
| 1c-9 Sky and light | ✅ Block D (day) and Block N (night) done 12-05: real sun and sun shadows; moon with phase and soft shadows, 16 nearest lamps (sodium, LED, tube, shop, bulb strings, lit windows) with pools; **owner picked the new light (right side of `mat-ab-blockD.png` and `mat-ab-blockN.png`) 12-05: "right ones are really amazing"** | design/materials-light-PLAN.md |
| 1d UI/UX | ✅ 12-05: place sign + clock, wallet, needs card, key prompts, toasts, keys card, shop till (click or 1-6), map (Tab), person card + name tag; sheets `ui-before.png` / `ui-after.png` (tests/ui-sheet.mjs) | site/src/open/ui.js |

Order to finish Block 1: M materials → D day light → N night light → people → homes → nature + vehicle leftovers → UI. Research pass for Blocks 2 and 3 done 12-05 (research/R1–R5); plan 08 §8–12 written from it 12-05 (staged build E1–E3 after Block 1; §1–7 + metric amendments in §8h wait for your yes). Block 1 build done 12-05 (UI last), then city sound 12-05 (ac03374: 95 CC0 recordings per place; 299e413: micro texture); Block D/N light picked 12-05 (the new light, right side). **Block 2 approved 12-05:** economy plan 08 §1–7 + 8h signed off; E1 (goods, recipes, minds, houses, trade, prices) next on branch world/economy; E4 added: the whole social layer off tables (minds, interaction, clusters, family tree, nationalities).

---

## Part A · Every ask so far, and where it stands

✅ built · 🟡 partly · ⬜ not started · 🔁 built, but below the bar: redo in Block 1

| # | Your ask (date) | Status | Where it lands now |
|---|---|---|---|
| 1 | City look, not only an Indian gali; better buildings and lane-side things (12-03) | 🔁 streets, buildings and skyline exist but look basic | Block 1 · street + facades |
| 2 | Pedestrians look like normal people, not Indian-coded (12-03) | ✅ everyday style | Block 1 · people polish |
| 3 | Go into a grocery shop, buy (12-03) | ✅ enter, keeper from town, buy | Block 1 · interiors to room grade |
| 4 | Smoke at a cigarette stall (12-03) | ⬜ the kiosk sells, but there's no smoking act | Block 3 · acts |
| 5 | Clothes shop: browse, try on, buy (12-03) | 🟡 browse + buy; no try-on, no wardrobe link | Block 3 · acts + wardrobe |
| 6 | Bicycle, bike, car; riding and driving (12-03) | ✅ ride + drive | Block 1 · vehicle assets |
| 7 | More actions: dance, boxing, kick, crawl (12-03) | ✅ keys 1–6 | Block 3 · more acts, poses |
| 8 | Poses and expressions right (12-03) | 🟡 | Block 1 · characters |
| 9 | Sound effects and music right for every room, shop and thing, made with Infinite (12-03) | 🟡 sound toggle; no per-place music in the open world | Block 3 · sound |
| 10 | Seeding standard for everything: kit + seed, from room to city (12-03) | ✅ seed.js, kits for room → unit → building → street | kept; Block 1 raises the quality of each kit |
| 11 | Beach looks like a beach, jungle like a jungle (12-03) | 🔁 photo-noted tree kit; path, sea and sand fixed 12-05, leaves still flat cards | Block 1 · nature |
| 12 | Pedestrians' own thoughts within the Cloudflare limit; fix "workers expiring" (12-03) | ⬜ cause found (free tier of 10k neurons/day); thought bank not built | Block 2 · minds |
| 13 | Enter buildings, flats, rooms (12-03, 12-04) | 🟡 shops + flats enterable; home interiors filled 12-05 (1c-6) | Block 1 · homes from room furniture |
| 14 | Don't keep the world black; stream it (12-03) | ✅ | done |
| 15 | New physics, poses and rewards for everything added (12-03) | 🟡 rewards for places exist | Block 2 · rewards from the economy |
| 16 | Deep character seeding: head, nose, eyes, mouth, neck, muscles, body types, two sexes (12-04) | 🟡 bodies done (6 types, ANSUR); face parts still painted | Block 1 · characters |
| 17 | Glitch tester (12-04) | ✅ 15 detectors, mutation-proven | kept; grows with each block |
| 18 | Softer, painterly look (12-04) | 🟡 `?look=paint` built; your pick pending | Block 1 · look (decide first) |
| 19 | Research open-world phenomena (12-04) | ✅ 01-phenomena.md | reference |
| 20 | Traffic from real algorithms (12-04) | 🟡 IDM + signal at the zebra; no lane change; no buses | Block 3 · transit |
| 21 | Crowd algorithms (12-04) | 🟡 schedules + crossings; no groups, no ORCA, jitter warn open | Block 3 · crowds |
| 22 | Money algorithm, catalogue of everything money buys (12-04) | ⬜ | Block 2 · economy (now emergent, see 08) |
| 23 | Weather from real-data algorithms (12-04) | ⬜ | Block 3 · weather (invented coastal climate) |
| 24 | Food → brain chemicals (12-04) | ⬜ | Block 2 · food |
| 25 | Train and subway (12-04) | ⬜ | Block 3 · metro |
| 26 | Gather assets and references when unsure (12-04) | ⬜ list made, nothing fetched | Block 1 · asset pipeline |
| 27 | Tiered testing, don't stall on tests (12-04) | ✅ | rule |
| 28 | Every pedestrian has their own life, brain, home; social score; clustering; run simulations (12-04) | 🟡 town of 300 with ties, clusters, score; day schedules; no live minds | Block 2 · minds + society |
| 29 | Split work into code/architecture and design; see it holistically (12-04) | ✅ this plan's two tracks | rule |
| 30 | Invented town name and one invented nation; names follow it (12-04) | ✅ | done |
| 31 | Empty outskirts land; town grows (12-04) | ✅ plots; build is instant | Block 2 · construction from materials |
| 32 | Balanced jobs; rare oddities only (12-04) | ✅ fixed | Block 2 · jobs emerge |
| 33 | Trees all the same size; light not like sunlight; design from real photos (12-04) | 🔁 sizes vary now; the look is still basic | Block 1 · nature + light |
| 34 | People visit nature on holidays (12-04) | ✅ outings by day kind, season and household | Block 3 · more activities there |
| 35 | Enter houses and rooms; shop interiors designed (12-04) | 🟡 | Block 1 |
| 36 | First principles: people invent currency, beliefs, festivals, marriage, politics; free will (12-04) | ⬜ plan 08 §1–12 written; your yes on §1–7 + §8h pending | Block 2 |
| 37 | Manufacturing, raw materials on farmland, goods, trade, collections, expiry, waste: a circular economy (12-04) | ⬜ | Block 2 |
| 38 | Houses built from materials and labour (12-04) | ⬜ | Block 2 + Block 3 (visible sites) |
| 39 | Test several economic systems; read the effect on everything (12-04) | ⬜ | Block 2 · regimes |
| 40 | Ground it in research: economics, sociology, evolution, humanities (12-04) | ✅ research pass done (R1–R5), plan 08 §8–12 written from it | Block 2 · R1–R5 |
| 41 | Design is childish, not at the room's level: design each asset one by one from real references, then seed (12-04) | ⬜ | **Block 1, the core** |
| 42 | Polish UI/UX, assets, elements, characters, inner mind, economy, finance, society, politics, café indoors/outdoors (12-04) | ⬜ | Blocks 1–3 |
| 43 | Real-world imperfection: curvy, uneven, dead-end, raised roads; uneven pavements and trees; asymmetric buildings and shops; refs from outside (12-04) | ✅ streetshape.js, refs/streets.md | Block 1 · street kit |
| 44 | Keep the original gali in one area; more gali streets for social clustering (12-04) | ✅ gali kind (chai adda, chowk, overhead), core districts gali-heavy, original at chunk (-1, 0) | Block 1 · street kit |
| 45 | Materials with roughness, normals, wear on every asset; real sun and shadows by day; lamps, moon and shadows by night (12-05) | ✅ materials (Block M), day light (Block D) and night light (Block N) built; owner picked the new day and night light 12-05 | Block 1 · 1a material library + 1c-9 sky and light |

---

## Part B · The plan

### 1 · Goal

The world reaches the **room's quality**, and its people live by **systems they shape themselves**.

- **Design:** every asset is designed one at a time from real-world references, to the room's standard. Only then is it seeded into variations.
- **Society:** the town runs on a physics layer (land, materials, bodies, time, decay). Its economy, money, culture and politics emerge from people's choices. We can test different starting regimes against each other.

### 2 · Problem

**Design.** The room was hand-designed object by object. The world was generated before its parts were good.

| Where | The room | The world today |
|---|---|---|
| Objects | Each piece has real proportions, layered parts and small details (book spines, frames, an easel, a rug pattern, a lamp) | Boxes with one colour: awnings are flat slabs, facades are flat planes, stalls are few parts |
| Materials | Patterned and textured, with wear | Flat fills; the same brick and paving everywhere |
| Density | A full set of objects, placed with intent | Sparse streets; empty corners |
| Nature | n/a | Leaves are flat cards, trunks are grey poles, the jungle path is a flat orange stripe, the sea is bands (path, sea, sand fixed 12-05) |
| Light | Lamps, a warm and cool mix, shading | Flat sun; little bounce or atmosphere |
| People | The hero has a designed look | Sphere-like heads, painted faces, stiff proportions at street distance |
| UI | Cream cards, pink drop shadow, pill buttons, icons: a designed system | The world HUD is a debug text box; the shop panel is plain |

**Society.** The economy is a rulebook:
- 22 fixed jobs and 8 business kinds, set by us
- wages come from outside, with no goods behind them
- houses appear instantly
- norms are fixed by us: names, marriage, belief

See 08 §2.

### 3 · Scope: three blocks, one branch each, one tracker (this file)

**Block 1 · Design bar** (branch `world/design`). The biggest block, and it goes first.
- **1a Art direction**
  - Lock the look: your pick of print vs paint.
  - Write one design system for the world: palette ramps, line weights, material library, light rig, scale rules.
  - Make it match the room's UI and look.
- **1b Asset pipeline:** a fixed path every asset goes through (section 8).
- **1c Assets, one by one, in this order (most seen first):**
  1. People: face in 3D (nose, lips, eyelids, brows), hair kit, clothes kit (shirt, tee, jacket, kurta-free everyday, dress, trousers, skirt, shoes), carry props, idle poses
  2. Street kit: road surface with wear and patches, kerbs, drains, pavers, lamp posts, signal, zebra, bench, bin, bollard, tree pit, signage, wires, parked bikes
  3. **Café, indoors and outdoors** (you named it): counter, machine, menu board, chairs and tables, terrace with umbrellas, plants, lights; people sitting, ordering, chatting
  4. The other shops: grocery, kiosk / stall, clothes, records. Fronts, shutters, signs and interiors, at the room's grade
  5. Building facades: windows (frames, sills, grilles, curtains), doors, balconies, AC units, pipes, roof edges, water tanks, wear and stains
  6. Homes: room furniture is reused from the room (the room's furniture is the bar) as kits; kitchens, bathrooms and bedrooms filled properly
  7. Nature: palm, broadleaf, conifer and rainforest layers with real leaf clusters, grass, ferns, rocks, sand with footprints, wet edge, foam, waves, forest floor, real paths
  8. Vehicles: car, taxi, van, scooter, motorbike, bicycle; panels, lights, wheels and interiors at close range
  9. Sky and light: sun path, warm and cool bounce, haze, golden hour, night with lit windows and lamps
- **1d UI/UX** in the room's design system:
  - HUD, interaction prompts, shop panel, wallet
  - a map
  - a person card (the name, home and job of who you look at)
  - stills of every screen

**Block 2 · Society engine** (branch `world/society`). Built in code next to Block 1; it only touches `src/social` and `src/sim`.
- **2a Research pass** (5 Sonnet agents, needs your yes): generative economies, production and materials, institutions and culture, regimes to test, agent minds and measurement (08).
- **2b Physics layer**
  - resources on land: fields, groves, clay, stone, water, coast
  - recipes (inputs + labour-time + tools → goods)
  - durability and decay, waste heap, reuse and recycling
  - needs → demand
- **2c Exchange and money, emergent:** give, barter, lend, sell, keep. A medium of exchange arises if people adopt one. The currency's name is invented in the sim.
- **2d Work and firms, emergent:** people copy what works, specialise, hire and form firms. The fixed job and business tables go away, or stay only as a "reference regime".
- **2e Construction:** a house is a recipe (materials + labour-days + a plot). Builders and supply chains emerge. Outskirts grow by actual building.
- **2f Culture and politics, emergent:**
  - **Norms and beliefs** are ideas that spread: marriage customs, naming, festivals, beliefs.
  - **Collective choices:** who decides, rules for the commons, taxes or not, leaders or not.
- **2g Minds**
  - tiers from 07 (Full near you, Lite on the street, Daily for the whole town)
  - the thought bank (zero live AI cost) plus one shared live voice
  - food → brain chemicals, as small graded deltas
- **2h Regimes and measures**
  - **Regimes:** the same seed under barter, commodity money, ledger currency, gift, commons and planned rules.
  - **What we read for each:** Gini, mobility, house-building, waste, clusters, family trees, wellbeing and life stories.

**Block 3 · Living world** (branch `world/life`). This is where Blocks 1 and 2 show on screen.
- **Visible economy:** fields being worked, workshops, a brick kiln or yard, a market day, construction sites that rise over days, a waste yard, delivery carts.
- **Café and shop life:** keepers' hours, queues, regulars, stock that runs out.
- **Acts:** smoking at the stall, trying clothes on, ordering at the café, working a shift, busking, carrying goods, building.
- **Crowds:** walking groups, social force (fixes the jitter), people stop to talk (07).
- **Transit:** lane changes, a bus, one elevated metro line you can ride.
- **Weather:** the invented coastal climate, rain, umbrellas, wet traffic, cancelled outings.
- **Sound:** per-place music and ambience made with Infinite; SFX for every act.

**Out for now:** deploying; police and crime; animals; a phone UI; multi-nation mixing (the structure stays ready for it).

### 4 · Existing constraints

| Constraint | Effect on this plan |
|---|---|
| Browser + three.js; ~60 fps today on the M2 | Every asset has a mesh and draw budget; detail comes from textures and baked parts, not mesh count |
| One shared rig (`man.glb`) | Faces, hair and clothes deform or attach to it; no new rigs |
| Kit + seed + step + ledger + tests | Kept for every asset and system |
| Deterministic | Same seed gives the same world and town |
| Town: 60 years in under 3 s | Block 2 budget |
| Downloads and reference packs need your yes | The pipeline uses web photos as references (viewed, notes taken, never shipped). CC0 packs only with your yes |
| Original world | References are for real-world truth (sizes, parts, materials), never for copying a game or a place |
| No real countries, nations or currencies | One invented nation; the economy invents its own money |
| Tiered tests; mute before runs | quick / section / full |
| Nothing deploys without you | `world.html` stays dev-only |

### 5 · Hypotheses

- **H1, design:** taking each asset through the pipeline (real refs → measured sheet → parts → materials → your pick → seeded variants) brings the world to the room's level. You judge it from side-by-side sheets.
- **H2, cost:** the room-grade assets fit the budget: the city view stays ≥ 50 fps on the M2, with streaming hitches under 100 ms.
- **H3, society:** a small physics layer plus free choice produces trade, money, specialisation, construction and institutions without us writing them (08 H1–H3).
- **H4, regimes:** different starting regimes give measurably different towns (08 H2).

### 6 · Baseline (recorded once, today, `world/street` @ 14284e1)

| Measure | Value |
|---|---|
| Room-grade assets in the world | 0 of ~60 (the asset list in 8b) |
| World HUD | debug text box |
| Kinds of street furniture | lamp, tree, bench, bin, bollard, stall, signal (one simple model each) |
| Tree kit | 9 species, log-normal sizes; flat leaf cards |
| Face parts in 3D | head shape, ears; the rest painted |
| Clothes | colour and style slots on one body |
| Economy | fixed tables; 0 goods, 0 materials, 0 waste, 1 regime |
| Emergent institutions | 0 |
| Town tests | 223 pass; Gini 0.65; 60 years in 0.47 s |
| Glitch suite | 0 fail, 2 warn (jitter, known) |
| Frame rate, city street (M2, browser pane) | ~56–67 fps |

### 7 · Success metrics

| Block | Pass when |
|---|---|
| 1 | Every asset in 8b has a reference board, a measured sheet and an approved hero still. Each asset is in by your pick, not by score. At least 12 seeded variants per kit, all valid. Before/after sheets for street, café in and out, shop, home, beach, jungle, people, vehicles and UI, placed next to the room for comparison. City view ≥ 50 fps; hitch < 100 ms. Glitch suite 0 fail. |
| 2 | 08 M1–M8 (mass balance exact; money emerges in ≥ 9/10 seeds; ≥ 6 trades; prices respond; houses built from materials in 0.5–3 years; stylised facts in band; regimes separable; an institution spreads to > 30%; 60 years < 3 s; deterministic). Thought bank: 0 live calls per pedestrian. |
| 3 | You can watch a house go up over game days. A market day happens. The café has regulars. Rain changes the street. You ride the metro end to end. Each act has its stills and sound. A 10-minute soak passes with 0 glitch failures. |

---

### 8 · Method

**8a · The asset pipeline: one asset at a time**

| Step | What happens | Output |
|---|---|---|
| 1. References | 8–15 real photos of the thing, viewed on the web, with notes on what makes it read as real. No downloads unless you say yes | `design/refs/<asset>.md` (links + notes) |
| 2. Measure | Real sizes and proportions (a café chair seat at 45 cm, a lamp post at 6–9 m, a window sill depth), parts list, materials, how it wears | measure sheet |
| 3. Build the hero | One hand-tuned version at the room's quality: real parts, bevels, textures, small details, wear | hero still: front, ¾, eye level, close |
| 4. Your pick | Hero still shown next to the room and the reference photos | yes, or notes |
| 5. Kit it | Turn the hero's choices into seed ranges (sizes, colours, materials, optional parts, wear) | kit table |
| 6. Variants | 12 seeds on one sheet; all must look right, none broken | variants sheet |
| 7. In the world | Placed by the street, shop or home kits; LOD; glitch suite | world still |

Rule: nothing gets seeded before its hero is approved.

**8b · Asset list, in order** (about 60 assets in 9 groups; each group ends with a sheet for you)

| Group | Assets |
|---|---|
| People | face 3D (nose, lips, lids, brows), hair kit (8 styles), tops, bottoms, dresses, outerwear, shoes, bags, phone, glasses; idle, talk, sit, stand-and-wait poses |
| Street | road (asphalt, patches, manholes, markings), kerb + gutter, pavers, lamp, signal, zebra, bench, bin, bollard, tree pit + grate, street sign, overhead wires, parked bicycle |
| Café | counter, espresso machine, menu board, pastry case, chairs ×3 styles, tables ×3, terrace umbrella, planters, string lights, awning, sign |
| Shops | grocery shelves + fridges + till, kiosk stand + rack, clothes rails + tables + mirror + fitting room, record bins + listening post, shutters, signs |
| Facades | windows ×5 types, doors ×4, balconies ×3, AC units, pipes, roof parapets, water tanks, stains and wear |
| Homes | room furniture ported from the room (beds, sofas, desks, shelves, lamps, kitchen units, bathroom fittings), wall art, rugs, plants |
| Nature | palm, broadleaf, conifer, emergent, understory, fern, grass clumps, rocks, sand, wet sand, foam, waves, forest floor, paths, river |
| Vehicles | car, taxi, van, scooter, motorbike, bicycle (panels, lights, wheels, mirrors, interiors) |
| Sky + UI | sun and sky, haze, night; HUD, prompts, shop panel, wallet, map, person card |

**8c · Society engine** (details in 08 §8 after the research pass): agents with needs + a resource/recipe physics + exchange + imitation learning + spreading norms. Each regime is a starting rule set over the same seed. Monte Carlo over seeds. All of it is headless and deterministic.

### 9 · Options

| Option | Pros | Cons | What if |
|---|---|---|---|
| A. Hand-build each hero in code, room style (proposed) | Matches the room exactly; seedable; no licences | Slow: ~60 assets | Go group by group; you review a sheet per group |
| B. Model heroes in Blender (MCP), export glb, then seed | Better form, bevels, UVs | New pipeline; seeding a glb is harder | Use for the hardest pieces (vehicles, hair, faces) |
| C. CC0 packs (Kenney, Quaternius) as bases | Fast | Generic "asset-store" look, the opposite of what you asked for | Only as proportion references |
| D. Society: write the rules (round-2 Block M) | Quick | Exactly what you rejected | Keep only as the "reference regime" in A/B |
| E. Society: emergent physics + regimes (proposed) | Free will; we can find better systems | Needs research and tuning | 2a research first; one regime at a time |

Recommended: **A for most assets, B for faces, hair and vehicles**, with E for society.

### 10 · Benchmarking: filled per group and block, linked to sections 6 and 7.

### 11 · Critique (initial)

- **Time:** about 60 assets one by one is the longest part. The groups are ordered by what you see most, so the world improves visibly after each group.
- **Emergence risk:** with no rules, a run can stall (no trade, everyone farms). 08's metrics catch this. The fix is better physics, not more rules.
- **The browser budget** may force LOD trade-offs on hero detail. Close-range detail stays; far detail gets baked.

### 12 · Next steps

1. Your sign-off on sections 1–7, and your yes to the research pass (5 Sonnet agents for Block 2, while I start Block 1).
2. Your pick of print vs paint (it sets the art direction for Block 1).
3. Block 1 starts with group 1 (people) and group 3 (the café), the two you see most.
