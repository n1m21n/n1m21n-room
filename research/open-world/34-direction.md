# 34 · Direction: systems, the network between them, and the work streams (2026-12-09)

The owner asked: are we going the right way? This file answers that and holds the direction so later sessions
keep it. It sits above 31 (agent theory), 32 (agents hold the city), 33 (the whole plan) and 17 (the pillars).

## 0 · The owner's correction (2026-12-09, read this first)

> "The direction we have to work on is a hyper connected set of systems, all of them to each other, and we make
> sure each system is of high quality and everything we build crosses high scores in 17 pillars."

This replaces "no leaves" as the goal. The aim is the **full network**:

1. **Every system links to every other, both ways.** There are 15 systems (the complexity map's list; the room
   studio is left out). That makes 210 directed links. Each link is a **named channel**: what flows, in sim terms.
   Some examples:
   - weather → body: wet clothes chill
   - media → markets: an advert moves footfall
   - tax → municipal: the clinic's budget

   An import alone does not count. The map's import count is only a proxy until each channel is written down.
   A pair with no honest channel gets one line saying why, and it stays on the list as a question, not a pass.
2. **Each system is high quality on its own.** Every system gets a **system card** scored on the 17 pillars
   (17-quality-pillars.md), and it is held to the same strict rule: every pillar ≥ 2 and an average ≥ 2.5. A pillar
   that does not apply to a system says why. Systems are scored the same way buildings are.
3. **Everything we build passes the 17 pillars.** That covers each block, each channel and each thing. No new link
   is done until the thing it touches still passes.

**How it is measured:** `complexity-map/build.mjs` counts the links present out of 210 and lists every missing pair.
It reads the system cards' scores from `complexity-map/pillars.json`. The map page shows both. Rerun it after
every block. The two numbers that must climb are **link coverage** and **systems passing the pillars**.

**Order:** take the system with the most missing links that has a card scoring ≥ 2. Write its missing channels
in the census order (what the agents want first). The nine priority links in sections 1 and 8 go first.

## 1 · The short answer

Yes, it is the right direction. It already matches the laws in 31 and the gate in 17. Four things are off, and
section 4 fixes them:

1. **Physics is a leaf.** Nothing in the sim reads it. Being knocked over or nearly hit by a car never reaches
   anyone's body or mind. Spatial awareness does not exist yet.
2. **There are two minds.** The deep mind (sim/, 34 files: emotion, memory, neurochemistry, self-model) runs only
   the room character. The town's people run on laws.js. The bridge, open/mind_lite.js, is imported by nothing.
3. **Media is a leaf.** The TV and the jukebox read nothing from the town. News, adverts and gossip do not carry
   information between people. Only talk between ties does (together.js `heard`).
4. **Two clocks of money.** Tax and politics live only in the 60-year history (social/econ/politics.js). Today's
   people pay no tax and never meet the council, so the tax system is not felt yet.

## 2 · The stack, as the owner put it

Each layer is built on the ones below it. Each one needs a sim side and a 3D side (the 50/50 rule) and has to pass
the 17 pillars before it enters the game.

| # | Layer | What it is | In code now |
|---|---|---|---|
| 1 | **Physics** | Bodies, contact, collision, light, sound, weather, water | open/collide, contact, knock, thrown, touch; world/sky |
| 2 | **Biology** | The body's stores: energy, food, sleep, health, strain, warmth | laws.js BODY, clinic.js sickOn, together.js strain **35:** the paper's notices and knocks now become a reader's worry (temper.js newsOf); a shut kept place and the dogs at one's grocer too. |
| 3 | **Individual mind** | Drives, value, expectation, learning, emotion, memory (31: L2-L4) | laws.js choose/predict/learn; sim/ (room only) **35: ledger written** (site/tests/ledger.mjs): ward by ward, in = out + held, scaled from the sim's sample to the ward's people; passes (ward 15: 3000 in, 3000 out, 0 held). |
| 4 | **Shared mind** | Ties, conventions, norms, focal points, beliefs about others (L5-L8) | together.js, meet.js, graph.js, kin.js **35: knock-out written** (site/tests/knockout.mjs): shut the busiest grocer: 93 homes walk on (median +43 m), 77 of 80 dogs follow, boards and paper move; purses, sick days and mood do not (open links, named). |
| 5 | **Grounded institutions** | Market, money, wages, prices, tax, the council, clinics, schools, police | found.js, till.js, social/econ/* |
| 6 | **Media and communication** | Talk, phones, letters, the paper, radio, TV, signs, adverts | together.js bits 9-13, telly.js, jukebox.js **35:** knockout reports p10/median/p90, not means. Over econ-1..5 still owed: FOUNDED holds one world seed only. |
| 7 | **Town form** | Buildings and roads as frozen choices (L9) | townplan.js, towngen.js, found.js |
| 8 | **Play** | What the player sees and does, measured against the best open-world games | main.js, the 17 pillars **35:** register on the animals, media and money cards (person, ward, town; one held back each). |

Spatial awareness is not a layer of its own. It happens where layers 1, 2 and 3 meet. A person **perceives**
(physics: what is in sight and earshot), **feels** (body: a knock hurts, a crowd tires) and **knows** (mind: a
mental map built from walking it). Section 4 W1 builds this.

## 3 · Everything connects: the network, measured

The owner's point is complexity theory: the systems form one network, not a row of separate modules. That can be
measured. `node research/open-world/net.mjs site/src` counts which system's files import which. Run 2026-12-09:

```
reads→    physics    body    mind  social economy   civic   space weather   media    game
physics         ·                                               1
body                    ·       3               1
mind                    2       ·       1                               1
social                          6       ·               5      17       3
economy                                 1       ·               7
civic                           2       5       1       ·       4
space                           5      10       4       3       ·       1               4
weather                         2       1                       7       ·
media                                                           1       1       ·
game           11       2       4       7       7              50       2       2       ·
```

Read it this way: a number in row A, column B means A's files import B's that many times.

- **Physics column:** only the game reads it. No sim layer feels contact.
- **Media column:** only the game reads it. Nobody in the town gets information from media.
- **Social → economy is empty.** Daily purses live inside together.js. The economy model (econ.js) runs the
  history only.
- **Space is the hub** (most rows read it). That is right, since walking distance is how every choice is costed.
  But it means space is distance only, with no bodies in it.

Imports are only a first proxy. The real network is the feedback loops: which stock (a larder, a purse, a mood)
one system changes that another reads. Section 5 rule 3 makes the loops a gate.

## 4 · Work streams

Each stream has a sim side and a 3D side. It is ordered by the census (the agents' wants) and gated by the 17
pillars. Inside each stream, a block is built when a want points to it.

| | Stream | Sim side | 3D / play side | Done when |
|---|---|---|---|---|
| W1 | **Bodies in space** (physics ↔ body ↔ mind) | Perception: what a near person sees and hears within range. Contact goes into the body and mood (a knock is strain and fear; a near-miss is fear). Crowding is felt from real density. Each person keeps a mental map of the places they have walked. | Walkers step round each other and dodge cars by what they see. Fallen people get up hurt and remember who did it. Better collision everywhere (owner: "improve a lot on collision"). | Physics column has sim readers; the contact lab passes; plan 25 C8+ |
| W2 | **One mind at every distance** (L10) | Wire mind_lite onto near town people, fed by laws.js stores. Emotion and memory come from the same events the census counts. Far people stay on laws.js. | Faces, idles and talk lines come from the near mind's emotion. Memory of the player shows in talk. | mind_lite imported by the game; one person's day the same at both tiers |
| W3 | **The shared mind** | Beliefs about others (L6), with lag. Conventions that grow (rest day, market day, festivals by cue, L7-L8). Norms with a felt cost. | Market day crowds, festivals you can see, greetings by tie strength | 31 T-series results; the week grows from the moon |
| W4 | **Institutions felt daily** | Daily purses pay dues and tax. The council's spending comes from it. Votes come from felt wants. Police and safety only when a want appears. Markets: prices set by the till and the shelf. | Tax office and counter, council hall in use, notices, queues, prices on shelves | Social → economy edge; tax in together.js; census rows fall |
| W5 | **Media and communication** | Information as a flow: news of town events, adverts that change shop expectations (marketing), gossip along ties, phones and letters (exist). Beliefs update from media and talk. | The paper and the TV show this town's events. Shop signs and adverts. The radio in homes and cars plays the owner's catalogue. | Media column has sim readers; a shop's advert changes footfall |
| W6 | **Nature and animals** | Animals as agents with bodies and wants (food, shelter), feeding on the town's waste. Trees and water as stocks. | Dogs, cows, birds; the river; seasons (plan 26 D9, D11) | Each comes from a want or a stock, not from decoration |
| W7 | **Town form and detail** | Buildings, facilities and detail as frozen choices (L9) | Interiors that work, far town, signage (plan 26 D3, D6, D15) | Pillar scores ≥ 2 on the register |
| W8 | **Play at the level of the best** | Activities come from the sim (jobs, errands, trade) | Camera, driving, vehicles, rail, HUD, things to do (26 D7, D10, D12-D14). Measured against current open-world references as a feel bar, never copied. | Owner's Look score; frame budget D0 |

The 50/50 rule holds across streams: W1-W5 are mostly sim and W6-W8 are mostly 3D. Every sim block still ships
its 3D counterpart in the same block.

## 5 · How we work (the rules, in one place)

1. **Agents decide.** Build only what the census says agents want. Ask them if a system works, through felt cost
   and the census. Nothing is hardcoded per case. Numbers are never tuned to force a pass.
2. **First principles.** One set of laws (31) runs everywhere. A new feature is a consequence of the laws or a new
   cited law, never a script.
3. **No leaves.** Every new system must read at least one other system and be read by at least one. Each new loop
   names its stocks (what it changes, who reads it). Rerun `net.mjs` after each stream block and note the new edges.
4. **50/50.** Every sim step gets its built 3D counterpart. Report counts.
5. **17 pillars.** The gate for anything that enters the world, scored strictly (17-quality-pillars.md).
6. **Validate by patterns, not one number.** A system works when several real-world patterns appear together
   (rush hours, shop survival, income spread, tie clustering), each against a cited source.
7. **See it.** A test passing is not proof. Every few blocks the owner gets a picture of what was built: headless
   renders where possible, a browser run only with the owner's OK.

## 6 · What complexity science says, and where we stand

Ten rules come out of the research in section 7. The right column says where the code stands today.

| # | Rule | Where we are |
|---|---|---|
| 1 | **Shared building blocks.** Behaviour is built from a few shared acts, driven by each agent's own model and the tags it sees. A special case means a block is missing (Holland). | Mostly yes: laws.js choose/predict/learn, and the agents-drive-everything rule. |
| 2 | **Macro is computed, then perceivable.** Prices, rent and mood come from what agents do, and come back through things they can sense: a sign, news, a queue, a norm (Epstein). | Half. Computed yes. Perceived often not (media leaf). |
| 3 | **Conserve and ledger.** Every flow moves between named stocks. Nothing appears from nowhere (Meadows, Forrester). | Purses and larders yes. Tax and council money only in the history. Rule 3 in section 5 extends this to loops. |
| 4 | **One set of nodes, many layers.** Ties, trade, roads, information and utilities share the same people and buildings. Dependencies between layers are data, and a knock-out test shows how failure spreads (Buldyrev 2010). | Partly one set of nodes. **No knock-out test yet.** Add one to W4. |
| 5 | **Grow from a kernel.** Resource, body, rule. Institutions are rules agents make, watch and break (Sugarscape, Ostrom). | Yes for founding (found.js). Not yet for norms and sanctions (W3). |
| 6 | **Judge by distributions.** Many seeds. Heavy tails and lock-in are healthy. A perfectly even result is a bug (Bak, Arthur). | The census already runs econ-1..5. Report spreads, not means. |
| 7 | **Perceive, then body, then mind.** Agents act only on what they sensed or were told, filtered by what their body can do (Gibson, Brooks). | **Mostly broken.** reach.js gives every agent perfect knowledge of distance and the nearest shop. Only shop expectations travel by talk. This is W1. **35:** clinics and the way-asking line now go by what each household knows (known.js: walked, told, read, asked; site/tests/known.mjs); grocers in together.js still by nearest. |
| 8 | **Pattern register.** Three or more target patterns per system at different scales, one held back from tuning, plus a short model description (Grimm, ODD). | The lab has single checks per case. Group them into a register per system. |
| 9 | **Consequences before freedom.** Law, reputation, injury and cost come before freer goals. A director only paces. The same rules apply near and far (the Oblivion lesson). | Cost yes. Reputation, law and injury no. Same rules near and far: L10, not yet (W2). |
| 10 | **The census measures; it is not a wish list.** Build the stock or flow behind a want, then rerun and check the want fell. Prefer information, rules and goals over number tweaks (Meadows). | Yes. This is how we work. |

The main correction from the research is rule 7. Today the agents know the map perfectly. Real spatial awareness
means they know only what they have seen, walked or been told. That ties W1 (bodies in space), W5 (media) and W3
(beliefs) into one piece of work: **what each person knows, and how they came to know it.**

## 7 · Research notes (Sonnet research agent, 2026-12-09)

Checked live: Buldyrev et al. 2010 (Nature 464), Grimm et al. 2005 (Science 310), ODD second update (JASSS
23(2):7, 2020), Meadows' "Leverage Points", reporting on Oblivion's Radiant AI being toned down. The others are cited
from standard literature and were not opened.

- **Complex adaptive systems** (Holland, *Hidden Order* 1995): agents with internal models, tags, building blocks,
  flows with multiplier effects.
- **Emergence** (Epstein 1999, "if you didn't grow it, you didn't explain it"): macro patterns constrain micro
  choices only through what agents can perceive.
- **Leverage points** (Meadows): from weak to strong, parameters < buffers < structure < delays < loop gains <
  information flows < rules < self-organisation < goals < paradigms. Delays such as weekly wages and next-day news
  make cycles.
- **Interdependent networks** (Buldyrev 2010; Kivelä 2014 multilayer): failures cascade across coupled layers, and
  hubs make it worse. Log the town's hubs (the grocer, the clinic, the notice board).
- **Classic models:** Schelling (mild preferences give strong segregation), Sugarscape (resource map + body + rule
  grows inequality, trade, migration), Axelrod (local convergence, global diversity), Eurace and Axtell (an economy
  from agents), Ostrom (commons run by agent-made rules with monitoring and graded sanctions).
- **Criticality and lock-in** (Bak 1987; Arthur 1989): heavy-tailed events. Early chance decides which option wins
  under increasing returns, so keep a way out of lock-in.
- **Affordances** (Gibson 1979; Brooks 1991; Clark 1997): perception picks up what the world offers this body.
  Thinking is for acting.
- **Validation** (Grimm 2005, Railsback & Grimm 2019): pattern-oriented modelling. Stylised facts to aim for:
  Zipf firm sizes, fat-tailed price changes, day and week rhythms, skewed wealth, small-world ties, rumour curves.
- **Games:** The Sims (needs, and objects that advertise what they offer), Dwarf Fortress (every layer touches every
  other, at a cost in speed), RimWorld (a storyteller that only paces), Cities: Skylines (real route choices expose
  bad roads; detail by distance). Oblivion's Radiant AI shows free goals without law, cost and consequence make a
  town go lawless. One more lesson: when the sim works, nothing strange happens, so people must be able to *see*
  its traces.

## 8 · Order from here

1. Finish step 17 blocks already open (D8 walk-along; the rest of 26 in census order). Keep shipping.
2. **W1 first block (rule 7):** what each person knows. A mental map of the places they have walked or been told
   about replaces reach.js perfect knowledge for choice. Then contact goes into the body and mind. A knock or near-miss writes strain and fear into the person (together.js keeps it like mood).
   Their talk line and gait show it. This closes the physics leaf.
3. **W5 first block:** the morning paper (bit 12 exists) carries yesterday's town events: shop openings, the
   council, a festival. Reading it updates beliefs the way talk does (`heard`). This closes the media leaf.
4. **W4 first block:** daily dues and tax from purses to the council. The council's spending is read by the
   clinic and the roads. Add a knock-out test (rule 4): shut the busiest grocer or clinic and measure how far the
   effect spreads.
5. **W2:** mind_lite on the near people.
6. Then by the census.
