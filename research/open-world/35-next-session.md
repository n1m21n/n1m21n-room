# 35 · Next session: fill the gaps, finish agent theory and complexity theory, card every system, build the buildings (2026-12-09)

Read this first, then [34-direction.md](34-direction.md) §0 and §6, then [31-agent-theory.md](31-agent-theory.md) §5 and §12.
State at writing: commit e039245f, branch `world/music-player`, map **115/210** links, 0/9 priority links missing,
buildings **18/272** enterable. Nothing pushed, nothing deployed.

## 0 · Rules (unchanged, all of them binding)
- Repo `~/music videos/n1m21n-room-integrate` (the shell cwd resets: always `cd` there). One heavy node run at a time.
- Headless only. No browser runs of the game; ask first. Headless Chrome screenshots of the static map page are fine.
- Agents drive everything: no per-case behaviour. A link is built only when an agent reads it and something changes.
  **No hollow import-only links.** If a link has no honest use yet, leave it open and say why on the card.
- Every new constant gets a row in `site/tests/lab/hardcode-allow.mjs` (P/C/S/T/M/B). Cite only sources you are sure of;
  otherwise tag S and say it is a shape.
- No culture-specific words. 50/50 split: every sim step gets its in-game counterpart (seen, heard, said or felt).
- Build over test: `node --check` plus one gate per batch.
- **Batch the wrap-up** (owner, 2026-12-09): build a big chunk first, then once: rebuild map (`node build.mjs` in
  complexity-map), `node research/open-world/sweep.mjs`, commit with `git -c user.name=n1m21n commit` and no
  Claude/Co-Authored-By lines, republish the map artifact (titled "Town Complexity Map"; the slug depends on the account: 78e31647-... on one,
  e918305e-17f6-4104-a9db-7f7455b7677f on the other, republished 2026-12-10 eleventh pass; find it with list_artifacts query "map", `list_files` first), headless PNG of `#matrix`, send it.
- Technology and Culture systems wait for the owner's yes.

## 1 · Stream A: fill the gaps (95 missing links)
Census: `cd research/open-world/complexity-map && node build.mjs`, then list missing pairs from data.json (snippet at
the end). Row = the system whose file imports; column = the system it reads. A file belongs to the first regex that
matches in build.mjs (note: `social/travel.js` counts as **shared**, not space).

Missing at e039245f:

| Row | n | Missing columns | Honest first ideas (check before building) |
|---|---|---|---|
| physics | 11 | body mind shared society markets money politics municipal media space play | contact.js mass of a person from body.js (stature, fat → kg); thrown.js get-up time from jolt hurt/age; knock.js uses space.js `obb`/`depth` instead of its own circles; damage.js repair price from markets |
| politics | 11 | physics nature body animals mind shared markets money space buildings play | council: flood relief after a downpour (nature); clinic fees capped by legitimacy (body); rate relief for homes deep short (money: watch recursion, purse now calls council) |
| nature | 9 | physics body animals society markets money politics municipal media | plantinst: street trees kept by upkeep (municipal); weather.js reads physics? only if honest |
| money | 9 | physics nature body animals mind municipal media buildings play | purse: sick days cut pay (body: **beware recursion**, clinic townSick calls purse); paper bought daily (media); rent from the home lot's building (buildings) |
| space | 9 | physics nature body animals mind money politics municipal play | reach.js walk speed by age or hurt (body); routes avoid flooded roads (nature); mental map (agent theory rule 7, below) |
| municipal | 8 | physics body animals mind shared money space play | keptOn: the guard off sick shuts the park (body); kept places draw dogs (animals) |
| body | 7 | nature animals shared politics media buildings play | heat strain on hot days (nature); dog bites (animals) |
| mind | 7 | animals money politics municipal media buildings play | worry from the paper's notices (media); money worry from purse gap (money) |
| buildings | 7 | physics body animals shared society money politics | — |
| markets | 6 | physics nature body animals shared play | grocer takings fall on rained-off days (nature) |
| society | 4 | physics animals money media | — |
| animals | 3 | shared media space | dogs keep off busy roads (space) |
| shared | 3 | physics animals play | — |
| media | 1 | physics | the paper prints knocks and crashes of the day (contact log) |

Known traps:
- **Import cycles.** ES modules: a cycle crashes only when a top-level line reads an import before it is set. Fix by
  reading on use (see jolt.js `level`, clinic.js `CLINIC`), not by dropping the link. Test each new file as an entry:
  `node -e "import('./open/agents/X.js')"`. Pre-existing: loading `upkeep.js` first crashes (found.js fills KEEP at
  load); the game's order avoids it. Fix it properly this time (move the KEEP fill to a lazy `keepOf`).
- **Recursion.** purse.js → council.js rateDue reads only the cached rates; keep it that way. Anything purse reads must
  not call purse.
- **Cost.** purse runs per household (thousands): no O(lots) work inside it.

## 2 · Stream B: finish agent theory (31-agent-theory.md)
- §12 handover is still open: **T4 crowded** (`open/agents/crowded.js`, Vickrey bottleneck, departure slots by softmax,
  learn from own trips), demand on roads from trips under way, turns from each trip's route (kills `townlife PTURN`).
  Gates: light@2-4 pass, traffic@1-4 and space@1-3 stay green, hardcode backlog below 59.
- **Rule 7 (34 §6): what each person knows.** A mental map of places walked or told about replaces reach.js perfect
  knowledge for choice. The paper (paper.js `edition`) and talk become how places get known. This is the largest open
  piece and closes several gaps at once (space ↔ mind, media → mind, shared → space).
- Write §10 results for each block as it lands; update §12.

## 3 · Stream C: complexity theory (34-direction.md §6, ten rules)
Turn the "Where we are" column green, one rule at a time:
- Rule 2 (macro perceivable): every computed macro needs a thing people sense. Done so far: price boards, the paper,
  person card worry/means. Next: queues, notices on doors.
- Rule 3 (ledger): council money is a stock now (rates in, keep out). Write the ledger check: town money in = out + held.
- Rule 4 (knock-out test): `site/tests/knockout.mjs`: shut the busiest grocer or clinic, measure the spread (dogs,
  purses, boards, paper, sick days). Not written yet.
- Rule 6 (distributions): report spreads over seeds econ-1..5, not means.
- Rule 8 (pattern register): three target patterns per system at three scales, one held back. Put them on each card.
- Rule 9 (consequences): reputation and law are still missing.
Update the table in 34 §6 when a rule moves.

## 4 · Stream D: card every system on 17 pillars
Pass bar: every pillar ≥ 2 and average ≥ 2.5 (17-quality-pillars.md, strict 0-3, never round up).
Scores live in `complexity-map/pillars.json`; cards in `research/open-world/systems/*.md`.

| System | Card | Average |
|---|---|---|
| physics | physics.md | 1.76 |
| politics | politics.md | 1.25 |
| animals | animals.md exists, **not registered in pillars.json** (fix: set card path and scores) | 1.24 on card |
| nature, body, mind, shared, society, markets, money, municipal, media, space, buildings, play | none | unscored |

Order: register animals; then write cards for **media** (paper, priceboard) and **money** (purse) since both grew this
week; then the rest. Each card: what it is, its links table (built/open, with file), its 17 scores with reasons, the
lift list. Then lift the lowest pillars of each with real builds.

## 5 · Stream E: physical buildings (doc 19, the building programme)
18 of 272 buildings enterable (sweep.mjs "buildings" bar; kits A.. in 19-building-programme.md). Founded grocers and
clinics are walk-ins (towngen LOT_SITES, shopfit.js). Next:
- the next kit by count in the sweep's kit bars; each building type gets an inside, a door, a keeper spot, a clear walk
  (pattern: tests/founded-inside.mjs);
- 50/50 counterparts still owed: the council's kept places (park gate shut on unfunded days, booth line cut), the paper
  board, the dogs' food spot, the clinic's waiting bench filled from `seesDoctorOn`;
- headless proof renders only (build-cache/review), never a browser run.

## 6 · Suggested order for the session
1. Fix the upkeep load-order crash; register the animals card. (small)
2. Stream A: 10-15 links, with idea column as a start, each with a counterpart. (big)
3. Stream B: rule 7 first block, the mental map, if time; else T4 crowded.
4. Stream D: media and money cards.
5. Stream E: one kit or the owed counterparts.
6. Wrap up once (section 0).

## Census snippet
```
cd "research/open-world/complexity-map" && node build.mjs | grep "links present" && node -e "
const d=require('./data.json');const S=d.systems.map(s=>s.id).filter(x=>x!=='room');const has=new Set(d.edges.map(e=>e.a+'>'+e.b));
const miss={};for(const a of S)for(const b of S)if(a!==b&&!has.has(a+'>'+b))(miss[a]??=[]).push(b);
for(const[k,v]of Object.entries(miss))console.log(k.padEnd(10),v.length,v.join(' '))"
```

## Results (2026-12-09, end of session)
- **Load order:** upkeep.js KEEP is lazy (`keepTable`, `keepRows` in found.js and together.js); travel.js reads WALK on
  use. Every agents/*.js, contact.js and travel.js loads as an entry. tests/council.mjs updated to `keepTable()`.
- **Stream A: 10 links, 115 → 125/210**, each with a counterpart: physics→body (a person's mass from stature and BMI in
  a knock), media→physics (the paper prints yesterday's knocks and crashes), animals→space (dogs follow the walked-to
  grocer), money→body (sick days cut pay), money→media (the paper is in the purse), mind→money (the purse gap is mood
  stress and hunger, fed daily to the mind LOD: setEcon was never called before), mind→media (what a reader takes to
  heart: newsOf), mind→animals (dogs seen at one's grocer), mind→municipal (a kept place shut today: booths included),
  municipal→shared (the booth's keep row). together.js now takes its bills from purse.js `billsOf` (one sum). The
  price board counts homes that walk to it by the streets, the same rule as the dogs.
  Smoke on the plan town: 79 readers on day 100; stress > 0 for 6% of people (max 1); dogs line for 1397 of 1404.
- **Stream C:** rule 3 ledger (site/tests/ledger.mjs) and rule 4 knock-out (site/tests/knockout.mjs) written, both pass.
  34 §6 updated for rules 2, 3, 4, 6, 8.
- **Stream D:** animals registered (1.35); media card 1.47; money card 1.44 (Collision n/a). None pass; lift lists on cards.
- **Not done:** Stream B (mental map / T4 crowded) and Stream E (a kit). Of the owed counterparts, the park gate shut
  and the paper board were already in main.js; the booth line cut is in the sim (together.js ringFirst) with no in-game
  sign yet; the dogs' food spot and the clinic bench are still owed.
- Gate: the `together` lab case fails on hours/shared/week, identical at HEAD (pre-existing, not this batch).
- Next: Stream B rule 7 (the paper and talk as how places get known), then the open links named in the knock-out
  (a price per shop, a longer walk felt).

## Results, second pass (2026-12-09)
- **Stream B, rule 7 done for clinics and asking the way:** `open/agents/known.js` (walked within 400 m, told by ties,
  read in the paper for one's own ward, asked). 102 of 487 households walk to a clinic that is not the nearest, a
  median 274 m further. Person card gains a `clinic` row (distance and how they know it). `site/tests/known.mjs` PASS.
  No new system pairs on the map: it adds imports to body→mind, shared→mind, mind→shared and mind→space.
- **T4.2 the town's own rush:** `crowded.js townRush` learns each out-of-town rider's departure at the way out nearest
  home (radial ends, highway ends; lanes x 1800 pcu/h). 729 riders, peak 8:30-9:00, peak/mean 1.93, queues under 1.1
  min. Counterpart: `day.js` sends riders off at that hour (and wakes them for it), so trips under way, and the cars
  townlife puts on roads, follow the learned rush. `site/tests/rush.mjs` PASS. Left as tables: `roadspec DENSITY`,
  `events RUSH` (office queues, not the commute).
- **Lab order leak fixed:** `citygen setTownWorld` is module-global; the `hardcode` case's street town switched it off
  for every case after. `world.mjs` now resets it on a cache hit and `hardcode.mjs` clears it after use. `together`
  then gives its real numbers.
- **The `together` case was never green on its last three bars** (bisected): `shared` and `week` have failed since it
  was written (bb1af13); `hours` fell below its bar of 48 at fa681a5 (43.0), to 21.8 at dd656a9 ("work only the
  share bills need"), and has read 24.78 since bb4d4ad. An open target, not a regression. light@1 (flow 0.56) and
  light@4 (stuck 72 s) fail identically at HEAD.
- **Stream E counterparts (all three owed now built, main.js):** the street phone says "No tone: the line is cut
  today" on a ward's unkept day (booth notice; this seed's one booth is in a funded ward, so 0 cut days); the dogs'
  scraps patch at a grocer while its dogs eat (feedSpots); the clinic's waiting bench, four seats and a line, filled
  from `seesDoctorOn` and the clinic the household knows (clinicBenches: 0-4 a clinic, someone on 30% of clinic-days).
  Checked headless and by bundling main.js (esbuild); not seen in a browser.
- **Frame bug fixed:** the plan's z is the world's less `SPIRAL.dz` (-930 m). The rate notice, price boards, paper
  boards, dogs, post/paper walkers and the way-asking line compared plan positions to his world position, so in game
  they stood 930 m off. All now go through `DZ`/`hpz()`. Worth one look in a browser when the owner allows a run.
- **Dogs and rain fixed:** a dog never ate on a day of rain (strayAt wanted hunger to cost more than wet; at full both
  are 1). Now a tie goes to food: dog 0 eats on 13 of 14 wet days. All dogs still eat at one hour (19 on day 100, 18
  on day 200), since they share the sun and the grocers' hours; left as is.

## Results, third pass (2026-12-10)
- **T4.2 and the lab fixes:** see the second pass above (commit fabdf9b).
- **Stream A, four links, each with its use and its counterpart** (`site/tests/links-a.mjs` PASS):
  - body -> nature (`clinic.js` RAIN_SICK, wetWeight): falling ill is ~1.3x more likely in the week after rain (Carlton
    2014; Levy 2016), the yearly total kept. Measured: 4.37 against 3.15 onsets per 1000 person-days; 2071 episodes against
    2101 without it. Seen in game through the paper's sick count and the clinic bench.
  - society -> money (`day.js` outingOf): a household short of what it needs goes out less, in the share it is short.
    2.7% of rest days out with enough, 1.4% for the 28 households short by over a fifth. Seen as who is at home.
  - space -> body (new `open/agents/gait.js`, `reach.js walkHoursOf`): walking speed by age and sex (Bohannon & Williams
    Andrews 2011). Over-70s take 1.12x the town-mean time to the clinic, people in their 30s 0.94x; used for the clinic
    walk in the day and in the choice to see a doctor, and the walk to meet friends.
  - mind -> politics (`temper.js owedSeen`): a household behind on its ward rate says so on the person card. This seed
    has only one such household.
- **Left open, with reason:** markets -> nature (rain does not cut a grocer's year; food is bought on another day).
  Missing links: 85 -> 81.
- **Stream A, second batch, four links** (`site/tests/links-b.mjs` PASS):
  - body -> animals (`clinic.js` BITE, bites, bittenOn): ~0.7 bites a dog a year over the ward's people (Sudarshan 2007),
    each bitten person makes the five vaccine trips (WHO days 0, 3, 7, 14, 28). 53 bitten this year against 49 expected;
    258 of 262 dose days are a walk to the clinic. On the clinic bench in game. High (about 4% a year) because this town
    keeps one dog per 20 people, twice the national ratio.
  - space -> mind (`reach.js marketOf(T, home, p)`): a shopper goes to the grocer they know (known.js), in the day and in
    the shop/meeting sim (together.js). 27 of 482 households shop away from their nearest grocer.
  - society -> media (`day.js`, `PAPER.read`): a paper reader reads it at home after the round, half an hour or what is
    left of that time at home. Shows as the act "reading the paper".
  - money -> nature (`purse.js RAINED`, rainedOff): a labourer is not paid on a day of heavy rain (51 days this year) and
    stays home that day. One labourer's household: 134,806 a year against 142,849.
  - Test fix: no household owes rate on this seed now, so links-a plants a debt to read the worry line.
- **Left open, with reasons:** politics (11) and physics (10). politics.js is a closed engine on the economy's own state;
  council.js has one act, the ward rate, and its missing links would need a new policy the town chooses (shop rates, rate
  relief: relief would loop through the purse). Physics is motion (contact, throws, dents) with no person or price behind
  most of it; get-up time by age is honest but needs a person on the thrown body first. buildings -> money (worn fronts on
  short households) waits on a wear amount in the look: today's wear variants are patterns, not degrees.
  Missing links: 81 -> 77.

## Results, fourth pass (2026-12-10): every missing link closed (77 -> 0)
- **One batch closes the rest of Stream A.** Each link has a use the town feels and a place it shows in game.
  `site/tests/links-c.mjs` checks them on the plan town, and links-a and links-b still pass. Census: total 0.
- **New hubs, so one honest use serves several systems:**
  - `world/fabric.js` (buildings): rooms (moved from temper.js) and the floor a household lives on.
    - Stairs: a slow walker (Studenski 2011) on an upper floor, or anyone on wet stairs.
    - Ground floors take water in a downpour. Fully kept drains back up only at the sky's top; a short rate lowers that.
      312 floods on the first storm day.
    - Old owned flats put by a repair fund in the purse (WEAR 30 years, FIX per m2).
    - A dog at the gate.
    - Kin or friends within 40 m (190 people).
    - It all shows in the person card's worry and family lines.
  - `green.js` (nature): verges by ward, 0.56..0.72.
    - Rain, funding and park keep add to them; pot plants on homes not short, and grocers' compost, add a little.
    - Children's feet and the dogs' digging take some back.
    - Bins tip in a storm gust over 17.4 m/s: drag on the bin against its weight, Beaufort gusts.
  - `council.js asksOn` (politics): each ward raises what touches most of it (knocks, sickness, dogs, bare verges,
    a short rate, crowding, a far clinic or grocer). It goes in the paper weekly. Funding swings with the politics slider.
- **Links by the systems they serve:**
  - **physics:**
    - A crash costs 5 hurt days' pay (purse), keeps the person home the next day (day.js), and a close tie goes round
      that evening (meet.js visitOn).
    - The street's repair comes out of the ward's keep (upkeep mendOf).
  - **body:**
    - Onsets rise with crowding inside each ward, with the ward total kept: 3.26 a year crowded against 1.36 roomy
      (WHO housing guidelines 2018).
    - Close ties call on the sick (callersOn).
    - The clinic card names its street and today's walk.
  - **animals:**
    - Each dose of the bite course costs half a day's pay.
    - Word of a bite reaches the ties (145 people).
    - Dogs are placed by street.
    - A child near dogs is walked to school (101).
    - A close tie calls round the day after a bite (8 visits).
  - **space:** `walkHoursOn` slows the walk for rain (Cham & Redfern), potholes, a waste detour and dogs near the door.
    A household not short rides part of a long trip.
  - **markets:**
    - `found.js shopDay` gives the counter's line: a sick keeper, rain, a crash outside, dogs, the slate.
    - Till prices swing with the trade slider.
  - **money:** need adds repairs and a private waste bill where the ward's point is not kept. Income swings with the
    economy slider. The lost days add hurt and dose days.
  - **every system -> play** (`settings.js swing`): climate, economy, trade, social, politics and mind sliders scale the
    town's own swings. Vol 1 leaves everything as measured.
- **Dormant on this seed, real elsewhere:** the only founded town has no ward park and no waste point.
  - The park-held-by-a-pack rule (together.js) and storm bins (green.js) have nothing to act on here.
  - shared -> animals stands on the bite visit, which does fire.
  - Dogs sit at 185 of 190 grocers, so a pack at a counter is normal there and is not used to turn meetings away.
- **Fixes found by the test:**
  - Street names were objects (`{en}`) in four places.
  - The verge formula floored at 0: children per lot and dogs per hundred were far over scale.
  - `reach.js nodeOf` could run before the walk graph existed, now that the purse asks for it.
- Missing links: 77 -> 0.

## Results, fifth pass (2026-12-10): ten new public buildings, physics round 1 on the pillars

**Buildings (stream E).** Kit A got ten new types:
- ward reading room
- coaching centre
- childcare
- nursery
- primary school
- secondary school
- college
- ITI
- bank
- hotel

Each new type has:
- a face (civicface.js), so civic-face passes with 28 types, no two alike;
- fees (till.js), so kita-till passes;
- callers (occupancy.js). Childcare and nursery are drop-off and pick-up. kita-people passes with 23 types.

`fits` in public.js now turns the plan to fit. The public floors' rooms are planned for the player's own body: WALKER 0.3 m (layout.js). The 0.22 m planner body is kept for homes, because setting it to 0.3 everywhere broke pack-p6 (236 fails) and pack-p7 (123 fails). This change fixed the ward reading room on seed #2.

**Physics, round 1 on the 17 pillars** (systems/physics.md). Every pillar is now 2 or more. The average is 2.06, which does **not pass**: it must be 2.5. What was lifted:
- **Sound:** an impact sounds by band and material (audio.js impact).
- **Society:** a knocked parked two-wheeler is its owner's bill. Whatever you can't pay, they hold for the year and say when you talk to them (contact.js parkedKnocked, talk.js).
- **Life:** for 7 days, a road where someone was hit is driven at 0.75 of the speed (contact.js WARY, traffic.js stepLane `wary`).
- **Edge:** a staggering body passes the push on to the next person (pedestrians.js passOn), and wet grip is tested.

The new tests all pass: tests/impact-sound.mjs, physics-life.mjs, physics-society.mjs and physics-edge.mjs.

**Bug fixed: the plan frame.** The game passes world points, and the town plan sits at z + dz (dz = −930 m on the main seed). contact.js was reading wards, streets and grip at the world point, 930 m off. Now `planAt` subtracts `T._dz`, which main.js sets from SPIRAL.dz.

**Open, each with its reason**
- **Counter-hall reach on seed #2** (core on the east): post office, utility offices and bank. The flood reaches only the core and the public east side. The lanes west of the rails, and the street-door foyer, are cut off. This failed before this pass. Shortening the rails and widening the gap did not fix it, so the counter_hall plan needs its lanes laid out from the door side.
- **Hotel lobby and restaurant:** the planner fails in pack-p5 (the guest_room lie point; no layout for the restaurant). This also failed before this pass.
- **Kit C halls** need their own shape. Today they reuse the kit A unit column.
- **12 room cells** have no honest use yet, so they stay empty rather than being filled with import-only links:
  - into the room from physics, nature, animals, shared, markets, money, politics, municipal and space;
  - from the room to money, politics and municipal.
- **Gameplay counterparts still owed:**
  - the park gate shut on unfunded days;
  - the booth line cut;
  - the paper board;
  - the dogs' food spot;
  - the clinic bench.
- **Household money:** in physics-society, lot 2's household purse reads −1,986,493. Something keeps charging a household with nothing. Check purse.js `spend` and `owes` across years.
- **Physics, round 2:** eight more pillars must reach 3 (the AA+ reference) before physics passes. Candidates:
  - Sound, with recorded takes;
  - Life, with walkers keeping off the spot;
  - Look, with scuffs and debris that stay;
  - Interaction, with pushing a stalled ride and picking up a knocked bin;
  - Systems and Edge, with saving knocked props and mid-knock state;
  - a knockable stall, so markets → physics is real.

## Results, sixth pass (2026-12-10): physics round 2

- New `open/marks.js` holds what a knock leaves on the street: fallen bins and two-wheelers where they settled, glass, plastic or spilled-goods pieces, and crash scuffs. A two-wheeler is stood up by its owner the next day. Pieces and bins wait for the ward's sweeper: 1 day when funded, up to 7 as funding falls (council.js fundedShare). Scuffs last 30 days.
- Save: marks, wary roads and the owed amounts (with what each is for) go to localStorage `n1m21n.world.marks.v1` once a game day and on pagehide. They are restored at start, and knock.js `layDown` lays the props back down as chunks load.
- Walkers step round fresh pieces (townlife.js spotBoxes). Pressing E beside a fallen bin or two-wheeler stands it up (main.js standBack, knock.js right).
- Market stalls (towngen.js `g.userData.stalls`) spill when a ride runs into one at hit or crash speed. The nearest vendor household loses half a day's takings, paid from your purse; the rest is held and they say "our stall" (talk.js).
- Tests: physics-marks.mjs and physics-laydown.mjs PASS. Hardcode rows added for SWEEP, SCUFF_DAYS, DEBRIS, SPILL, REACH_DOWN, MARKS_NEAR and STALL_R.
- Physics after round 2: [3,2,2,2,2,2,2,3,3,3,2,2,2,2,2,2,2], average 2.24. **Not passing after two rounds**: this was reported to the owner, who decides whether to do a round 3 or move to the next system.
- Still open: a body mid-flight is not saved; stalls are not solid (a ride passes through after the spill); household money is still deeply negative (−1,088,154 for one vendor), the same item as before.

## Results, seventh pass (2026-12-10): physics round 3. Physics PASSES

- Interaction: G lifts a fallen bin (25 kg at most), carries it at his hands; E sets it down standing (back in the chunk bake there), G throws it (knock.js lift/hold/toss).
- Society: new `open/fines.js`. A hit on a person seen by a walker within 12 m, or any crash, is booked; the fine is 3 or 10 of the police outpost's fine line × price level, paid at the outpost's till (oldest first), doubling after 30 days. Paid fines count with the ward's rate in council setFunded, so they fund the sweeper. The struck say it till paid.
- Readability: a dues pill beside the wallet (fines with the nearest outpost's distance; what households hold).
- Seeds: knock spin is drawn from the prop id and the blow (knock.js draw), not Math.random.
- Edge: bodies mid-flight or carried are saved lying where they are; malformed saves are dropped whole, bad entries skipped.
- Tests: physics-fines.mjs (new), physics-laydown.mjs (carry, throw, seeded spin) PASS; hardcode rows FINE, CARRY.
- Physics: [3,2,2,3,2,3,3,3,3,3,2,2,3,2,3,2,2] = 43/17 = 2.53. **Passes the 17 pillars** (1/15 systems).

## Results, eighth pass (2026-12-10): media rounds 1-2. Media PASSES

- Found: the paper board looked for 'post office' lots, but post offices are the planning table's facilities, so it was never drawn. Now `paper.js standsOf` puts a stand out front of each post office on its street side.
- Dimensions, Look, Collision: two newsprint pages, each a broadsheet front page (305 x 578 mm), on a solid 0.7 x 1.85 m stand (S3 box).
- Interaction, UI: the post office counter sells the morning paper (PAPER.price) into the satchel as a doc; E reads it off the stand or the satchel in a reading card (ui.read); a bought paper keeps its day and says how old it is.
- Sound: homes with the set on this evening are heard through their windows 18-22 h (paper.js radiosHeard, main.js soundSpace).
- Society -> media: the town's count (living, born, died) in the edition; the rates line now reads the council's funded shares (it printed nothing before in a town with no kept lots).
- Measured (tests/media-town.mjs): readership against ward brokenness, Spearman -0.64 (1.6% vs 7.3% of days); 13.3% of paper-days saved a walk to a shut shop; same seed same paper; edition 0.63 ms.
- Fixed an import cycle till.js -> paper.js -> council.js -> fines.js -> till.js (fines reads its line lazily). together.js townRest now keeps the year's `felt` totals.
- Media: [2,2,2,2,2,3,3,3,3,3,2,3,3,3,3,2,2] = 43/17 = 2.53. **Passes the 17 pillars** (2/15 systems: physics, media).

## Results, ninth pass (2026-12-10): money round 1, the debt bug. Money 2.25, not yet passing

- Found: 438 of 487 households were in debt (median -246,762, deepest -3.1M) and the purse clipped debt to 0, so nothing in the game saw it. The books balanced: no money lost or made, it was owed to the outside.
- Causes, each traced on single homes (town.js `pay` gained an `onPay` trace hook):
  1. 40% of income was spent above the floor whatever the purse held.
  2. Last year's pay was read as this year's income.
  3. The year's travel was not in the bills.
  4. Members' savings never cleared the household's debt.
  5. An over-rented home never moved.
- Fixed in town.js `incomes` and `households`, travel.js and kit.js:
  - BUFFER: a month of bills kept in hand [est];
  - DEBT_PAY: a quarter of debt worked off a year [est];
  - h.trav;
  - no vehicle bought while in debt;
  - downsizing.
- Now 15% of homes in debt, 12-18% over 12 seeds (was 91%), median +4,069, Gini 0.86 (was 0.96). The books are still exact.
- purse.js counts debt as a bill and returns named parts; the person card shows a purse line.
- found.mjs was re-run: founded.js and households.js are regenerated. The town's one street phone (ward 15) was not voted up in the new run, so no ward keeps a place and no rate is printed. That is emergent, and not forced back.
- use-queue now counts 5 post office lines (the paper).
- town.mjs: 939/14 (was 938/15; its population band of 250-350 predates this). econ.mjs M4 and M8 fail the same before and after.
- Money: 36/16 = 2.25. References is 1. Round 2 needs a source for the floor of living and the food share, and four more 3s.

## Results, tenth pass (2026-12-10): money round 2, checked against the national consumption survey. Money 2.44, not yet passing

- Source: MoSPI HCES 2023-24 fact sheet (urban India): mean MPCE Rs 6,996, Gini 0.284, poorest 5% Rs 2,376, richest 5% Rs 20,310, food 39.68%.
- Found: earners worked only to cover the floor, so nine in ten spent exactly the floor (consumption Gini 0.07). The floor was near the urban median.
- Fixed: floor = poorest 5% (2,851 tha), earners work for their home's wants too (share 0.4 unchanged), FOOD and FOOD_SHARE from the survey feed the grocers and price boards.
- New test money-hces.mjs: 5 seeds, mean +8 to +14%, Gini 0.257-0.269, both tails near the survey. money-debt: 6% in debt, wealth Gini 0.69.
- found.mjs re-run: 510 foundings, 223 grocers and 15 clinics standing.
- Money 39/16 = 2.44. One more 3 needed; Life is nearest (restDays' purse should count the home's wants).

## Results, eleventh pass (2026-12-10): money round 3 (PASSES), politics rounds 1-3 (PASSES)

- Money r3, Life: restDays' purse now carries the home's wants (town.js wantsOf, the same wants incomes works for). On paired runs a home that wants more works more days: Spearman 0.44, 17.4 → 19.3 h/week (money-life.mjs). DEBT_PAY is now the RBI cap (C). Money 40/16 = **2.50, passes**.
- Politics r1: the council office is paid by a town rate, its roster at trade pay plus rent (council.js councilKeep). Rs 200 a head, inside the City Finance Portal small-city band Rs 189-571. The clerks are paid only out of what came in, so the window is shut on the unpaid share of days (officeOpen, useworld.js shut).
- Politics r2:
  - The year's last general body meeting writes off the arrears of homes that could not pay on most days (RELIEF, S), and next year's rate carries it.
  - The paper prints it.
  - New politics-society.mjs: unpaid rate, write-off and burden by income fifth.
  - A council notice board stands at the office door; E reads it (councilStands, noticeLines; reach.js lists the planned office as a place).
- Politics r3:
  - Homes with the cash put the rate off unless they mean to pay. Whether they do comes from duty (conscientiousness), what the ward paid last year, and the office's open share (willOf, WILL, C).
  - Collection settles at 48 → 47 → 46 → 46% against Karnal MC's 47% (2024-25).
  - Edge cases for will and the write-off. The rate cache is keyed on the write-off.
  - Politics 40/16 = **2.50, passes**.
- media-town.mjs: its seeds check compared a town that had run its rest year against one that had not. A short ward's notice exposed this once collection fell. It now runs both.
- found.mjs re-run: 557 foundings, 214 grocers and 15 clinics standing.
- Gates: council, politics-refs, politics-society, money-hces, money-debt, money-life and media-town pass. town.mjs is 938/15, the same as after money r3 (the time limit, the population band and mc10's plot cap). The hardcode tool finds no unlisted constants.
- Open:
  - At 47% collected the office opens 175 of 365 days; the council needs its other income (state grants) next.
  - The notices have not been read at iPad size.
- Next: the next lowest system on the matrix (Technology and Culture still wait for the owner's yes).

## Results, twelfth pass (2026-12-10): the physical round for the four passing systems
Owner asked "Build physical first" (the 50/50 rule had slipped to sim-only for money and politics). Built:
- Politics: a line at the council counter (occupancy.js LINE), callers from the homes that pay (council.js counterAt,
  VISITS; the March rush fills it), and the 25 clerks are townspeople who walk in from home (council.js clerksOf,
  day.js, game.js staffAt). tests/politics-counter.mjs PASS.
- Money: grocer A-frame chalkboards by hand (priceboard.js AFRAME), coins and notes on every till (shopgoods.js).
  tests/physical-props.mjs PASS.
- Physics: debris shards / panel pieces / produce with thickness, size and tilt (main.js drawMarks).
- Media: nothing new this pass (its stands, paper and radios were built before).
Gates: council, politics-refs, politics-society, knockout, media-town, money-life, founded-inside PASS; town.mjs the
same 15 failures. Built count: 4 new kinds of object (line, walking clerks, A-frame, change dish), 1 restyled (debris).
Not seen in the game yet (no browser run): the pillar scores stay as they were until the owner looks.
Next: coins in the hand when paying; then Animals (1.35).

## Results, thirteenth pass: the one browser run (owner yes, 2026-12-10)

Ran the game once (vite integrate-vite, `world.html?day=72&hour=11&tier=low&dpr=1`). World z = plan z − 930.09 (BEACH_Z0 130 − LAND.beach 1060.09). Scores NOT changed: nothing seen earns a Look 3.

Seen:
- **Council (plan 118,72 → world 117.9,−858)**: the compound shows a plain brick office block behind a blank compound wall. The portico/flag/name-board front did not read from the street side we stood on. The notice stand is there but stands against the blank wall, unlit and hard to read. Did not get inside: `world.nearestDoor()` found no door anywhere round the block (checked 5 spots), so the counter line and clerks were NOT seen.
- **Grocer A-frame (world 103.6,−789.3)**: reads as an A-frame chalkboard with chalk text. Faults: the timber frame renders near-black (0x6B4A2E goes dark in shade), it stands on the road side of the kerb, and the wall behind is blank, with no shop front read.
- **Crash heap**: `struck()` called from the console stored 2 heaps (glass, plastic) on day 72 beside the player, but `drawMarks` drew nothing (marks group empty, no errors, frame loop running ~9 fps, served code current). Unsolved: suspect the heap's `ward` is null (planAt got world coords; `T._dz` is undefined) or the distance filter. Next time, test it headless first: call onStreet + the drawMarks filter in node with a real crash position from hurtRide.

Fixes to make (code first, headless checks):
1. The council door: why nearestDoor finds none; make the counter hall enterable. Put the notice stand at the gate, facing the street.
2. Price board: footpath placement (inside the kerb, by the shop door), and a lighter frame colour or a lit material.
3. Debris draw: find why a stored heap isn't drawn.
4. Then one more owner-approved browser run to score Look.

## Broad view for the next sessions
- 4/15 pass (physics, media, money, politics) but only on sim pillars; **Look is 2 everywhere and the built world lags the sim.** Do a "physical debt" pass across all four before new systems: door reachability, placement on footpaths, readable boards, debris drawing, coins in the hand when paying.
- Add a headless "can the player reach it" test: every facility a system leans on must have a door nearestDoor finds, and every prop must stand on the footpath. That would have caught 2 of today's 3 faults without a browser.
- Then the matrix order: Animals (1.35), then the ten uncarded systems. Technology and Culture still wait for the owner's yes.
- Keep browser runs rare and planned: a list of spots in world coords, the hero hidden for close shots, one run.

## Results, fourteenth pass (2026-12-10): Animals, system by system with in-game shots. Animals PASSES

Owner: "work system by system, they pass all pillars, and take screenshots in the gameplay". Play gate:
`node site/tests/play/systems.mjs --only=animals` (149 checks; shots in build-cache/review/play/systems/dog-*.png).
Commits f91f9ab, c50a45d.
- Bodies: jointed dogs in the world's toon material and ink line (they had drawn pure black in Lambert). Lie, stand,
  trot (diagonal pairs), run; head down at the food; ears back and tail tucked in fear; wag when petted; tail low
  when hungry.
- Place: a dog lies up on the walk by one of the homes that feed its grocer, with no two dogs in one spot (strays.js LIE).
  It walks to the grocer by the streets (reach.js walkPath) and eats lined up along its walk. About 135 dogs had been
  piled on one door.
- Hands: E pets a dog; G gives it food from the satchel, which resets the sim's hunger for the day (strays.js feed).
  Dogs are solid to him and to each other. A knocked dog yelps and runs off round walls. An eating dog growls, then
  barks.
- Two real bugs found by the shots:
  - Dogs updated inside hud(), so four times a second at 40% speed. They now update every frame.
  - A dog was drawn only if its lie-up spot was in sight, so dogs coming to eat were missing. Either end of its walk
    now counts.
- Life: each dog has its own nerve (BOLD, B), so 76 of 135 eat at the first dusk hour, not all of them.
- Systems: a household with a dog's year of food to spare keeps the dog at its gate. The food is priced as FOOD
  scaled by the dog's energy need, 70 kcal x kg^0.75 x 1.8 (DOG_KCAL, C), against KCAL.adult. It comes out of the
  household's purse (spend), and the dog eats at the gate after dark. In play, 214 of 4164 dogs are kept.
- Sound: yelp, growl, bark and huff, by distance. After dark a dog lying up barks at a stranger within 6 m, and the
  street answers (one bark set off 7 dogs).
- Pillars 1.35 → 2.53, **passes**: [2,3,2,3,3,3,2,3,3,3,3,2,3,2,2,2,2].
- Gates: knockout, links-b, links-c and money-hces pass. The paper's "took" count moved 68 → 60 because some
  households now spend on a dog.
- Local only: site/node_modules was a symlink into the removed n1m21n-room-acoustics worktree. It now points at
  n1m21n-room/site/node_modules, which has the same devDependencies.
- Open: Edge cases 3, Look 3 (fur, a breed sheet), dogs sheltering under eaves.
- Next: the next lowest system on the matrix, using the same loop (fix, play gate, shots, card).

## Next: Markets (surveyed 2026-12-10, no card yet, nothing built)

Same loop as Animals: write `systems/markets.md`, score the 17 pillars honestly, lift them with real builds, and prove each
lift in `site/tests/play/systems.mjs` with a new `markets` section and its shots.
- **What exists:**
  - Sim: the agents found grocers (found.js sellYear: margin against rent, nearest-seller buyers). shopDay greets
    you with the day's news (sick keeper, rain, crash, dogs, credit to friends).
  - Days: people's days carry a 'buying' trip to the grocer they know (day.js); on a shut day they walk on to the
    next one.
  - Play: you buy by weight at a founded grocer's counter. The till is useworld.js / till.js FEES.grocer, the stock
    comes off the morning's shelf (together.js shelfOn, main.js stockOf/BOUGHT), and counters have queues (queue.js).
    The old city shops (main.js setupShop, shopfit.js GOODS) are a second, hand-priced shop system.
- **Faults found (first principles):**
  1. Grocer prices are about 10x too cheap for the town's own money. A week's food for one costs 6 tha at the till,
     but the town's food budget is FOOD/52 = 64 tha (kit.js FOOD 3331 a head a year; 1 tha = Rs 10). Derive the
     prices from FOOD and energy content, with the grocery margin (kit.js BUSINESSES.grocery.margin 0.2); allow rows
     for any shape numbers.
  2. Two shop systems: shopfit GOODS are hand-set base prices ±15% (hardcode backlog: satchel.js#PRICE "prices from
     the econ market"). Decide whether the old city shops read the same price law.
  3. To check in play: whether a founded grocer is a walk-in (interiors site), and whether the 'buying' townspeople
     show up inside or in its queue. The probe was started, not run. It needs `world.step(5)` first, because
     `strays.list` is lazy.
- **Likely low pillars:** Sound (only the door and till fx), Life (only the keeper is inside), References (no
  sourced prices).
- **After Markets:** the other uncarded systems (nature, body, mind, shared, society, municipal, space, buildings,
  play). Technology and Culture still wait for the owner's yes. Animals' own open items: Look 3 (the "eat" shot
  shows a dog with its head up), Edge cases 3, dogs sheltering under eaves.

## Results, fifteenth pass (2026-12-10): Markets and Nature r1, both carded, neither passing yet

Owner, mid-pass: "why do we have such long tests? why arent u working". The play gate boots the whole town (5-10
min); four reruns went on my own test bugs (site ids are in the world frame: plan z + dz; the boot strips HUD cards;
?manual=1 runs no rAF; editing src mid-run reloads the page under vite). Rule now: one play run per system at the
end, check lookups in node first, never touch site/src while a run is going, keep building while it runs.
- **Markets r1** (`systems/markets.md`, 2.29, all pillars at 2): prices from the town's food budget (a week's food
  73 tha in play, rice 4), local level per grocer (and the world-frame key bug that had every till at level 1),
  shoppers inside (24 at 18:30: 9 browsing, 14 in line, 1 buying), the grocery room tone and murmur count, keeper's
  cut said, the A-frame and the produce cards chalk the grocer's own prices (were dice). Play also showed the shelf
  sold out by 18:30 ("Nothing in today") while the shelves still look full: that is the r2 Look lift.
- **Nature r1** (`systems/nature.md`, 2.24, all at 2): a storm gust over a bin's tip blows the loaded street's bins
  over (play: day 25, 23.8 vs 17.4 m/s); a ward's grounds grow as thick as greenOf; showers on the game clock and seed.
- Play gate: `tests/play/systems.mjs --only=markets,nature`; shots copied to `build-cache/review/r1-shots/`.
- **Next:** Markets r2 (stock thins on the shelves with the day's kilos; sold-out told at the card; credit; till
  slip), then Nature r2 (storm on screen, birds seen, verge colour). Then the next uncarded system (body, mind,
  shared, society, municipal, space, buildings, play). Technology and Culture wait for the owner's yes.
